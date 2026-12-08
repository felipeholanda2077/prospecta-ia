import { test } from "node:test";
import assert from "node:assert/strict";

process.env.DB_PATH = ":memory:";
process.env.TZ = "America/Sao_Paulo";
for (const k of ["UAZAP_URL", "UAZAP_TOKEN", "NOTIFICAR_EMAIL", "MODO_TESTE_EMAIL", "MODO_TESTE_WHATSAPP"]) delete process.env[k];
const db = await import("../src/db.js");
const agentes = await import("../src/respostas/agentes.js");
const { sincronizarAgente, MOTIVO_HUMANO } = await import("../src/respostas/sincronizarWhatsapp.js");
const { processarWebhookUazap } = await import("../src/respostas/whatsapp.js");
const { iaPausada } = await import("../src/respostas/processar.js");
const { telefoneDaConversa, extrairEnvioHumanoUazap } = await import("../src/envio/uazap.js");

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

test("sincronização: importa o histórico e para a IA só onde alguém já atendeu pelo celular", async () => {
  const r = await sincronizarAgente(agente.id, { recomecar: true, listar, buscar });
  assert.equal(r.acabou, true);
  assert.equal(r.conversas, 20);
  assert.equal(r.novas, 3); // conversa sem mensagem nenhuma não vira lead
  assert.equal(r.pausadas, 1);
  assert.equal(r.importadas, 5);

  const ana = await db.leadDoAgente(agente.id, ["5511911112222"]);
  const caio = await db.leadDoAgente(agente.id, ["5511933334444"]);
  assert.equal(await iaPausada(ana.id), MOTIVO_HUMANO);
  assert.ok(!(await iaPausada(caio.id)));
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
  const caio = await db.leadDoAgente(agente.id, ["5511933334444"]);
  assert.ok(!(await iaPausada(caio.id)));
  const aviso = { EventType: "messages", message: { messageid: "h1", chatid: "5511933334444@s.whatsapp.net", fromMe: true, text: "Caio, te ligo já", messageTimestamp: T + 120_000 } };
  assert.equal(await processarWebhookUazap(aviso, campanha, "rastreio"), 0);
  assert.equal(await iaPausada(caio.id), MOTIVO_HUMANO);
  assert.equal((await db.historicoConversa(caio.id)).at(-1).texto, "Caio, te ligo já");
  // Mensagem enviada pelo sistema (API) não conta como atendimento humano.
  assert.equal(extrairEnvioHumanoUazap({ EventType: "messages", message: { ...aviso.message, wasSentByApi: true } }), null);
});

test("uazap: telefone da conversa ignora grupo e @lid sem telefone", () => {
  assert.equal(telefoneDaConversa({ wa_chatid: "5511999998888@s.whatsapp.net" }), "5511999998888");
  assert.equal(telefoneDaConversa({ wa_chatid: "1203@g.us", wa_isGroup: true }), null);
  assert.equal(telefoneDaConversa({ wa_chatid: "123@lid" }), null);
  assert.equal(telefoneDaConversa({ wa_chatid: "123@lid", phone: "+55 11 99999-8888" }), "5511999998888");
});
