import { test } from "node:test";
import assert from "node:assert/strict";

process.env.DB_PATH = ":memory:";
process.env.PAINEL_SENHA = "senha-de-teste";
process.env.PAINEL_USUARIO = "teste";
process.env.NOTIFICAR_EMAIL = " ";
const db = await import("../src/db.js");
const { app } = await import("../src/app.js");
await db.iniciar();

test("prévia feita à mão serve a página e as próprias fotos, e nada fora da pasta", async () => {
  const servidor = app.listen(0);
  const base = `http://127.0.0.1:${servidor.address().port}`;
  try {
    const pagina = await fetch(`${base}/previa/tocadolobo`);
    assert.equal(pagina.status, 200);
    assert.match(await pagina.text(), /Toca do Lobo/);
    const foto = await fetch(`${base}/previa/tocadolobo/a/logo.webp`);
    assert.equal(foto.status, 200);
    assert.equal(foto.headers.get("content-type"), "image/webp");
    assert.match(foto.headers.get("cache-control"), /max-age/);
    assert.equal((await fetch(`${base}/previa/tocadolobo/a/nao-existe.webp`)).status, 404);
    assert.notEqual((await fetch(`${base}/previa/tocadolobo/a/..%2F..%2Fpackage.json`)).status, 200);
    assert.notEqual((await fetch(`${base}/previa/tocadolobo/a/app.js`)).status, 200);
  } finally {
    servidor.close();
  }
});
