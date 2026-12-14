import { test } from "node:test";
import assert from "node:assert/strict";

process.env.DB_PATH = ":memory:";
process.env.TZ = "America/Sao_Paulo";
process.env.URL_PUBLICA = "https://painel.exemplo.com";
const db = await import("../src/db.js");
const diario = await import("../src/conteudo/diario.js");
const { postarNoInstagram, assinaturaDaMidia, legendaDoPost, MAX_TENTATIVAS } = await import("../src/conteudo/instagram.js");
const { conectarInstagram, statusDaConexao, renovarTokenSePreciso, criarContainer } = await import("../src/envio/instagram.js");

const campanha = { empresa: { nome: "FluxDeck", diferenciais: [] }, servicos: [] };
const conteudo = {
  tema: "Site lento", gancho: "Seu site espanta clientes?", legenda: "Três sinais.\n\nComenta aqui!",
  hashtags: ["empreendedorismo", "fluxdeck"], hashtags_extras: [], audio: "", narracao: "",
  slides: [{ titulo: "Seu site espanta clientes?", texto: "", destaque: "clientes" }, { titulo: "Chama no direct", texto: "", destaque: "" }],
};
const criarPost = async (dia, formato = "carrossel") => db.criarPost({ dia, formato, pilar: "erro", tema: conteudo.tema, conteudo });

/** API do Instagram de mentira: guarda as chamadas e devolve o status pedido. */
function apiFalsa({ status = ["FINISHED"], falhar = null } = {}) {
  const chamadas = [];
  return {
    chamadas,
    lerConexao: async () => ({ token: "IGtoken", host: "graph.instagram.com", igId: "17841" }),
    criarContainer: async (conexao, dados) => {
      chamadas.push(["criar", dados]);
      if (falhar) throw new Error(falhar);
      return `container-${chamadas.length}`;
    },
    statusDoContainer: async (conexao, id) => {
      chamadas.push(["status", id]);
      return { codigo: status.length > 1 ? status.shift() : status[0] };
    },
    publicarContainer: async (conexao, id) => {
      chamadas.push(["publicar", id]);
      return { id: "midia-1", link: "https://www.instagram.com/p/abc/" };
    },
  };
}
const arquivosFalsos = async (post) => post.formato === "reels"
  ? [{ chave: `post-${post.id}-reels.mp4`, tipo: "video/mp4", dados: Buffer.from("video") }]
  : [1, 2].map((i) => ({ chave: `post-${post.id}-${i}.jpg`, tipo: "image/jpeg", dados: Buffer.from(`img${i}`) }));

test("instagram: o Reels vai com a capa, por link assinado, e ela não entra como mídia", async () => {
  const id = await criarPost("2026-11-01", "reels");
  const api = apiFalsa();
  const arquivos = async (post) => [
    { chave: `post-${post.id}-reels.mp4`, tipo: "video/mp4", dados: Buffer.from("video") },
    { chave: `post-${post.id}-capa.jpg`, tipo: "image/jpeg", dados: Buffer.from("capa"), capa: true },
  ];
  assert.equal((await postarNoInstagram(id, campanha, { api, arquivos, esperaMs: 0 })).instagram, "postado");
  const [, dados] = api.chamadas[0];
  assert.equal(dados.urls.length, 1);
  assert.match(dados.urls[0], /reels\.mp4\?a=/);
  assert.equal(dados.capaUrl, `https://painel.exemplo.com/api/midia/post-${id}-capa.jpg?a=${assinaturaDaMidia(`post-${id}-capa.jpg`)}`);

  // Na API, a capa vai como cover_url; sem capa, o campo nem aparece.
  const original = globalThis.fetch;
  const corpos = [];
  globalThis.fetch = async (url, o) => (corpos.push(JSON.parse(o.body)), new Response(JSON.stringify({ id: "c1" })));
  try {
    const conexao = { token: "t", host: "graph.facebook.com", igId: "17841" };
    await criarContainer(conexao, { formato: "reels", urls: ["https://v"], capaUrl: "https://c", legenda: "x" });
    await criarContainer(conexao, { formato: "reels", urls: ["https://v"], legenda: "x" });
  } finally {
    globalThis.fetch = original;
  }
  assert.equal(corpos[0].cover_url, "https://c");
  assert.equal("cover_url" in corpos[1], false);
});

test("instagram: carrossel publicado com as imagens por link assinado e a legenda com hashtags", async () => {
  const id = await criarPost("2026-11-02");
  const api = apiFalsa();
  let guardadas;
  const arquivos = async (post) => {
    const a = await arquivosFalsos(post);
    guardadas = a.map((x) => x.chave);
    return a;
  };
  const r = await postarNoInstagram(id, campanha, { api, arquivos, esperaMs: 0 });
  assert.equal(r.instagram, "postado");
  assert.equal(r.link, "https://www.instagram.com/p/abc/");

  const [, dados] = api.chamadas[0];
  assert.equal(dados.formato, "carrossel");
  assert.equal(dados.urls.length, 2);
  assert.equal(dados.urls[0], `https://painel.exemplo.com/api/midia/post-${id}-1.jpg?a=${assinaturaDaMidia(`post-${id}-1.jpg`)}`);
  assert.equal(dados.legenda, "Três sinais.\n\nComenta aqui!\n\n#empreendedorismo #fluxdeck");

  const post = await db.buscarPost(id);
  assert.equal(post.status, "postado");
  assert.equal(post.instagram_id, "midia-1");
  assert.equal(post.instagram_container, null);
  // Depois de publicado, os arquivos saem do banco.
  assert.equal(await db.lerMidia(guardadas[0]), null);
  // Rodar de novo não publica duas vezes.
  assert.equal((await postarNoInstagram(id, campanha, { api, arquivos, esperaMs: 0 })).instagram, "postado");
  assert.equal(api.chamadas.filter(([c]) => c === "publicar").length, 1);
});

test("instagram: Reels ainda processando continua na próxima rodada sem criar outro vídeo", async () => {
  const id = await criarPost("2026-11-03", "reels");
  const api = apiFalsa({ status: ["IN_PROGRESS", "IN_PROGRESS", "FINISHED"] });
  const primeira = await postarNoInstagram(id, campanha, { api, arquivos: arquivosFalsos, esperaMs: 0, consultas: 2 });
  assert.equal(primeira.instagram, "processando");
  const guardado = await db.buscarPost(id);
  assert.ok(guardado.instagram_container);
  assert.deepEqual((await db.lerMidia(`post-${id}-reels.mp4`)).dados, Buffer.from("video")); // o Instagram ainda vai baixar

  const segunda = await postarNoInstagram(id, campanha, { api, arquivos: arquivosFalsos, esperaMs: 0 });
  assert.equal(segunda.instagram, "postado");
  assert.equal(api.chamadas.filter(([c]) => c === "criar").length, 1);
  assert.deepEqual(api.chamadas.at(-1), ["publicar", guardado.instagram_container]);
});

test("instagram: erro fica no post, conta as tentativas e a rodada desiste depois do limite", async () => {
  await db.gravarConfig("conteudo", { ativo: true, horarios: [18], postarSozinho: true });
  const id = await criarPost("2026-11-04");
  const api = apiFalsa({ falhar: "Media download has failed" });
  const r = await postarNoInstagram(id, campanha, { api, arquivos: arquivosFalsos, esperaMs: 0 });
  assert.equal(r.instagram, "erro");
  const post = await db.buscarPost(id);
  assert.match(post.instagram_erro, /download has failed/);
  assert.equal(post.instagram_tentativas, 1);
  assert.equal(post.status, "pronto");

  await db.atualizarInstagramDoPost(id, { instagram_tentativas: MAX_TENTATIVAS });
  await db.gravarConfig("instagram", { token: "IGtoken", host: "graph.instagram.com", igId: "1", renovadoEm: new Date().toISOString() });
  const rodada = await diario.rodadaDeConteudo(campanha, { agora: new Date("2026-11-04T21:00:00Z"), postar: () => assert.fail("não tenta de novo") });
  assert.equal(rodada.conteudo, "post das 18h não foi aceito pelo Instagram");
  await db.gravarConfig("instagram", {});
});

test("instagram: a rodada cria o post antes do horário e publica no horário, uma vez por horário", async () => {
  await db.gravarConfig("conteudo", { ativo: true, horarios: [18], postarSozinho: true });
  await db.gravarConfig("instagram", { token: "IGtoken", host: "graph.instagram.com", igId: "1", renovadoEm: new Date().toISOString() });
  const escrever = async () => conteudo;
  const postados = [];
  const postar = async (id) => {
    postados.push(id);
    await db.atualizarStatusPost(id, "postado");
    return { instagram: "postado" };
  };
  const criado = await diario.rodadaDeConteudo(campanha, { agora: new Date("2026-11-05T20:45:00Z"), escrever, postar }); // 17h45
  assert.equal(criado.conteudo, "criado");
  assert.deepEqual(postados, []);

  const publicado = await diario.rodadaDeConteudo(campanha, { agora: new Date("2026-11-05T21:00:00Z"), escrever, postar }); // 18h
  assert.equal(publicado.instagram, "postado");
  assert.deepEqual(postados, [criado.postId]);

  // Um extra criado pelo botão, sem horário vago no dia, não vai para o perfil sozinho.
  await diario.criarPostDeHoje(campanha, { agora: new Date("2026-11-05T21:10:00Z"), escrever });
  const depois = await diario.rodadaDeConteudo(campanha, { agora: new Date("2026-11-05T21:15:00Z"), escrever, postar });
  assert.equal(depois.conteudo, "post das 18h já publicado");
  assert.equal(postados.length, 1);

  // Com "postar sozinho" desligado, o post só fica pronto.
  await db.gravarConfig("conteudo", { ativo: true, horarios: [18], postarSozinho: false });
  await diario.rodadaDeConteudo(campanha, { agora: new Date("2026-11-06T20:45:00Z"), escrever, postar });
  const r = await diario.rodadaDeConteudo(campanha, { agora: new Date("2026-11-06T21:00:00Z"), escrever, postar });
  assert.equal(r.conteudo, "post das 18h já criado");
  assert.equal(postados.length, 1);
  await db.gravarConfig("instagram", {});
});

test("instagram: conectar confere o token na Meta e o painel nunca recebe o token", async () => {
  const original = globalThis.fetch;
  const pedidos = [];
  globalThis.fetch = async (url, opcoes = {}) => {
    pedidos.push({ url: String(url), auth: opcoes.headers?.Authorization });
    if (String(url).includes("refresh_access_token")) return Response.json({ access_token: "IGnovo", expires_in: 5_184_000 });
    return Response.json({ user_id: "17841", username: "fluxdeck" });
  };
  try {
    const r = await conectarInstagram("  IGtoken123 \n");
    assert.deepEqual(r, { conectado: true, usuario: "fluxdeck", expiraEm: null });
    assert.match(pedidos[0].url, /^https:\/\/graph\.instagram\.com\/v\d+\.0\/me\?fields=user_id%2Cusername$/);
    assert.equal(pedidos[0].auth, "Bearer IGtoken123");
    const status = await statusDaConexao();
    assert.equal(status.usuario, "fluxdeck");
    assert.equal(JSON.stringify(status).includes("IGtoken"), false);

    // Renova uma vez por semana.
    assert.equal(await renovarTokenSePreciso(new Date(Date.now() + 3 * 24 * 3600_000)), false);
    assert.equal(await renovarTokenSePreciso(new Date(Date.now() + 8 * 24 * 3600_000)), true);
    assert.equal((await db.lerConfig("instagram")).token, "IGnovo");
  } finally {
    globalThis.fetch = original;
    await db.gravarConfig("instagram", {});
  }
  await assert.rejects(conectarInstagram(""), /Cole o token/);
});

test("instagram: token do login unificado (apps novos da Meta) acha a conta do Instagram direto", async () => {
  const original = globalThis.fetch;
  const pedidos = [];
  globalThis.fetch = async (url) => {
    const u = new URL(url);
    pedidos.push(`${u.host}${u.pathname}?${u.searchParams.get("fields")}`);
    if (u.host !== "graph.facebook.com") return Response.json({ error: { message: "Invalid OAuth access token" } }, { status: 400 });
    if (u.searchParams.get("fields").startsWith("instagram_business_account")) {
      return Response.json({ error: { message: "(#100) Tried accessing nonexisting field (instagram_business_account)" } }, { status: 400 });
    }
    return Response.json({ id: "17841400", username: "fluxdeck", metadata: { type: "instagram_user" } });
  };
  try {
    assert.deepEqual(await conectarInstagram("EAAG token"), { conectado: true, usuario: "fluxdeck", expiraEm: null });
    const salvo = await db.lerConfig("instagram");
    assert.deepEqual([salvo.host, salvo.igId, salvo.token], ["graph.facebook.com", "17841400", "EAAGtoken"]);
    assert.equal(pedidos.length, 4); // procura o token da página e confere a validade do token

    // Token de pessoa sem página ligada: acha a conta pelas permissões guardadas no token.
    pedidos.length = 0;
    globalThis.fetch = async (url) => {
      const u = new URL(url);
      pedidos.push(u.pathname);
      if (u.pathname.endsWith("/me/accounts")) return Response.json({ data: [] });
      if (u.pathname.endsWith("/debug_token")) {
        return Response.json({ data: { expires_at: 1798761600, granular_scopes: [{ scope: "business_management" }, { scope: "instagram_content_publish", target_ids: ["17841499"] }] } });
      }
      if (u.pathname.endsWith("/17841499")) return Response.json({ id: "17841499", username: "fluxdeck.oficial", ig_id: 55 });
      return Response.json({ error: { message: "(#12) username field is deprecated" } }, { status: 400 });
    };
    assert.deepEqual(await conectarInstagram("EAApessoa"), { conectado: true, usuario: "fluxdeck.oficial", expiraEm: "2027-01-01T00:00:00.000Z" });
    assert.equal((await db.lerConfig("instagram")).igId, "17841499");

    // Token de pessoa com a página ligada ao Instagram: guarda o token da página.
    globalThis.fetch = async (url) => {
      const u = new URL(url);
      if (u.pathname.endsWith("/me/accounts")) {
        return Response.json({ data: [{ access_token: "EAApagina", instagram_business_account: { id: "1784", username: "fluxdeck_" } }] });
      }
      if (u.pathname.endsWith("/debug_token")) return Response.json({ data: { expires_at: 0 } });
      return Response.json({ error: { message: "(#100) Tried accessing nonexisting field" } }, { status: 400 });
    };
    assert.deepEqual(await conectarInstagram("EAAexplorer"), { conectado: true, usuario: "fluxdeck_", expiraEm: null });
    assert.equal((await db.lerConfig("instagram")).token, "EAApagina");

    // Com o ID que a Meta mostra ao gerar o token, vai direto na conta.
    pedidos.length = 0;
    globalThis.fetch = async (url) => {
      const u = new URL(url);
      pedidos.push(`${u.host}${u.pathname}`);
      if (u.host === "graph.facebook.com" && u.pathname.endsWith("/17841445857841781")) return Response.json({ id: "17841445857841781", username: "fluxdeck_" });
      return Response.json({ data: {} });
    };
    assert.equal((await conectarInstagram("EAAconta", " 17841445857841781 ")).usuario, "fluxdeck_");
    assert.match(pedidos[0], /graph\.facebook\.com\/v\d+\.0\/17841445857841781$/);

    // Token sem conta nenhuma: explica em vez de conectar.
    globalThis.fetch = async () => Response.json({ error: { message: "Invalid OAuth access token" } }, { status: 400 });
    await assert.rejects(conectarInstagram("EAAerrado"), /Respostas da Meta: como página: Invalid OAuth access token \| como conta do Instagram:/);
  } finally {
    globalThis.fetch = original;
    await db.gravarConfig("instagram", {});
  }
});

test("instagram: legenda respeita o limite de 2.200 caracteres sem perder as hashtags", () => {
  const legenda = legendaDoPost({ conteudo: { ...conteudo, legenda: "a".repeat(5000) } });
  assert.ok(legenda.length <= 2200);
  assert.ok(legenda.endsWith("#empreendedorismo #fluxdeck"));
});

test("instagram: achou a conta pelo ID com o token da pessoa, guarda o da página; token curto vem com aviso", async () => {
  const original = globalThis.fetch;
  const daquiDuasHoras = Math.floor(Date.now() / 1000) + 2 * 3600;
  globalThis.fetch = async (url, opcoes = {}) => {
    const u = new URL(url);
    const token = opcoes.headers?.Authorization?.replace("Bearer ", "");
    if (u.pathname.endsWith("/17841445857841781")) return Response.json({ id: "17841445857841781", username: "fluxdeck_" });
    if (u.pathname.endsWith("/me/accounts")) {
      return Response.json({ data: [{ access_token: "EAAoutra", instagram_business_account: { id: "999" } }, { access_token: "EAApagina", instagram_business_account: { id: "17841445857841781" } }] });
    }
    if (u.pathname.endsWith("/debug_token")) return Response.json({ data: { expires_at: token === "EAApagina" ? 0 : daquiDuasHoras } });
    return Response.json({ error: { message: "inesperado" } }, { status: 400 });
  };
  try {
    const r = await conectarInstagram("EAApessoa", "17841445857841781");
    assert.deepEqual([r.usuario, r.expiraEm, r.aviso], ["fluxdeck_", null, undefined]);
    assert.equal((await db.lerConfig("instagram")).token, "EAApagina");

    // Sem página ligada, fica o token da pessoa; se for o de curta duração, avisa.
    globalThis.fetch = async (url) => {
      const u = new URL(url);
      if (u.pathname.endsWith("/17841445857841781")) return Response.json({ id: "17841445857841781", username: "fluxdeck_" });
      if (u.pathname.endsWith("/me/accounts")) return Response.json({ data: [] });
      if (u.pathname.endsWith("/debug_token")) return Response.json({ data: { expires_at: daquiDuasHoras } });
      return Response.json({ error: { message: "inesperado" } }, { status: 400 });
    };
    const curto = await conectarInstagram("EAApessoa", "17841445857841781");
    assert.match(curto.aviso, /curta duração/);
    assert.equal((await db.lerConfig("instagram")).token, "EAApessoa");
  } finally {
    globalThis.fetch = original;
  }
});

test("instagram: dois posts por dia, às 12h e às 18h, alternando o formato", async () => {
  await db.gravarConfig("conteudo", {});
  assert.deepEqual((await diario.lerConfigConteudo()).horarios, [12, 18]);
  // A configuração antiga, de um horário só, passa para os dois horários.
  await db.gravarConfig("conteudo", { ativo: true, horario: 18, postarSozinho: true, apresentador: false });
  assert.deepEqual((await diario.lerConfigConteudo()).horarios, [12, 18]);
  await db.gravarConfig("instagram", { token: "IGtoken", host: "graph.instagram.com", igId: "1", renovadoEm: new Date().toISOString() });
  const escrever = async () => conteudo;
  const postados = [];
  const postar = async (id) => {
    postados.push(id);
    await db.atualizarStatusPost(id, "postado");
    return { instagram: "postado" };
  };
  const rodar = (hora) => diario.rodadaDeConteudo(campanha, { agora: new Date(`2026-11-10T${hora}:00-03:00`), escrever, postar });

  assert.equal((await rodar("09:00")).conteudo, "antes do horário");
  // O post nasce 2h30 antes (dá tempo de gravar o vídeo no GitHub) e só sai na hora.
  const meioDia = await rodar("09:30");
  assert.equal((await rodar("11:45")).conteudo, "post das 12h já criado");
  assert.deepEqual([meioDia.conteudo, meioDia.horario], ["criado", 12]);
  assert.equal((await rodar("12:00")).instagram, "postado");
  assert.equal((await rodar("12:15")).conteudo, "post das 12h já publicado");
  const tarde = await rodar("15:30");
  assert.deepEqual([tarde.conteudo, tarde.horario], ["criado", 18]);
  assert.equal((await rodar("18:00")).instagram, "postado");
  assert.equal((await rodar("18:15")).conteudo, "post das 18h já publicado");
  assert.deepEqual(postados, [meioDia.postId, tarde.postId]);
  const [p12, p18] = [await db.buscarPost(meioDia.postId), await db.buscarPost(tarde.postId)];
  assert.notEqual(p12.formato, p18.formato);
  assert.deepEqual([p12.horario, p18.horario], [12, 18]);

  // Um post criado pelo botão de manhã ocupa o horário das 12h (não cria outro).
  const extra = await diario.criarPostDeHoje(campanha, { agora: new Date("2026-11-11T09:00:00-03:00"), escrever });
  const r11 = await diario.rodadaDeConteudo(campanha, { agora: new Date("2026-11-11T12:00:00-03:00"), escrever, postar });
  assert.deepEqual([r11.horario, r11.postId], [12, extra.id]);

  // Sistema parado no horário: até 2 horas depois ainda cria; depois disso pula para o próximo.
  const atrasado = await diario.rodadaDeConteudo(campanha, { agora: new Date("2026-11-12T13:30:00-03:00"), escrever, postar });
  assert.deepEqual([atrasado.conteudo, atrasado.horario], ["criado", 12]);
  const pulou = await diario.rodadaDeConteudo(campanha, { agora: new Date("2026-11-13T15:00:00-03:00"), escrever, postar });
  assert.equal(pulou.conteudo, "nada a fazer");
  await db.gravarConfig("instagram", {});
});

test("instagram: a tentativa é contada antes de gerar, para a próxima saber que a anterior foi cortada", async () => {
  const id = await db.criarPost({ dia: "2026-11-20", formato: "reels", pilar: "x", tema: "Corte", conteudo: { slides: [], legenda: "L", hashtags: [] }, horario: 12 });
  let vistoNaGeracao = null;
  const api = { lerConexao: async () => ({ token: "t" }) };
  const r = await postarNoInstagram(id, { empresa: { nome: "FluxDeck" } }, {
    api,
    arquivos: async () => {
      const salvo = await db.buscarPost(id);
      vistoNaGeracao = [salvo.instagram_tentativas, salvo.instagram_erro];
      throw new Error("falhou");
    },
  });
  assert.equal(r.instagram, "erro");
  assert.deepEqual(vistoNaGeracao, [1, null]);
  const post = await db.buscarPost(id);
  assert.deepEqual([post.instagram_tentativas, post.instagram_erro], [1, "falhou"]);
});
