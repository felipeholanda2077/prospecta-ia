import { test } from "node:test";
import assert from "node:assert/strict";

process.env.DB_PATH = ":memory:";
process.env.TZ = "America/Sao_Paulo";
for (const k of ["UAZAP_URL", "UAZAP_TOKEN", "NOTIFICAR_EMAIL", "MODO_TESTE_EMAIL", "MODO_TESTE_WHATSAPP"]) delete process.env[k];
const db = await import("../src/db.js");
const agentes = await import("../src/respostas/agentes.js");
const prosp = await import("../src/respostas/prospeccaoAgente.js");
const { processarWebhookUazap } = await import("../src/respostas/whatsapp.js");

await db.gravarConfig("uazap", { numeros: [{ id: "rastreio", nome: "Rastreio", url: "https://x.uazapi.com", token: "B", segredoWebhook: "s2" }] });
const agente = await agentes.salvarAgente(null, { nome: "Bruno", prompt: "Você é o Bruno da DR Monitora", numeros: ["rastreio"], ligado: true });

// Terça-feira, 10h em São Paulo.
const AGORA = new Date("2026-12-08T13:00:00Z");
const maps = async (termo, cidade) => [
  { place_id: `p-${termo}-${cidade}-1`, nome: `Trans ${cidade} - Matriz`, telefone: "(11) 98888-0001" },
  { place_id: `p-${termo}-${cidade}-2`, nome: "Fixo Sem WhatsApp", telefone: "(11) 4000-0002" },
  { place_id: `p-${termo}-${cidade}-3`, nome: "Sem telefone", telefone: null },
];
const verificar = async (numeros) => numeros.map((n) => ({ consulta: n, existe: n.endsWith("0001"), numero: n }));
const enviados = [];
const enviar = async (para, texto, { numeroId }) => {
  enviados.push({ para, texto, numeroId });
  return `msg-${enviados.length}`;
};

test("prospecção do agente: vem com os textos da DR Monitora e só liga com tudo preenchido", async () => {
  const cfg = await prosp.lerConfig(agente);
  assert.equal(cfg.ligada, false);
  assert.match(cfg.mensagens.frota, /DR Monitora/);
  assert.match(cfg.mensagens.pessoa, /55,90/);
  await assert.rejects(prosp.salvarConfig(agente.id, { ligada: true, cidades: "" }), /cidade/);
  const salva = await prosp.salvarConfig(agente.id, {
    ligada: true, cidades: "Osasco\nBarueri", categorias: [{ termo: "transportadora", grupo: "frota", fonte: "maps" }], intervaloMin: 10, intervaloMax: 5,
  });
  assert.equal(salva.intervaloMax, 10); // o máximo nunca fica abaixo do mínimo
  assert.equal(prosp.mensagemPara(salva, { nome: "Trans Osasco - Matriz", cidade: "Osasco", grupo: "frota" }).includes("Vi a Trans Osasco aqui em Osasco"), true);
});

test("prospecção do agente: acha, confere o WhatsApp, manda uma por vez e a resposta cai no agente", async () => {
  const r1 = await prosp.rodada({ agora: AGORA, maps, verificar, enviar });
  assert.equal(r1[0].busca.novos, 1); // só o celular com WhatsApp
  assert.equal(r1[0].envio.enviado, "Trans Osasco - Matriz");
  assert.equal(enviados.length, 1);
  assert.equal(enviados[0].numeroId, "rastreio");
  assert.equal(enviados[0].para, "5511988880001");

  // Logo em seguida: ainda não é a vez (intervalo sorteado entre as mensagens).
  const r2 = await prosp.rodada({ agora: new Date(AGORA.getTime() + 60_000), maps, verificar, enviar });
  assert.equal(r2[0].envio.motivo, "esperando a vez");

  // Mesmo número achado de novo em outra cidade não entra duas vezes.
  const lead = await db.leadDoAgente(agente.id, ["5511988880001"]);
  assert.equal(lead.status, "contatado");
  assert.equal(lead.numero_wa, "rastreio");
  assert.equal((await db.resumoDosProspectos(agente.id)).enviado, 1);

  // A empresa respondeu: a conversa é do agente (que está com a IA de mentira).
  const respostas = [];
  await processarWebhookUazap(
    { EventType: "messages", message: { messageid: "R1", chatid: "5511988880001@s.whatsapp.net", text: "Quanto custa para 5 caminhões?", senderName: "Trans" } },
    { empresa: { nome: "X" }, servicos: [], limites: { horarioComercial: { inicio: 0, fim: 24 } }, automacao: { respostaAutomatica: true } },
    "rastreio",
    { responderAgente: async (ctx) => { respostas.push(ctx); throw new Error("parar aqui"); } },
  ).catch(() => {});
  const historico = await db.historicoConversa(lead.id);
  assert.deepEqual(historico.map((h) => h.autor), ["nos", "lead"]);
  assert.equal(respostas.length, 1); // o agente foi chamado para responder
});

test("prospecção do agente: fora do horário e no fim de semana não manda", async () => {
  const sabado = new Date("2026-12-12T13:00:00Z");
  await db.gravarEstado(`prospeccao_agente_vez:${agente.id}`, "0");
  const r = await prosp.rodada({ agora: sabado, maps, verificar, enviar });
  assert.equal(r[0].envio.motivo, "fora do horário");
  const noite = new Date("2026-12-08T23:30:00Z");
  assert.equal((await prosp.rodada({ agora: noite, maps, verificar, enviar }))[0].envio.motivo, "fora do horário");
});

test("prospecção do agente: o painel diz o que falta e 'Buscar agora' enche a fila sem enviar", async () => {
  const desligado = await agentes.salvarAgente(agente.id, { ligado: false });
  await prosp.salvarConfig(desligado.id, { ligada: true, cidades: "Carapicuíba", categorias: [{ termo: "autoescola", grupo: "frota", fonte: "maps" }] });
  const p = await prosp.painel(desligado.id, { agora: AGORA });
  assert.equal(p.situacao.agenteLigado, false);
  assert.equal(p.situacao.noHorario, true);
  // Com a IA desligada a prospecção roda do mesmo jeito (as respostas ficam para você no CRM).
  await db.gravarEstado(`prospeccao_agente_vez:${desligado.id}`, "0");
  const r = await prosp.rodada({ agora: AGORA, maps, verificar, enviar });
  assert.equal(r.length, 1);
  assert.ok(r[0].busca); // buscou e chegou à etapa de envio (a fila deste teste estava vazia)
  assert.equal(r[0].envio.motivo, "fila vazia");
  // O botão busca na hora (sem enviar), e a última busca aparece no painel.
  const antes = enviados.length;
  const maps2 = async () => [{ place_id: "p-novo", nome: "Autoescola Nova", telefone: "(11) 97777-0001" }];
  const busca = await prosp.buscarAgora(desligado.id, { agora: AGORA, maps: maps2, verificar });
  assert.equal(busca.novos, 1);
  assert.equal(enviados.length, antes);
  assert.equal((await prosp.painel(desligado.id)).situacao.ultima.busca.novos, 1);
  // Na rodada seguinte a mensagem sai, com a IA desligada.
  const r2 = await prosp.rodada({ agora: AGORA, maps: maps2, verificar, enviar });
  assert.equal(r2[0].envio.enviado, "Autoescola Nova");
  assert.equal(enviados.at(-1).para, "5511977770001");
});

test("prospecção do agente: se o Google recusar a chave, busca pela SerpApi", async () => {
  const google = async () => { throw new Error('Google Places respondeu 403: {"error":{"status":"PERMISSION_DENIED"}}'); };
  const serpapi = async () => ({ empresas: [{ nome: "Trans SerpApi", telefone: "11999990000" }] });
  assert.equal((await prosp.buscarNoMaps("transportadora", "Osasco", { google, serpapi, chave: "x" }))[0].nome, "Trans SerpApi");
  const semSerp = async () => ({ empresas: [], aviso: "SerpApi sem chave" });
  await assert.rejects(prosp.buscarNoMaps("transportadora", "Osasco", { google, serpapi: semSerp, chave: "x" }), /recusou a chave.*SerpApi sem chave/);
});

test("prospecção do agente: busca que falha não gasta o limite do dia", async () => {
  const falha = async () => { throw new Error("Google Places respondeu 403"); };
  for (let i = 0; i < 14; i++) {
    const b = await prosp.buscarAgora(agente.id, { agora: new Date("2026-12-09T13:00:00Z"), maps: falha, verificar });
    assert.match(b.erro, /403/);
  }
  // 14 falhas e ainda dá para buscar: só as que dão certo contam.
  const ok = await prosp.buscarAgora(agente.id, { agora: new Date("2026-12-09T13:00:00Z"), maps: async () => [], verificar });
  assert.equal(ok.erro, undefined);
});

test("CRM: empresa disparada que ainda não respondeu aparece na lista do agente, com a última mensagem", async () => {
  const lista = await db.conversasSemRespostaDoAgente(agente.id);
  const nova = lista.find((c) => c.nome === "Autoescola Nova");
  assert.ok(nova);
  assert.equal(nova.origem, "prospeccao_agente");
  assert.equal(nova.ultima.autor, "nos");
  assert.match(nova.ultima.texto, /DR Monitora|Bruno/);
  // Quem já respondeu não aparece aqui (vem pela lista normal de conversas).
  assert.ok(!lista.some((c) => c.whatsapp === "5511988880001"));
});
