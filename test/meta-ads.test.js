import { test } from "node:test";
import assert from "node:assert/strict";

process.env.DB_PATH = ":memory:";
process.env.PAINEL_SENHA = "senha-de-teste-1234";
const db = await import("../src/db.js");
const meta = await import("../src/vendas/metaAds.js");

/** Meta de mentira: responde pelo caminho e guarda o que recebeu. `falhar` faz um caminho dar erro. */
function metaFalsa({ contas = [{ account_id: "123", name: "DR Monitora", currency: "BRL", account_status: 1 }], falhar = null } = {}) {
  const chamadas = [];
  const buscar = async (url, opcoes = {}) => {
    const u = new URL(url);
    const caminho = u.pathname.replace(/^\/v[\d.]+\//, "");
    const params = Object.fromEntries(opcoes.body ? new URLSearchParams(opcoes.body) : u.searchParams);
    chamadas.push({ metodo: opcoes.method ?? "GET", caminho, params });
    const ok = (dados) => ({ ok: true, status: 200, json: async () => dados });
    if (falhar && caminho.endsWith(falhar)) return { ok: false, status: 400, json: async () => ({ error: { message: "Invalid parameter", error_user_msg: "A página não tem WhatsApp ligado" } }) };
    if (caminho === "me") return ok({ id: "1", name: "Sistema" });
    if (caminho === "me/adaccounts") return ok({ data: contas });
    if (caminho === "me/accounts") return ok({ data: [{ id: "555", name: "DR Monitora Bruno" }] });
    if (caminho === "search") {
      const q = params.q;
      if (q === "Cidade Inventada") return ok({ data: [] });
      return ok({ data: [{ key: `k-${q}`, name: q, type: "city", country_code: "BR", region: "São Paulo" }] });
    }
    if (caminho.endsWith("/adimages")) return ok({ images: { bytes: { hash: "HASH1" } } });
    if (caminho.endsWith("/campaigns")) return ok({ id: "C1" });
    if (caminho.endsWith("/adsets")) return ok({ id: "S1" });
    if (caminho.endsWith("/adcreatives")) return ok({ id: "CR1" });
    if (caminho.endsWith("/ads")) return ok({ id: "A1" });
    if (caminho === "C1/insights") return ok({ data: [{ spend: "12.5", reach: "900", impressions: "1500", clicks: "40", actions: [{ action_type: "onsite_conversion.messaging_conversation_started_7d", value: "7" }] }] });
    if (caminho === "C1") return ok(opcoes.method === "GET" || !opcoes.method ? { effective_status: "ACTIVE" } : { success: true });
    return ok({});
  };
  return { buscar, chamadas };
}

const TOKEN = "EAAB".padEnd(60, "x");
const DADOS = {
  nome: "Bruno · WhatsApp", paginaId: "555", destino: "whatsapp", texto: "Seu carro protegido", orcamentoDiario: "10", dias: "5",
  imagem: `data:image/jpeg;base64,${"A".repeat(2000)}`, agenteId: 7,
  lugares: "Barueri\nOsasco\nZona Sul de SP\nCentro de SP\nCidade Inventada",
};

test("meta ads: conecta, guarda o token criptografado e lê as páginas", async () => {
  const { buscar } = metaFalsa();
  await assert.rejects(meta.conectar({ token: "curto" }, { buscar }), /token/);
  const s = await meta.conectar({ token: TOKEN }, { buscar });
  assert.equal(s.conectado, true);
  assert.equal(s.conta.id, "act_123");
  assert.deepEqual(s.paginas.map((p) => p.id), ["555"]);
  assert.ok(!JSON.stringify(await db.lerConfig("meta_ads")).includes(TOKEN)); // nunca em texto puro
});

test("meta ads: com várias contas, pede para escolher", async () => {
  const { buscar } = metaFalsa({ contas: [{ account_id: "1", name: "A", account_status: 1 }, { account_id: "2", name: "B", account_status: 1 }] });
  const r = await meta.conectar({ token: TOKEN }, { buscar });
  assert.equal(r.escolherConta, true);
  const s = await meta.conectar({ token: TOKEN, contaId: "act_2" }, { buscar });
  assert.equal(s.conta.nome, "B");
  await meta.conectar({ token: TOKEN }, { buscar: metaFalsa().buscar }); // volta para a conta única dos outros testes
});

test("meta ads: cria o anúncio de WhatsApp pausado e só liga no final, com cidades e regiões de SP", async () => {
  const { buscar, chamadas } = metaFalsa();
  await assert.rejects(meta.criarAnuncio({ ...DADOS, orcamentoDiario: "2" }, { buscar }), /mínimo/);
  const agora = new Date("2026-12-08T12:00:00Z");
  const c = await meta.criarAnuncio(DADOS, { buscar, agora });
  assert.equal(c.id, "C1");
  assert.deepEqual(c.naoAchados, ["Cidade Inventada"]);

  const campanha = chamadas.find((x) => x.caminho === "act_123/campaigns");
  assert.equal(campanha.params.objective, "OUTCOME_ENGAGEMENT");
  assert.equal(campanha.params.status, "PAUSED");
  const conjunto = chamadas.find((x) => x.caminho === "act_123/adsets").params;
  assert.equal(conjunto.daily_budget, "1000"); // R$ 10 em centavos
  assert.equal(conjunto.destination_type, "WHATSAPP");
  assert.equal(new Date(conjunto.end_time) - new Date(conjunto.start_time), 5 * 24 * 3600_000);
  const geo = JSON.parse(conjunto.targeting).geo_locations;
  assert.deepEqual(geo.cities.map((x) => x.key), ["k-Barueri", "k-Osasco"]);
  assert.equal(geo.custom_locations.length, 3); // Zona Sul (2 pontos) + Centro
  const criativo = JSON.parse(chamadas.find((x) => x.caminho === "act_123/adcreatives").params.object_story_spec);
  assert.equal(criativo.link_data.call_to_action.type, "WHATSAPP_MESSAGE");
  assert.equal(criativo.link_data.image_hash, "HASH1");
  // A última chamada liga a campanha.
  assert.deepEqual([chamadas.at(-1).caminho, chamadas.at(-1).params.status], ["C1", "ACTIVE"]);

  const lista = await meta.campanhas({ agenteId: 7, buscar });
  assert.equal(lista[0].conversas, 7);
  assert.equal(lista[0].gasto, 12.5);
  assert.equal((await meta.campanhas({ agenteId: 8, buscar })).length, 0);
});

test("meta ads: se a Meta recusar uma parte, apaga a campanha criada e explica", async () => {
  const { buscar, chamadas } = metaFalsa({ falhar: "/adcreatives" });
  await assert.rejects(meta.criarAnuncio(DADOS, { buscar }), /WhatsApp está ligado à página/);
  assert.ok(chamadas.some((x) => x.metodo === "DELETE" && x.caminho === "C1"));
});

test("meta ads: destino link leva para wa.me e otimiza para cliques", async () => {
  const { buscar, chamadas } = metaFalsa();
  await assert.rejects(meta.criarAnuncio({ ...DADOS, destino: "link", whatsapp: "" }, { buscar }), /WhatsApp/);
  await meta.criarAnuncio({ ...DADOS, destino: "link", whatsapp: "+55 (11) 98888-7777" }, { buscar });
  const criativo = JSON.parse(chamadas.find((x) => x.caminho === "act_123/adcreatives").params.object_story_spec);
  assert.equal(criativo.link_data.link, "https://wa.me/5511988887777");
  assert.equal(chamadas.find((x) => x.caminho === "act_123/adsets").params.optimization_goal, "LINK_CLICKS");
});

test("meta ads: a conta que o cliente conecta pelo CRM é só dele e não usa a da FluxDeck", async () => {
  const { buscar } = metaFalsa({ contas: [{ account_id: "999", name: "Conta do Bruno", currency: "BRL", account_status: 1 }] });
  // Sem conectar, o agente não usa a conta da FluxDeck (que está conectada nos outros testes).
  assert.equal((await meta.estado({ buscar, dono: 5 })).conectado, false);
  await assert.rejects(meta.criarAnuncio(DADOS, { buscar, dono: 5 }), /Conecte a conta/);
  const s = await meta.conectar({ token: TOKEN }, { buscar, dono: 5 });
  assert.equal(s.conta.nome, "Conta do Bruno");
  assert.equal((await meta.estado({ buscar, comPaginas: false })).conta.nome, "DR Monitora"); // a da FluxDeck não mudou
  const c = await meta.criarAnuncio({ ...DADOS, agenteId: 5 }, { buscar, dono: 5 });
  assert.equal(c.conta, "act_999");
  assert.equal((await meta.campanhas({ buscar, dono: 5 })).length, 1);
  assert.ok(!(await meta.campanhas({ buscar })).some((x) => x.conta === "act_999"));
  await assert.rejects(meta.mudarSituacao(c.id, false, { buscar, dono: 6 }), /Conecte a conta/); // outro agente não mexe
  await meta.desconectar({ dono: 5 });
  assert.equal((await meta.estado({ buscar, dono: 5 })).conectado, false);
  assert.equal((await meta.estado({ buscar, comPaginas: false })).conectado, true);
});
