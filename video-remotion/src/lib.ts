import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as loadSerif } from "@remotion/google-fonts/SourceSerif4";
import type React from "react";
import { Easing, interpolate } from "remotion";

const sub = ["latin", "latin-ext"] as ("latin" | "latin-ext")[];
const serif = loadSerif("normal", { weights: ["400", "600"], subsets: sub });
const inter = loadInter("normal", {
  weights: ["400", "500", "600", "700"],
  subsets: sub,
});
const mono = loadMono("normal", { weights: ["400"], subsets: sub });

export const SERIF = serif.fontFamily;
export const INTER = inter.fontFamily;
export const MONO = mono.fontFamily;
export const esperarFontes = () =>
  Promise.all([
    serif.waitUntilDone(),
    inter.waitUntilDone(),
    mono.waitUntilDone(),
  ]);

// Cores
export const FUNDO = "#0b0a0c";
export const CREME = "#efe6dc";
export const CINZA = "#cfc7c0";
export const LARANJA = "#d97757";
export const VIVO = "#ff8a4c";
export const CAIXA = "rgba(28,26,28,0.94)";
export const BORDA = "rgba(255,255,255,0.10)";
export const CLARO = "#fcfcfb";
export const TINTA = "#0b0b0b";
export const CODIGO = "#383835";
export const APOIO = "#52514e";
export const APAGADO = "#898781";
export const BALAO = "#f0efec";
export const BLOCO = "#f6f6f3";

// Curvas
export const EASE = Easing.bezier(0.45, 0, 0.2, 1);
export const OUT = Easing.out(Easing.cubic);
export const IN = Easing.in(Easing.cubic);
export const BACK = Easing.out(Easing.back(1.6));
export const BACK2 = Easing.out(Easing.back(2.2));
export const RETA = (t: number) => t;

export const r = (
  f: number,
  a: number,
  b: number,
  de: number,
  para: number,
  e: (t: number) => number = EASE,
) =>
  interpolate(f, [a, b], [de, para], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: e,
  });

export const tri = (f: number, pico: number, lado: number) =>
  Math.max(0, 1 - Math.abs(f - pico) / lado);

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const blur = (px: number) => (px > 0.05 ? `blur(${px}px)` : undefined);

const hex = (c: string) => [
  parseInt(c.slice(1, 3), 16),
  parseInt(c.slice(3, 5), 16),
  parseInt(c.slice(5, 7), 16),
];
export const mix = (a: string, b: string, t: number) => {
  const x = hex(a);
  const y = hex(b);
  return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], t))).join(",")})`;
};

// Texto que nasce: laranja vivo com brilho, esfria para a cor normal
export const nasce = (
  f: number,
  nascimento: number,
  cor: string,
  dur = 16,
  corNasce = VIVO,
  espera = 0,
): React.CSSProperties => {
  const t = r(f, nascimento + espera, nascimento + dur, 0, 1, RETA);
  if (t >= 1) return { color: cor };
  return {
    color: mix(corNasce, cor, t),
    textShadow: `0 0 ${18 * (1 - t)}px rgba(255,138,76,${0.75 * (1 - t)})`,
  };
};

// Medida e quebra de texto, depois das fontes carregadas
let ctx: CanvasRenderingContext2D | null = null;
export const largura = (texto: string, fonte: string) => {
  if (!ctx) ctx = document.createElement("canvas").getContext("2d");
  ctx!.font = fonte;
  return ctx!.measureText(texto).width;
};
export const quebrar = (texto: string, fonte: string, maximo: number) => {
  const linhas: string[] = [];
  let atual = "";
  for (const p of texto.split(" ")) {
    const t = atual ? `${atual} ${p}` : p;
    if (largura(t, fonte) > maximo && atual) {
      linhas.push(atual);
      atual = p;
    } else atual = t;
  }
  if (atual) linhas.push(atual);
  return linhas;
};

// Câmera por tabela: { f, v: [valores], mov: chega com curva padrão e borrão }
export type Chave = { f: number; v: number[]; mov?: boolean };
export const camera = (f: number, chaves: Chave[]) => {
  if (f <= chaves[0].f) return { v: chaves[0].v, mov: false };
  for (let i = 0; i < chaves.length - 1; i++) {
    const a = chaves[i];
    const b = chaves[i + 1];
    if (f < b.f) {
      const t = (f - a.f) / (b.f - a.f);
      const e = b.mov ? EASE(t) : t;
      return { v: a.v.map((x, k) => lerp(x, b.v[k], e)), mov: !!b.mov };
    }
  }
  return { v: chaves[chaves.length - 1].v, mov: false };
};

// Brilho do fundo como degradê elíptico: força × (1 − distância)^1,9
export const gradienteBrilho = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  forca: number,
  rgb = "194,86,47",
) => {
  const n = 28;
  const stops: string[] = [];
  for (let i = 0; i <= n; i++) {
    const d = i / n;
    const a = forca * Math.pow(1 - d, 1.9);
    stops.push(`rgba(${rgb},${a.toFixed(4)}) ${(d * 100).toFixed(1)}%`);
  }
  return `radial-gradient(ellipse ${rx}px ${ry}px at ${cx}px ${cy}px, ${stops.join(",")})`;
};

// Formato dos contadores: abaixo de mil, inteiro; acima, "81,3 mil" sem arredondar para cima
export const formato = (n: number) => {
  const i = Math.floor(n);
  if (i < 1000) return String(i);
  return `${(Math.floor(i / 100) / 10).toFixed(1).replace(".", ",")} mil`;
};

// Linhas de código com as cores do mundo escuro
export const pintarCodigo = (linha: string) => {
  const partes: { t: string; c: string }[] = [];
  const re = /("[^"]*")|(\/>)|(<[A-Z][A-Za-z]*)|\b(export|const)\b/g;
  let fim = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(linha))) {
    if (m.index > fim) partes.push({ t: linha.slice(fim, m.index), c: CINZA });
    const c = m[1]
      ? "#e8926f"
      : m[2]
        ? "rgba(239,230,220,0.5)"
        : m[3]
          ? CREME
          : "#a99fb8";
    partes.push({ t: m[0], c });
    fim = m.index + m[0].length;
  }
  if (fim < linha.length) partes.push({ t: linha.slice(fim), c: CINZA });
  return partes;
};
