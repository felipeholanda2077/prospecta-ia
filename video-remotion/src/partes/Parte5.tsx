import React from "react";
import { useCurrentFrame } from "remotion";
import { config } from "../config";
import {
  BACK,
  BACK2,
  CREME,
  EASE,
  IN,
  INTER,
  OUT,
  RETA,
  TINTA,
  VIVO,
  Chave,
  blur,
  camera,
  gradienteBrilho,
  lerp,
  mix,
  nasce,
  r,
} from "../lib";
import {
  Avatar,
  ESTRELA,
  Icone,
  NomeFinal,
  Pessoa,
  Simbolo,
} from "../pecas";
import { FRASES, Frase, pulsoCanto } from "./Parte4";

const CAM: Chave[] = [
  { f: 1490, v: [2.2, 120, -330] },
  { f: 1505, v: [3.1, 22, -1195], mov: true },
  { f: 1531, v: [3.16, 16, -1215], mov: true },
  { f: 1543, v: [3.1, 24, -1120], mov: true },
  { f: 1606, v: [3.16, 16, -1140], mov: true },
];

const CINZA_IG = "#737373";
const TEMPOS = ["2 h", "3 h", "5 h"];
const FILEIRAS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];

const Tecla: React.FC<{
  x: number;
  y: number;
  w?: number;
  cinza?: boolean;
  ativa?: number;
  children?: React.ReactNode;
  fonte?: number;
}> = ({ x, y, w = 35.5, cinza, ativa = 0, children, fonte = 21 }) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      width: w,
      height: 46,
      borderRadius: 6,
      background: ativa ? mix("#ffffff", "#9aa0ac", ativa) : cinza ? "#abb0bb" : "#fff",
      boxShadow: "0 1px 0 rgba(0,0,0,0.3)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: INTER,
      fontSize: fonte,
      color: "#000",
      transform: `scale(${1 + 0.1 * ativa})`,
      zIndex: ativa ? 2 : 1,
    }}
  >
    {children}
  </div>
);

const Comentario: React.FC<{ y: number; texto: string; tempo: string }> = ({
  y,
  texto,
  tempo,
}) => (
  <div
    style={{
      position: "absolute",
      left: 0,
      top: y,
      width: 430,
      height: 74,
      background: "#fff",
    }}
  >
    <div
      style={{
        position: "absolute",
        left: 14,
        top: 8,
        width: 35,
        height: 35,
        borderRadius: 18,
        background: "#dbdbdb",
      }}
    />
    <div
      style={{
        position: "absolute",
        left: 59,
        top: 11,
        width: 66,
        height: 8,
        borderRadius: 4,
        background: "#dbdbdb",
      }}
    />
    <div
      style={{
        position: "absolute",
        left: 133,
        top: 6,
        fontFamily: INTER,
        fontSize: 13,
        lineHeight: "18px",
        color: CINZA_IG,
      }}
    >
      {tempo}
    </div>
    <div
      style={{
        position: "absolute",
        left: 59,
        top: 25,
        width: 330,
        fontFamily: INTER,
        fontSize: 15.5,
        lineHeight: "20px",
        color: "#000",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
      }}
    >
      {texto}
    </div>
    <div
      style={{
        position: "absolute",
        left: 59,
        top: 47,
        fontFamily: INTER,
        fontSize: 13,
        fontWeight: 500,
        lineHeight: "18px",
        color: CINZA_IG,
      }}
    >
      Responder
    </div>
    <Icone
      nome="coracao"
      size={16}
      cor={CINZA_IG}
      traco={2}
      style={{ position: "absolute", left: 398, top: 24 }}
    />
  </div>
);

const Celular: React.FC<{ f: number }> = ({ f }) => {
  const t = r(f, 1532, 1541, 0, 1, EASE);
  const topoFolha = lerp(280, 373, t);
  const yReacoes = lerp(485, 813, t);
  const yCampo = lerp(537, 866, t);
  const tecladoY = t * 366;

  // Digitação
  const palavra = Array.from(config.palavraComentario);
  const nLetras = f < 1507 ? 0 : Math.min(palavra.length, Math.floor((f - 1507) / 4) + 1);
  const enviado = f >= 1531;
  const naCaixa = !enviado && nLetras > 0;
  const letraAtiva = f >= 1507 && f < 1531 ? palavra[Math.floor((f - 1507) / 4)] : "";
  const fracAtiva = f >= 1507 ? 1 - ((f - 1507) % 4) / 4 : 0;
  const pilula = naCaixa || (f >= 1531 && f < 1537);

  const empurra74 = t;
  const empurra100 = r(f, 1541, 1549, 0, 1, EASE);
  const listaTop = topoFolha + 64;

  const curtido = f >= 1560;
  const parte2 = f >= 1570;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: 430,
        height: 932,
        borderRadius: 56,
        background: "#000",
        overflow: "hidden",
        boxShadow:
          "0 0 0 1px rgba(255,255,255,0.18), 0 30px 80px rgba(0,0,0,0.6), 0 0 60px rgba(217,119,87,0.18)",
      }}
    >
      {/* Reel encolhido */}
      <div
        style={{
          position: "absolute",
          left: 138,
          top: 65,
          width: 154,
          height: 206,
          borderRadius: 18,
          background: `${gradienteBrilho(77, 220, 150, 130, 0.8)}, #0b0a0c`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 36,
          top: 18,
          fontFamily: INTER,
          fontWeight: 600,
          fontSize: 16,
          color: "#fff",
        }}
      >
        9:41
      </div>

      {/* Folha de comentários */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: topoFolha,
          width: 430,
          height: 932 - topoFolha,
          background: "#fff",
          borderRadius: "22px 22px 0 0",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 197,
            top: 9,
            width: 36,
            height: 4,
            borderRadius: 2,
            background: "#c7c7c7",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 16,
            top: 26,
            fontFamily: INTER,
            fontSize: 13.5,
            color: CINZA_IG,
          }}
        >
          Para você ⌄
        </div>
        <div
          style={{
            position: "absolute",
            right: 16,
            top: 22,
            fontFamily: INTER,
            fontWeight: 700,
            fontSize: 18,
            color: "#000",
          }}
        >
          ···
        </div>
      </div>

      {/* Lista */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: listaTop,
          width: 430,
          height: Math.max(0, yReacoes - 24 - listaTop),
          overflow: "hidden",
        }}
      >
        {config.tresComentarios.map((c, i) => (
          <Comentario
            key={c}
            y={74 * empurra74 + 100 * empurra100 + i * 74}
            texto={c}
            tempo={TEMPOS[i]}
          />
        ))}

        {/* Resposta do autor */}
        {f >= 1541 ? (
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 74 + (empurra100 - 1) * 100,
              width: 430,
              height: 100,
              background: "#fff",
            }}
          >
            <Avatar size={28} style={{ position: "absolute", left: 59, top: 8 }} />
            <div
              style={{
                position: "absolute",
                left: 95,
                top: 5,
                fontFamily: INTER,
                fontSize: 13,
                lineHeight: "18px",
                color: CINZA_IG,
                whiteSpace: "nowrap",
              }}
            >
              <b style={{ color: "#000", fontWeight: 600 }}>{config.perfil}</b>{" "}
              agora · Autor
            </div>
            <div
              style={{
                position: "absolute",
                left: 95,
                top: 24,
                width: 310,
                fontFamily: INTER,
                fontSize: 15.5,
                lineHeight: "21px",
                color: "#000",
                whiteSpace: "pre",
              }}
            >
              <div>
                {(() => {
                  const [mencao, ...resto] = config.respostaAutor1.split(" ");
                  return (
                    <>
                      <span style={{ color: "#00376b" }}>{mencao}</span>{" "}
                      {resto.join(" ")}
                    </>
                  );
                })()}
                {parte2 ? (
                  <span style={nasce(f, 1570, "#000000")}>
                    {` ${config.respostaAutor2[0]}`}
                  </span>
                ) : null}
              </div>
              {parte2 ? (
                <div style={nasce(f, 1570, "#000000")}>
                  {config.respostaAutor2[1]}
                </div>
              ) : null}
            </div>
            <div
              style={{
                position: "absolute",
                left: 95,
                top: 69,
                fontFamily: INTER,
                fontSize: 13,
                fontWeight: 500,
                color: CINZA_IG,
              }}
            >
              Responder
            </div>
          </div>
        ) : null}

        {/* Comentário novo */}
        {f >= 1532 ? (
          <div
            style={{
              position: "absolute",
              left: 0,
              top: (empurra74 - 1) * 74,
              width: 430,
              height: 74,
              background: mix("#eef3ff", "#ffffff", r(f, 1541, 1566, 0, 1, RETA)),
              zIndex: 2,
            }}
          >
            <Pessoa size={35} style={{ position: "absolute", left: 14, top: 8 }} />
            <div
              style={{
                position: "absolute",
                left: 59,
                top: 6,
                fontFamily: INTER,
                fontSize: 13,
                lineHeight: "18px",
                color: CINZA_IG,
                whiteSpace: "nowrap",
              }}
            >
              <b style={{ color: "#000", fontWeight: 600 }}>voce</b> agora
              {curtido ? (
                <span style={{ opacity: r(f, 1560, 1567, 0, 1, OUT) }}>
                  {" · "}
                  <span style={{ color: "#ff3040" }}>❤</span> pelo autor
                </span>
              ) : null}
            </div>
            <div
              style={{
                position: "absolute",
                left: 59,
                top: 25,
                fontFamily: INTER,
                fontSize: 15.5,
                lineHeight: "20px",
                ...nasce(f, 1532, "#000000", 18),
              }}
            >
              {config.palavraComentario}
            </div>
            <div
              style={{
                position: "absolute",
                left: 59,
                top: 47,
                fontFamily: INTER,
                fontSize: 13,
                fontWeight: 500,
                color: CINZA_IG,
              }}
            >
              Responder
            </div>
            <div
              style={{
                position: "absolute",
                left: 398,
                top: 20,
                width: 16,
                textAlign: "center",
                fontFamily: INTER,
                fontSize: 12,
                color: CINZA_IG,
              }}
            >
              <div style={{ transform: `scale(${curtido ? r(f, 1560, 1567, 0.4, 1, BACK2) : 1})` }}>
                <Icone
                  nome="coracao"
                  size={16}
                  cor={curtido ? "#ff3040" : CINZA_IG}
                  traco={2}
                  cheio={curtido}
                  style={{ display: "block" }}
                />
              </div>
              {curtido ? (
                <div style={{ opacity: r(f, 1560, 1567, 0, 1, OUT) }}>1</div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {/* Reações */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: yReacoes - 24,
          width: 430,
          height: 48,
          background: "#fff",
          borderTop: "1px solid #efefef",
          display: "flex",
          justifyContent: "space-around",
          alignItems: "center",
          padding: "0 10px",
          boxSizing: "border-box",
          fontSize: 25,
        }}
      >
        {["❤️", "🙌", "🔥", "👏", "😢", "😍", "😮", "😂"].map((e) => (
          <span key={e}>{e}</span>
        ))}
      </div>

      {/* Campo */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: yCampo - 29,
          width: 430,
          height: 58 + (932 - yCampo - 29),
          background: "#fff",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 18,
            top: 6,
            width: 46,
            height: 46,
            borderRadius: 23,
            background: "#efefef",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icone nome="foto" size={24} cor="#262626" traco={1.7} />
        </div>
        <div
          style={{
            position: "absolute",
            left: 75,
            top: 5.5,
            width: 337,
            height: 47,
            borderRadius: 24,
            border: "1px solid #dbdbdb",
            boxSizing: "border-box",
            fontFamily: INTER,
            fontSize: 16,
            lineHeight: "45px",
            paddingLeft: 16,
            whiteSpace: "pre",
            color: "#000",
          }}
        >
          {naCaixa ? (
            palavra.slice(0, nLetras).map((c, i) => (
              <span key={i} style={nasce(f, 1507 + i * 4, "#000000")}>
                {c}
              </span>
            ))
          ) : (
            <span style={{ color: CINZA_IG, position: "relative", left: 3 }}>
              Adicione um comentário...
            </span>
          )}
          {Math.floor(f / 12) % 2 === 0 || naCaixa ? (
            <span
              style={{
                position: naCaixa ? "relative" : "absolute",
                left: naCaixa ? 1 : 16,
                top: naCaixa ? 3 : 13,
                display: "inline-block",
                width: 1.6,
                height: 20,
                background: "#3478f6",
              }}
            />
          ) : null}
          {!pilula ? (
            <div
              style={{
                position: "absolute",
                right: 12,
                top: 10,
                display: "flex",
                gap: 8,
              }}
            >
              <Icone nome="foto" size={25} cor="#262626" traco={1.6} />
              <Icone nome="gif" size={25} cor="#262626" traco={1.6} />
            </div>
          ) : (
            <div
              style={{
                position: "absolute",
                right: 6,
                top: 5.5,
                width: 54,
                height: 34,
                borderRadius: 17,
                background: "#445ffe",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transform: `scale(${r(f, 1507, 1515, 0.3, 1, BACK) * (1 - 0.14 * Math.sin(Math.PI * r(f, 1530, 1535, 0, 1, RETA)))})`,
                opacity: r(f, 1533, 1537, 1, 0, RETA),
              }}
            >
              <svg width={18} height={18} viewBox="0 0 18 18">
                <path
                  d="M9 15V3.5M3.8 8.5 9 3.3l5.2 5.2"
                  fill="none"
                  stroke="#fff"
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          )}
        </div>

        {/* Toque de dedo */}
        {f >= 1528 && f <= 1538 ? (
          <>
            <div
              style={{
                position: "absolute",
                left: 412 - 6 - 27 - 17,
                top: 5.5 + 5.5 + 17 - 17,
                width: 34,
                height: 34,
                borderRadius: 17,
                background: "rgba(90,90,90,0.5)",
                opacity: r(f, 1528, 1530, 0, 1, RETA) * r(f, 1533, 1535, 1, 0, RETA),
                transform: `scale(${r(f, 1528, 1531, 1.3, 0.85, EASE)})`,
              }}
            />
            {f >= 1531 ? (
              <div
                style={{
                  position: "absolute",
                  left: 412 - 6 - 27 - r(f, 1531, 1538, 12, 42, OUT),
                  top: 28 - r(f, 1531, 1538, 12, 42, OUT),
                  width: 2 * r(f, 1531, 1538, 12, 42, OUT),
                  height: 2 * r(f, 1531, 1538, 12, 42, OUT),
                  borderRadius: "50%",
                  border: "2px solid #445ffe",
                  boxSizing: "border-box",
                  opacity: r(f, 1531, 1538, 0.9, 0, RETA),
                }}
              />
            ) : null}
          </>
        ) : null}
      </div>

      {/* Teclado */}
      {t < 1 ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 566,
            width: 430,
            height: 366,
            background: "#d1d3d9",
            transform: `translateY(${tecladoY}px)`,
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              height: 44,
              lineHeight: "44px",
              textAlign: "center",
              fontFamily: INTER,
              fontSize: 16,
              color: "#000",
            }}
          >
            {nLetras > 0 && !enviado
              ? `“${palavra.slice(0, nLetras).join("")}”`
              : ""}
          </div>
          {FILEIRAS.map((fileira, a) => {
            const letras = Array.from(fileira);
            const larg = letras.length * 41.5 - 6;
            const ini = (430 - larg) / 2;
            return letras.map((l, b) => (
              <Tecla
                key={l}
                x={ini + b * 41.5}
                y={44 + a * 57}
                ativa={l === letraAtiva ? fracAtiva : 0}
              >
                {l}
              </Tecla>
            ));
          })}
          <Tecla x={10.5} y={44 + 114} w={46} cinza fonte={18}>
            ⇧
          </Tecla>
          <Tecla x={373.5} y={44 + 114} w={46} cinza fonte={18}>
            ⌫
          </Tecla>
          <Tecla x={10.5} y={44 + 171} w={46} cinza fonte={16}>
            123
          </Tecla>
          <Tecla x={62.5} y={44 + 171} w={46} cinza fonte={18}>
            ☺
          </Tecla>
          <Tecla x={114.5} y={44 + 171} w={200} fonte={15}>
            espaço
          </Tecla>
          <Tecla x={320.5} y={44 + 171} w={46} fonte={18}>
            @
          </Tecla>
          <Tecla x={372.5} y={44 + 171} w={47} fonte={18}>
            #
          </Tecla>
        </div>
      ) : null}
    </div>
  );
};

export const Parte5: React.FC = () => {
  const f = useCurrentFrame();
  if (f < 1490) return null;

  // Celular
  const cam = camera(f, CAM);
  const [z, x, y] = cam.v;
  const ent = r(f, 1490, 1501, 0, 1, OUT);
  const sai = r(f, 1604, 1615, 0, 1, IN);

  // Símbolo: atravessa, fica, vai para o centro, assina
  const atravessa = r(f, 1490, 1504, 0, 1, EASE);
  const vaiCentro = r(f, 1606, 1621, 0, 1, EASE);
  const esquerda = r(f, 1621, 1634, 0, 1, EASE);
  const conjuntoSai = r(f, 1653, 1659, 0, 1, IN);
  const flutua = Math.sin(f / 16) * 4 * (1 - vaiCentro);
  const larEstrela = (270 * 108) / 154;
  const totalAss = 230 + 200 + larEstrela;
  const esqAss = 960 - totalAss / 2;
  const sx = lerp(lerp(118, 1450, atravessa), 960, vaiCentro);
  const sxFinal = lerp(sx, esqAss + 115, esquerda);
  const sy = lerp(130 + flutua, 540, vaiCentro);
  const marcas = [1507, 1597, 1486];
  const pulso = pulsoCanto(f, marcas);
  const tam = esquerda > 0 ? lerp(300, 230, esquerda) : lerp(76, 300, vaiCentro);
  const rot = f * 0.7 + r(f, 1606, 1621, 0, 260, EASE) + r(f, 1621, 1634, 0, 60, EASE);
  const borrAtravessa = 18 * Math.sin(Math.PI * atravessa);
  const borrEsq = 6 * Math.sin(Math.PI * esquerda);

  // Estrela e "+"
  const estrelaEnt = r(f, 1622, 1632, 0, 1, OUT);
  const maisEnt = r(f, 1626, 1635, 0, 1, BACK);
  const xEstrela = esqAss + 230 + 200 + larEstrela / 2;
  const xMais = esqAss + 230 + 100;

  // Nome
  const nomeEnt = r(f, 1658, 1665, 0, 1, OUT);
  const nomeEsc = r(f, 1658, 1709, 0.97, 1.03, RETA);

  const ultima = FRASES[FRASES.length - 1];
  const conjuntoEstilo: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    opacity: 1 - conjuntoSai,
    transform: `translateX(${-70 * conjuntoSai}px)`,
    filter: blur(14 * conjuntoSai),
  };

  return (
    <>
      {/* Celular */}
      {f <= 1615 ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: ent * (1 - sai),
            filter: blur(r(f, 1490, 1501, 14, 0, OUT) + 14 * sai),
            transformOrigin: "680px 540px",
            transform: `translateY(${(1 - ent) * 320}px) scale(${1 - 0.06 * sai})`,
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: 430,
              height: 932,
              transformOrigin: "0 0",
              transform: `translate(${x}px, ${y}px) scale(${z})`,
            }}
          >
            <Celular f={f} />
          </div>
        </div>
      ) : null}

      {/* A última frase da parte clara ainda volta para o símbolo */}
      {f <= ultima.volta + 10 ? (
        <Frase
          f={f}
          sai={ultima.sai}
          volta={ultima.volta}
          x={sx}
          y={130}
          tam={ultima.tam}
          cor={TINTA}
        >
          {(estilo) => <div style={estilo}>{ultima.linhas[0]}</div>}
        </Frase>
      ) : null}

      {/* Frase do comentário */}
      <Frase f={f} sai={1507} volta={1597} x={sx} y={130} tam={76} cor={CREME}>
        {(estilo) => (
          <div>
            <div style={estilo}>{config.fraseComentario}</div>
            <div style={{ color: VIVO, fontWeight: 600 }}>
              {config.palavraComentario}
            </div>
          </div>
        )}
      </Frase>

      {/* Símbolo + estrela */}
      {f < 1659 ? (
        <div style={conjuntoEstilo}>
          <Simbolo
            x={sxFinal}
            y={sy}
            size={tam * pulso}
            rot={rot}
            style={{
              filter: `${borrAtravessa + borrEsq > 0.05 ? `blur(${borrAtravessa + borrEsq}px) ` : ""}drop-shadow(0 0 16px rgba(217,119,87,0.35))`,
            }}
          />
          {f >= 1622 ? (
            <svg
              viewBox="-54 -64 108 154"
              width={larEstrela}
              height={270}
              style={{
                position: "absolute",
                left: xEstrela - larEstrela / 2,
                top: 540 - 135,
                overflow: "visible",
                opacity: estrelaEnt,
                transform: `translateX(${(1 - estrelaEnt) * 90}px) scale(${lerp(0.7, 1, estrelaEnt)})`,
                filter: blur((1 - estrelaEnt) * 12),
              }}
            >
              <path d={ESTRELA} fill={CREME} />
            </svg>
          ) : null}
          {f >= 1626 ? (
            <svg
              width={76}
              height={76}
              viewBox="0 0 76 76"
              style={{
                position: "absolute",
                left: xMais - 38,
                top: 540 - 38,
                opacity: r(f, 1626, 1631, 0, 1, RETA),
                transform: `rotate(${r(f, 1626, 1635, -90, 0, OUT)}deg) scale(${maisEnt})`,
              }}
            >
              <path
                d="M38 4v68M4 38h68"
                stroke={CREME}
                strokeWidth={4.5}
                strokeLinecap="round"
              />
            </svg>
          ) : null}
        </div>
      ) : null}

      {/* Nome */}
      {f >= 1658 ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: nomeEnt,
            transform: `translateX(${(1 - nomeEnt) * 70}px) scale(${nomeEsc})`,
            filter: blur((1 - nomeEnt) * 12),
          }}
        >
          <NomeFinal largura={1180} />
        </div>
      ) : null}

    </>
  );
};
