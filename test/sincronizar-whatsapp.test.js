import { test } from "node:test";
import assert from "node:assert/strict";

process.env.DB_PATH = ":memory:";
process.env.TZ = "America/Sao_Paulo";
for (const k of ["UAZAP_URL", "UAZAP_TOKEN", "NOTIFICAR_EMAIL", "MODO_TESTE_EMAIL", "MODO_TESTE_WHATSAPP"]) delete process.env[k];
const db = await import("../src/db.js");
const agentes = await import("../src/respostas/agentes.js");
const { sincronizarAgente, MOTIVO_HUMANO, MOTIVO_SINCRONIZADA } = await import("../src/respostas/sincronizarWhatsapp.js");
const { processarWebhookUazap } = await import("../src/respostas/whatsapp.js");
const { iaPausada } = await import("../src/respostas/processar.js");
const { telefoneDaConversa, extrairEnvioHumanoUazap, extrairMensagemUazap, midiaDaMensagemUazap } = await import("../src/envio/uazap.js");

await db.gravarConfig("uazap", { numeros: [{ id: "rastreio", nome: "Rastreio", url: "https://x.uazapi.com", token: "B", segredoWebhook: "s2" }] });
const agente = await agentes.salvarAgente(null, { nome: "Bruno", prompt: "p", numeros: ["rastreio"], ligado: true });
const campanha = { empresa: { nome: "X" }, servicos: [], limites: {}, automacao: {} };

const T = Date.UTC(2026, 10, 1, 12);
const CONVERSAS = [
  { chatid: "5511911112222@s.whatsapp.net", telefone: "5511911112222", nome: "Ana (Bruno já atendeu)" },
  { chatid: "5511933334444@s.whatsapp.net", telefone: "5511933334444", nome: "Caio (só a IA)" },
  { chatid: "5511955556666@s.whatsapp.net", telefone: "5511955556666", nome: "Duda (nunca responderam)" },
];
const MENSAGENS = {
  "5511911112222@s.whatsapp.net": [
    { id: "a1", deMim: false, humano: false, texto: "Oi, quanto custa?", quando: T },
    { id: "a2", deMim: true, humano: true, texto: "Oi Ana, é o Bruno! Te mando os planos.", quando: T + 60_000 },
  ],
  "5511933334444@s.whatsapp.net": [
    { id: "c1", deMim: false, humano: false, texto: "Quero rastrear minha moto", quando: T },
    { id: "c2", deMim: true, humano: false, texto: "Olá! Aqui é o Bruno, da DR Monitora.", quando: T + 60_000 },
    { id: "c3", deMim: false, humano: false, texto: "[imagem]", quando: T + 120_000, midia: { tipo: "imagem", mime: "image/jpeg", nome: null, dados: null } },
  ],
  "5511955556666@s.whatsapp.net": [{ id: "d1", deMim: false, humano: false, texto: "Bom dia", quando: T }],
};
// Duas páginas: a primeira cheia (20), a segunda com o resto.
const listar = async (_n, { deslocamento }) => {
  const todas = [...CONVERSAS, ...Array.from({ length: 17 }, (_, i) => ({ chatid: `x${i}`, telefone: `55119000000${String(i).padStart(2, "0")}`, nome: null }))];
  const pagina = todas.slice(deslocamento, deslocamento + 20);
  return { conversas: pagina, vieram: pagina.length, total: todas.length };
};
const buscar = async (_n, chatid) => MENSAGENS[chatid] ?? [];

test("sincronização: traz todas as conversas, com as mídias, e deixa a IA desligada em todas", async () => {
  const r = await sincronizarAgente(agente.id, { recomecar: true, listar, buscar });
  assert.equal(r.acabou, true);
  assert.equal(r.conversas, 20);
  assert.equal(r.novas, 20); // todas entram, até as sem mensagem
  assert.equal(r.pausadas, 20);
  assert.equal(r.importadas, 6);

  const ana = await db.leadDoAgente(agente.id, ["5511911112222"]);
  const caio = await db.leadDoAgente(agente.id, ["5511933334444"]);
  assert.equal(await iaPausada(ana.id), MOTIVO_HUMANO);
  assert.equal(await iaPausada(caio.id), MOTIVO_SINCRONIZADA);
  const [foto] = await db.midiasDaConversa(caio.id);
  assert.deepEqual([foto.tipo, foto.message_id, foto.numero_wa], ["imagem", "c3", "rastreio"]);
  assert.equal((await db.historicoConversa(caio.id)).at(-1).msg_id, "c3");
  const historico = await db.historicoConversa(ana.id);
  assert.deepEqual(historico.map((h) => h.autor), ["lead", "nos"]);
  assert.equal(new Date(historico[0].quando).getTime(), T); // com a data real da mensagem

  // De novo: nada duplica.
  const r2 = await sincronizarAgente(agente.id, { recomecar: true, listar, buscar });
  assert.equal(r2.importadas, 0);
  assert.equal(r2.novas, 0);
  assert.equal((await db.historicoConversa(ana.id)).length, 2);
});

test("webhook: você respondeu pelo celular no número do agente e a IA para naquela conversa", async () => {
  const aviso = { EventType: "messages", message: { messageid: "h1", chatid: "5511977778888@s.whatsapp.net", fromMe: true, text: "Eva, te ligo já", messageTimestamp: T + 120_000 } };
  assert.equal(await processarWebhookUazap(aviso, campanha, "rastreio"), 0);
  const eva = await db.leadDoAgente(agente.id, ["5511977778888"]);
  assert.equal(await iaPausada(eva.id), MOTIVO_HUMANO);
  assert.equal((await db.historicoConversa(eva.id)).at(-1).texto, "Eva, te ligo já");
  // Áudio mandado pelo celular: entra com o rótulo e a mídia.
  await processarWebhookUazap({ EventType: "messages", message: { messageid: "h2", chatid: "5511977778888@s.whatsapp.net", fromMe: true, messageType: "AudioMessage", mediaType: "ptt", content: { mimetype: "audio/ogg", seconds: 7 }, messageTimestamp: T + 180_000 } }, campanha, "rastreio");
  assert.equal((await db.historicoConversa(eva.id)).at(-1).texto, "[áudio]");
  assert.equal((await db.midiasDaConversa(eva.id))[0].tipo, "audio");
  // Mensagem enviada pelo sistema (API) não conta como atendimento humano.
  assert.equal(extrairEnvioHumanoUazap({ EventType: "messages", message: { ...aviso.message, wasSentByApi: true } }), null);
});

test("uazap: telefone da conversa ignora grupo e @lid sem telefone", () => {
  assert.equal(telefoneDaConversa({ wa_chatid: "5511999998888@s.whatsapp.net" }), "5511999998888");
  assert.equal(telefoneDaConversa({ wa_chatid: "1203@g.us", wa_isGroup: true }), null);
  assert.equal(telefoneDaConversa({ wa_chatid: "123@lid" }), null);
  assert.equal(telefoneDaConversa({ wa_chatid: "123@lid", phone: "+55 11 99999-8888" }), "5511999998888");
});

test("uazap: reconhece foto, vídeo, documento, figurinha e localização; foto sem texto chega ao agente", async () => {
  const tipo = (messageType, mediaType, content = {}) => midiaDaMensagemUazap({ messageType, mediaType, content });
  assert.equal(tipo("ImageMessage", "image").tipo, "imagem");
  assert.equal(tipo("VideoMessage", "video").tipo, "video");
  assert.equal(tipo("StickerMessage", "sticker").tipo, "figurinha");
  const doc = tipo("DocumentMessage", "document", { fileName: "proposta.pdf", mimetype: "application/pdf" });
  assert.deepEqual([doc.tipo, doc.nome, doc.mime], ["documento", "proposta.pdf", "application/pdf"]);
  assert.deepEqual(tipo("LocationMessage", "", { degreesLatitude: -23.5, degreesLongitude: -46.8, name: "Osasco" }).dados, { lat: -23.5, lng: -46.8, local: "Osasco" });
  assert.equal(midiaDaMensagemUazap({ messageType: "Conversation", text: "oi" }), null);

  const foto = extrairMensagemUazap({ EventType: "messages", message: { messageid: "f1", chatid: "5511933334444@s.whatsapp.net", messageType: "ImageMessage", mediaType: "image", text: "" } });
  assert.equal(foto.texto, "[imagem]");
  assert.equal(foto.soMidia, true);
  // Conversa do agente (a do Caio está com a IA desligada): a foto entra na conversa com a mídia.
  await processarWebhookUazap({ EventType: "messages", message: { messageid: "f1", chatid: "5511933334444@s.whatsapp.net", messageType: "ImageMessage", mediaType: "image", text: "" } }, campanha, "rastreio");
  const caio = await db.leadDoAgente(agente.id, ["5511933334444"]);
  assert.ok((await db.midiasDaConversa(caio.id)).some((m) => m.message_id === "f1"));
  assert.equal((await db.historicoConversa(caio.id)).at(-1).texto, "[imagem]");
});
