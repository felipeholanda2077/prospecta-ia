import React from "react";
import { useCurrentFrame } from "remotion";
import { config } from "../config";
import {
  APAGADO,
  BACK,
  BACK2,
  BALAO,
  BLOCO,
  CLARO,
  CODIGO,
  CREME,
  EASE,
  IN,
  INTER,
  LARANJA,
  MONO,
  OUT,
  RETA,
  SERIF,
  TINTA,
  blur,
  gradienteBrilho,
  largura,
  lerp,
  mix,
  nasce,
  r,
  tri,
} from "../lib";
import {
  BotaoEnviar,
  Check,
  Icone,
  SetaMac,
  Simbolo,
} from "../pecas";

// ---------- Código que o Claude escreve ----------
const CODIGO_LINHAS: [number, string][] = [
  [0, 'import { Easing, interpolate, useCurrentFrame } from "remotion";'],
  [0, ""],
  [0, "type Props = { text: string; delay: number };"],
  [0, ""],
  [0, "export const Title: React.FC<Props> = ({ text, delay }) => {"],
  [1, "const frame = useCurrentFrame() - delay;"],
  [1, "const opacity = interpolate(frame, [0, 18], [0, 1], {"],
  [2, 'extrapolateLeft: "clamp",'],
  [2, 'extrapolateRight: "clamp",'],
  [1, "});"],
  [1, "const rise = interpolate(frame, [0, 24], [40, 0], {"],
  [2, "easing: Easing.out(Easing.cubic),"],
  [2, 'extrapolateLeft: "clamp",'],
  [2, 'extrapolateRight: "clamp",'],
  [1, "});"],
  [1, "const blur = Math.max(0, 12 - frame);"],
  [0, ""],
  [1, "return ("],
  [2, "<h1 style={{ opacity, top: rise, filter: `blur(${blur}px)` }}>"],
  [3, "{text}"],
  [2, "</h1>"],
  [1, ");"],
  [0, "};"],
];
const INI = 1116;
const FIM = 1180;
const unidades = (() => {
  let u = 0;
  const lista = CODIGO_LINHAS.map(([, t]) => {
    const ini = u;
    u += t.length + 5;
    return ini;
  });
  return { lista, total: u };
})();
const quadroDe = (linha: number, letra: number) =>
  INI + ((unidades.lista[linha] + letra) / unidades.total) * (FIM - INI);
const linhaAtual = (f: number) => {
  let l = 0;
  for (let i = 0; i < CODIGO_LINHAS.length; i++) {
    if (f >= quadroDe(i, 0)) l = i;
  }
  return l;
};
const Y_BLOCO = 392;
const yLinha = (i: number) => Y_BLOCO + 70 + i * 40;
const linhaDaVez = (f: number) => {
  const q = Math.round(f);
  let s = 0;
  for (let k = -10; k <= 10; k++) s += yLinha(linhaAtual(q + k)) - 50;
  return s / 21;
};

// ---------- Câmera ----------
type K = { f: number; x: number; y: number | "L"; z: number; l: number; c: number; mov?: boolean };
const CAM: K[] = [
  { f: 886, x: 960, y: 345, z: 1.34, l: 0, c: 0 },
  { f: 918, x: 960, y: 343, z: 1.27, l: 0, c: 0 },
  { f: 930, x: 960, y: 505, z: 1, l: 0, c: 0, mov: true },
  { f: 969, x: 960, y: 500, z: 1.04, l: 0, c: 0 },
  { f: 981, x: 960, y: 650, z: 1.2, l: 0, c: 0, mov: true },
  { f: 1068, x: 960, y: 656, z: 1.245, l: 0, c: 0 },
  { f: 1082, x: 980, y: 262, z: 1.3, l: -4, c: 1.5, mov: true },
  { f: 1094, x: 970, y: 266, z: 1.32, l: -2, c: 0 },
  { f: 1106, x: 770, y: 328, z: 1.7, l: 3, c: 0, mov: true },
  { f: 1112, x: 772, y: 330, z: 1.72, l: 3, c: 0 },
  { f: 1124, x: 810, y: "L", z: 1.52, l: 8, c: 2, mov: true },
  { f: 1140, x: 805, y: "L", z: 1.55, l: 4, c: 1 },
  { f: 1160, x: 800, y: "L", z: 1.58, l: 0, c: 0 },
  { f: 1180, x: 800, y: "L", z: 1.6, l: -3, c: 0 },
  { f: 1196, x: 760, y: 1508, z: 1.66, l: 0, c: 0, mov: true },
  { f: 1206, x: 655, y: 1766, z: 1.5, l: -3, c: 2, mov: true },
  { f: 1244, x: 649, y: 1775, z: 1.57, l: -1, c: 0.5 },
  { f: 1266, x: 1010, y: 1798, z: 1.23, l: 4, c: 1, mov: true },
  { f: 1318, x: 1012, y: 1800, z: 1.25, l: 0.5, c: 0.5 },
  { f: 1366, x: 1009, y: 1800, z: 1.25, l: -3, c: 0 },
  { f: 1452, x: 1012, y: 1802, z: 1.25, l: 2, c: 0 },
  { f: 1466, x: 1330, y: 1804, z: 1.38, l: -3, c: 1, mov: true },
  { f: 1507, x: 1330, y: 1806, z: 1.41, l: 0, c: 0 },
];
const yK = (k: K) => (k.y === "L" ? linhaDaVez(k.f) : k.y);
const camara = (f: number) => {
  if (f <= CAM[0].f) return { x: 960, y: 345, z: 1.34, l: 0, c: 0, mov: false };
  for (let i = 0; i < CAM.length - 1; i++) {
    const a = CAM[i];
    const b = CAM[i + 1];
    if (f < b.f) {
      const t = (f - a.f) / (b.f - a.f);
      const e = b.mov ? EASE(t) : t;
      return {
        x: lerp(a.x, b.x, e),
        y:
          a.y === "L" && b.y === "L"
            ? linhaDaVez(f)
            : lerp(yK(a), yK(b), e),
        z: lerp(a.z, b.z, e),
        l: lerp(a.l, b.l, e),
        c: lerp(a.c, b.c, e),
        mov: !!b.mov,
      };
    }
  }
  const u = CAM[CAM.length - 1];
  return { x: u.x, y: yK(u), z: u.z, l: u.l, c: u.c, mov: false };
};

// ---------- Símbolo do canto e frases, fixos na tela ----------
export const FRASES: {
  sai: number;
  volta: number;
  linhas: string[];
  tam: number;
}[] = [
  { sai: 909, volta: 956, linhas: [config.frases.abra], tam: 76 },
  { sai: 967, volta: 998, linhas: [config.frases.cole], tam: 76 },
  { sai: 1010, volta: 1066, linhas: [config.frases.envio], tam: 76 },
  { sai: 1079, volta: 1106, linhas: [config.frases.resto], tam: 76 },
  { sai: 1258, volta: 1308, linhas: config.frases.semEscrever, tam: 70 },
  { sai: 1319, volta: 1366, linhas: config.frases.querMudar, tam: 70 },
  { sai: 1457, volta: 1486, linhas: [config.frases.faz], tam: 76 },
];

export const pulsoCanto = (f: number, marcas: number[]) => {
  let p = 0;
  for (const m of marcas) p = Math.max(p, tri(f, m + 5, 5));
  return 1 + 0.2 * p;
};

export const Frase: React.FC<{
  f: number;
  sai: number;
  volta: number;
  x: number;
  y: number;
  tam: number;
  cor: string;
  children: (estilo: React.CSSProperties) => React.ReactNode;
}> = ({ f, sai, volta, x, y, tam, cor, children }) => {
  if (f < sai || f > volta + 10) return null;
  const p = r(f, sai, sai + 12, 0, 1, BACK);
  const q = r(f, volta, volta + 10, 0, 1, IN);
  const claro = r(f, sai, sai + 12, 0, 1, OUT);
  const balanco = Math.sin((f - sai) / 13) * 5 * r(f, sai + 12, sai + 24, 0, 1, RETA);
  return (
    <div
      style={{
        position: "absolute",
        left: x + 64,
        top: y,
        fontFamily: SERIF,
        fontSize: tam,
        lineHeight: `${tam * 1.14}px`,
        whiteSpace: "pre",
        transformOrigin: "0 50%",
        opacity: claro * (1 - q),
        transform: `translate(${(1 - p) * -90 - q * 70 + balanco}px, -50%) scale(${(0.3 + 0.7 * p) * (1 - 0.7 * q)})`,
        filter: blur(14 * (1 - claro) + 14 * q),
      }}
    >
      {children(nasce(f, sai, cor))}
    </div>
  );
};

// ---------- Vídeo de exemplo dentro do painel ----------
const fase = (f: number) => {
  if (f < 1396) return f - 1258;
  let t = 0;
  for (let q = 1396; q < f; q++) {
    t += q < 1449 ? 1 : lerp(1, 0.28, Math.min(1, (q - 1449) / 4));
  }
  return t;
};

const ExemploVideo: React.FC<{ f: number; w: number }> = ({ f, w }) => {
  const h = (w * 430) / 764;
  const k = w / 764;
  const cor = r(f, 1419, 1428, 0, 1, RETA);
  const brilhoRgb = [
    lerp(194, 58, cor),
    lerp(86, 96, cor),
    lerp(47, 235, cor),
  ]
    .map(Math.round)
    .join(",");
  const destaque = `rgb(${[lerp(217, 125, cor), lerp(119, 155, cor), lerp(87, 255, cor)].map(Math.round).join(",")})`;
  const tocando = r(f, 1258, 1268, 0, 1, OUT);
  const ciclo = fase(f) % 53;
  const entra = r(ciclo, 0, 13, 0, 1, OUT);
  const apaga = r(ciclo, 45, 53, 1, 0, RETA);
  const novo = f >= 1396;
  const estiloTitulo = novo ? nasce(f, 1396, CREME) : { color: CREME };
  return (
    <div
      style={{
        position: "relative",
        width: w,
        height: h,
        borderRadius: 12,
        overflow: "hidden",
        background: `${gradienteBrilho(w / 2, h + 24 * k, 700 * k, 300 * k, 0.75, brilhoRgb)}, #0b0a0c`,
      }}
    >
      {/* Miniatura parada */}
      <div style={{ position: "absolute", inset: 0, opacity: 1 - tocando }}>
        <Simbolo x={40} y={40} size={44} />
        <div
          style={{
            position: "absolute",
            left: w / 2 - 53,
            top: h / 2 - 53,
            width: 106,
            height: 106,
            borderRadius: 53,
            background: "rgba(20,18,20,0.62)",
            border: `2px solid ${CREME}`,
            boxSizing: "border-box",
          }}
        >
          <svg width={102} height={102} viewBox="0 0 102 102">
            <path d="M40 30l34 21-34 21Z" fill={CREME} stroke={CREME} strokeWidth={3} strokeLinejoin="round" />
          </svg>
        </div>
      </div>
      {/* Animação curta que se repete */}
      {tocando > 0 ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 764,
            height: 430,
            transform: `scale(${k})`,
            transformOrigin: "0 0",
            opacity: tocando,
          }}
        >
          <div style={{ position: "absolute", inset: 0, opacity: apaga }}>
            <Simbolo x={382} y={96} size={84} rot={ciclo * 2.4} cor={destaque} />
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 150,
                textAlign: "center",
                fontFamily: SERIF,
                fontWeight: 600,
                fontSize: 80,
                lineHeight: "100px",
                opacity: entra,
                transform: `translateY(${(1 - entra) * 34}px)`,
                ...estiloTitulo,
              }}
            >
              {novo ? config.tituloExemploDepois : config.tituloExemplo}
            </div>
            <div
              style={{
                position: "absolute",
                left: 242,
                top: 320,
                width: 280,
                height: 6,
                borderRadius: 3,
                background: "rgba(255,255,255,0.16)",
              }}
            >
              <div
                style={{
                  width: (ciclo / 53) * 280,
                  height: 6,
                  borderRadius: 3,
                  background: destaque,
                }}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

// ---------- Pedidos ----------
const PEDIDOS = [
  { digita: 1373, envia: 1390, muda: 1396, topo: 1588 },
  { digita: 1399, envia: 1413, muda: 1419, topo: 1694 },
  { digita: 1424, envia: 1443, muda: 1449, topo: 1800 },
];

// ---------- A parte ----------
export const Parte4: React.FC = () => {
  const f = useCurrentFrame();
  if (f < 886 || f > 1507) return null;

  const cam = camara(f);
  const cam2 = camara(f + 1);
  const vel =
    Math.hypot(cam2.x - cam.x, cam2.y - cam.y) * cam.z +
    Math.abs(cam2.z - cam.z) * 500 +
    (Math.abs(cam2.l - cam.l) + Math.abs(cam2.c - cam.c)) * 25;
  const borrao = cam.mov || cam2.mov ? Math.min(22, vel * 0.28) : 0;

  const sai = r(f, 1490, 1501, 0, 1, IN);

  // Fundo claro que abre do centro da tela
  const raio = r(f, 896, 907, 60, 1380, EASE);
  const fundoMascara =
    f >= 907
      ? undefined
      : `radial-gradient(circle at 960px 540px, #000 ${Math.max(0, raio - 90)}px, transparent ${raio}px)`;

  // Saudação da tela clara
  const fonteG = `400 104px ${SERIF}`;
  const larG = largura(config.saudacaoClara, fonteG);
  const esqG = 960 - (92 + 28 + larG) / 2;
  const encolhe = r(f, 906, 918, 0, 1, EASE);
  const tamS =
    f < 906 ? r(f, 889, 897, 70, 400, BACK) : lerp(400, 92, encolhe);
  const xS = lerp(960, esqG + 46, encolhe);
  const apagaG = r(f, 970, 980, 1, 0, EASE);
  const letrasG = Array.from(config.saudacaoClara);

  // Caixa de pergunta que vira balão
  const colado = r(f, 991, 1001, 0, 1, BACK);
  const morph = r(f, 1068, 1080, 0, 1, EASE);
  const dentro = r(f, 1068, 1073, 1, 0, RETA);
  const caixa = {
    x: lerp(210, 1070, morph),
    y: lerp(470, 150, morph),
    w: lerp(1500, 560, morph),
    h: lerp(lerp(230, 470, colado), 96, morph),
    raio: lerp(34, 28, morph),
  };
  const caixaEnt = r(f, 920, 941, 0, 1, OUT);
  const clicou = f >= 964;
  const contorno = clicou
    ? lerp(0.14, 0.34, r(f, 964, 968, 0, 1, RETA))
    : 0.14;
  const afundaEnviar =
    1 - 0.14 * Math.sin(Math.PI * r(f, 1063, 1071, 0, 1, RETA));
  const entEnviar = r(f, 991, 1001, 0, 1, BACK);

  // Seta do Mac
  const seta1 = {
    x: r(f, 946, 964, 1660, 490, EASE),
    y: r(f, 946, 964, 1040, 548, EASE),
    e: 1 - 0.12 * Math.sin(Math.PI * r(f, 964, 972, 0, 1, RETA)),
    o: r(f, 978, 984, 1, 0, RETA),
  };
  const seta2 = {
    x: r(f, 1042, 1062, 1390, 1632, EASE),
    y: r(f, 1042, 1062, 1110, 868, EASE),
    e: 1 - 0.12 * Math.sin(Math.PI * r(f, 1063, 1071, 0, 1, RETA)),
    o: r(f, 1071, 1077, 1, 0, RETA),
  };

  // Teclas
  const teclaOp = r(f, 978, 986, 0, 1, OUT) * r(f, 1000, 1008, 1, 0, RETA);
  const afundaTecla = Math.sin(Math.PI * r(f, 987, 997, 0, 1, RETA));

  // Código
  const linhaCod = linhaAtual(f);
  const altBloco = Math.min(1020, 70 + (linhaCod + 1 + 3) * 40);
  const blocoEnt = r(f, 1109, 1121, 0, 1, OUT);

  // Cartão do vídeo
  const painel = r(f, 1246, 1268, 0, 1, EASE);
  const cartaoEnt = r(f, 1194, 1204, 0, 1, OUT);
  const carX = lerp(290, 930, painel);
  const carW = lerp(700, 800, painel);
  const thumbW = carW - 36;
  const carH = 18 + (thumbW * 430) / 764 + 84;

  // Pedidos
  const pedidoAtual = PEDIDOS.findIndex((p) => f >= p.digita && f < p.envia);
  const pedidoAtualizando = PEDIDOS.findIndex((p) => f >= p.envia && f < p.muda);
  const ultimaMudanca = [...PEDIDOS].reverse().find((p) => f >= p.muda);
  const anelPainel = ultimaMudanca ? tri(f, ultimaMudanca.muda + 7, 7) : 0;
  const corPainel = f >= 1419 ? "125,155,255" : "217,119,87";
  const respostaEnt = r(f, 1304, 1325, 0, 1, OUT);
  const pedidosSaem = r(f, 1456, 1466, 1, 0, RETA);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: 1 - sai,
        transform: `scale(${1 + 0.25 * sai})`,
        filter: blur(14 * sai),
      }}
    >
      {/* Fundo claro, preso à tela */}
      {f >= 896 ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: CLARO,
            WebkitMaskImage: fundoMascara,
            maskImage: fundoMascara,
          }}
        />
      ) : null}

      {/* Página com a câmera */}
      <div style={{ position: "absolute", inset: 0, filter: blur(borrao), overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, perspective: 2600 }}>
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: 1920,
              height: 2200,
              transformOrigin: "0 0",
              transform: `translate(960px, 540px) rotateX(${cam.c}deg) rotateY(${cam.l}deg) translate(${-cam.x * cam.z}px, ${-cam.y * cam.z}px) scale(${cam.z})`,
            }}
          >
            {/* Símbolo e saudação */}
            {f >= 889 && apagaG > 0 ? (
              <div style={{ position: "absolute", inset: 0, opacity: apagaG }}>
                <Simbolo x={xS} y={345} size={tamS} />
                {f >= 909 ? (
                  <div
                    style={{
                      position: "absolute",
                      left: esqG + 92 + 28,
                      top: 345 - 70,
                      height: 140,
                      lineHeight: "140px",
                      fontFamily: SERIF,
                      fontSize: 104,
                      whiteSpace: "pre",
                      perspective: 900,
                    }}
                  >
                    <div
                      style={{
                        transformOrigin: "0 50%",
                        transform:
                          f < 928
                            ? `rotateY(${r(f, 909, 928, 56, 0, OUT)}deg)`
                            : undefined,
                      }}
                    >
                      {letrasG.map((c, i) => {
                        const n = 909 + (i / letrasG.length) * 16;
                        const ponta = f >= n ? r(f, n, n + 5, 5, 0, RETA) : 0;
                        return (
                          <span
                            key={i}
                            style={{
                              opacity: f >= n ? r(f, n, n + 2, 0.2, 1, RETA) : 0,
                              filter: blur(ponta),
                              display: "inline-block",
                              whiteSpace: "pre",
                              ...nasce(f, n, TINTA, 18),
                            }}
                          >
                            {c}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Caixa de pergunta / balão */}
            {f >= 920 && f < 1244 ? (
              <div
                style={{
                  position: "absolute",
                  left: caixa.x,
                  top: caixa.y,
                  width: caixa.w,
                  height: caixa.h,
                  borderRadius: caixa.raio,
                  background: mix("#ffffff", BALAO, morph),
                  boxShadow:
                    morph > 0
                      ? `0 0 0 2px rgba(11,11,11,${contorno * (1 - morph)})`
                      : `0 0 0 2px rgba(11,11,11,${contorno}), 0 14px 40px rgba(0,0,0,0.06)`,
                  opacity: caixaEnt,
                  transform: `translateY(${(1 - caixaEnt) * 190}px)`,
                  filter: blur(r(f, 920, 941, 16, 0, OUT)),
                  overflow: "hidden",
                }}
              >
                {dentro > 0 ? (
                  <div style={{ position: "absolute", left: 0, top: 0, width: 1500, height: 470, opacity: dentro }}>
                    {f < 991 ? (
                      <div
                        style={{
                          position: "absolute",
                          left: 56,
                          top: 36,
                          fontFamily: INTER,
                          fontSize: 46,
                          color: APAGADO,
                        }}
                      >
                        {config.textoApagado}
                      </div>
                    ) : null}
                    {clicou && f < 991 && Math.floor((f - 964) / 12) % 2 === 0 ? (
                      <div
                        style={{
                          position: "absolute",
                          left: 54,
                          top: 38,
                          width: 3,
                          height: 54,
                          background: TINTA,
                        }}
                      />
                    ) : null}
                    {f >= 991 ? (
                      <div
                        style={{
                          position: "absolute",
                          left: 56,
                          top: 36,
                          width: 1412,
                          height: 305,
                          overflow: "hidden",
                          WebkitMaskImage:
                            "linear-gradient(to bottom, #000 72%, transparent 100%)",
                          maskImage:
                            "linear-gradient(to bottom, #000 72%, transparent 100%)",
                        }}
                      >
                        <div
                          style={{
                            fontFamily: INTER,
                            fontSize: 43,
                            lineHeight: "61px",
                            WebkitMaskImage: `linear-gradient(to bottom, #000 ${r(f, 991, 1001, 0, 110, RETA) - 10}%, transparent ${r(f, 991, 1001, 0, 110, RETA)}%)`,
                            maskImage: `linear-gradient(to bottom, #000 ${r(f, 991, 1001, 0, 110, RETA) - 10}%, transparent ${r(f, 991, 1001, 0, 110, RETA)}%)`,
                            ...nasce(f, 991, TINTA, 26),
                          }}
                        >
                          {config.prompt}
                        </div>
                      </div>
                    ) : null}
                    <svg
                      width={44}
                      height={44}
                      viewBox="0 0 44 44"
                      style={{
                        position: "absolute",
                        left: 52,
                        top: lerp(230, 470, colado) - 76,
                      }}
                    >
                      <path d="M22 6v32M6 22h32" stroke={CODIGO} strokeWidth={2.6} strokeLinecap="round" />
                    </svg>
                    {f < 996 ? (
                      <div
                        style={{
                          position: "absolute",
                          right: 44,
                          top: lerp(230, 470, colado) - 82,
                          display: "flex",
                          gap: 24,
                          opacity: r(f, 991, 996, 1, 0, RETA),
                        }}
                      >
                        <Icone nome="mic" size={46} cor={CODIGO} traco={1.5} />
                        <Icone nome="voz" size={46} cor={CODIGO} traco={1.5} />
                      </div>
                    ) : null}
                    {f >= 991 ? (
                      <BotaoEnviar
                        size={76}
                        style={{
                          position: "absolute",
                          left: 1384,
                          top: 360,
                          transform: `scale(${entEnviar * afundaEnviar})`,
                        }}
                      />
                    ) : null}
                  </div>
                ) : null}
                {morph > 0.4 ? (
                  <div
                    style={{
                      position: "absolute",
                      left: 32,
                      right: 32,
                      top: 0,
                      lineHeight: "96px",
                      fontFamily: INTER,
                      fontSize: 34,
                      color: TINTA,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      opacity: r(f, 1073, 1080, 0, 1, RETA),
                    }}
                  >
                    {config.balaoEnviado}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Projeto e modelo */}
            {f >= 928 && f < 1074 ? (
              <div
                style={{
                  position: "absolute",
                  left: 214,
                  width: 1492,
                  top: 470 + lerp(230, 470, colado) + 22,
                  display: "flex",
                  justifyContent: "space-between",
                  fontFamily: INTER,
                  fontSize: 31,
                  color: "#52514e",
                  opacity: r(f, 928, 941, 0, 1, OUT) * dentro,
                  transform: `translateY(${r(f, 928, 941, 40, 0, OUT)}px)`,
                }}
              >
                <span>Projeto ⌄</span>
                <span>{config.modeloClaro}</span>
              </div>
            ) : null}

            {/* Anel do envio */}
            {f >= 1066 && f <= 1082 ? (
              <div
                style={{
                  position: "absolute",
                  left: 1632 - r(f, 1066, 1082, 48, 238, OUT),
                  top: 868 - r(f, 1066, 1082, 48, 238, OUT),
                  width: 2 * r(f, 1066, 1082, 48, 238, OUT),
                  height: 2 * r(f, 1066, 1082, 48, 238, OUT),
                  borderRadius: "50%",
                  border: `3px solid ${LARANJA}`,
                  boxSizing: "border-box",
                  opacity: r(f, 1066, 1082, 0.9, 0, RETA),
                }}
              />
            ) : null}

            {/* Seta do Mac */}
            {f >= 946 && f < 984 ? (
              <SetaMac x={seta1.x} y={seta1.y} altura={150} escala={seta1.e} opacidade={seta1.o} />
            ) : null}
            {f >= 1042 && f < 1077 ? (
              <SetaMac x={seta2.x} y={seta2.y} altura={150} escala={seta2.e} opacidade={seta2.o} />
            ) : null}

            {/* Linha de status */}
            {f >= 1090 && f < 1240 ? (
              <div
                style={{
                  position: "absolute",
                  left: 290,
                  top: 322 - 30,
                  height: 60,
                  opacity: r(f, 1090, 1098, 0, 1, OUT),
                  transform: `translateY(${r(f, 1090, 1098, 16, 0, OUT)}px)`,
                  display: "flex",
                  alignItems: "center",
                  gap: 18,
                }}
              >
                <div style={{ position: "relative", width: 46, height: 46 }}>
                  <Simbolo x={23} y={23} size={46} rot={Math.min(f, 1184) * 7} />
                </div>
                <span
                  style={{
                    fontFamily: SERIF,
                    fontSize: 40,
                    whiteSpace: "nowrap",
                    ...nasce(f, 1090, APOIO_COR),
                  }}
                >
                  {config.trabalhando}
                </span>
              </div>
            ) : null}

            {/* Bloco de código */}
            {f >= 1109 && f < 1232 ? (
              <div
                style={{
                  position: "absolute",
                  left: 290,
                  top: Y_BLOCO,
                  width: 1340,
                  height: altBloco,
                  borderRadius: 20,
                  background: BLOCO,
                  border: "1px solid rgba(11,11,11,0.08)",
                  boxSizing: "border-box",
                  overflow: "hidden",
                  opacity: blocoEnt * r(f, 1214, 1232, 1, 0, RETA),
                  transform: `translateY(${(1 - blocoEnt) * 90}px)`,
                  filter: blur(r(f, 1109, 1121, 14, 0, OUT)),
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    left: 34,
                    top: 20,
                    fontFamily: INTER,
                    fontSize: 22,
                    color: APAGADO,
                  }}
                >
                  {config.arquivoCodigo}
                </div>
                {CODIGO_LINHAS.map(([nivel, t], i) => {
                  if (f < quadroDe(i, 0) || !t) return null;
                  const pedacos = [];
                  for (let k = 0; k < t.length; k += 3) {
                    const q = quadroDe(i, k);
                    if (f < q) break;
                    pedacos.push(
                      <span
                        key={k}
                        style={nasce(f, q, CODIGO, 28, "#f0621f", 5)}
                      >
                        {t.slice(k, k + 3)}
                      </span>,
                    );
                  }
                  return (
                    <div
                      key={i}
                      style={{
                        position: "absolute",
                        left: 34 + nivel * 34,
                        top: 70 + i * 40,
                        height: 40,
                        lineHeight: "40px",
                        fontFamily: MONO,
                        fontSize: 24,
                        whiteSpace: "pre",
                        fontVariantLigatures: "none",
                      }}
                    >
                      {pedacos}
                    </div>
                  );
                })}
              </div>
            ) : null}

            {/* Linha da entrega */}
            {f >= 1186 ? (
              <div
                style={{
                  position: "absolute",
                  left: 290,
                  top: 1498 - 30,
                  height: 60,
                  display: "flex",
                  alignItems: "center",
                  gap: 18,
                  opacity: r(f, 1186, 1194, 0, 1, OUT) * r(f, 1246, 1256, 1, 0, RETA),
                  transform: `translateY(${r(f, 1186, 1194, 16, 0, OUT)}px)`,
                }}
              >
                <div style={{ position: "relative", width: 46, height: 46 }}>
                  <Simbolo x={23} y={23} size={46} />
                </div>
                <span
                  style={{
                    fontFamily: SERIF,
                    fontSize: 40,
                    whiteSpace: "nowrap",
                    ...nasce(f, 1186, APOIO_COR),
                  }}
                >
                  {config.entrega}
                </span>
              </div>
            ) : null}

            {/* Cartão do vídeo / painel */}
            {f >= 1194 ? (
              <div
                style={{
                  position: "absolute",
                  left: carX,
                  top: 1560,
                  width: carW,
                  height: carH,
                  boxSizing: "border-box",
                  padding: "18px 18px 0",
                  borderRadius: 26,
                  background: "#fff",
                  boxShadow: `0 0 0 ${anelPainel > 0 ? 5 * anelPainel : 2}px ${
                    anelPainel > 0
                      ? `rgba(${corPainel},${0.75 * anelPainel})`
                      : "rgba(11,11,11,0.1)"
                  }, 0 0 ${40 * anelPainel}px rgba(${corPainel},${0.3 * anelPainel}), 0 14px 40px rgba(0,0,0,0.07)`,
                  opacity: cartaoEnt,
                  transform: `translateY(${(1 - cartaoEnt) * 60}px)`,
                  filter: blur(r(f, 1194, 1204, 12, 0, OUT)),
                }}
              >
                <ExemploVideo f={f} w={thumbW} />
                <div
                  style={{
                    height: 84,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "0 6px",
                  }}
                >
                  <span style={{ fontFamily: INTER, fontSize: 34, color: TINTA }}>
                    {config.arquivoVideo}
                  </span>
                  {f >= 1203 ? (
                    <div style={{ display: "flex", alignItems: "center", gap: 14, position: "relative" }}>
                      {pedidoAtualizando >= 0 ? (
                        <div style={{ position: "relative", width: 46, height: 46 }}>
                          <Simbolo x={23} y={23} size={46} rot={f * 14} />
                        </div>
                      ) : (
                        <div style={{ position: "relative", width: 46, height: 46 }}>
                          <Check
                            size={46}
                            style={{
                              transform: `scale(${
                                r(f, 1203, 1213, 0, 1, BACK2) *
                                (1 + 0.28 * (ultimaMudanca ? tri(f, ultimaMudanca.muda + 5, 5) : 0))
                              })`,
                            }}
                          />
                          {f <= 1219 ? (
                            <div
                              style={{
                                position: "absolute",
                                left: 23 - r(f, 1203, 1219, 23, 80, OUT),
                                top: 23 - r(f, 1203, 1219, 23, 80, OUT),
                                width: 2 * r(f, 1203, 1219, 23, 80, OUT),
                                height: 2 * r(f, 1203, 1219, 23, 80, OUT),
                                borderRadius: "50%",
                                border: `3px solid ${LARANJA}`,
                                boxSizing: "border-box",
                                opacity: r(f, 1203, 1219, 0.9, 0, RETA),
                              }}
                            />
                          ) : null}
                        </div>
                      )}
                      <span
                        style={{
                          fontFamily: INTER,
                          fontWeight: 500,
                          fontSize: 32,
                          color: pedidoAtualizando >= 0 ? APOIO_COR : LARANJA,
                          opacity: r(f, 1203, 1211, 0, 1, OUT),
                          whiteSpace: "nowrap",
                        }}
                      >
                        {pedidoAtualizando >= 0
                          ? config.atualizando
                          : config.arquivoPronto}
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* Balões dos pedidos */}
            {f >= 1390 && pedidosSaem > 0
              ? PEDIDOS.map((p, i) => {
                  if (f < p.envia) return null;
                  const t = r(f, p.envia, p.envia + 9, 0, 1, OUT);
                  return (
                    <div
                      key={i}
                      style={{
                        position: "absolute",
                        left: 290,
                        width: 560,
                        top: lerp(1960, p.topo, t),
                        display: "flex",
                        justifyContent: "flex-end",
                        opacity: pedidosSaem,
                      }}
                    >
                      <div
                        style={{
                          height: 80,
                          lineHeight: "80px",
                          padding: "0 30px",
                          borderRadius: 26,
                          background: `rgba(240,239,236,${t})`,
                          fontFamily: INTER,
                          fontSize: lerp(46, 38, t),
                          color: TINTA,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {config.pedidos[i]}
                      </div>
                    </div>
                  );
                })
              : null}

            {/* Caixa de resposta */}
            {f >= 1304 && pedidosSaem > 0 ? (
              <div
                style={{
                  position: "absolute",
                  left: 290,
                  top: 1936,
                  width: 560,
                  height: 156,
                  borderRadius: 28,
                  background: "#fff",
                  boxShadow: `0 0 0 2px rgba(11,11,11,${f >= 1319 ? 0.34 : 0.14}), 0 12px 34px rgba(0,0,0,0.06)`,
                  opacity: respostaEnt * pedidosSaem,
                  transform: `translateY(${(1 - respostaEnt) * 130}px)`,
                  filter: blur(r(f, 1304, 1325, 12, 0, OUT)),
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    left: 28,
                    top: 18,
                    right: 90,
                    height: 58,
                    lineHeight: "58px",
                    fontFamily: INTER,
                    fontSize: pedidoAtual >= 0 ? 46 : 44,
                    whiteSpace: "pre",
                    color: APAGADO,
                  }}
                >
                  {pedidoAtual >= 0
                    ? Array.from(config.pedidos[pedidoAtual])
                        .slice(0, f - PEDIDOS[pedidoAtual].digita + 1)
                        .map((c, i) => (
                          <span
                            key={i}
                            style={nasce(f, PEDIDOS[pedidoAtual].digita + i, TINTA)}
                          >
                            {c}
                          </span>
                        ))
                    : config.responder}
                  {f >= 1319 && (pedidoAtual >= 0 || Math.floor(f / 12) % 2 === 0) ? (
                    <span
                      style={{
                        position: pedidoAtual >= 0 ? "relative" : "absolute",
                        display: "inline-block",
                        left: pedidoAtual >= 0 ? 2 : -3,
                        top: pedidoAtual >= 0 ? 7 : 6,
                        width: 3,
                        height: 46,
                        background: TINTA,
                      }}
                    />
                  ) : null}
                </div>
                <svg
                  width={36}
                  height={36}
                  viewBox="0 0 36 36"
                  style={{ position: "absolute", left: 28, bottom: 18 }}
                >
                  <path d="M18 5v26M5 18h26" stroke={CODIGO} strokeWidth={2.4} strokeLinecap="round" />
                </svg>
                {PEDIDOS.map((p, i) => {
                  if (f < p.digita || f > p.envia + 6) return null;
                  const ent = r(f, p.digita, p.digita + 8, 0, 1, BACK);
                  const afunda =
                    1 - 0.14 * Math.sin(Math.PI * r(f, p.envia - 2, p.envia + 4, 0, 1, RETA));
                  return (
                    <BotaoEnviar
                      key={i}
                      size={58}
                      style={{
                        position: "absolute",
                        right: 20,
                        bottom: 18,
                        transform: `scale(${ent * afunda})`,
                        opacity: r(f, p.envia + 2, p.envia + 6, 1, 0, RETA),
                      }}
                    />
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Teclas, fixas na tela */}
      {teclaOp > 0 ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 74,
            display: "flex",
            justifyContent: "center",
            gap: 22,
            opacity: teclaOp,
          }}
        >
          {["⌘", "V"].map((t) => (
            <div
              key={t}
              style={{
                width: 112,
                height: 112,
                borderRadius: 22,
                background: "#fff",
                border: "1px solid rgba(11,11,11,0.08)",
                boxSizing: "border-box",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: INTER,
                fontWeight: 500,
                fontSize: 54,
                color: TINTA,
                transform: `translateY(${afundaTecla * 9}px)`,
                boxShadow: `0 ${10 - afundaTecla * 8}px 0 rgba(11,11,11,0.14), 0 ${18 - afundaTecla * 12}px 30px rgba(0,0,0,0.12)`,
              }}
            >
              {t}
            </div>
          ))}
        </div>
      ) : null}

    </div>
  );
};

const APOIO_COR = "#52514e";

// O símbolo do canto mora fora do apagar da parte clara
export const SimboloCanto: React.FC = () => {
  const f = useCurrentFrame();
  if (f < 886 || f >= 1490) return null;
  const marcas = FRASES.flatMap((p) => [p.sai, p.volta]);
  const base =
    f >= 1248
      ? r(f, 1248, 1259, 0, 1, BACK)
      : r(f, 886, 897, 0, 1, BACK) * r(f, 1116, 1125, 1, 0, IN);
  const esc = base * pulsoCanto(f, marcas);
  const flutua = Math.sin(f / 16) * 4;
  return (
    <>
      {FRASES.map((p, i) => (
        <Frase
          key={i}
          f={f}
          sai={p.sai}
          volta={p.volta}
          x={118}
          y={130}
          tam={p.tam}
          cor={TINTA}
        >
          {(estilo) => (
            <div style={estilo}>
              {p.linhas.map((l) => (
                <div key={l}>{l}</div>
              ))}
            </div>
          )}
        </Frase>
      ))}
      {esc > 0 ? (
        <Simbolo
          x={118}
          y={130 + flutua}
          size={Math.max(0.01, 76 * esc)}
          rot={f * 0.7}
          style={{ filter: "drop-shadow(0 0 16px rgba(217,119,87,0.35))" }}
        />
      ) : null}
    </>
  );
};
