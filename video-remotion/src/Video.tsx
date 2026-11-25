import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  continueRender,
  delayRender,
  getStaticFiles,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { FUNDO, esperarFontes } from "./lib";
import { Brilho, Grao } from "./pecas";
import { Parte1 } from "./partes/Parte1";
import { Parte2 } from "./partes/Parte2";
import { Parte3 } from "./partes/Parte3";
import { Parte4, SimboloCanto } from "./partes/Parte4";
import { Parte5 } from "./partes/Parte5";

const temArquivo = (nome: string) =>
  getStaticFiles().some((a) => a.name === nome);

export const Video: React.FC = () => {
  const f = useCurrentFrame();
  const [espera] = useState(() => delayRender("Carregando as fontes"));
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    esperarFontes().then(() => {
      setPronto(true);
      continueRender(espera);
    });
  }, [espera]);

  return (
    <AbsoluteFill style={{ background: FUNDO, overflow: "hidden" }}>
      {temArquivo("narracao.mp3") ? (
        <Audio src={staticFile("narracao.mp3")} />
      ) : null}
      {temArquivo("efeitos.mp3") ? (
        <Audio src={staticFile("efeitos.mp3")} />
      ) : null}
      {pronto ? (
        <>
          <Brilho f={f} />
          <Parte1 />
          <Parte2 />
          <Grao f={f} />
          <Parte3 />
          <Parte4 />
          <SimboloCanto />
          <Parte5 />
        </>
      ) : null}
    </AbsoluteFill>
  );
};
