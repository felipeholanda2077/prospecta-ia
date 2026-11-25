import { loadFont as loadUnbounded } from "@remotion/google-fonts/Unbounded";
import React, { useLayoutEffect, useRef } from "react";
import { config } from "./config";
import {
  CAIXA,
  BORDA,
  CINZA,
  CREME,
  FUNDO,
  INTER,
  LARANJA,
  gradienteBrilho,
  pintarCodigo,
  tri,
} from "./lib";

const COMPR = [1, 0.88, 0.95, 0.84, 0.99, 0.9, 0.96, 0.86, 1, 0.89, 0.94, 0.85];
const ESPES = [6.4, 5.6, 6.2, 5.4, 6.6, 5.8, 6.2, 5.4, 6.6, 5.6, 6, 5.4];
const DESVIO = [2, -3, 1.5, -2.5, 3.5, -1, 2.5, -3.5, 1, -2, 3, -1.5];

// Símbolo centrado em (x, y)
export const Simbolo: React.FC<{
  x?: number;
  y?: number;
  size: number;
  rot?: number;
  cor?: string;
  style?: React.CSSProperties;
}> = ({ x = 0, y = 0, size, rot = 0, cor = LARANJA, style }) => (
  <svg
    viewBox="0 0 200 200"
    width={size}
    height={size}
    style={{
      position: "absolute",
      left: x - size / 2,
      top: y - size / 2,
      transform: `rotate(${rot}deg)`,
      overflow: "visible",
      ...style,
    }}
  >
    {COMPR.map((c, i) => {
      const a = ((i * 30 + DESVIO[i] - 90) * Math.PI) / 180;
      return (
        <line
          key={i}
          x1={100}
          y1={100}
          x2={100 + Math.cos(a) * 94 * c}
          y2={100 + Math.sin(a) * 94 * c}
          stroke={cor}
          strokeWidth={ESPES[i]}
          strokeLinecap="round"
        />
      );
    })}
  </svg>
);

export const BotaoEnviar: React.FC<{
  size: number;
  style?: React.CSSProperties;
}> = ({ size, style }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: size * 0.27,
      background: LARANJA,
      ...style,
    }}
  >
    <svg viewBox="0 0 100 100" width={size} height={size}>
      <path
        d="M50 76V26M28 47l22-22 22 22"
        fill="none"
        stroke={CREME}
        strokeWidth={11}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </div>
);

const SETA = "M3,2 L3,21.5 L7.9,17.2 L11.2,24.6 L14.2,23.3 L10.9,16 L17.5,16 Z";

// Seta do Mac com a ponta (3,2) em (x, y)
export const SetaMac: React.FC<{
  x: number;
  y: number;
  altura: number;
  escala?: number;
  opacidade?: number;
  clara?: boolean;
}> = ({ x, y, altura, escala = 1, opacidade = 1, clara = false }) => {
  const s = altura / 30;
  return (
    <svg
      viewBox="0 0 24 30"
      width={24 * s}
      height={30 * s}
      style={{
        position: "absolute",
        left: x - 3 * s,
        top: y - 2 * s,
        opacity: opacidade,
        overflow: "visible",
        transformOrigin: `${3 * s}px ${2 * s}px`,
        transform: `scale(${escala})`,
        filter: "drop-shadow(0 3px 5px rgba(0,0,0,0.35))",
      }}
    >
      <path
        d={SETA}
        fill={clara ? "#fff" : "#000"}
        stroke={clara ? "#1a1a1a" : "#fff"}
        strokeWidth={clara ? 2.4 : 4}
        strokeLinejoin="round"
        paintOrder="stroke"
      />
    </svg>
  );
};

export const Check: React.FC<{ size: number; style?: React.CSSProperties }> = ({
  size,
  style,
}) => (
  <svg viewBox="0 0 100 100" width={size} height={size} style={style}>
    <circle cx={50} cy={50} r={50} fill={LARANJA} />
    <path
      d="M28 52l15 15 30-33"
      fill="none"
      stroke="#fff"
      strokeWidth={11}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ICONES: Record<string, React.ReactNode> = {
  coracao: (
    <path d="M12 20.6C9 18.6 2.6 14.4 2.6 9.1 2.6 6.1 4.9 4 7.5 4c1.9 0 3.5 1 4.5 2.8C13 5 14.6 4 16.5 4c2.6 0 4.9 2.1 4.9 5.1 0 5.3-6.4 9.5-9.4 11.5Z" />
  ),
  balao: <path d="M20.6 17.3A9.3 9.3 0 1 0 17 20.8l4.4 1Z" />,
  republicar: (
    <path d="M4 11V9.2A3.2 3.2 0 0 1 7.2 6H20M17 3l3 3-3 3M20 13v1.8a3.2 3.2 0 0 1-3.2 3.2H4M7 21l-3-3 3-3" />
  ),
  aviao: <path d="M21.5 3 2.5 9.6l7.7 3.7L14 21.4ZM10.2 13.3 21.5 3" />,
  marcador: <path d="M19 21l-7-5.6L5 21V3h14Z" />,
  foto: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="4.5" />
      <circle cx="8.6" cy="8.8" r="1.7" />
      <path d="M3.4 17.5l5-4.6 3.4 3 4-4.4 5.2 5.4" />
    </>
  ),
  gif: (
    <>
      <rect x="2.5" y="4.5" width="19" height="15" rx="4" />
      <text
        x="12"
        y="15.2"
        textAnchor="middle"
        fontFamily={INTER}
        fontSize="7.6"
        fontWeight={700}
        fill="currentColor"
        stroke="none"
      >
        GIF
      </text>
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11.5a7 7 0 0 0 14 0M12 18.5V21" />
    </>
  ),
  voz: <path d="M4 10v4M8.5 7v10M13 4v16M17.5 7.5v9M21 10.5v3" />,
  olho: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  voltar: <path d="M6 5v14M19 5.5 9 12l10 6.5Z" />,
  tocar: <path d="M7 4.5 19.5 12 7 19.5Z" />,
  avancar: <path d="M18 5v14M5 5.5 15 12 5 18.5Z" />,
};

export const Icone: React.FC<{
  nome: string;
  size: number;
  cor?: string;
  traco?: number;
  cheio?: boolean;
  style?: React.CSSProperties;
}> = ({ nome, size, cor = "#000", traco = 1.8, cheio, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill={cheio ? cor : "none"}
    stroke={cor}
    strokeWidth={traco}
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ color: cor, flex: "none", ...style }}
  >
    {ICONES[nome]}
  </svg>
);

export const ESTRELA =
  "M0,-64 C5,-23 18,-6 54,0 C18,6 6,30 0,90 C-6,30 -18,6 -54,0 C-18,-6 -5,-23 0,-64Z";

export const Avatar: React.FC<{
  size: number;
  style?: React.CSSProperties;
}> = ({ size, style }) => (
  <svg
    viewBox="-110 -97 220 220"
    width={size}
    height={size}
    style={{ flex: "none", ...style }}
  >
    <circle cx={0} cy={13} r={110} fill="#000" />
    <path d={ESTRELA} fill="#fff" />
  </svg>
);

export const Pessoa: React.FC<{
  size: number;
  style?: React.CSSProperties;
}> = ({ size, style }) => (
  <svg
    viewBox="0 0 100 100"
    width={size}
    height={size}
    style={{ flex: "none", ...style }}
  >
    <defs>
      <clipPath id="pessoa">
        <circle cx={50} cy={50} r={50} />
      </clipPath>
    </defs>
    <circle cx={50} cy={50} r={50} fill="#dbdbdb" />
    <g clipPath="url(#pessoa)" fill="#fff">
      <circle cx={50} cy={38} r={18} />
      <ellipse cx={50} cy={92} rx={34} ry={30} />
    </g>
  </svg>
);

// Contornos do nome: copiados sem mudar nenhum número
const CONTORNOS: Record<string, string> = {
  S: "M40.5,-243L135.5,-243Q142.5,-190 177.5,-150Q212.5,-110 270.25,-88.25Q328,-66.5 403,-66.5Q515.5,-66.5 582,-105Q648.5,-143.5 648.5,-210Q648.5,-261 607.25,-288Q566,-315 462.5,-327L318,-344.5Q180.5,-361 120.5,-410.25Q60.5,-459.5 60.5,-543.5Q60.5,-611 100.75,-660.25Q141,-709.5 213.5,-736.25Q286,-763 382.5,-763Q480,-763 555.25,-733.5Q630.5,-704 675,-651.25Q719.5,-598.5 723.5,-528L628.5,-528Q623,-575.5 590.75,-610Q558.5,-644.5 505,-664Q451.5,-683.5 380.5,-683.5Q277.5,-683.5 216,-647Q154.5,-610.5 154.5,-546Q154.5,-496 195,-469.25Q235.5,-442.5 332.5,-430.5L475,-412Q573.5,-399.5 632.25,-376.75Q691,-354 716.75,-315.5Q742.5,-277 742.5,-218Q742.5,-147 700,-95Q657.5,-43 580.75,-15Q504,13 401.5,13Q298.5,13 218.75,-19.25Q139,-51.5 92,-109.25Q45,-167 40.5,-243Z",
  U: "M174.5,-315Q174.5,-241 205.25,-186.25Q236,-131.5 292.75,-101.75Q349.5,-72 426.5,-72Q504.5,-72 560.75,-101.75Q617,-131.5 647.75,-186.25Q678.5,-241 678.5,-315L678.5,-750L772.5,-750L772.5,-312.5Q772.5,-215.5 728.75,-142.25Q685,-69 607.5,-28Q530,13 426.5,13Q324,13 246,-28Q168,-69 124.25,-142.25Q80.5,-215.5 80.5,-312.5L80.5,-750L174.5,-750Z",
  P: "M475,-750Q553.5,-750 611.5,-721.75Q669.5,-693.5 701.75,-643Q734,-592.5 734,-526.5Q734,-460.5 701.75,-410Q669.5,-359.5 611.5,-331.25Q553.5,-303 475,-303L132.5,-303L132.5,-385L473,-385Q549,-385 593.5,-423.25Q638,-461.5 638,-526.5Q638,-591.5 593.5,-629.75Q549,-668 473,-668L142.5,-668L184.5,-713.5L184.5,0L90.5,0L90.5,-750Z",
  E: "M90.5,-750L691,-750L691,-668L184.5,-668L184.5,-415L669,-415L669,-335L184.5,-335L184.5,-82L696,-82L696,0L90.5,0Z",
  R: "M156,-396L477.5,-396Q552,-396 596.25,-432.75Q640.5,-469.5 640.5,-532Q640.5,-595 596.25,-631.5Q552,-668 477.5,-668L142.5,-668L184.5,-717.5L184.5,0L90.5,0L90.5,-750L481,-750Q557,-750 614,-722.5Q671,-695 703.25,-646Q735.5,-597 735.5,-532Q735.5,-468 703.25,-419Q671,-370 614,-342.5Q557,-315 481,-315L156,-315ZM322,-351L437.5,-351L751,0L634,0Z",
  N: "M783,-47L736.5,-44L736.5,-750L827.5,-750L827.5,0L707,0L135.5,-706L181.5,-709L181.5,0L90.5,0L90.5,-750L213,-750Z",
  O: "M469.5,13Q344.5,13 249.27,-36Q154.03,-85 101.02,-172.5Q48,-260 48,-375.25Q48,-490.5 101.02,-577.84Q154.03,-665.17 249.27,-714.09Q344.5,-763 469.75,-763Q595,-763 690.07,-714.09Q785.14,-665.17 838.07,-577.84Q891,-490.5 891,-375.25Q891,-260 838.07,-172.5Q785.14,-85 690.05,-36Q594.97,13 469.5,13ZM469.5,-72Q569,-72 642,-109.25Q715,-146.5 755,-214.75Q795,-283 795,-375.25Q795,-467.5 755,-535.5Q715,-603.5 642,-640.75Q569,-678 469.5,-678Q370.62,-678 297.56,-640.75Q224.5,-603.5 184.25,-535.51Q144,-467.52 144,-375Q144,-283 184.25,-214.75Q224.5,-146.5 297.56,-109.25Q370.62,-72 469.5,-72Z",
  V: "M456.5,-37L408,-37L748.5,-750L850.5,-750L482,0L379.5,0L11,-750L113,-750Z",
  A: "M167.5,-186L167.5,-265.5L695.5,-265.5L695.5,-186ZM490.5,-750L860,0L758,0L410.5,-718L460.5,-718L112.5,0L10.5,0L380,-750Z",
  T: "M336.5,-704.5L430.5,-704.5L430.5,0L336.5,0ZM14.5,-750L752.5,-750L752.5,-667L14.5,-667Z",
  D: "M411.5,-750Q537,-750 631.75,-702.75Q726.5,-655.5 779.5,-571Q832.5,-486.5 832.5,-375Q832.5,-263.5 779.5,-179Q726.5,-94.5 631.75,-47.25Q537,0 411.5,0L90.5,0L90.5,-750ZM184.5,-25L125,-82.5L416,-82.5Q511.5,-82.5 583.75,-119.5Q656,-156.5 696.25,-222.5Q736.5,-288.5 736.5,-375Q736.5,-462.5 696.25,-528Q656,-593.5 583.75,-630.5Q511.5,-667.5 416,-667.5L125,-667.5L184.5,-725Z",
  I: "M90.5,-750L184.5,-750L184.5,0L90.5,0Z",
};
const POSICOES: [string, number][] = [
  ["S", 0],
  ["U", 885.5],
  ["P", 1838.5],
  ["E", 2698.5],
  ["R", 3549.5],
  ["N", 4437.5],
  ["O", 5455.5],
  ["V", 6456],
  ["A", 7297],
  ["S", 8602.5],
  ["T", 9453.5],
  ["U", 10320.5],
  ["D", 11273.5],
  ["I", 12254],
  ["O", 12629],
];
const NOME_ORIGINAL = "SUPERNOVA STUDIO";
const unbounded =
  config.nomeFinal === NOME_ORIGINAL
    ? null
    : loadUnbounded("normal", { weights: ["300"], subsets: ["latin", "latin-ext"] });

export const NomeFinal: React.FC<{ largura: number }> = ({ largura }) => {
  const altura = (largura * 750) / 13479.5;
  if (unbounded) {
    return (
      <div
        style={{
          fontFamily: unbounded.fontFamily,
          fontWeight: 300,
          fontSize: altura / 0.75,
          lineHeight: `${altura}px`,
          color: CREME,
          whiteSpace: "nowrap",
          textAlign: "center",
          width: largura,
        }}
      >
        {config.nomeFinal.toUpperCase()}
      </div>
    );
  }
  return (
    <svg
      viewBox="40.5 -750 13479.5 750"
      width={largura}
      height={altura}
      style={{ overflow: "visible", display: "block" }}
    >
      {POSICOES.map(([l, x], i) => (
        <path
          key={i}
          d={CONTORNOS[l]}
          transform={`translate(${x},0)`}
          fill={CREME}
        />
      ))}
    </svg>
  );
};

// Fundo do vídeo inteiro
const PICOS = [
  { q: 246, lado: 26, peso: 1 },
  { q: 520, lado: 22, peso: 0.7 },
  { q: 692, lado: 24, peso: 1 },
  { q: 858, lado: 22, peso: 0.8 },
];
export const Brilho: React.FC<{ f: number }> = ({ f }) => {
  let forca = 0.4 + 0.05 * Math.sin((2 * Math.PI * f) / 240);
  let alt = 500 + 40 * Math.sin((2 * Math.PI * f) / 330);
  for (const p of PICOS) {
    const t = tri(f, p.q, p.lado);
    forca += 0.2 * p.peso * p.peso * t;
    alt += 110 * p.peso * t;
  }
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: `${gradienteBrilho(960, 1200, 1560, alt + 120, forca)}, ${FUNDO}`,
      }}
    />
  );
};

// Grão de filme: só escurece, troca a cada 2 quadros
const semente = (n: number) => () => {
  n |= 0;
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), 1 | n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
let tiras: HTMLCanvasElement[] | null = null;
const fazerTiras = () => {
  if (tiras) return tiras;
  tiras = [0, 1, 2, 3].map((k) => {
    const c = document.createElement("canvas");
    c.width = c.height = 384;
    const x = c.getContext("2d")!;
    const img = x.createImageData(384, 384);
    const rnd = semente(1000 + k);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = rnd();
      img.data[i + 3] = v * v * 30;
    }
    x.putImageData(img, 0, 0);
    return c;
  });
  return tiras;
};
export const Grao: React.FC<{ f: number }> = ({ f }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const n = Math.floor(f / 2);
  useLayoutEffect(() => {
    const x = ref.current?.getContext("2d");
    if (!x) return;
    const rnd = semente(n * 7 + 3);
    const tira = fazerTiras()[n % 4];
    x.clearRect(0, 0, 1920, 1080);
    const dx = Math.floor(rnd() * 384);
    const dy = Math.floor(rnd() * 384);
    for (let a = -dx; a < 1920; a += 384) {
      for (let b = -dy; b < 1080; b += 384) x.drawImage(tira, a, b);
    }
  }, [n]);
  return (
    <canvas
      ref={ref}
      width={1920}
      height={1080}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    />
  );
};

// Caixa de pergunta escura (1120 por 226), usada na abertura e na prévia do Remotion
export const CaixaPergunta: React.FC<{
  apagado?: number;
  afunda?: number;
  children?: React.ReactNode;
}> = ({ apagado = 1, afunda = 1, children }) => (
  <div
    style={{
      width: 1120,
      height: 226,
      borderRadius: 34,
      background: CAIXA,
      border: `1.5px solid ${BORDA}`,
      boxShadow: "0 18px 50px rgba(0,0,0,0.35)",
      position: "relative",
      boxSizing: "border-box",
    }}
  >
    <div
      style={{
        position: "absolute",
        left: 38,
        top: 30,
        fontFamily: INTER,
        fontSize: 41,
        color: "rgba(207,199,192,0.5)",
        opacity: apagado,
      }}
    >
      {config.textoApagado}
    </div>
    <svg
      width={36}
      height={36}
      viewBox="0 0 36 36"
      style={{ position: "absolute", left: 36, bottom: 26 }}
    >
      <path
        d="M18 5v26M5 18h26"
        stroke={CINZA}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
    </svg>
    <div
      style={{
        position: "absolute",
        right: 20 + 54 + 22,
        bottom: 32,
        fontFamily: INTER,
        fontSize: 24,
        color: CINZA,
      }}
    >
      {config.modeloEscuro}
    </div>
    <BotaoEnviar
      size={54}
      style={{
        position: "absolute",
        right: 20,
        bottom: 20,
        transform: `scale(${afunda})`,
      }}
    />
    {children}
  </div>
);

// Linha de código pintada, revelada até n letras
export const LinhaPintada: React.FC<{
  texto: string;
  n?: number;
}> = ({ texto, n = 9999 }) => {
  let resto = n;
  return (
    <>
      {pintarCodigo(texto).map((p, i) => {
        const t = p.t.slice(0, Math.max(0, resto));
        resto -= p.t.length;
        return (
          <span key={i} style={{ color: p.c }}>
            {t}
          </span>
        );
      })}
    </>
  );
};
