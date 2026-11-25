import React from "react";
import {
  Easing,
  OffthreadVideo,
  getStaticFiles,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { config } from "../config";
import {
  BACK,
  BORDA,
  CAIXA,
  CINZA,
  CREME,
  IN,
  INTER,
  LARANJA,
  OUT,
  RETA,
  SERIF,
  blur,
  formato,
  gradienteBrilho,
  r,
} from "../lib";
import { Avatar, Icone, Simbolo } from "../pecas";

const temVideo = () => getStaticFiles().some((a) => a.name === "meu-post.mp4");

const conta = (f: number, a: number, b: number, valor: number) =>
  r(f, a, b, 0, valor, OUT);

const OUTRO_POST = 66 + 600 + 80;

export const Parte3: React.FC = () => {
  const f = useCurrentFrame();
  if (f < 686 || f > 892) return null;

  const vis = conta(f, 700, 775, config.visualizacoes);
  const cur = conta(f, 714, 775, config.curtidas);
  const com = conta(f, 728, 775, config.comentarios);
  const rep = conta(f, 714, 775, config.republicacoes);

  const entCel = r(f, 686, 696, 0, 1, OUT);
  const feed = r(f, 686, 703, 0, 1, Easing.out(Easing.back(1.1)));
  const pulso =
    1 + 0.07 * Math.sin(Math.PI * r(f, 775, 787, 0, 1, RETA));
  const numSai = r(f, 783, 792, 0, 1, IN);

  const atras = r(f, 849, 862, 0, 1, OUT);
  const tudoSai = r(f, 882, 892, 0, 1, IN);

  const entrada = (q: number) => ({
    opacity: r(f, q, q + 10, 0, 1, OUT),
    transform: `translateY(${r(f, q, q + 12, 70, 0, OUT)}px)`,
    filter: blur(r(f, q, q + 12, 10, 0, OUT)),
  });

  const estiloAtras: React.CSSProperties = {
    opacity: 1 - 0.72 * atras,
    filter: blur(9 * atras),
  };

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: 1 - tudoSai,
        transform: `translateY(${-120 * tudoSai}px)`,
        filter: blur(14 * tudoSai),
      }}
    >
      {/* Celular */}
      <div style={{ position: "absolute", inset: 0, ...estiloAtras }}>
        <div
          style={{
            position: "absolute",
            left: 190,
            top: 30,
            width: 600,
            height: 1240,
            borderRadius: 54,
            background: "#fff",
            border: "2px solid #dbdbdb",
            boxSizing: "border-box",
            boxShadow:
              "0 40px 120px rgba(0,0,0,0.55), 0 0 90px rgba(217,119,87,0.22)",
            overflow: "hidden",
            opacity: entCel,
            transformOrigin: "300px 500px",
            transform: `scale(${r(f, 686, 696, 1.2, 1, OUT) * (1 - 0.05 * atras)})`,
            filter: blur(r(f, 686, 696, 14, 0, OUT)),
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 74,
              width: 600,
              transform: `translateY(${-OUTRO_POST * feed}px)`,
            }}
          >
            {/* Post de outra pessoa, todo coberto */}
            <div style={{ height: OUTRO_POST }}>
              <div style={{ height: 66, display: "flex", alignItems: "center", gap: 12, paddingLeft: 14 }}>
                <div style={{ width: 44, height: 44, borderRadius: 22, background: "#dbdbdb" }} />
                <div style={{ width: 170, height: 14, borderRadius: 7, background: "#dbdbdb" }} />
              </div>
              <div style={{ height: 600, background: "#dcdcdc" }} />
              <div style={{ width: 240, height: 14, borderRadius: 7, background: "#e4e4e4", margin: "24px 14px" }} />
            </div>
            {/* Meu post */}
            <div
              style={{
                height: 66,
                display: "flex",
                alignItems: "center",
                gap: 12,
                paddingLeft: 14,
                position: "relative",
              }}
            >
              <Avatar size={44} />
              <div style={{ fontFamily: INTER, color: "#000" }}>
                <div style={{ fontWeight: 600, fontSize: 21, lineHeight: "26px" }}>
                  {config.perfil}
                </div>
                <div style={{ fontSize: 16, lineHeight: "20px", color: "#737373" }}>
                  Áudio original
                </div>
              </div>
              <div
                style={{
                  position: "absolute",
                  right: 18,
                  top: 16,
                  fontFamily: INTER,
                  fontWeight: 700,
                  fontSize: 24,
                  color: "#000",
                }}
              >
                ···
              </div>
            </div>
            <div
              style={{
                width: 600,
                height: 800,
                position: "relative",
                overflow: "hidden",
                background: `${gradienteBrilho(300, 880, 620, 520, 0.7)}, #0b0a0c`,
              }}
            >
              {temVideo() ? (
                <OffthreadVideo
                  src={staticFile("meu-post.mp4")}
                  muted
                  style={{ width: 600, height: 800, objectFit: "cover" }}
                />
              ) : (
                <Simbolo x={300} y={400} size={190} rot={f * 0.9} />
              )}
            </div>
            <div
              style={{
                height: 62,
                display: "flex",
                alignItems: "center",
                padding: "0 16px",
                gap: 8,
                fontFamily: INTER,
                fontSize: 20,
                fontWeight: 500,
                color: "#000",
              }}
            >
              <Icone nome="coracao" size={30} />
              <span style={{ marginRight: 12 }}>{formato(cur)}</span>
              <Icone nome="balao" size={30} />
              <span style={{ marginRight: 12 }}>{formato(com)}</span>
              <Icone nome="republicar" size={30} />
              <span style={{ marginRight: 12 }}>{formato(rep)}</span>
              <Icone nome="aviao" size={30} />
              <Icone nome="marcador" size={30} style={{ marginLeft: "auto" }} />
            </div>
            <div
              style={{
                padding: "0 16px",
                fontFamily: INTER,
                fontSize: 20,
                color: "#00376b",
              }}
            >
              <b style={{ color: "#000", fontWeight: 600 }}>{config.perfil}</b>{" "}
              {config.legenda}
            </div>
          </div>
          {/* Barra de cima, por cima do feed */}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: 600,
              height: 74,
              background: "#fff",
              borderBottom: "1px solid #efefef",
              display: "flex",
              alignItems: "center",
              padding: "0 22px",
              fontFamily: INTER,
              fontWeight: 700,
              fontSize: 30,
              color: "#000",
              gap: 20,
              boxSizing: "border-box",
            }}
          >
            <span style={{ marginRight: "auto" }}>Instagram</span>
            <Icone nome="coracao" size={32} />
            <Icone nome="aviao" size={32} />
          </div>
        </div>
      </div>

      {/* Números */}
      {f >= 698 && f <= 792 ? (
        <div
          style={{
            position: "absolute",
            left: 900,
            top: 250,
            opacity: 1 - numSai,
            transform: `translateY(${-70 * numSai}px)`,
            filter: blur(14 * numSai),
          }}
        >
          <div style={entrada(698)}>
            <div
              style={{
                fontFamily: SERIF,
                fontWeight: 600,
                fontSize: 216,
                lineHeight: "226px",
                color: LARANJA,
                whiteSpace: "nowrap",
                transformOrigin: "0 60%",
                transform: `scale(${pulso})`,
              }}
            >
              {formato(vis)}
            </div>
            <div
              style={{
                fontFamily: INTER,
                fontSize: 42,
                lineHeight: "54px",
                color: CINZA,
              }}
            >
              visualizações
            </div>
          </div>
          <div style={{ display: "flex", gap: 110, marginTop: 70 }}>
            {[
              { q: 710, v: formato(cur), l: "curtidas" },
              { q: 722, v: formato(com), l: "comentários" },
            ].map((n) => (
              <div key={n.l} style={entrada(n.q)}>
                <div
                  style={{
                    fontFamily: SERIF,
                    fontWeight: 600,
                    fontSize: 112,
                    lineHeight: "122px",
                    color: CREME,
                    whiteSpace: "nowrap",
                  }}
                >
                  {n.v}
                </div>
                <div
                  style={{
                    fontFamily: INTER,
                    fontSize: 36,
                    lineHeight: "46px",
                    color: CINZA,
                  }}
                >
                  {n.l}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Comentários */}
      {f >= 792 ? (
        <div style={{ position: "absolute", inset: 0, ...estiloAtras }}>
          {config.tresComentarios.map((c, i) => {
            const q = [792, 809, 826][i];
            if (f < q) return null;
            const p = r(f, q, q + 12, 0, 1, BACK);
            return (
              <div
                key={c}
                style={{
                  position: "absolute",
                  left: 900 + (i === 1 ? 34 : 0),
                  top: [232, 454, 676][i] - (f - q) * 0.42,
                  width: 840,
                  boxSizing: "border-box",
                  borderRadius: 34,
                  background: CAIXA,
                  border: `1.5px solid ${BORDA}`,
                  boxShadow: "0 18px 50px rgba(0,0,0,0.4)",
                  padding: "26px 34px 28px 28px",
                  display: "flex",
                  gap: 22,
                  opacity: r(f, q, q + 5, 0, 1, RETA),
                  transform: `translateY(${(1 - p) * 40}px) rotate(${[-1.2, 0.9, -0.6][i]}deg) scale(${0.85 + 0.15 * p})`,
                }}
              >
                <div
                  style={{
                    width: 76,
                    height: 76,
                    borderRadius: 38,
                    background: "#3a3638",
                    flex: "none",
                  }}
                />
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      width: 170,
                      height: 16,
                      borderRadius: 8,
                      background: "#3a3638",
                      marginBottom: 14,
                      marginTop: 4,
                    }}
                  />
                  <div
                    style={{
                      fontFamily: INTER,
                      fontWeight: 500,
                      fontSize: i === 0 ? 62 : 44,
                      lineHeight: i === 0 ? "74px" : "56px",
                      color: CREME,
                    }}
                  >
                    {c}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Como faz? */}
      {f >= 851 ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: r(f, 851, 856, 0, 1, RETA),
            transform: `scale(${r(f, 851, 862, 1.25, 1, OUT) * r(f, 862, 892, 1, 1.07, Easing.inOut(Easing.sin))})`,
            filter: blur(r(f, 851, 862, 14, 0, OUT)),
          }}
        >
          <div
            style={{
              fontFamily: SERIF,
              fontWeight: 600,
              fontSize: 330,
              letterSpacing: "-0.03em",
              color: LARANJA,
              whiteSpace: "nowrap",
              textShadow: "0 0 70px rgba(255,138,76,0.35)",
            }}
          >
            {config.perguntaGrande}
          </div>
        </div>
      ) : null}
    </div>
  );
};
