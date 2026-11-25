// Gera a locução de cada cena com a voz grátis do Edge e grava as durações.
import { MsEdgeTTS, OUTPUT_FORMAT } from "../node_modules/msedge-tts/dist/index.js";
import ffmpeg from "../node_modules/ffmpeg-static/index.js";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
const produtos = JSON.parse(fs.readFileSync("src/produtos.json", "utf8"));
const dur = {};
for (const p of produtos) {
  for (const [i, c] of p.cenas.entries()) {
    const arq = `public/${p.id}-${i}.mp3`;
    if (!fs.existsSync(arq)) {
      for (let t = 0; ; t++) {
        try {
          const tts = new MsEdgeTTS();
          await tts.setMetadata("pt-BR-ThalitaMultilingualNeural", OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
          const partes = [];
          for await (const x of tts.toStream(c.fala, { rate: "+10%" }).audioStream) partes.push(x);
          tts.close();
          fs.writeFileSync(arq, Buffer.concat(partes));
          break;
        } catch (e) {
          if (t >= 4) throw e;
          console.log("tentando de novo", arq, e.message);
          await new Promise((r) => setTimeout(r, 15000 * (t + 1)));
        }
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
    const pcm = execFileSync(ffmpeg, ["-v", "quiet", "-i", arq, "-f", "s16le", "-ac", "1", "-ar", "24000", "pipe:1"], { maxBuffer: 1e8 });
    dur[`${p.id}-${i}`] = pcm.length / 2 / 24000;
  }
}
fs.writeFileSync("src/duracoes.json", JSON.stringify(dur, null, 1));
console.log(dur);
