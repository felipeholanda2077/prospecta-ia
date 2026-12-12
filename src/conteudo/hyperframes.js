// O Reels gravado com HyperFrames (HTML + GSAP, quadro a quadro num navegador de verdade). O navegador não cabe
// na Vercel, então quem grava é o GitHub Actions (.github/workflows/reels-hyperframes.yml):
//   1. a cada 10 minutos ele pede os Reels que ainda não têm vídeo (GET /api/hf/pendentes);
//   2. para cada um, o sistema prepara o pacote: roteiro, tempo de cada cena e o som já misturado (voz + trilha);
//   3. o GitHub monta a composição (video-hf/composicao.mjs), grava e devolve o MP4 (POST /api/hf/:id/video).
// Na hora de publicar, o vídeo gravado substitui o desenhado em canvas. Se ele não chegou, sai o de canvas:
// o horário do post nunca fica vazio.
import crypto from "node:crypto";
import * as db from "../db.js";
import { agoraEmBrasilia } from "./diario.js";
import { linkDaMidia } from "./instagram.js";

// O Instagram baixa o vídeo pelo link do sistema, e a Vercel entrega no máximo 4,5 MB.
export const TAMANHO_MAXIMO = 4_200_000;
// Três tentativas por versão do roteiro: depois disso o post fica com o vídeo de canvas.
export const MAX_GRAVACOES = 3;

/** Uma impressão do roteiro: roteiro refeito ou editado pede vídeo novo. */
export function versaoDoRoteiro(post) {
  const { slides, trilha, estrutura } = post.conteudo ?? {};
  const base = JSON.stringify({ slides: (slides ?? []).map(({ visual, titulo, texto, destaque, fala, diagrama, dado, rotulos, avatar }) => ({ visual, titulo, texto, destaque, fala, diagrama, dado, rotulos, avatar: avatar?.id ?? null })), trilha, estrutura });
  return crypto.createHash("sha256").update(base).digest("hex").slice(0, 12);
}

export const chaveDoVideoHf = (post) => `post-${post.id}-hf-${versaoDoRoteiro(post)}.mp4`;

/** O vídeo HyperFrames do roteiro atual, se já chegou do GitHub. */
export async function videoGravado(post) {
  if (post?.formato !== "reels") return null;
  const m = await db.lerMidia(chaveDoVideoHf(post));
  return m ? Buffer.from(m.dados) : null;
}

const chaveDasTentativas = (post) => `hf_tentativas:${post.id}:${versaoDoRoteiro(post)}`;

/** Os Reels de hoje e de amanhã que ainda esperam o vídeo HyperFrames. */
export async function reelsParaGravar(agora = new Date()) {
  const hoje = agoraEmBrasilia(agora);
  const amanha = agoraEmBrasilia(new Date(agora.getTime() + 86_400_000));
  const posts = [...(await db.postsDoDia(hoje.dia)), ...(await db.postsDoDia(amanha.dia))];
  const pendentes = [];
  for (const p of posts) {
    if (p.formato !== "reels" || ["descartado", "postado"].includes(p.status) || p.instagram_id || p.instagram_container) continue;
    // O horário já passou: o vídeo de canvas já está saindo.
    if (p.dia === hoje.dia && p.horario != null && hoje.minutos >= p.horario * 60 + 30) continue;
    if (await videoGravado(p)) continue;
    if (Number((await db.lerEstado(chaveDasTentativas(p))) ?? 0) >= MAX_GRAVACOES) continue;
    pendentes.push({ id: p.id, dia: p.dia, horario: p.horario, versao: versaoDoRoteiro(p) });
  }
  // O mais urgente primeiro.
  return pendentes.sort((a, b) => `${a.dia}${String(a.horario ?? 99).padStart(2, "0")}`.localeCompare(`${b.dia}${String(b.horario ?? 99).padStart(2, "0")}`));
}

/**
 * O pacote que o GitHub usa para gravar: o post, as durações, as falas e os links assinados do som e dos clipes do
 * avatar. Conta uma tentativa: se o GitHub não devolver o vídeo, na terceira vez o post fica com o de canvas.
 */
export async function prepararPacote(postId, empresa, { pacote = null } = {}) {
  const post = await db.buscarPost(postId);
  if (!post || post.formato !== "reels") throw new Error("Reels não encontrado");
  const chave = chaveDasTentativas(post);
  await db.gravarEstado(chave, String(Number((await db.lerEstado(chave)) ?? 0) + 1));
  const montar = pacote ?? (await import("./arquivos.js")).pacoteDoReels;
  const p = await montar(post);
  const versao = versaoDoRoteiro(post);
  const chaveSom = `post-${post.id}-hf-som.mp3`;
  await db.gravarMidia(chaveSom, "audio/mpeg", p.som);
  const clipes = [];
  for (const c of p.clipes ?? []) {
    const k = `post-${post.id}-hf-clipe-${c.i}.mp4`;
    await db.gravarMidia(k, "video/mp4", c.dados);
    clipes.push({ i: c.i, inicio: c.inicio, fim: c.fim, link: linkDaMidia(k) });
  }
  return {
    versao, empresa,
    post: { id: post.id, dia: post.dia, horario: post.horario, formato: post.formato, conteudo: post.conteudo },
    duracoes: p.duracoes, falas: p.falas, duracao: p.duracao, som: linkDaMidia(chaveSom), clipes,
  };
}

/** Guarda o vídeo que voltou do GitHub, se ele ainda é do roteiro atual e cabe no Instagram. */
export async function guardarVideo(postId, versao, dados) {
  const post = await db.buscarPost(postId);
  if (!post || post.formato !== "reels") throw new Error("Reels não encontrado");
  if (versao !== versaoDoRoteiro(post)) throw new Error("O roteiro mudou depois que o vídeo começou a ser gravado");
  if (!Buffer.isBuffer(dados) || dados.length < 10_000 || dados.subarray(4, 8).toString() !== "ftyp") throw new Error("O arquivo não é um MP4");
  if (dados.length > TAMANHO_MAXIMO) throw new Error(`O vídeo tem ${(dados.length / 1e6).toFixed(1)} MB; o limite é 4,2 MB`);
  await db.gravarMidia(chaveDoVideoHf(post), "video/mp4", dados);
  return { ok: true, tamanho: dados.length };
}
