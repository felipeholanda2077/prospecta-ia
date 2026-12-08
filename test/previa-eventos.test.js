import { test } from "node:test";
import assert from "node:assert/strict";

process.env.DB_PATH = ":memory:";
process.env.TZ = "America/Sao_Paulo";
const db = await import("../src/db.js");
const { eventoDaPrevia, ajusteDaPrevia, rodadaDaPreviaAberta, mensagemSobreAPrevia } = await import("../src/vendas/eventosPrevia.js");
const { paginaDaPrevia, servicosDaBio, ferramentaDoRamo } = await import("../src/vendas/previa.js");
const { textosDaBio } = await import("../src/descoberta/instagram.js");

const novoLead = async (extra = {}) => {
  const id = await db.criarLeadDeContato({ nome: "Studio Teste", whatsapp: "+55 11 99999-0000", origem: "maps", ...extra });
  return db.buscarLead(id);
};

test("primeira abertura avisa; segunda logo em seguida não", async () => {
  const lead = await novoLead();
  const avisos = [];
  const avisar = async (a) => avisos.push(a);
  assert.equal((await eventoDaPrevia(lead, "abriu", null, { avisar })).avisou, true);
  assert.equal((await eventoDaPrevia(lead, "abriu", null, { avisar })).avisou, false);
  await eventoDaPrevia(lead, "rolou", 90, { avisar });
  await eventoDaPrevia(lead, "tempo", 75, { avisar });
  await eventoDaPrevia(lead, "cta", null, { avisar });
  assert.equal(avisos.length, 2);
  assert.match(avisos[1], /Quero este site no ar/);
  const r = (await db.resumosDaPrevia([lead.id]))[lead.id];
  assert.deepEqual([r.aberturas, r.rolou, r.segundos, r.cliques], [2, 90, 75, 1]);
  const [comResumo] = (await db.listarLeads([lead.status])).filter((l) => l.id === lead.id);
  assert.equal(comResumo.previa.aberturas, 2);
});

test("tipo desconhecido é ignorado", async () => {
  const lead = await novoLead();
  assert.equal((await eventoDaPrevia(lead, "hackear")).ok, false);
});

test("pedido de ajuste vira resposta quente", async () => {
  const lead = await novoLead();
  const r = await ajusteDaPrevia(lead, "Trocar a cor para azul", { avisar: async () => {} });
  assert.equal(r.ok, true);
  const resp = await db.buscarResposta(r.respostaId);
  assert.match(resp.texto, /Pedido de ajuste na prévia do site\] Trocar a cor para azul/);
  assert.equal(resp.temperatura, "quente");
  assert.equal((await ajusteDaPrevia(lead, " ", { avisar: async () => {} })).ok, false);
});

test("quem abriu há mais de 24h e ficou calado ganha uma mensagem sugerida, uma vez", async () => {
  const lead = await novoLead({ nome: "Pet Feliz" });
  await db.registrarEventoPrevia(lead.id, "abriu");
  await db.consultar("UPDATE previa_eventos SET criado_em = now() - interval '30 hours' WHERE lead_id = $1", [lead.id]);
  const r1 = await rodadaDaPreviaAberta();
  assert.ok(r1.criadas >= 1);
  const [m] = await db.consultar("SELECT * FROM mensagens WHERE lead_id = $1", [lead.id]);
  assert.equal(m.status, "rascunho");
  assert.match(m.corpo, /prévia do site da Pet Feliz/);
  const r2 = await rodadaDaPreviaAberta();
  assert.equal((await db.consultar("SELECT count(*)::int AS n FROM mensagens WHERE lead_id = $1", [lead.id]))[0].n, 1);
  assert.equal(r2.criadas, 0);
  assert.match(mensagemSobreAPrevia({ nome: "X", pais: "PT" }), /Conseguiu ver com calma/);
});

test("bio do Instagram: frase e serviços, sem contato", () => {
  const b = textosDaBio("Empreendedor(a)\n👁️ Extensão de Cílios\n✨ Design de Sobrancelhas\n🤍 Realçando sua beleza com delicadeza\n📍 Carapicuíba\nwa.me/11921594220");
  assert.deepEqual(b.servicos, ["Extensão de Cílios", "Design de Sobrancelhas"]);
  assert.equal(b.frase, "Realçando sua beleza com delicadeza");
  const s = servicosDaBio(b.servicos, [["Sobrancelhas", "Design e coloração."], ["Cabelo", "Corte."]]);
  assert.deepEqual(s[1], ["Design de Sobrancelhas", "Design e coloração."]);
  assert.equal(s.at(-1)[0], "Cabelo");
});

test("a página traz a ferramenta do ramo, o antes e depois, o ajuste e a medição", () => {
  const lead = { nome: "Eva Burger", nicho: "hamburgueria", cidade: "Carapicuíba - SP", token: "tk1", whatsapp: "11956386255" };
  const html = paginaDaPrevia(lead, { telefoneMarca: "11925779432", dados: { bioFrase: "Hambúrguer artesanal de verdade", bioServicos: ["Smash burger", "Hot dog"] } });
  assert.match(html, /Monte o seu pedido/);
  assert.match(html, /data-zap="https:\/\/wa\.me\/5511956386255"/);
  assert.match(html, /Quem procura hamburgueria em Carapicuíba no Google/);
  assert.match(html, /data-url="\/previa\/tk1\/ajuste"/);
  assert.match(html, /"\/evento"/);
  assert.match(html, /Hambúrguer artesanal de verdade/);
  assert.match(html, /<h3>Smash burger<\/h3>/);
  assert.equal(ferramentaDoRamo("🦷").titulo, "Agende a sua avaliação");
  // Sem WhatsApp da empresa não há ferramenta (o pedido não teria para onde ir).
  assert.doesNotMatch(paginaDaPrevia({ ...lead, whatsapp: null }, { dados: {} }), /id="pedir"/);
});
