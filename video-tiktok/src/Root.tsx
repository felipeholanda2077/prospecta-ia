import React from "react";
import { Composition } from "remotion";
import produtos from "./produtos.json";
import { FPS, VideoDoProduto, duracaoDoProduto } from "./Video";

export const Root: React.FC = () => (
  <>
    {produtos.map((p) => (
      <Composition
        key={p.id}
        id={p.id}
        component={VideoDoProduto}
        defaultProps={{ id: p.id }}
        durationInFrames={duracaoDoProduto(p)}
        fps={FPS}
        width={1080}
        height={1920}
      />
    ))}
  </>
);
