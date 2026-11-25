import React from "react";
import { Easing, useCurrentFrame } from "remotion";
import { config } from "../config";
import {
  BACK,
  CREME,
  EASE,
  FUNDO,
  IN,
  INTER,
  LARANJA,
  OUT,
  RETA,
  SERIF,
  VIVO,
  blur,
  largura,
  lerp,
  nasce,
  r,
} from "../lib";
import { CaixaPergunta, Simbolo } from "../pecas";

const CAUDA = 720;
const ORIGENS: [number, number][] = [
  [-50, 300],
  [1290, -50],
  [1970, 780],
  [630, 1130],
];

// Arco aberto de cada risco, tabelado por comprimento
const arcos = ORIGENS.map(([x0, y0]) => {
  const dx = 960 - x0;
  const dy = 540 - y0;
  const cx = (x0 + 960) / 2 - dy * 0.42;
  const cy = (y0 + 540) / 2 + dx * 0.42;
  const pts: { x: number; y: number; l: number }[] = [];
  let l = 0;
  for (let i = 0; i <= 240; i++) {
    const t = i / 240;
    const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * 960;
    const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * 540;
    if (i) l += Math.hypot(x - pts[i - 1].x, y - pts[i - 1].y);
    pts.push({ x, y, l });
  }
  return pts;
});
const noArco = (pts: { x: number; y: number; l: number }[], l: number) => {
  const total = pts[pts.length - 1].l;
  if (l <= 0) {
    const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
    return {
      x: pts[0].x + ((pts[0].x - pts[1].x) / d) * -l,
      y: pts[0].y + ((pts[0].y - pts[1].y) / d) * -l,
    };
  }
  if (l >= total) return pts[pts.length - 1];
  let a = 0;
  let b = pts.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (pts[m].l < l) a = m;
    else b = m;
  }
  const t = (l - pts[a].l) / (pts[b].l - pts[a].l || 1);
  return { x: lerp(pts[a].x, pts[b].x, t), y: lerp(pts[a].y, pts[b].y, t) };
};

const Riscos: React.FC<{ f: number }> = ({ f }) => {
  if (f > 34) return null;
  const apaga = r(f, 24, 33, 1, 0, OUT);
  return (
    <svg
      width={1920}
      height={1080}
      style={{ position: "absolute", inset: 0, overflow: "visible" }}
    >
      <defs>
        <radialGradient id="ponta">
          <stop offset="0" stopColor="#fff6ec" />
          <stop offset="0.28" stopColor="#ffd9b8" />
          <stop offset="0.55" stopColor="rgba(255,138,76,0.55)" />
          <stop offset="1" stopColor="rgba(255,138,76,0)" />
        </radialGradient>
        <filter id="halo" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>
      {arcos.map((pts, i) => {
        const inicio = i * 0.8;
        const total = pts[pts.length - 1].l;
        const cabeca = total * r(f, inicio, 24, 0, 1, Easing.in(Easing.sin));
        const segs = [];
        const N = 26;
        for (let k = 0; k < N; k++) {
          const l0 = cabeca - (CAUDA * k) / N;
          const l1 = cabeca - (CAUDA * (k + 1)) / N;
          const a = noArco(pts, l0);
          const b = noArco(pts, l1);
          const t = k / N;
          segs.push(
            <line
              key={k}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={t < 0.12 ? "#ffd2ae" : VIVO}
              strokeWidth={lerp(9, 0.8, t)}
              strokeOpacity={Math.pow(1 - t, 1.5) * apaga}
              strokeLinecap="round"
            />,
          );
        }
        const c = noArco(pts, cabeca);
        const m = noArco(pts, cabeca - CAUDA * 0.35);
        const e = noArco(pts, cabeca - CAUDA * 0.75);
        return (
          <g key={i}>
            <path
              d={`M${c.x},${c.y} L${m.x},${m.y} L${e.x},${e.y}`}
              fill="none"
              stroke="#d97757"
              strokeWidth={26}
              strokeOpacity={0.3 * apaga}
              filter="url(#halo)"
            />
            {segs}
            {f < 26 ? (
              <circle cx={c.x} cy={c.y} r={34} fill="url(#ponta)" />
            ) : null}
          </g>
        );
      })}
    </svg>
  );
};

const Clarao: React.FC<{ f: number }> = ({ f }) => {
  if (f < 22 || f > 36) return null;
  const raio = r(f, 22, 36, 120, 520, OUT);
  const op = f < 25 ? r(f, 22, 25, 0, 1, OUT) : r(f, 25, 36, 1, 0, RETA);
  return (
    <div
      style={{
        position: "absolute",
        left: 960 - raio,
        top: 540 - raio,
        width: raio * 2,
        height: raio * 2,
        borderRadius: "50%",
        opacity: op,
        background:
          "radial-gradient(circle, rgba(255,250,242,1) 0%, rgba(255,214,178,0.9) 24%, rgba(255,138,76,0.5) 55%, rgba(217,119,87,0) 100%)",
      }}
    />
  );
};

const Lixeira: React.FC<{ f: number }> = ({ f }) => {
  if (f < 122 || f > 190) return null;
  const sobe = r(f, 122, 136, 420, 0, BACK);
  const desce = r(f, 178, 190, 0, 460, IN);
  const y = sobe + desce;
  // Tremida na queda: achata e volta
  const tq = r(f, 160, 170, 0, 1, RETA);
  const onda = f >= 160 ? Math.sin(tq * Math.PI * 2.5) * (1 - tq) : 0;
  const sx = 1 + 0.07 * onda;
  const sy = 1 - 0.09 * onda;
  const transf = `translateY(${y}px) scale(${sx},${sy})`;
  const lx = 1390;
  const ly = 778;
  const comum: React.CSSProperties = {
    position: "absolute",
    left: lx,
    top: ly,
    overflow: "visible",
    transform: transf,
    transformOrigin: "110px 262px",
  };

  // Ladrilho em arco, com fantasmas
  const posicao = (q: number) => {
    const t = r(q, 136, 160, 0, 1, Easing.bezier(0.3, 0.18, 0.72, 0.86));
    return {
      x: (1 - t) * (1 - t) * 640 + 2 * (1 - t) * t * 1060 + t * t * 1500,
      y: (1 - t) * (1 - t) * 1180 + 2 * (1 - t) * t * -220 + t * t * 880,
      rot: lerp(-20, 322, t),
      esc: lerp(1, 0.8, t),
    };
  };
  const ladrilho = (q: number, op: number, k: number) => {
    const p = posicao(q);
    return (
      <div
        key={k}
        style={{
          position: "absolute",
          left: p.x - 75,
          top: p.y - 75,
          width: 150,
          height: 150,
          boxSizing: "border-box",
          borderRadius: 28,
          background: "#1b1036",
          border: "4px solid #b9a2ff",
          color: "#c9b6ff",
          fontFamily: INTER,
          fontWeight: 600,
          fontSize: 78,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          opacity: op,
          transform: `rotate(${p.rot}deg) scale(${p.esc})`,
        }}
      >
        Ae
      </div>
    );
  };

  const traco = { stroke: CREME, strokeWidth: 4.5, strokeLinecap: "round" } as const;
  return (
    <>
      {/* Fundo */}
      <svg width={220} height={262} viewBox="0 0 220 262" style={comum}>
        <ellipse cx={110} cy={22} rx={106} ry={20} fill="#050405" {...traco} />
      </svg>
      {f >= 136 && f < 160 ? (
        <>
          {[6, 4, 2].map((d, i) =>
            f - d >= 136 ? ladrilho(f - d, [0.1, 0.17, 0.26][i], i) : null,
          )}
          {ladrilho(f, 1, 9)}
        </>
      ) : null}
      {/* Frente, preenchida no escuro do fundo */}
      <svg width={220} height={262} viewBox="0 0 220 262" style={comum}>
        <path
          d="M4,22 A106,20 0 0 0 216,22 L188,244 Q110,270 32,244 Z"
          fill={FUNDO}
          stroke={CREME}
          strokeWidth={4.5}
          strokeLinejoin="round"
        />
        {[-2, -1, 0, 1, 2].map((k) => (
          <line
            key={k}
            x1={110 + k * 34}
            y1={66 - Math.abs(k) * 4}
            x2={110 + k * 25}
            y2={228 + (2 - Math.abs(k)) * 4}
            {...traco}
            strokeWidth={3.5}
          />
        ))}
      </svg>
      {/* Tracinhos que saltam da boca */}
      {f >= 160 && f <= 170
        ? [-1, 0, 1].map((k) => {
            const t = r(f, 160, 170, 0, 1, OUT);
            const ang = (k * 32 - 90) * (Math.PI / 180);
            const d0 = 36 + 72 * t;
            const d1 = d0 + 30 * (1 - t) + 6;
            return (
              <svg
                key={k}
                width={1920}
                height={1080}
                style={{ position: "absolute", inset: 0, overflow: "visible" }}
              >
                <line
                  x1={1500 + Math.cos(ang) * d0}
                  y1={790 + y + Math.sin(ang) * d0}
                  x2={1500 + Math.cos(ang) * d1}
                  y2={790 + y + Math.sin(ang) * d1}
                  {...traco}
                  strokeOpacity={r(f, 164, 170, 1, 0, RETA)}
                />
              </svg>
            );
          })
        : null}
    </>
  );
};

const Mascara: React.FC<{
  f: number;
  a: number;
  b: number;
  children: React.ReactNode;
  altura: number;
  desloc?: number;
  style?: React.CSSProperties;
}> = ({ f, a, b, children, altura, desloc = 70, style }) => (
  <div style={{ overflow: "hidden", height: altura, ...style }}>
    <div
      style={{
        transform: `translateY(${r(f, a, b, desloc, 0, OUT)}px)`,
        opacity: r(f, a, a + 4, 0, 1, RETA),
        filter: blur(r(f, a, b, 12, 0, OUT)),
      }}
    >
      {children}
    </div>
  </div>
);

const LETRAS_POR_QUADRO = 22 / 30;

const Digitado: React.FC<{ f: number; escala: number }> = ({ f, escala }) => {
  if (f < 108) return null;
  const linhas: React.ReactNode[][] = [[]];
  let viu = 0;
  let ultima = 0;
  config.fraseDigitada.forEach((w, i) => {
    if (w.p === "\n") {
      if (f >= w.q) linhas.push([]);
      return;
    }
    const prefixo = linhas[linhas.length - 1].length ? " " : "";
    const n = Math.floor((f - w.q) * LETRAS_POR_QUADRO) + 1;
    if (f < w.q) return;
    const letras = Array.from(prefixo + w.p);
    letras.slice(0, n + (prefixo ? 1 : 0)).forEach((c, k) => {
      const nasc = w.q + (k - (prefixo ? 1 : 0)) / LETRAS_POR_QUADRO;
      ultima = Math.max(ultima, nasc);
      viu++;
      linhas[linhas.length - 1].push(
        <span key={`${i}-${k}`} style={nasce(f, nasc, CREME)}>
          {c}
        </span>,
      );
    });
  });
  const aceso = f <= ultima + 2 || Math.floor((f - ultima) / 12) % 2 === 1;
  // 41 px medidos na tela, mesmo depois da aproximação
  const u = 1 / 1.5;
  return (
    <div
      style={{
        position: "absolute",
        left: 38,
        top: 30,
        fontFamily: INTER,
        fontSize: 41 * u,
        lineHeight: `${56 * u}px`,
        whiteSpace: "pre",
        opacity: escala,
      }}
      data-letras={viu}
    >
      {linhas.map((l, i) => (
        <div key={i}>
          {l}
          {i === linhas.length - 1 ? (
            <span
              style={{
                display: "inline-block",
                width: 3 * u,
                height: 44 * u,
                marginLeft: 3 * u,
                verticalAlign: `${-9 * u}px`,
                background: LARANJA,
                opacity: aceso ? 1 : 0,
              }}
            />
          ) : null}
        </div>
      ))}
    </div>
  );
};

export const Parte1: React.FC = () => {
  const f = useCurrentFrame();
  if (f > 273) return null;

  // Câmera da caixa
  const cam = r(f, 98, 116, 0, 1, EASE);
  const escala = lerp(1, 1.5, cam);
  const camY = lerp(0, 370 - 613, cam);
  const camBlur = 6 * Math.sin(Math.PI * cam);

  // Símbolo e saudação
  const fonteS = `400 108px ${SERIF}`;
  const w = largura(config.saudacao, fonteS);
  const esq = 960 - (86 + 30 + w) / 2;
  const encolhe = r(f, 42, 57, 0, 1, EASE);
  const tam =
    f < 42 ? r(f, 24, 38, 0, 300, BACK) : lerp(300, 86, encolhe);
  const sx = lerp(960, esq + 43, encolhe);
  const sy = lerp(540, 392, encolhe);
  const rot = r(f, 24, 60, -70, 0, OUT);
  const apagaTopo = r(f, 98, 109, 1, 0, EASE);

  // Caixa
  const caixaY = r(f, 54, 72, 46, 0, OUT);
  const caixaOp = r(f, 54, 64, 0, 1, OUT);
  const saiT = r(f, 197, 205, 0, 1, IN);
  const afunda = 1 - 0.14 * Math.sin(Math.PI * r(f, 194, 200, 0, 1, RETA));

  // Título
  const cresce = r(f, 239, 300, 1, 1.035, Easing.inOut(Easing.sin));
  const tSai = r(f, 264, 273, 0, 1, IN);

  return (
    <>
      <Riscos f={f} />
      <Clarao f={f} />

      {/* Tudo o que a câmera aproxima */}
      {f < 205 ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            transformOrigin: "960px 613px",
            transform: `translateY(${camY}px) scale(${escala})`,
            filter: blur(camBlur),
          }}
        >
          {f >= 24 && apagaTopo > 0 ? (
            <div style={{ position: "absolute", inset: 0, opacity: apagaTopo }}>
              <Simbolo x={sx} y={sy} size={Math.max(0.01, tam)} rot={rot} />
              {f >= 51 ? (
                <Mascara
                  f={f}
                  a={51}
                  b={62}
                  altura={150}
                  style={{
                    position: "absolute",
                    left: esq + 86 + 30,
                    top: 392 - 75,
                    width: w + 20,
                  }}
                >
                  <div
                    style={{
                      fontFamily: SERIF,
                      fontWeight: 400,
                      fontSize: 108,
                      lineHeight: "150px",
                      color: CREME,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {config.saudacao}
                  </div>
                </Mascara>
              ) : null}
            </div>
          ) : null}

          {f >= 54 ? (
            <div
              style={{
                position: "absolute",
                left: 400,
                top: 500,
                opacity: caixaOp * (1 - saiT),
                transform: `translateY(${caixaY - (260 / 1.5) * saiT}px)`,
                filter: blur(22 * saiT),
              }}
            >
              <CaixaPergunta
                apagado={r(f, 104, 108, 1, 0, RETA)}
                afunda={afunda}
              >
                <Digitado f={f} escala={1} />
              </CaixaPergunta>
            </div>
          ) : null}
        </div>
      ) : null}

      <Lixeira f={f} />

      {/* Título */}
      {f >= 205 ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: 1 - tSai,
            transform: `translateY(${-170 * tSai}px) scale(${cresce})`,
            transformOrigin: "960px 540px",
            filter: blur(14 * tSai),
          }}
        >
          <Mascara
            f={f}
            a={205}
            b={216}
            altura={140}
            desloc={110}
            style={{ position: "absolute", left: 0, right: 0, top: 300 }}
          >
            <div
              style={{
                fontFamily: SERIF,
                fontWeight: 400,
                fontSize: 100,
                lineHeight: "140px",
                color: CREME,
                textAlign: "center",
              }}
            >
              {config.tituloLinha1}
            </div>
          </Mascara>
          {f >= 237 ? (
            <Mascara
              f={f}
              a={237}
              b={248}
              altura={350}
              desloc={200}
              style={{ position: "absolute", left: 0, right: 0, top: 425 }}
            >
              <div
                style={{
                  fontFamily: SERIF,
                  fontWeight: 600,
                  fontSize: 270,
                  lineHeight: "340px",
                  letterSpacing: "-0.025em",
                  color: LARANJA,
                  textAlign: "center",
                }}
              >
                {config.tituloLinha2}
              </div>
            </Mascara>
          ) : null}
        </div>
      ) : null}
    </>
  );
};
