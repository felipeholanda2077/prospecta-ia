import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import ffmpeg from "ffmpeg-static";
import {
  usarCanvas, TAMANHOS_POST, telasDoPost, duracoesDasCenas, desenharTelaCarrossel, desenharQuadroReels, desenharCapaReels, carregarFotosDoPost, APRESENTADOR, LOGO, janelaDaCena, ENTRADA_DA_JANELA, ASSINATURA,
} from "../../public/post-desenho.js";
import * as db from "../db.js";
import { gerarTrilha, wav, TAXA } from "./trilha.js";
import { narrarCenas, faixaDaVoz, TAXA_VOZ } from "./narracao.js";
import { baixarClipes, cenasDoAvatar } from "./avatar.js";
import { MAX_TENTATIVAS } from "./instagram.js";
import { videoGravado } from "./hyperframes.js";

// Os arquivos que vão para o Instagram saem do mesmo desenho das prévias do painel,
// agora num canvas do Node com as fontes Inter e Source Serif 4 (as mesmas que o painel carrega do Google Fonts).
const FONTES = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "node_modules", "@fontsource");
let preparado = false;

function preparar() {
  if (preparado) return;
  for (const peso of [500, 600, 700, 800, 900]) {
    for (const parte of ["latin", "latin-ext"]) GlobalFonts.registerFromPath(path.join(FONTES, "inter", "files", `inter-${parte}-${peso}-normal.woff2`), "Inter");
  }
  for (const peso of [400, 600]) {
    for (const parte of ["latin", "latin-ext"]) GlobalFonts.registerFromPath(path.join(FONTES, "source-serif-4", "files", `source-serif-4-${parte}-${peso}-normal.woff2`), "Source Serif 4");
  }
  usarCanvas((w, h) => createCanvas(w, h));
  preparado = true;
}

const PUBLICO = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "public");

/** As fotos do post, do banco (o apresentador e a logo vêm de arquivo). */
const carregarFoto = async (chave) => {
  if (chave === APRESENTADOR) return loadImage(await fs.readFile(path.join(PUBLICO, "felipe-holanda.jpg")));
  if (chave === LOGO) return loadImage(await fs.readFile(path.join(PUBLICO, "fluxdeck-logo.jpg")));
  const midia = await db.lerMidia(chave);
  return midia ? loadImage(Buffer.from(midia.dados)) : null;
};

/** As telas do carrossel em JPEG (o único formato de imagem que o Instagram aceita pela API). */
export async function imagensDoCarrossel(post, empresa) {
  preparar();
  await carregarFotosDoPost(post, carregarFoto);
  const [w, h] = TAMANHOS_POST.carrossel;
  return Promise.all(telasDoPost(post).map((_, i) => {
    const c = createCanvas(w, h);
    desenharTelaCarrossel(c.getContext("2d"), post, i, empresa);
    return c.encode("jpeg", 92);
  }));
}

/** A capa do Reels em JPEG, que vai junto com o vídeo. */
export async function capaDoReels(post, empresa) {
  preparar();
  await carregarFotosDoPost(post, carregarFoto);
  const [w, h] = TAMANHOS_POST.reels;
  const c = createCanvas(w, h);
  desenharCapaReels(c.getContext("2d"), post, empresa);
  return c.encode("jpeg", 92);
}

// 24 quadros por segundo (o do cinema): cada quadro é desenhado aqui, e 30 gastava 25% a mais de processamento.
const QUADROS_POR_SEGUNDO = 24;
// O Instagram baixa o vídeo pelo link do próprio sistema, e a Vercel só entrega respostas de até 4,5 MB.
const TAMANHO_MAXIMO = 4_200_000;
const AUDIO_KBPS = 128;
// Com voz, cada cena dura a fala mais um respiro, mas nunca menos que o mínimo do tipo de cena.
const MINIMO_COM_VOZ = { capa: 1.8, impacto: 1.6, contraste: 3.2, cta: 3.0, fatores: 2.4, fator: 3.4, resumo: 3.0 };
const RESPIRO = 0.45;
const log = (...args) => console.log(new Date().toISOString(), ...args);

/** Quanto dura cada cena: pela fala, quando há voz; senão, pela quantidade de texto. */
export function duracoesDoVideo(post, falas) {
  const base = duracoesDasCenas(post);
  if (!falas) return base;
  const telas = telasDoPost(post);
  return base.map((d, i) => (falas[i] ? Math.max(MINIMO_COM_VOZ[telas[i].visual] ?? 2, falas[i].duracao + RESPIRO) : d));
}

/** Toda fala do roteiro precisa de um clipe do avatar ou da narração. Lança se faltar. */
export function exigirNarracao(telas, clipes, falas, motivo = "nenhum serviço de voz respondeu") {
  const semVoz = telas.filter((t, i) => t.fala && !clipes[i] && !falas?.[i]).length;
  const algumaFala = Object.keys(clipes).length > 0 || falas?.some(Boolean);
  if (semVoz || !algumaFala) {
    throw new Error(`O vídeo não foi gerado porque ficaria sem narração (${motivo}). Confira a chave de voz em Conteúdo > Configurações.`);
  }
}

/**
 * O Reels em MP4 (H.264 + AAC): os quadros animados, a trilha sintetizada no clima do post, os
 * efeitos nas trocas de cena e a voz, do avatar ou da narração. Sem o avatar, o vídeo sai só com a narração.
 * Sem nenhuma voz, lança para a próxima rodada tentar de novo; na última tentativa sai sem voz, porque
 * o horário do post não pode ficar vazio.
 */
export async function videoDoReels(post, empresa, { narrar = narrarCenas, clipes: baixar = baixarClipes, gravado = videoGravado } = {}) {
  // O vídeo HyperFrames, gravado antes no GitHub, quando já chegou para este roteiro.
  const pronto = await gravado(post).catch(() => null);
  if (pronto) {
    log(`🎬 Post ${post.id}: usando o vídeo HyperFrames.`);
    return pronto;
  }
  preparar();
  await carregarFotosDoPost(post, carregarFoto);
  const pasta = await fs.mkdtemp(path.join(os.tmpdir(), "reels-"));
  try {
    // Os clipes do avatar, se houver: nas telas com clipe quem fala é ele, então a voz não narra.
    const pendentes = [];
    // A tentativa anterior morreu sem registrar erro: a Vercel cortou por tempo. Sem os clipes o vídeo sai bem mais rápido.
    const cortada = post.instagram_tentativas > 0 && !post.instagram_erro;
    if (cortada) log(`⚠️  Post ${post.id}: a tentativa anterior estourou o tempo; o Reels sai sem o avatar.`);
    let clipes = cortada ? {} : await baixar(post, pasta, { pendentes }).catch((e) => {
      log(`⚠️  Reels sem o avatar: ${e.message}`);
      return {};
    });
    // O avatar fala o vídeo inteiro ou não aparece, para não trocar de voz no meio.
    const slides = post.conteudo.slides ?? [];
    if (slides.some((s) => s.avatar?.id)) {
      const faltam = cenasDoAvatar(slides).filter((i) => (slides[i].fala || slides[i].titulo) && !clipes[i]).length;
      if (faltam) {
        // Clipe ainda em produção ganha mais uma rodada (15 minutos). Clipe que falhou, como por falta de crédito, não vai chegar.
        if (pendentes.length && !(post.instagram_tentativas > 0)) {
          throw new Error(`O avatar ainda não ficou pronto em ${pendentes.length} cena(s). O sistema tenta de novo na próxima rodada.`);
        }
        log(`⚠️  Post ${post.id}: sem o avatar em ${faltam} cena(s), o Reels sai só com a narração.`);
        clipes = {};
        // Tira o avatar do post nesta execução: a legenda não pode avisar de um avatar que não aparece.
        post.conteudo.slides = slides.map(({ avatar, ...s }) => s);
      }
    }
    const semFalaNoClipe = { ...post, conteudo: { ...post.conteudo, slides: (post.conteudo.slides ?? []).map((s, i) => (clipes[i] ? { ...s, fala: "" } : s)) } };
    let motivo;
    const falas = await narrar(semFalaNoClipe).catch((e) => {
      motivo = e.message;
      return null;
    });
    try {
      exigirNarracao(telasDoPost(post), clipes, falas, motivo);
    } catch (e) {
      if ((post.instagram_tentativas ?? 0) < MAX_TENTATIVAS - 1) throw e;
      log(`⚠️  Post ${post.id}: última tentativa, o Reels sai sem voz. ${e.message}`);
    }
    const duracoes = duracoesDoVideo(post, falas);
    for (const [i, c] of Object.entries(clipes)) duracoes[i] = c.duracao + 0.15;
    const inicios = duracoes.map((_, i) => duracoes.slice(0, i).reduce((a, b) => a + b, 0));
    const duracao = duracoes.reduce((a, b) => a + b, 0) + ASSINATURA;
    const trilha = gerarTrilha({ clima: post.conteudo.trilha, duracao: duracao + 0.2, cortes: inicios, semente: Number(post.id) || 1 });
    const audio = { trilha: wav([trilha.esquerda, trilha.direita], TAXA), voz: falas?.some(Boolean) ? wav([faixaDaVoz(falas, inicios.map((t) => t + 0.12), duracao + 0.2)], TAXA_VOZ) : null };
    const telas = telasDoPost(post);
    const comClipe = Object.entries(clipes).map(([i, c]) => ({ i: Number(i), arquivo: c.arquivo, inicio: inicios[i], fim: inicios[i] + duracoes[i], janela: janelaDaCena(post, Number(i), telas[i].visual) }));
    // O teto de bitrate garante que cabe no limite, mesmo com foto em movimento (que comprime pior).
    let kbps = Math.min(3200, Math.floor((TAMANHO_MAXIMO * 8) / duracao / 1000) - AUDIO_KBPS - 40);
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const video = await gravar(post, empresa, { pasta, duracoes, duracao, kbps, audio, comClipe, falas: falas?.map((f) => f?.duracao ?? null) }).catch((e) => {
        if (!comClipe.length) throw e;
        log(`⚠️  Post ${post.id}: o clipe do avatar não entrou no vídeo (${e.message}). O Reels sai só com a narração.`);
        return null;
      });
      // Um clipe em formato inesperado não pode impedir o post: refaz o vídeo sem o avatar.
      if (!video) {
        post.conteudo.slides = (post.conteudo.slides ?? []).map(({ avatar, ...s }) => s);
        return await videoDoReels(post, empresa, { narrar, clipes: async () => ({}), gravado: async () => null });
      }
      if (video.length <= TAMANHO_MAXIMO) return video;
      kbps = Math.floor(kbps * 0.7);
    }
    throw new Error("O vídeo do Reels ficou grande demais para enviar ao Instagram.");
  } finally {
    await fs.rm(pasta, { recursive: true, force: true });
  }
}

/** O filtro do ffmpeg: a imagem (com o clipe do avatar por baixo, onde houver) e a mistura do som. */
export function montarFiltro({ w, h, duracao, comClipe, temVoz }) {
  const QPS = QUADROS_POR_SEGUNDO;
  const partes = [];
  let imagem = "[0:v]";
  // Entradas: 0 quadros, 1 trilha, 2 voz (se houver) e depois os clipes.
  const primeiroClipe = temVoz ? 3 : 2;
  if (comClipe.length) {
    partes.push(`color=c=black:s=${w}x${h}:r=${QPS}:d=${(duracao + 0.5).toFixed(2)}[fundo0]`);
    comClipe.forEach((c, n) => {
      // O clipe vertical encolhido até a largura do quadro, com a cabeça dentro dele. O quadro desliza quando a cena começa.
      const jan = c.janela;
      const altClipe = Math.round((jan.w * 16) / 9 / 2) * 2;
      const resta = `pow(max(0,1-(t-${c.inicio.toFixed(3)})/${ENTRADA_DA_JANELA}),3)`;
      partes.push(`[${primeiroClipe + n}:v]scale=${jan.w}:${altClipe}:force_original_aspect_ratio=increase,crop=${jan.w}:${altClipe},setsar=1,fps=${QPS},setpts=PTS-STARTPTS+${c.inicio.toFixed(3)}/TB[clipe${n}]`);
      partes.push(`[fundo${n}][clipe${n}]overlay=x='${jan.x}+${jan.dx}*${resta}':y='${jan.y}+${jan.dy}*${resta}':eval=frame:eof_action=pass:enable='between(t,${c.inicio.toFixed(3)},${c.fim.toFixed(3)})'[fundo${n + 1}]`);
    });
    partes.push(`[fundo${comClipe.length}][0:v]overlay=format=rgb:alpha=premultiplied:shortest=1[v]`);
    imagem = "[v]";
  }
  partes.push(...filtroDoSom({ temVoz, comClipe, primeiroClipe }));
  return { filtro: partes.join(";"), imagem };
}

/** A mistura do som: trilha na entrada 1, voz na 2 (se houver), clipes do avatar a partir de `primeiroClipe`. Sai em [a]. */
// Tratamento de voz de estúdio (grátis): corta o grave embolado, dá presença e clareza, tira o chiado do "s"
// e iguala o volume entre as frases. A voz sintética soa menos "robô" e mais locução gravada.
export const TRATAR_VOZ = "highpass=f=85,equalizer=f=220:t=q:w=1.1:g=-2.5,equalizer=f=3200:t=q:w=1.3:g=3,equalizer=f=9500:t=h:w=0.7:g=1.5,deesser=i=0.35,acompressor=threshold=0.09:ratio=3.2:attack=6:release=110:makeup=2.2";
// Volume final no padrão das redes (-14 LUFS), sem estourar.
export const VOLUME_FINAL = "loudnorm=I=-14:TP=-1.5:LRA=9,aresample=44100,alimiter=limit=0.95";

export function filtroDoSom({ temVoz, comClipe = [], primeiroClipe }) {
  const partes = [];
  // Tudo que é fala entra numa faixa só, e a música abaixa sozinha enquanto alguém fala (e volta nas pausas).
  const falas = [];
  if (temVoz) {
    partes.push(`[2:a]aresample=44100,${TRATAR_VOZ},pan=stereo|c0=c0|c1=c0,volume=1.15[voz]`);
    falas.push("[voz]");
  }
  comClipe.forEach((c, n) => {
    const ms = Math.round(c.inicio * 1000);
    partes.push(`[${primeiroClipe + n}:a]aresample=44100,aformat=channel_layouts=stereo,highpass=f=80,acompressor=threshold=0.1:ratio=2.5:attack=8:release=120:makeup=1.6,adelay=${ms}|${ms},volume=1.15[fala${n}]`);
    falas.push(`[fala${n}]`);
  });
  if (falas.length) {
    partes.push(falas.length > 1 ? `${falas.join("")}amix=inputs=${falas.length}:normalize=0:duration=longest,asplit=2[v1][v2]` : `${falas[0]}asplit=2[v1][v2]`);
    partes.push("[1:a]volume=0.55[m]");
    partes.push("[m][v1]sidechaincompress=threshold=0.03:ratio=8:attack=8:release=280[md]");
    partes.push(`[md][v2]amix=inputs=2:normalize=0:duration=first,${VOLUME_FINAL}[a]`);
  } else partes.push(`[1:a]volume=0.9,${VOLUME_FINAL}[a]`);
  return partes;
}

async function gravar(post, empresa, { pasta, duracoes, duracao, kbps, audio, comClipe = [], falas = null }) {
  const [w, h] = TAMANHOS_POST.reels;
  const saida = path.join(pasta, "reels.mp4");
  try {
    await fs.writeFile(path.join(pasta, "trilha.wav"), audio.trilha);
    if (audio.voz) await fs.writeFile(path.join(pasta, "voz.wav"), audio.voz);
    const { filtro, imagem } = montarFiltro({ w, h, duracao, comClipe, temVoz: Boolean(audio.voz) });
    const processo = spawn(ffmpeg, [
      "-loglevel", "error",
      "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${w}x${h}`, "-r", String(QUADROS_POR_SEGUNDO), "-i", "-",
      "-i", path.join(pasta, "trilha.wav"),
      ...(audio.voz ? ["-i", path.join(pasta, "voz.wav")] : []),
      ...comClipe.flatMap((c) => ["-i", c.arquivo]),
      "-filter_complex", filtro, "-map", imagem === "[0:v]" ? "0:v" : imagem, "-map", "[a]", "-t", duracao.toFixed(2),
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "21",
      "-maxrate", `${kbps}k`, "-bufsize", `${kbps * 2}k`, "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", `${AUDIO_KBPS}k`, "-movflags", "+faststart", "-y", saida,
    ], { stdio: ["pipe", "ignore", "pipe"] });
    let erros = "";
    processo.stderr.on("data", (d) => (erros += d));
    const terminou = new Promise((ok, falhou) => {
      processo.on("error", falhou);
      processo.on("close", (codigo) => (codigo === 0 ? ok() : falhou(new Error(`ffmpeg: ${erros.trim() || `saiu com ${codigo}`}`))));
    });
    // Se o ffmpeg morrer no meio (um clipe inválido, por exemplo), para de mandar quadros: o motivo vem em `terminou`.
    let morreu = false;
    const fim = terminou.catch(() => (morreu = true));
    processo.stdin.on("error", () => {});

    const c = createCanvas(w, h);
    const ctx = c.getContext("2d");
    const total = Math.ceil(duracao * QUADROS_POR_SEGUNDO);
    const cenasComVideo = new Set(comClipe.map((x) => x.i));
    for (let i = 0; i <= total && !morreu; i++) {
      // O primeiro quadro é a capa: é ele que aparece onde não dá para escolher a capa do vídeo.
      if (i === 0) desenharCapaReels(ctx, post, empresa, { duracoes, cenasComVideo });
      else desenharQuadroReels(ctx, post, Math.min(i / QUADROS_POR_SEGUNDO, duracao), empresa, { duracoes, cenasComVideo, falas });
      // Respeita o ritmo do ffmpeg: sem isso os quadros se acumulam na memória.
      if (!processo.stdin.write(c.data())) await Promise.race([new Promise((r) => processo.stdin.once("drain", r)), fim]);
    }
    processo.stdin.end();
    await terminou;
    return await fs.readFile(saida);
  } finally {
    await fs.rm(saida, { force: true });
  }
}

/**
 * O que o vídeo HyperFrames precisa, sem desenhar nenhum quadro: a duração de cada cena, as falas e o som já
 * misturado (voz, trilha e a fala dos clipes do avatar) em MP3. A conta das durações é a mesma do vídeo antigo,
 * para que os dois saiam iguais no tempo e um possa substituir o outro.
 */
export async function pacoteDoReels(post, { narrar = narrarCenas, clipes: baixar = baixarClipes } = {}) {
  const pasta = await fs.mkdtemp(path.join(os.tmpdir(), "pacote-"));
  try {
    let clipes = await baixar(post, pasta, { tentativas: 1, esperaMs: 1000 }).catch(() => ({}));
    const slides = post.conteudo.slides ?? [];
    // O avatar fala o vídeo inteiro ou não aparece, como no vídeo antigo.
    if (slides.some((s) => s.avatar?.id) && cenasDoAvatar(slides).some((i) => (slides[i].fala || slides[i].titulo) && !clipes[i])) clipes = {};
    const semFalaNoClipe = { ...post, conteudo: { ...post.conteudo, slides: slides.map((s, i) => (clipes[i] ? { ...s, fala: "" } : s)) } };
    const falas = await narrar(semFalaNoClipe);
    exigirNarracao(telasDoPost(post), clipes, falas);
    const duracoes = duracoesDoVideo(post, falas);
    for (const [i, c] of Object.entries(clipes)) duracoes[i] = c.duracao + 0.15;
    const inicios = duracoes.map((_, i) => duracoes.slice(0, i).reduce((a, b) => a + b, 0));
    const duracao = duracoes.reduce((a, b) => a + b, 0) + ASSINATURA;
    const trilha = gerarTrilha({ clima: post.conteudo.trilha, duracao: duracao + 0.2, cortes: inicios, semente: Number(post.id) || 1 });
    await fs.writeFile(path.join(pasta, "trilha.wav"), wav([trilha.esquerda, trilha.direita], TAXA));
    const temVoz = Boolean(falas?.some(Boolean));
    if (temVoz) await fs.writeFile(path.join(pasta, "voz.wav"), wav([faixaDaVoz(falas, inicios.map((t) => t + 0.12), duracao + 0.2)], TAXA_VOZ));
    const comClipe = Object.entries(clipes).map(([i, c]) => ({ i: Number(i), arquivo: c.arquivo, inicio: inicios[i], fim: inicios[i] + duracoes[i] }));
    const primeiroClipe = temVoz ? 2 : 1;
    // Entrada 0 é um silêncio só para os números das entradas baterem com os do vídeo antigo.
    const filtro = filtroDoSom({ temVoz, comClipe, primeiroClipe: primeiroClipe + 1 }).join(";");
    const saida = path.join(pasta, "som.mp3");
    await new Promise((ok, falhou) => {
      const p = spawn(ffmpeg, [
        "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo",
        "-i", path.join(pasta, "trilha.wav"), ...(temVoz ? ["-i", path.join(pasta, "voz.wav")] : []), ...comClipe.flatMap((c) => ["-i", c.arquivo]),
        "-filter_complex", filtro, "-map", "[a]", "-t", duracao.toFixed(2), "-c:a", "libmp3lame", "-b:a", "160k", "-y", saida,
      ], { stdio: ["ignore", "ignore", "pipe"] });
      let erros = "";
      p.stderr.on("data", (d) => (erros += d));
      p.on("error", falhou);
      p.on("close", (c) => (c === 0 ? ok() : falhou(new Error(`ffmpeg: ${erros.trim()}`))));
    });
    return {
      duracoes, inicios, duracao, falas: (falas ?? []).map((x) => (x ? { duracao: x.duracao } : null)), som: await fs.readFile(saida),
      clipes: await Promise.all(comClipe.map(async (c) => ({ i: c.i, inicio: c.inicio, fim: c.fim, dados: await fs.readFile(c.arquivo) }))),
    };
  } finally {
    await fs.rm(pasta, { recursive: true, force: true });
  }
}
