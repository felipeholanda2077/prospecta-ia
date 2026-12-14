// Roda no GitHub Actions: pede ao sistema os Reels sem vídeo, grava cada um com HyperFrames e devolve o MP4.
// Uso: URL=https://... TOKEN=<OIDC> node video-hf/rodada.mjs
import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { montarComposicao } from "./composicao.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const { URL: BASE } = process.env;
const LIMITE = 4_100_000; // abaixo dos 4,2 MB que o sistema aceita
const MAX_POR_RODADA = Number(process.env.MAX_POR_RODADA ?? 2);

/** Um token OIDC novo a cada chamada: ele vence em poucos minutos, e gravar leva mais que isso. */
async function token() {
  const { ACTIONS_ID_TOKEN_REQUEST_TOKEN: t, ACTIONS_ID_TOKEN_REQUEST_URL: u } = process.env;
  if (!t || !u) return process.env.TOKEN;
  const r = await fetch(`${u}&audience=prospecta-ia`, { headers: { Authorization: `bearer ${t}` } });
  return (await r.json()).value;
}

async function pedir(caminho, opcoes = {}) {
  const r = await fetch(`${BASE}${caminho}`, { ...opcoes, headers: { Authorization: `Bearer ${await token()}`, ...(opcoes.headers ?? {}) }, signal: AbortSignal.timeout(280_000) });
  const texto = await r.text();
  if (!r.ok) throw new Error(`${caminho}: ${r.status} ${texto.slice(0, 300)}`);
  return JSON.parse(texto);
}

async function baixar(url, arquivo) {
  const r = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!r.ok) throw new Error(`download ${r.status}`);
  await fs.writeFile(arquivo, Buffer.from(await r.arrayBuffer()));
}

const rodar = (cmd, args, opcoes = {}) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", ...opcoes });
  if (r.status !== 0) throw new Error(`${cmd} ${args[0]} saiu com ${r.status}`);
};

/** Comprime em duas passadas até caber no limite do Instagram (o HyperFrames grava em qualidade alta). */
function comprimir(entrada, saida, duracao) {
  const kbps = Math.floor((LIMITE * 8) / duracao / 1000) - 140;
  const comum = ["-y", "-loglevel", "error", "-i", entrada, "-c:v", "libx264", "-preset", "slow", "-b:v", `${kbps}k`, "-passlogfile", path.join(path.dirname(saida), "passe")];
  rodar("ffmpeg", [...comum, "-pass", "1", "-an", "-f", "mp4", "/dev/null"]);
  rodar("ffmpeg", [...comum, "-maxrate", `${kbps * 2}k`, "-bufsize", `${kbps * 2}k`, "-pass", "2", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", saida]);
}

async function gravar(item) {
  const pacote = await pedir(`/api/hf/${item.id}/pacote`);
  const pasta = await fs.mkdtemp(path.join(process.env.RUNNER_TEMP ?? "/tmp", `reels-${item.id}-`));
  await fs.mkdir(path.join(pasta, "assets"));
  await fs.copyFile(path.join(AQUI, "node_modules", "gsap", "dist", "gsap.min.js"), path.join(pasta, "assets", "gsap.min.js"));
  await fs.copyFile(path.join(AQUI, "..", "public", "fluxdeck-logo.jpg"), path.join(pasta, "assets", "logo.jpg"));
  await baixar(pacote.som, path.join(pasta, "assets", "som.mp3"));
  const clipes = [];
  for (const c of pacote.clipes ?? []) {
    const nome = `assets/clipe-${c.i}.mp4`;
    await baixar(c.link, path.join(pasta, nome));
    clipes.push({ ...c, arquivo: nome });
  }
  const html = montarComposicao({ post: pacote.post, duracoes: pacote.duracoes, falas: pacote.falas, audio: "assets/som.mp3", clipes, empresa: pacote.empresa || "FluxDeck", logo: "assets/logo.jpg" });
  await fs.writeFile(path.join(pasta, "index.html"), html);
  const bruto = path.join(pasta, "bruto.mp4");
  const final = path.join(pasta, "final.mp4");
  const t0 = Date.now();
  rodar(path.join(AQUI, "node_modules", ".bin", "hyperframes"), ["render", "-o", bruto, "--quiet"], { cwd: pasta });
  comprimir(bruto, final, pacote.duracao);
  let dados = await fs.readFile(final);
  if (dados.length > LIMITE) {
    // Raro: o encoder passou do alvo. Uma passada mais apertada.
    comprimir(bruto, final, pacote.duracao * 1.25);
    dados = await fs.readFile(final);
  }
  console.log(`Post ${item.id}: ${(dados.length / 1e6).toFixed(2)} MB em ${Math.round((Date.now() - t0) / 1000)} s`);
  const r = await pedir(`/api/hf/${item.id}/video?versao=${encodeURIComponent(pacote.versao)}`, { method: "POST", headers: { "Content-Type": "video/mp4" }, body: dados });
  console.log(`Post ${item.id}: entregue`, r);
}

const { reels } = await pedir("/api/hf/pendentes");
console.log(`Reels esperando vídeo: ${reels.length}`);
let falhas = 0;
for (const item of reels.slice(0, MAX_POR_RODADA)) {
  try {
    await gravar(item);
  } catch (e) {
    falhas++;
    console.error(`Post ${item.id}: ${e.message}`);
  }
}
process.exit(falhas ? 1 : 0);
