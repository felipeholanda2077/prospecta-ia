import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont } from "@remotion/google-fonts/Poppins";
import produtos from "./produtos.json";
import duracoes from "./duracoes.json";

const { fontFamily } = loadFont("normal", { weights: ["500", "700", "900"], subsets: ["latin", "latin-ext"] });

export const FPS = 30;
const RESPIRO = 0.35; // segundos de pausa depois de cada fala
const FUNDO = "#f7f0e7";
const ESCURO = "#2b211b";

type Cena = { tipo: string; texto?: string; itens?: string[]; fala: string };
type Produto = (typeof produtos)[number];

const dur = duracoes as Record<string, number>;

export function cenasComTempo(p: Produto) {
  let inicio = 0;
  return (p.cenas as Cena[]).map((c, i) => {
    const falaSeg = dur[`${p.id}-${i}`];
    const frames = Math.ceil((falaSeg + RESPIRO) * FPS) + (c.tipo === "cta" ? 25 : 0);
    const r = { ...c, i, inicio, frames, falaFrames: Math.ceil(falaSeg * FPS) };
    inicio += frames;
    return r;
  });
}

export const duracaoDoProduto = (p: Produto) => cenasComTempo(p).reduce((s, c) => s + c.frames, 0);

const entra = (f: number, fps: number, atraso = 0, damping = 14) =>
  spring({ frame: f - atraso, fps, config: { damping, stiffness: 140 } });

// Fundo com duas manchas da cor do produto que se movem devagar.
const Fundo: React.FC<{ cor: string }> = ({ cor }) => {
  const f = useCurrentFrame();
  const a = Math.sin(f / 40) * 60;
  const b = Math.cos(f / 55) * 80;
  return (
    <AbsoluteFill style={{ background: FUNDO, overflow: "hidden" }}>
      <div style={{ position: "absolute", width: 1100, height: 1100, borderRadius: "50%", background: cor, opacity: 0.18, filter: "blur(120px)", left: -420 + a, top: -300 + b }} />
      <div style={{ position: "absolute", width: 900, height: 900, borderRadius: "50%", background: cor, opacity: 0.14, filter: "blur(120px)", right: -380 - a, bottom: 120 - b }} />
    </AbsoluteFill>
  );
};

// Legenda da fala, palavra por palavra, para quem assiste sem som.
const Legenda: React.FC<{ fala: string; falaFrames: number }> = ({ fala, falaFrames }) => {
  const f = useCurrentFrame();
  const palavras = fala.split(" ");
  const ditas = Math.min(palavras.length, Math.floor((f / falaFrames) * palavras.length) + 1);
  return (
    <div style={{ position: "absolute", left: 90, right: 170, top: 1290, textAlign: "center", fontFamily, fontWeight: 700, fontSize: 44, lineHeight: 1.3, color: ESCURO }}>
      {palavras.map((w, i) => (
        <span key={i} style={{ opacity: i < ditas ? 1 : 0.22 }}>{w} </span>
      ))}
    </div>
  );
};

const Foto: React.FC<{ src: string; size: number; top: number; f: number; zoom?: number; raio?: number }> = ({ src, size, top, f, zoom = 0.08, raio = 48 }) => (
  <div style={{ position: "absolute", left: (1080 - size) / 2, top, width: size, height: size, borderRadius: raio, overflow: "hidden", boxShadow: "0 30px 80px rgba(43,33,27,0.28)" }}>
    <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${1 + zoom * (f / 150)})` }} />
  </div>
);

const Gancho: React.FC<{ p: Produto; c: Cena }> = ({ p, c }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const linhas = (c.texto ?? "").split("\n");
  const foto = entra(f, fps, 10, 12);
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", top: 200, left: 80, right: 120, fontFamily, fontWeight: 900, fontSize: 96, lineHeight: 1.05, color: ESCURO }}>
        {linhas.map((l, i) => {
          const s = entra(f, fps, i * 6);
          return (
            <div key={i} style={{ transform: `translateY(${(1 - s) * 80}px)`, opacity: s }}>
              {i === linhas.length - 1 ? <span style={{ color: p.cor }}>{l}</span> : l}
            </div>
          );
        })}
      </div>
      <div style={{ transform: `translateY(${(1 - foto) * 500}px) rotate(${(1 - foto) * -8 + Math.sin(f / 20) * 1.5}deg)`, opacity: foto }}>
        <Foto src={p.foto} size={580} top={650} f={f} />
      </div>
    </AbsoluteFill>
  );
};

const Apresenta: React.FC<{ p: Produto; c: Cena }> = ({ p, c }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = entra(f, fps, 0, 16);
  const rotulo = entra(f, fps, 10);
  const giro = interpolate(s, [0, 1], [0.85, 1]);
  return (
    <AbsoluteFill>
      <div style={{ transform: `scale(${giro})`, opacity: s }}>
        <Foto src={p.foto} size={860} top={150} f={f} zoom={0.15} />
      </div>
      <div style={{ position: "absolute", top: 1050, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <div style={{ transform: `translateX(${(1 - rotulo) * -700}px)`, background: ESCURO, color: FUNDO, fontFamily, fontWeight: 900, fontSize: 64, padding: "18px 44px", borderRadius: 24 }}>
          {c.texto}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Lista: React.FC<{ p: Produto; c: Cena & { falaFrames: number } }> = ({ p, c }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const itens = c.itens ?? [];
  const passo = (c.falaFrames * 0.8) / itens.length;
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 90, top: 200, transform: `rotate(-4deg)` }}>
        <div style={{ position: "relative", width: 380, height: 380 }}>
          <div style={{ position: "absolute", inset: 0, borderRadius: 36, overflow: "hidden", boxShadow: "0 24px 60px rgba(43,33,27,0.25)" }}>
            <Img src={staticFile(p.foto)} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${1.1 + f / 600})` }} />
          </div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 520, top: 260, right: 150, fontFamily, fontWeight: 900, fontSize: 56, color: p.cor, lineHeight: 1.05 }}>
        Por que<br />vale a pena
      </div>
      <div style={{ position: "absolute", left: 90, right: 160, top: 660 }}>
        {itens.map((it, i) => {
          const s = entra(f, fps, i * passo, 13);
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 28, marginBottom: 34, transform: `translateX(${(1 - s) * 900}px)`, opacity: s }}>
              <div style={{ width: 84, height: 84, borderRadius: 42, background: p.cor, color: "white", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 50, fontWeight: 900, fontFamily, transform: `scale(${s})` }}>✓</div>
              <div style={{ fontFamily, fontWeight: 700, fontSize: 58, color: ESCURO }}>{it}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Preco: React.FC<{ p: Produto }> = ({ p }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = entra(f, fps, 4, 9);
  const [reais, centavos] = p.preco.split(",");
  const brilho = interpolate(f % 45, [0, 22, 45], [0.6, 1, 0.6]);
  return (
    <AbsoluteFill>
      <div style={{ opacity: 0.9 }}>
        <Foto src={p.foto} size={700} top={140} f={f} zoom={0.1} />
      </div>
      <div style={{ position: "absolute", top: 700, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <div style={{ transform: `scale(${s}) rotate(${(1 - s) * 25 - 4}deg)`, background: p.cor, borderRadius: 40, padding: "34px 64px", boxShadow: `0 0 ${90 * brilho}px ${p.cor}`, color: "white", fontFamily, textAlign: "center" }}>
          <div style={{ fontWeight: 700, fontSize: 44, opacity: 0.9 }}>{p.nome}</div>
          <div style={{ fontWeight: 900, fontSize: 170, lineHeight: 1 }}>
            <span style={{ fontSize: 70, verticalAlign: "top" }}>R$ </span>{reais}<span style={{ fontSize: 80 }}>,{centavos}</span>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Chamada: React.FC<{ p: Produto }> = ({ p }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = entra(f, fps, 0, 12);
  const pulo = Math.abs(Math.sin(f / 7)) * 40;
  return (
    <AbsoluteFill>
      <div style={{ transform: `scale(${0.6 + 0.4 * s})`, opacity: s }}>
        <Foto src={p.foto} size={520} top={190} f={f} raio={260} />
      </div>
      <div style={{ position: "absolute", top: 790, left: 80, right: 160, textAlign: "center", fontFamily, fontWeight: 900, fontSize: 92, lineHeight: 1.05, color: ESCURO, opacity: s }}>
        Toque no produto<br />
        <span style={{ color: p.cor }}>aqui embaixo</span>
      </div>
      <div style={{ position: "absolute", top: 1060 + pulo, left: 0, right: 80, textAlign: "center", fontSize: 200, fontWeight: 900, color: p.cor, opacity: s }}>↓</div>
    </AbsoluteFill>
  );
};

export const VideoDoProduto: React.FC<{ id: string }> = ({ id }) => {
  const p = produtos.find((x) => x.id === id)!;
  const cenas = cenasComTempo(p);
  return (
    <AbsoluteFill style={{ background: FUNDO }}>
      <Fundo cor={p.cor} />
      {cenas.map((c) => (
        <Sequence key={c.i} from={c.inicio} durationInFrames={c.frames}>
          {c.tipo === "gancho" && <Gancho p={p} c={c} />}
          {c.tipo === "foto" && <Apresenta p={p} c={c} />}
          {c.tipo === "lista" && <Lista p={p} c={c} />}
          {c.tipo === "preco" && <Preco p={p} />}
          {c.tipo === "cta" && <Chamada p={p} />}
          {c.tipo !== "cta" && <Legenda fala={c.fala} falaFrames={c.falaFrames} />}
          <Audio src={staticFile(`${p.id}-${c.i}.mp3`)} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
