import React from "react";
import { useCurrentFrame } from "remotion";
import { config } from "../config";
import {
  BACK,
  CAIXA,
  BORDA,
  CREME,
  Chave,
  EASE,
  IN,
  INTER,
  MONO,
  OUT,
  RETA,
  SERIF,
  VIVO,
  blur,
  camera,
  gradienteBrilho,
  largura,
  lerp,
  mix,
  nasce,
  quebrar,
  r,
  tri,
} from "../lib";
import {
  BotaoEnviar,
  CaixaPergunta,
  Check,
  Icone,
  LinhaPintada,
  SetaMac,
  Simbolo,
} from "../pecas";

const CAM: Chave[] = [
  { f: 264, v: [1040, 372, 1.96] },
  { f: 298, v: [1040, 372, 2.02] },
  { f: 320, v: [960, 540, 1], mov: true },
  { f: 324, v: [960, 540, 1] },
  { f: 342, v: [961, 540, 1.08], mov: true },
  { f: 478, v: [961, 540, 1.1] },
  { f: 494, v: [1280, 792, 1.68], mov: true },
  { f: 612, v: [1280, 792, 1.74] },
  { f: 630, v: [840, 612, 1.24], mov: true },
  { f: 683, v: [840, 612, 1.28] },
];

const CODIGO_COMPLETO = [
  "export const Motion = () => (",
  "  <>",
  '    <Riscos entram="bordas" />',
  '    <Simbolo nasce="centro" />',
  '    <Saudacao texto="Boa noite" />',
  '    <Caixa pergunta="Como posso ajudar?" />',
  "  </>",
  ");",
];
const CODIGO_CURTO = CODIGO_COMPLETO.map((l) =>
  l.replace(/(<[A-Z][a-z]+) .*\/>/, "$1 />"),
);
const LINHAS_FAIXA = [
  '<Riscos entram="bordas" />',
  '<Simbolo nasce="centro" />',
  '<Saudacao texto="Boa noite" />',
  '<Caixa pergunta="Como posso ajudar?" />',
  '<Brilho cor="laranja" />',
];
const FAIXAS: [string, number, number][] = [
  ["<Riscos>", 0, 0.2],
  ["<Simbolo>", 0.14, 0.48],
  ["<Saudacao>", 0.3, 0.56],
  ["<Caixa>", 0.42, 0.58],
  ["<Brilho>", 0, 1],
];

const PX = 734;
const PY = 74;
const PW = 1092;
const NOMES = 250;
const TL = 626;
const REGUA = 36;
const LARG_FAIXA = PW - NOMES;

// A abertura em miniatura, desenhada de verdade
const MiniAbertura: React.FC<{
  simb: number;
  encolhe: number;
  saud: number;
  caixa: number;
  rot: number;
  fade: number;
  f: number;
}> = ({ simb, encolhe, saud, caixa, rot, fade, f }) => {
  const w = largura(config.saudacao, `400 108px ${SERIF}`);
  const esq = 960 - (86 + 30 + w) / 2;
  const forca = 0.4 + 0.05 * Math.sin((2 * Math.PI * f) / 240);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: 1920,
        height: 1080,
        transform: `scale(${860 / 1920})`,
        transformOrigin: "0 0",
        background: `${gradienteBrilho(960, 1200, 1560, 620, forca)}, #0b0a0c`,
      }}
    >
      <div style={{ position: "absolute", inset: 0, opacity: fade }}>
        {simb > 0 ? (
          <Simbolo
            x={lerp(960, esq + 43, encolhe)}
            y={lerp(540, 392, encolhe)}
            size={Math.max(0.01, lerp(300, 86, encolhe) * simb)}
            rot={rot}
          />
        ) : null}
        <div style={{ overflow: "hidden", position: "absolute", left: esq + 116, top: 317, height: 150, width: w + 20 }}>
          <div
            style={{
              fontFamily: SERIF,
              fontSize: 108,
              lineHeight: "150px",
              color: CREME,
              whiteSpace: "nowrap",
              transform: `translateY(${(1 - saud) * 90}px)`,
              opacity: saud,
            }}
          >
            {config.saudacao}
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 400,
            top: 500,
            opacity: caixa,
            transform: `translateY(${(1 - caixa) * 46}px)`,
          }}
        >
          <CaixaPergunta />
        </div>
      </div>
    </div>
  );
};

const CartaoCodigo: React.FC<{
  largura: number;
  altura?: number;
  cabecalho: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
  fonte: number;
}> = ({ largura: w, altura, cabecalho, children, style, fonte }) => (
  <div
    style={{
      width: w,
      height: altura,
      borderRadius: 16,
      background: "#121012",
      border: `1.5px solid ${BORDA}`,
      boxShadow: "0 18px 50px rgba(0,0,0,0.4)",
      overflow: "hidden",
      boxSizing: "border-box",
      ...style,
    }}
  >
    <div
      style={{
        height: cabecalho,
        display: "flex",
        alignItems: "center",
        paddingLeft: 22,
        fontFamily: INTER,
        fontSize: fonte,
        color: "rgba(207,199,192,0.7)",
        borderBottom: `1px solid ${BORDA}`,
      }}
    >
      Motion.tsx
    </div>
    {children}
  </div>
);

export const Parte2: React.FC = () => {
  const f = useCurrentFrame();
  if (f < 264 || f > 689) return null;

  // Câmera
  const c = camera(f, CAM);
  const c2 = camera(f + 1, CAM);
  const [cx, cy, z] = c.v;
  const vel =
    Math.hypot(c2.v[0] - cx, c2.v[1] - cy) * z +
    Math.abs(c2.v[2] - z) * 500;
  const borrao = c.mov || c2.mov ? Math.min(7, vel * 0.14) : 0;

  // Entrada e saída da parte
  const ent = r(f, 264, 276, 0, 1, OUT);
  const sai = r(f, 683, 689, 0, 1, IN);

  // Chat
  const colX = r(f, 300, 320, 660, 100, EASE);
  const chatOp = r(f, 326, 340, 1, 0, RETA) + r(f, 606, 622, 0, 1, RETA);
  const fonteResp = `400 30px ${SERIF}`;
  const textoResp = config.respostaChat.map((w) => w.p).join(" ");
  const nLinhas = quebrar(textoResp, fonteResp, 600).length;
  const yResp = 60 + 330;
  const ySimbFinal = yResp + nLinhas * 44 + 44;
  const ySimb = r(f, 325, 340, 60 + 330 + 8, ySimbFinal, EASE);
  const girando = f < 325 ? (f - 286) * 14 : 325 * 0 + (f - 286) * 3;
  const pensar = r(f, 286, 294, 0, 1, BACK);
  const escreve = f >= 626 && f <= 676;
  const giroCodigo = f >= 612 ? (f - 612) * (escreve ? 9 : 4) : 0;
  const pulsoEscreve = escreve ? 1 + 0.06 * Math.sin((f - 626) * 0.7) : 1;
  const voz = tri(f, 677, 10);
  const vozE = EASE(voz);
  const nomeOp = r(f, 612, 624, 0, 1, OUT);

  // Barras arrastadas
  const dTerc = r(f, 498, 514, 0, 104, EASE);
  const dSeg = r(f, 526, 542, 0, -84, EASE);
  const arrastaTerc = f >= 497 && f <= 515;
  const arrastaSeg = f >= 525 && f <= 543;

  // Prévia
  const novaPrevia = f >= 620;
  const t = novaPrevia ? f - 620 : (f - 300 + 150000) % 150;
  const prog = novaPrevia
    ? {
        simb: r(f, 640, 652, 0, 1, BACK),
        encolhe: r(f, 652, 663, 0, 1, EASE),
        saud: r(f, 663, 673, 0, 1, OUT),
        caixa: r(f, 667, 679, 0, 1, OUT),
        rot: r(f, 640, 664, -70, 0, OUT),
        fade: 1,
      }
    : {
        simb: r(t, 24, 38, 0, 1, BACK),
        encolhe: r(t, 42, 57, 0, 1, EASE),
        saud: r(t, 51, 62, 0, 1, OUT),
        caixa: r(t, 54, 72, 0, 1, OUT),
        rot: r(t, 24, 60, -70, 0, OUT),
        fade: r(t, 136, 150, 1, 0, RETA),
      };
  const seg = Math.floor(t / 30);
  const quad = String(Math.floor(t % 30)).padStart(2, "0");
  const agulha = NOMES + (t / 150) * LARG_FAIXA;

  // Faixas viram texto
  const escuro = r(f, 555, 563, 0, 1, RETA) * r(f, 612, 624, 1, 0, RETA);
  const volta = r(f, 612, 624, 1, 0, RETA);

  // Mouse
  const mouse = (() => {
    const P: [number, number, number][] = [
      [488, 1400, 1140],
      [498, 1300, 861],
      [514, 1404, 861],
      [526, 1350, 811],
      [542, 1266, 811],
      [544, 1266, 811],
      [556, 1320, 1140],
    ];
    for (let i = 0; i < P.length - 1; i++) {
      if (f < P[i + 1][0]) {
        const e = i === 0 ? OUT : i === 5 ? IN : EASE;
        return {
          x: r(f, P[i][0], P[i + 1][0], P[i][1], P[i + 1][1], e),
          y: r(f, P[i][0], P[i + 1][0], P[i][2], P[i + 1][2], e),
        };
      }
    }
    return { x: 1320, y: 1140 };
  })();

  const etiquetasSaem = r(f, 408, 418, 0, 1, IN);
  const cartaoEnt = r(f, 420, 432, 0, 1, OUT);
  const cartaoSai = r(f, 476, 486, 0, 1, IN);
  const anel = r(f, 456, 466, 0, 1, OUT) * r(f, 470, 482, 1, 0, RETA);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: ent * (1 - sai),
        transform: `translateY(${(1 - ent) * 90}px) scale(${1 + 0.3 * sai})`,
        filter: blur(14 * sai),
      }}
    >
      {/* O desenho que a câmera passeia */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 1920,
          height: 1080,
          transformOrigin: "0 0",
          transform: `translate(960px,540px) scale(${z}) translate(${-cx}px,${-cy}px)`,
          filter: blur(borrao),
        }}
      >
        {/* Janela */}
        <div
          style={{
            position: "absolute",
            left: 80,
            top: 60,
            width: 1760,
            height: 960,
            borderRadius: 28,
            background: "rgba(21,19,21,0.86)",
            border: "1px solid rgba(255,255,255,0.09)",
            boxShadow: "0 40px 120px rgba(0,0,0,0.55)",
          }}
        >
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                position: "absolute",
                left: 28 + i * 26,
                top: 26,
                width: 15,
                height: 15,
                borderRadius: 8,
                background: "rgba(255,255,255,0.2)",
              }}
            />
          ))}
        </div>

        {/* Chat */}
        <div style={{ position: "absolute", inset: 0, opacity: Math.min(1, chatOp) }}>
          <div
            style={{
              position: "absolute",
              left: colX,
              top: 300,
              width: 600,
              display: "flex",
              justifyContent: "flex-end",
            }}
          >
            <div
              style={{
                background: "#2c2829",
                borderRadius: 24,
                padding: "16px 26px",
                fontFamily: INTER,
                fontSize: 30,
                lineHeight: "40px",
                color: CREME,
                transformOrigin: "100% 50%",
                opacity: r(f, 271, 275, 0, 1, RETA),
                transform: `scale(${r(f, 271, 281, 0.6, 1, BACK)})`,
              }}
            >
              {config.perguntaChat}
            </div>
          </div>

          {f >= 325 ? (
            <div
              style={{
                position: "absolute",
                left: colX,
                top: yResp,
                width: 600,
                fontFamily: SERIF,
                fontSize: 30,
                lineHeight: "44px",
              }}
            >
              {config.respostaChat.map((w, i) =>
                f >= w.q ? (
                  <span key={i} style={nasce(f, w.q, CREME)}>
                    {w.p}{" "}
                  </span>
                ) : null,
              )}
            </div>
          ) : null}

          {f >= 286 ? (
            <>
              <div
                style={{
                  position: "absolute",
                  left: colX,
                  top: ySimb,
                  width: 44,
                  height: 44,
                  transform: `scale(${(f < 612 ? pensar : 1) * pulsoEscreve * (1 + 0.22 * vozE)})`,
                  transformOrigin: "0 50%",
                }}
              >
                <Simbolo
                  x={22}
                  y={22}
                  size={44}
                  rot={f < 612 ? girando : giroCodigo}
                />
              </div>
              <div
                style={{
                  position: "absolute",
                  left: colX + 62,
                  top: ySimb - 12,
                  fontFamily: SERIF,
                  fontWeight: 600,
                  fontSize: 52,
                  lineHeight: "68px",
                  color: mix("#efe6dc", "#d97757", vozE),
                  textShadow: vozE
                    ? `0 0 ${22 * vozE}px rgba(255,138,76,${0.55 * vozE})`
                    : undefined,
                  opacity: nomeOp,
                  transformOrigin: "0 50%",
                  transform: `translateX(${44 * 0.22 * vozE}px) scale(${1 + 0.22 * vozE})`,
                }}
              >
                Claude
              </div>
            </>
          ) : null}

          {f >= 616 ? (
            <div
              style={{
                position: "absolute",
                left: colX,
                top: 60 + 558,
                opacity: r(f, 616, 628, 0, 1, OUT),
                transform: `translateY(${r(f, 616, 628, 30, 0, OUT)}px)`,
              }}
            >
              <CartaoCodigo largura={600} cabecalho={38} fonte={16}>
                <div
                  style={{
                    padding: "12px 20px 14px",
                    fontFamily: MONO,
                    fontSize: 18.5,
                    lineHeight: "28px",
                    fontVariantLigatures: "none",
                    whiteSpace: "pre",
                    minHeight: 8 * 28,
                  }}
                >
                  {CODIGO_COMPLETO.map((l, i) => {
                    const ini = 626 + i * 6;
                    const n = Math.ceil(r(f, ini, ini + 8, 0, l.length, RETA));
                    return (
                      <div key={i} style={{ height: 28 }}>
                        <LinhaPintada texto={l} n={n} />
                      </div>
                    );
                  })}
                </div>
              </CartaoCodigo>
            </div>
          ) : null}

          <div
            style={{
              position: "absolute",
              left: colX,
              top: 60 + 866,
              width: 600,
              height: 80,
              borderRadius: 24,
              background: CAIXA,
              border: `1.5px solid ${BORDA}`,
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 20px 0 26px",
              fontFamily: INTER,
              fontSize: 24,
              color: "rgba(207,199,192,0.55)",
            }}
          >
            Responder...
            <BotaoEnviar size={38} />
          </div>
        </div>

        {/* Painel do Remotion */}
        {f >= 300 ? (
          <div
            style={{
              position: "absolute",
              left: 80,
              top: 60,
              width: 1760,
              height: 960,
              overflow: "hidden",
              borderRadius: 28,
            }}
          >
            <div
              style={{
                position: "absolute",
                left: PX - 80,
                top: PY - 60,
                width: PW,
                height: 932,
                borderRadius: 18,
                background: "#1b1e22",
                overflow: "hidden",
                transform: `translateX(${r(f, 300, 320, 1200, 0, EASE)}px)`,
                border: "1px solid rgba(255,255,255,0.06)",
                boxSizing: "border-box",
              }}
            >
              {/* Barra de cima */}
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  width: PW,
                  height: 46,
                  background: "#15181b",
                  display: "flex",
                  alignItems: "center",
                  fontFamily: INTER,
                  fontSize: 15.5,
                  color: "#b7bcc2",
                  paddingLeft: 16,
                  gap: 18,
                  boxSizing: "border-box",
                }}
              >
                <svg width={18} height={18} viewBox="0 0 18 18">
                  <path d="M3 1.5v15l12.5-7.5Z" fill="#5b9bff" />
                </svg>
                {["File", "View", "Composition", "Tools", "Help"].map((m) => (
                  <span key={m}>{m}</span>
                ))}
                <span
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    textAlign: "center",
                    color: "#8d939a",
                  }}
                >
                  Remotion Studio / Motion
                </span>
              </div>

              {/* Palco e prévia */}
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: 46,
                  width: PW,
                  height: 530,
                  background: "#16181b",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: 116,
                  top: 69,
                  width: 860,
                  height: 484,
                  overflow: "hidden",
                  boxShadow: "0 8px 30px rgba(0,0,0,0.4)",
                }}
              >
                <MiniAbertura {...prog} f={f} />
              </div>

              {/* Controles */}
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: 576,
                  width: PW,
                  height: 50,
                  background: "#1f2226",
                  borderTop: "1px solid rgba(255,255,255,0.06)",
                  borderBottom: "1px solid rgba(255,255,255,0.06)",
                  boxSizing: "border-box",
                  fontFamily: INTER,
                  fontSize: 15.5,
                  color: "#b7bcc2",
                }}
              >
                <span style={{ position: "absolute", left: 18, top: 14 }}>Fit</span>
                <span style={{ position: "absolute", left: 62, top: 14 }}>1x</span>
                <div
                  style={{
                    position: "absolute",
                    left: PW / 2 - 56,
                    top: 12,
                    display: "flex",
                    gap: 20,
                  }}
                >
                  <Icone nome="voltar" size={24} cor="#b7bcc2" />
                  <Icone nome="tocar" size={24} cor="#e7eaed" cheio />
                  <Icone nome="avancar" size={24} cor="#b7bcc2" />
                </div>
                <div
                  style={{
                    position: "absolute",
                    right: 14,
                    top: 8,
                    height: 32,
                    lineHeight: "32px",
                    padding: "0 16px",
                    borderRadius: 6,
                    background: "#3d74d6",
                    color: "#fff",
                    fontWeight: 500,
                  }}
                >
                  Render
                </div>
              </div>

              {/* Linha do tempo */}
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: TL,
                  width: PW,
                  height: 932 - TL,
                  background: mix("#191c20", "#0f1012", escuro),
                }}
              >
                {/* Régua */}
                <div
                  style={{
                    position: "absolute",
                    left: NOMES,
                    top: 0,
                    width: LARG_FAIXA,
                    height: REGUA,
                    opacity: 1 - escuro * 0.8,
                    borderBottom: "1px solid rgba(255,255,255,0.08)",
                  }}
                >
                  {Array.from({ length: 31 }).map((_, i) => (
                    <div
                      key={i}
                      style={{
                        position: "absolute",
                        left: (i / 30) * LARG_FAIXA,
                        bottom: 0,
                        width: 1,
                        height: i % 5 === 0 ? 14 : 7,
                        background: "rgba(255,255,255,0.28)",
                      }}
                    />
                  ))}
                </div>
                <div
                  style={{
                    position: "absolute",
                    left: 16,
                    top: 7,
                    fontFamily: MONO,
                    fontSize: 16,
                    color: "#d6dade",
                    opacity: 1 - escuro * 0.8,
                  }}
                >
                  {`00:0${seg}.${quad}`}
                </div>

                {FAIXAS.map(([nome, ini, dur], i) => {
                  const top = REGUA + i * 50;
                  const s = 555 + 8 * i;
                  const apaga = r(f, s, s + 6, 1, 0, RETA) + (1 - volta) * (f >= 612 ? 1 : 0);
                  const op = Math.min(1, apaga);
                  const desl = i === 2 ? dTerc : i === 1 ? dSeg : 0;
                  const arrastando =
                    (i === 2 && arrastaTerc) || (i === 1 && arrastaSeg);
                  const linha = LINHAS_FAIXA[i];
                  const n = Math.ceil(r(f, s + 4, s + 24, 0, linha.length, RETA));
                  return (
                    <React.Fragment key={nome}>
                      <div
                        style={{
                          position: "absolute",
                          left: 0,
                          top,
                          width: PW,
                          height: 50,
                          opacity: op,
                          borderBottom: "1px solid rgba(255,255,255,0.05)",
                          boxSizing: "border-box",
                        }}
                      >
                        <Icone
                          nome="olho"
                          size={20}
                          cor="#8d939a"
                          style={{ position: "absolute", left: 16, top: 15 }}
                        />
                        <div
                          style={{
                            position: "absolute",
                            left: 48,
                            top: 13,
                            fontFamily: MONO,
                            fontSize: 16,
                            lineHeight: "22px",
                            fontVariantLigatures: "none",
                            color: "#c9ced3",
                          }}
                        >
                          {nome}
                        </div>
                        <div
                          style={{
                            position: "absolute",
                            left: NOMES + ini * LARG_FAIXA + desl,
                            top: 8,
                            width: dur * LARG_FAIXA,
                            height: 34,
                            borderRadius: 8,
                            background: arrastando ? "#6d9bee" : "#3d74d6",
                            border: arrastando
                              ? "2px solid #fff"
                              : "2px solid transparent",
                            boxSizing: "border-box",
                            boxShadow: arrastando
                              ? "0 6px 18px rgba(0,0,0,0.5)"
                              : undefined,
                          }}
                        />
                      </div>
                      {f >= s + 4 && volta > 0 ? (
                        <div
                          style={{
                            position: "absolute",
                            left: 18,
                            top,
                            width: PW - 30,
                            height: 50,
                            lineHeight: "50px",
                            fontFamily: MONO,
                            fontSize: 36,
                            whiteSpace: "pre",
                            fontVariantLigatures: "none",
                            opacity: volta,
                          }}
                        >
                          <span style={{ color: "rgba(207,199,192,0.4)" }}>
                            {`${i + 3}  `}
                          </span>
                          <LinhaPintada texto={linha} n={n} />
                        </div>
                      ) : null}
                    </React.Fragment>
                  );
                })}

                {/* Agulha */}
                <div
                  style={{
                    position: "absolute",
                    left: agulha,
                    top: 0,
                    width: 2,
                    bottom: 0,
                    background: "#e5484d",
                    opacity: 1 - escuro,
                  }}
                />
              </div>
            </div>
          </div>
        ) : null}

        {/* Anel em volta da prévia */}
        {anel > 0 ? (
          <div
            style={{
              position: "absolute",
              left: PX + 116 - 8,
              top: PY + 69 - 8,
              width: 876,
              height: 500,
              borderRadius: 10,
              border: `5px solid rgba(217,119,87,${0.9 * anel})`,
              boxSizing: "border-box",
              boxShadow: `0 0 34px rgba(217,119,87,${0.35 * anel})`,
            }}
          />
        ) : null}

        {/* Seta de mouse, com a ponta no que ela pega */}
        {f >= 488 && f < 556 ? (
          <SetaMac x={mouse.x} y={mouse.y} altura={30} clara />
        ) : null}
      </div>

      {/* Fixo na tela: etiquetas */}
      {f >= 340 && f < 418
        ? config.etiquetas.map((e, i) => {
            const q = [340, 368, 394][i];
            const ent2 = r(f, q, q + 12, -760, 0, BACK);
            return f >= q ? (
              <div
                key={e}
                style={{
                  position: "absolute",
                  left: 50,
                  top: 318 + i * 152,
                  height: 128,
                  display: "flex",
                  alignItems: "center",
                  gap: 24,
                  padding: "0 44px 0 26px",
                  borderRadius: 64,
                  background: CAIXA,
                  border: `1.5px solid ${BORDA}`,
                  boxShadow: "0 16px 40px rgba(0,0,0,0.4)",
                  transform: `translateX(${ent2 - 900 * etiquetasSaem}px)`,
                }}
              >
                <Check size={72} />
                <span
                  style={{
                    fontFamily: INTER,
                    fontWeight: 500,
                    fontSize: 66,
                    color: CREME,
                    whiteSpace: "nowrap",
                  }}
                >
                  {e}
                </span>
              </div>
            ) : null;
          })
        : null}

      {/* Fixo na tela: cartão de código */}
      {f >= 420 && f < 486 ? (
        <>
          <div
            style={{
              position: "absolute",
              left: 50,
              top: 166,
              transform: `translateX(${(1 - cartaoEnt) * -680 - cartaoSai * 700}px)`,
              opacity: cartaoEnt,
            }}
          >
            <CartaoCodigo largura={600} altura={470} cabecalho={58} fonte={22}>
              <div
                style={{
                  padding: "20px 24px",
                  fontFamily: MONO,
                  fontSize: 28,
                  lineHeight: "45px",
                  whiteSpace: "pre",
                  fontVariantLigatures: "none",
                }}
              >
                {CODIGO_CURTO.map((l, i) => {
                  const ini = 432 + i * 4;
                  const n = Math.ceil(r(f, ini, ini + 5, 0, l.length, RETA));
                  return (
                    <div key={i} style={{ height: 45 }}>
                      <LinhaPintada texto={l} n={n} />
                    </div>
                  );
                })}
              </div>
            </CartaoCodigo>
          </div>
          {f >= 450 ? (
            <svg
              width={1920}
              height={1080}
              style={{
                position: "absolute",
                inset: 0,
                opacity: r(f, 450, 454, 0, 1, RETA) * (1 - cartaoSai),
              }}
            >
              <line
                x1={668}
                y1={400}
                x2={r(f, 450, 462, 668, 796, OUT)}
                y2={400}
                stroke={VIVO}
                strokeWidth={6}
                strokeLinecap="round"
                strokeDasharray="1 16"
              />
              <path
                d={`M${r(f, 450, 462, 668, 810, OUT) - 18},382 l18,18 -18,18`}
                fill="none"
                stroke={VIVO}
                strokeWidth={6}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : null}
        </>
      ) : null}
    </div>
  );
};
