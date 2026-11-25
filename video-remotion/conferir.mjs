// Tira fotos de quadros: node conferir.mjs <pasta> <escala> <q1> <q2> ...
import { bundle } from "@remotion/bundler";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";

const [pasta, escala, ...quadros] = process.argv.slice(2);
const serveUrl = await bundle({
  entryPoint: path.resolve("src/index.ts"),
  publicDir: path.resolve("public"),
  rspack: true,
});
const browser = await openBrowser("chrome");
const composition = await selectComposition({ serveUrl, id: "Video", puppeteerInstance: browser });
for (const q of quadros) {
  await renderStill({
    serveUrl,
    composition,
    frame: Number(q),
    output: path.join(pasta, `q${String(q).padStart(4, "0")}.jpg`),
    imageFormat: "jpeg",
    jpegQuality: 85,
    scale: Number(escala),
    puppeteerInstance: browser,
  });
  console.log("ok", q);
}
await browser.close({ silent: true });
