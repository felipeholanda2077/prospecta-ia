import crypto from "node:crypto";
import { config } from "./config.js";
import { SCHEMA } from "./schema.js";

// Com DATABASE_URL usa o Postgres do Supabase (produção/Vercel).
// Sem ela, usa o PGlite: um Postgres embutido que grava em data/pglite
// (ou só na memória com DB_PATH=:memory:, usado nos testes).
async function abrir() {
  if (config.databaseUrl) {
    const { default: postgres } = await import("postgres");
    // prepare: false é necessário no pooler do Supabase (modo transaction, porta 6543).
    const sql = postgres(config.databaseUrl, { prepare: false, max: 3, idle_timeout: 20, connect_timeout: 15 });
    return { query: (texto, params = []) => sql.unsafe(texto, params), exec: (texto) => sql.unsafe(texto) };
  }
  if (config.naVercel) {
    throw new Error("DATABASE_URL não configurada: na Vercel o banco precisa ser o Postgres do Supabase.");
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const local = config.dbPath === ":memory:" ? new PGlite() : new PGlite(config.dbPath);
  return {
    query: async (texto, params = []) => (await local.query(texto, params)).rows,
    exec: (texto) => local.exec(texto),
  };
}

let conexaoPromise;

function conexao() {
  conexaoPromise ??= abrir()
    .then(async (c) => {
      await c.exec(SCHEMA);
      return c;
    })
    .catch((e) => {
      conexaoPromise = null; // permite tentar de novo na próxima chamada
      throw e;
    });
  return conexaoPromise;
}

async function q(texto, params = []) {
  const c = await conexao();
  return c.query(texto, params.map((p) => (p === undefined ? null : p)));
}

async function um(texto, params) {
  return (await q(texto, params))[0] ?? null;
}

/** "$3, $4, $5" para usar em IN (...) */
const marcadores = (n, inicio = 1) => Array.from({ length: n }, (_, i) => `$${inicio + i}`).join(", ");

export async function iniciar() {
  await conexao();
}

/** SQL direto, para o que não é das tabelas do sistema (ex.: o agendador do banco). */
export async function consultar(texto, params = []) {
  return q(texto, params);
}

/**
 * Trava entre execuções (ex.: o agendador do banco e o do GitHub ao mesmo tempo):
 * retorna true só para quem pegou a trava; ela expira sozinha depois de `duracaoMs`.
 */
export async function travar(chave, duracaoMs) {
  const agora = Date.now();
  const r = await um(
    `INSERT INTO estado (chave, valor) VALUES ($1, $2)
     ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor
       WHERE estado.valor !~ '^[0-9]+$' OR estado.valor::bigint < $3::bigint
     RETURNING chave`,
    [chave, String(agora + duracaoMs), String(agora)]
  );
  return Boolean(r);
}

export async function destravar(chave) {
  await gravarEstado(chave, "0");
}

/** Reserva a mensagem para envio; só uma execução consegue (as outras recebem false). */
export async function reservarParaEnvio(id) {
  return Boolean(
    await um("UPDATE mensagens SET status = 'enviando', reservada_em = now() WHERE id = $1 AND status = 'aprovada' RETURNING id", [id])
  );
}

/** Envio interrompido no meio (ex.: a execução caiu): marca como erro para você conferir. */
export async function liberarEnviosTravados() {
  await q(
    `UPDATE mensagens SET status = 'erro', erro = 'envio interrompido: confira no WhatsApp ou e-mail se saiu antes de reenviar'
      WHERE status = 'enviando' AND reservada_em < now() - interval '10 minutes'`
  );
}

/**
 * Mensagens de WhatsApp que deram erro porque o número estava desconectado voltam para a
 * fila (as dos últimos 3 dias). Retorna quantas voltaram.
 */
export async function devolverErrosDeConexaoWhatsapp() {
  const r = await q(
    `UPDATE mensagens SET status = 'aprovada', erro = NULL
      WHERE status = 'erro' AND canal = 'whatsapp' AND criado_em > now() - interval '3 days'
        AND erro ~* '(connection closed|not connected|disconnected|desconectad|respondeu 50[23]|não foi possível acessar)'
      RETURNING id`
  );
  return r.length;
}

// ---------- Posts de conteúdo ----------

const lerPost = (p) => p && { ...p, dia: p.dia instanceof Date ? p.dia.toISOString().slice(0, 10) : String(p.dia).slice(0, 10), conteudo: JSON.parse(p.conteudo) };

export async function criarPost({ dia, formato, pilar, tema, conteudo, horario = null }) {
  const r = await um(
    "INSERT INTO posts (dia, formato, pilar, tema, conteudo, horario) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
    [dia, formato, pilar, tema, JSON.stringify(conteudo), horario]
  );
  return r.id;
}

export async function definirHorarioDoPost(id, horario) {
  await q("UPDATE posts SET horario = $2 WHERE id = $1", [id, horario]);
}

export async function buscarPost(id) {
  return lerPost(await um("SELECT * FROM posts WHERE id = $1", [id]));
}

/** Guarda (ou atualiza) os insights de um post do Instagram. */
export async function gravarMetricas({ midia_id, post_id = null, formato, legenda, link, publicado_em, metricas }) {
  await q(
    `INSERT INTO instagram_metricas (midia_id, post_id, formato, legenda, link, publicado_em, metricas, atualizado_em)
     VALUES ($1, $2, $3, $4, $5, $6, $7, now())
     ON CONFLICT (midia_id) DO UPDATE SET post_id = excluded.post_id, formato = excluded.formato, legenda = excluded.legenda,
       link = excluded.link, publicado_em = excluded.publicado_em, metricas = excluded.metricas, atualizado_em = now()`,
    [midia_id, post_id, formato, legenda, link, publicado_em, JSON.stringify(metricas)]
  );
}

/** Insights dos posts, do mais novo para o mais antigo, com o post do sistema (quando houver). */
export async function listarMetricas(limite = 60) {
  return (await q(
    `SELECT m.*, p.pilar, p.tema, p.conteudo AS conteudo_post FROM instagram_metricas m
       LEFT JOIN posts p ON p.id = m.post_id
      ORDER BY m.publicado_em DESC NULLS LAST LIMIT $1`,
    [limite]
  )).map(({ conteudo_post, ...m }) => ({
    ...m,
    metricas: JSON.parse(m.metricas),
    conteudo: conteudo_post ? JSON.parse(conteudo_post) : null,
  }));
}

/** Os ids dos posts do sistema publicados no Instagram (id da mídia → id do post). */
export async function postsPublicados() {
  return new Map((await q("SELECT id, instagram_id FROM posts WHERE instagram_id IS NOT NULL")).map((p) => [String(p.instagram_id), p.id]));
}

/** O post publicado no Instagram com este id de mídia. */
export async function postPeloInstagram(midiaId) {
  return lerPost(await um("SELECT * FROM posts WHERE instagram_id = $1 LIMIT 1", [String(midiaId)]));
}

/** Posts mais recentes, do mais novo para o mais antigo (sem os descartados). */
export async function postsRecentes(limite = 20) {
  return (await q("SELECT * FROM posts WHERE status <> 'descartado' ORDER BY dia DESC, id DESC LIMIT $1", [limite])).map(lerPost);
}

/** Posts do dia, inclusive os descartados (o rodízio de linhas editoriais conta com eles). */
export async function postsDoDia(dia) {
  return (await q("SELECT * FROM posts WHERE dia = $1 ORDER BY id", [dia])).map(lerPost);
}

export async function atualizarStatusPost(id, status) {
  await q("UPDATE posts SET status = $2, postado_em = CASE WHEN $2 = 'postado' THEN now() ELSE NULL END WHERE id = $1", [id, status]);
}

const CAMPOS_INSTAGRAM = ["instagram_container", "instagram_id", "instagram_link", "instagram_erro", "instagram_tentativas"];

export async function atualizarInstagramDoPost(id, campos) {
  const chaves = Object.keys(campos).filter((k) => CAMPOS_INSTAGRAM.includes(k));
  if (!chaves.length) return;
  await q(`UPDATE posts SET ${chaves.map((k, i) => `${k} = $${i + 2}`).join(", ")} WHERE id = $1`, [id, ...chaves.map((k) => campos[k])]);
}

const CAMPOS_LINKEDIN = ["linkedin_midia", "linkedin_id", "linkedin_link", "linkedin_erro", "linkedin_tentativas"];

export async function atualizarLinkedinDoPost(id, campos) {
  const chaves = Object.keys(campos).filter((k) => CAMPOS_LINKEDIN.includes(k));
  if (!chaves.length) return;
  await q(`UPDATE posts SET ${chaves.map((k, i) => `${k} = $${i + 2}`).join(", ")} WHERE id = $1`, [id, ...chaves.map((k) => campos[k])]);
}

const CAMPOS_TIKTOK = ["tiktok_publicacao", "tiktok_enviado_em", "tiktok_id", "tiktok_link", "tiktok_privacidade", "tiktok_erro", "tiktok_tentativas"];

export async function atualizarTiktokDoPost(id, campos) {
  const chaves = Object.keys(campos).filter((k) => CAMPOS_TIKTOK.includes(k));
  if (!chaves.length) return;
  await q(`UPDATE posts SET ${chaves.map((k, i) => `${k} = $${i + 2}`).join(", ")} WHERE id = $1`, [id, ...chaves.map((k) => campos[k])]);
}

export async function atualizarConteudoDoPost(id, conteudo) {
  await q("UPDATE posts SET conteudo = $2 WHERE id = $1", [id, JSON.stringify(conteudo)]);
}

export async function gravarMidia(chave, tipo, dados) {
  await q(
    "INSERT INTO midias (chave, tipo, dados) VALUES ($1, $2, $3) ON CONFLICT (chave) DO UPDATE SET tipo = excluded.tipo, dados = excluded.dados, criada_em = now()",
    [chave, tipo, Buffer.from(dados).toString("base64")]
  );
}

/** Apaga as mídias com esse começo de nome mais velhas que `dias` (nunca as fotos de perfil das empresas, que ficam salvas). */
export async function apagarMidiasAntigas(prefixo, dias) {
  await q("DELETE FROM midias WHERE chave LIKE $1 AND criada_em < now() - make_interval(days => $2) AND NOT starts_with(chave, 'foto-lead-')", [`${prefixo}%`, dias]);
}

/**
 * Empresas cuja foto de perfil precisa ser salva ou renovada: as que aparecem nas conversas (mensagem enviada,
 * resposta ou agente) e as que já têm foto salva. Sem foto salva primeiro, depois as mais antigas.
 */
export async function leadsParaFoto({ fotoAntesDe, semFotoAntesDe, limite }) {
  const linhas = await q(
    `SELECT l.id FROM leads l LEFT JOIN midias m ON m.chave = 'foto-lead-' || l.id
     WHERE (l.whatsapp IS NOT NULL OR l.instagram_dados IS NOT NULL)
       AND (m.chave IS NOT NULL OR l.agente_id IS NOT NULL
            OR EXISTS (SELECT 1 FROM respostas r WHERE r.lead_id = l.id)
            OR EXISTS (SELECT 1 FROM mensagens g WHERE g.lead_id = l.id AND g.status = 'enviada'))
       AND (m.chave IS NULL OR (m.tipo = 'sem' AND m.criada_em < $2) OR (m.tipo <> 'sem' AND m.criada_em < $1))
     ORDER BY m.criada_em NULLS FIRST, l.id DESC LIMIT $3`,
    [fotoAntesDe, semFotoAntesDe, limite]
  );
  return linhas.map((l) => l.id);
}

/** A mídia com a data em que foi gravada (para saber se já venceu). */
export async function lerMidiaComData(chave) {
  const m = await um("SELECT tipo, dados, criada_em FROM midias WHERE chave = $1", [chave]);
  return m && { tipo: m.tipo, dados: Buffer.from(m.dados, "base64"), criadaEm: new Date(m.criada_em) };
}

/** As chaves das mídias que começam com o prefixo, sem carregar os arquivos. */
export async function chavesDeMidia(prefixo) {
  return (await q("SELECT chave FROM midias WHERE starts_with(chave, $1) ORDER BY chave", [prefixo])).map((m) => m.chave);
}

export async function lerMidia(chave) {
  const m = await um("SELECT tipo, dados FROM midias WHERE chave = $1", [chave]);
  return m && { tipo: m.tipo, dados: Buffer.from(m.dados, "base64") };
}

/** Apaga as mídias de um post, menos a chave em `menos` (e as esquecidas há mais de 3 dias). */
export async function apagarMidias(prefixo, { menos = null } = {}) {
  // As fotos dos produtos ficam: elas são o cadastro, não um arquivo temporário de post.
  // As fotos de perfil das empresas também: ficam salvas (respostas/fotos.js renova a cada 7 dias).
  await q("DELETE FROM midias WHERE (starts_with(chave, $1) AND chave IS DISTINCT FROM $2::text) OR (criada_em < now() - interval '3 days' AND NOT starts_with(chave, 'produto-') AND NOT starts_with(chave, 'relatorio-') AND NOT starts_with(chave, 'foto-lead-'))", [prefixo, menos]);
}

// ---------- Fornecedores de dropshipping ----------

const CAMPOS_FORNECEDOR = ["chave", "nome", "tipo", "nichos", "cidade", "site", "whatsapp", "telefone", "email", "instagram", "fonte", "confirmacao", "evidencia"];

/** Salva o fornecedor. Retorna o id, ou null se ele já estava salvo. */
export async function inserirFornecedor(f) {
  const r = await um(
    `INSERT INTO fornecedores (${CAMPOS_FORNECEDOR.join(", ")}) VALUES (${CAMPOS_FORNECEDOR.map((_, i) => `$${i + 1}`).join(", ")})
     ON CONFLICT (chave) DO NOTHING RETURNING id`,
    CAMPOS_FORNECEDOR.map((c) => f[c] ?? null)
  );
  return r?.id ?? null;
}

export async function fornecedoresSalvos() {
  return q("SELECT * FROM fornecedores ORDER BY criado_em DESC, id DESC LIMIT 500");
}

/** As chaves desta lista que já estão salvas: { chave: id }. */
export async function fornecedoresPorChave(chaves) {
  if (!chaves.length) return {};
  const linhas = await q("SELECT id, chave FROM fornecedores WHERE chave = ANY($1)", [chaves]);
  return Object.fromEntries(linhas.map((l) => [l.chave, l.id]));
}

/** Muda só os campos que vieram (null apaga os produtos e o valor anotados). */
export async function atualizarFornecedor(id, mudanca) {
  const campos = ["status", "observacao", "produtos", "valor"].filter((c) => mudanca[c] !== undefined);
  if (!campos.length) return;
  await q(`UPDATE fornecedores SET ${campos.map((c, i) => `${c} = $${i + 2}`).join(", ")} WHERE id = $1`, [id, ...campos.map((c) => mudanca[c])]);
}

// ---------- Perguntas do Mercado Livre ----------

/** Guarda a pergunta. Retorna true se ela é nova. */
export async function inserirPerguntaML({ id, conta_id, item_id, texto, criada_em }) {
  const r = await um("INSERT INTO ml_perguntas (id, conta_id, item_id, texto, criada_em) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (id) DO NOTHING RETURNING id", [id, conta_id, item_id, texto, criada_em]);
  return Boolean(r);
}

export const perguntaML = (id) => um("SELECT * FROM ml_perguntas WHERE id = $1", [String(id)]);

export async function perguntasML(status, limite = 100) {
  return q("SELECT * FROM ml_perguntas WHERE status = $1 ORDER BY criada_em DESC LIMIT $2", [status, limite]);
}

const CAMPOS_PERGUNTA_ML = ["item_titulo", "item_link", "rascunho", "precisa_conferir", "motivo", "resposta", "respondida_em", "status", "erro"];

export async function atualizarPerguntaML(id, campos) {
  const chaves = Object.keys(campos).filter((k) => CAMPOS_PERGUNTA_ML.includes(k));
  if (!chaves.length) return;
  await q(`UPDATE ml_perguntas SET ${chaves.map((k, i) => `${k} = $${i + 2}`).join(", ")} WHERE id = $1`, [String(id), ...chaves.map((k) => campos[k])]);
}

// ---------- Produtos dos marketplaces ----------

const CAMPOS_PRODUTO = ["nome", "descricao", "preco", "modo", "link_afiliado", "comissao", "fornecedor", "link_fornecedor", "custo", "sku", "marca", "modelo", "gtin", "condicao", "peso_g", "altura_cm", "largura_cm", "comprimento_cm", "ncm", "cfop_mesmo_estado", "cfop_outro_estado", "csosn", "origem", "fotos"];
// Só a leitura do fornecedor mexe nestes: salvar o produto pelo painel não os apaga.
const CAMPOS_DO_FORNECEDOR = ["fornecedor_chave", "estoque_fornecedor", "prazo_envio_dias", "atributos"];
const lerProduto = (p) => p && { ...p, preco: Number(p.preco), fotos: JSON.parse(p.fotos ?? "[]"), atributos: p.atributos ? JSON.parse(p.atributos) : [] };
const valorDoProduto = (p, c) => (c === "fotos" || c === "atributos" ? JSON.stringify(p[c] ?? []) : p[c] ?? null);

export async function criarProduto(p) {
  const r = await um(
    `INSERT INTO produtos (${CAMPOS_PRODUTO.join(", ")}) VALUES (${CAMPOS_PRODUTO.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING id`,
    CAMPOS_PRODUTO.map((c) => valorDoProduto(p, c))
  );
  return r.id;
}

export async function atualizarProduto(id, p) {
  await q(`UPDATE produtos SET ${CAMPOS_PRODUTO.map((c, i) => `${c} = $${i + 2}`).join(", ")}, atualizado_em = now() WHERE id = $1`, [id, ...CAMPOS_PRODUTO.map((c) => valorDoProduto(p, c))]);
}

export const buscarProduto = async (id) => lerProduto(await um("SELECT * FROM produtos WHERE id = $1", [id]));

/** Grava o que veio do fornecedor: cria pela chave dele ou atualiza o mesmo produto. Retorna o id. */
export async function gravarProdutoDoFornecedor(p) {
  const campos = [...CAMPOS_PRODUTO, ...CAMPOS_DO_FORNECEDOR];
  const r = await um(
    `INSERT INTO produtos (${campos.join(", ")}) VALUES (${campos.map((_, i) => `$${i + 1}`).join(", ")})
     ON CONFLICT (fornecedor_chave) DO UPDATE SET ${campos.filter((c) => c !== "fornecedor_chave").map((c) => `${c} = excluded.${c}`).join(", ")}, atualizado_em = now()
     RETURNING id`,
    campos.map((c) => valorDoProduto(p, c))
  );
  return r.id;
}

export const produtoDoFornecedor = async (chave) => lerProduto(await um("SELECT * FROM produtos WHERE fornecedor_chave = $1", [chave]));
export const produtosDoFornecedor = async (fornecedor) => (await q("SELECT * FROM produtos WHERE fornecedor = $1 AND fornecedor_chave IS NOT NULL ORDER BY id", [fornecedor])).map(lerProduto);
export const publicacoesDoProduto = (id) => q("SELECT * FROM produto_publicacoes WHERE produto_id = $1 ORDER BY id", [id]);

/** Uma venda a comprar no fornecedor. Retorna true só na primeira vez que o pedido aparece. */
export async function inserirCompraFornecedor(c) {
  const r = await q(
    `INSERT INTO compras_fornecedor (id, conta_id, pedido_id, item_id, produto_id, titulo, quantidade, total, envio_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (id) DO NOTHING RETURNING id`,
    [c.id, String(c.conta_id), String(c.pedido_id), String(c.item_id), c.produto_id ?? null, c.titulo ?? null, c.quantidade ?? 1, c.total ?? null, c.envio_id ?? null]
  );
  return r.length > 0;
}
export const comprasFornecedor = (status) => q(
  `SELECT c.*, p.link_fornecedor, p.fornecedor, p.custo FROM compras_fornecedor c LEFT JOIN produtos p ON p.id = c.produto_id
    ${status ? "WHERE c.status = $1" : ""} ORDER BY c.criado_em DESC LIMIT 200`,
  status ? [status] : []
);
export const compraFornecedor = (id) => um("SELECT * FROM compras_fornecedor WHERE id = $1", [id]);
export async function mudarCompraFornecedor(id, status, agora = new Date()) {
  await q("UPDATE compras_fornecedor SET status = $2, comprado_em = CASE WHEN $2 = 'comprado' THEN $3::timestamptz ELSE comprado_em END WHERE id = $1", [id, status, agora.toISOString()]);
}

export async function produtosCadastrados() {
  const produtos = (await q("SELECT * FROM produtos ORDER BY atualizado_em DESC, id DESC LIMIT 1000")).map(lerProduto);
  const publicacoes = await q("SELECT * FROM produto_publicacoes ORDER BY id");
  return produtos.map((p) => ({ ...p, publicacoes: publicacoes.filter((x) => x.produto_id === p.id) }));
}

/** De quem comprar o que foi vendido: o fornecedor de cada anúncio publicado de dropshipping. */
export const fornecedoresDosAnuncios = () => q(
  `SELECT pub.externo_id, p.id AS produto_id, p.fornecedor, p.link_fornecedor, p.custo FROM produto_publicacoes pub JOIN produtos p ON p.id = pub.produto_id
    WHERE pub.externo_id IS NOT NULL AND p.modo = 'dropshipping'`
);

export async function apagarProduto(id) {
  await q("DELETE FROM produto_publicacoes WHERE produto_id = $1", [id]);
  await q("DELETE FROM produtos WHERE id = $1", [id]);
}

export const publicacaoDoProduto = (id, canal, conta) => um("SELECT * FROM produto_publicacoes WHERE produto_id = $1 AND canal = $2 AND conta_id = $3", [id, canal, String(conta)]);

/** Guarda o resultado da publicação naquela conta (uma por produto e conta). */
export async function gravarPublicacao({ produto_id, canal, conta_id, externo_id = null, link = null, status, erro = null }) {
  await q(
    `INSERT INTO produto_publicacoes (produto_id, canal, conta_id, externo_id, link, status, erro) VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (produto_id, canal, conta_id) DO UPDATE SET externo_id = COALESCE(excluded.externo_id, produto_publicacoes.externo_id), link = COALESCE(excluded.link, produto_publicacoes.link), status = excluded.status, erro = excluded.erro`,
    [produto_id, canal, String(conta_id), externo_id, link, status, erro]
  );
}

// ---------- Estado interno ----------

/**
 * Para a busca da tela Respostas: os outros contatos de cada conversa (números para quem escrevemos ou que
 * escreveram, como a pessoa que a empresa indicou) e os nomes dos contatos ligados, num texto por empresa.
 */
// Link de pagamento: o checkout da FluxDeck, o do Asaas ou o do Stripe.
const LINK_DE_PAGAMENTO = "(/checkout/[a-z0-9-]+|asaas\\.com/(c|i)/|buy\\.stripe\\.com/|checkout\\.stripe\\.com/|invoice\\.stripe\\.com/)";

/** Empresas que já receberam um link de pagamento e ainda não pagaram: { leadId → quando foi o último link }. */
export async function aguardandoPagamento() {
  const linhas = await q(
    `SELECT m.lead_id, max(m.enviada_em) AS quando FROM mensagens m JOIN leads l ON l.id = m.lead_id
      WHERE m.status = 'enviada' AND l.status <> 'fechado' AND m.corpo ~* $1 GROUP BY m.lead_id`,
    [LINK_DE_PAGAMENTO]
  );
  return new Map(linhas.map((r) => [Number(r.lead_id), r.quando]));
}

/**
 * Encaminhamentos: a empresa passou a conversa para outra pessoa (o dono, o responsável, outro setor) e nós
 * escrevemos para esse outro número. Bem-sucedido quando essa pessoa respondeu depois. Os números são comparados
 * pelos 8 últimos dígitos (com ou sem o 9 e o DDI). Retorna { porLead: Map(leadId → "sucesso" | "aguardando") }.
 */
export async function encaminhamentos() {
  const fim = (t) => String(t ?? "").replace(/\D/g, "").slice(-8);
  const enviados = await q(
    `SELECT m.lead_id, m.destino, m.enviada_em, l.whatsapp FROM mensagens m JOIN leads l ON l.id = m.lead_id
      WHERE m.canal = 'whatsapp' AND m.status = 'enviada' AND m.destino IS NOT NULL ORDER BY m.enviada_em`
  );
  const respostas = await q(
    `SELECT lead_id, de, recebida_em FROM respostas
      WHERE canal = 'whatsapp' AND de IS NOT NULL AND classificacao IS DISTINCT FROM 'automatica'`
  );
  const primeiro = new Map();
  const outros = new Map(); // leadId → Map(fim do número → primeira vez que escrevemos para ele)
  for (const m of enviados) {
    const id = Number(m.lead_id);
    const numero = fim(m.destino);
    if (!numero) continue;
    if (!primeiro.has(id)) primeiro.set(id, fim(m.whatsapp) || numero);
    if (numero === primeiro.get(id) || numero === fim(m.whatsapp)) continue;
    if (!outros.has(id)) outros.set(id, new Map());
    if (!outros.get(id).has(numero)) outros.get(id).set(numero, new Date(m.enviada_em));
  }
  const porLead = new Map();
  for (const [id, numeros] of outros) {
    const respondeu = respostas.some((r) => Number(r.lead_id) === id && numeros.has(fim(r.de)) && new Date(r.recebida_em) > numeros.get(fim(r.de)));
    porLead.set(id, respondeu ? "sucesso" : "aguardando");
  }
  return { porLead };
}

export async function contatosParaBusca() {
  const porLead = new Map();
  const juntar = (id, texto) => texto && porLead.set(Number(id), `${porLead.get(Number(id)) ?? ""} ${texto}`);
  for (const r of await q(`SELECT lead_id, destino AS contato FROM mensagens WHERE canal = 'whatsapp' AND destino IS NOT NULL
                           UNION SELECT lead_id, de AS contato FROM respostas WHERE canal = 'whatsapp' AND de IS NOT NULL`)) juntar(r.lead_id, r.contato);
  for (const r of await q("SELECT chave, valor FROM estado WHERE starts_with(chave, 'contatos_lead:')")) {
    try { for (const c of JSON.parse(r.valor)) juntar(r.chave.split(":")[1], `${c.numero ?? ""} ${c.nome ?? ""}`); } catch {}
  }
  return porLead;
}

export async function lerEstado(chave) {
  return (await um("SELECT valor FROM estado WHERE chave = $1", [chave]))?.valor ?? null;
}

export async function gravarEstado(chave, valor) {
  await q(
    "INSERT INTO estado (chave, valor) VALUES ($1, $2) ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor",
    [chave, String(valor)]
  );
}

/** Configurações salvas pelo painel (perfil da empresa, conexão UAZap), em JSON. */
export async function lerConfig(chave) {
  const valor = await lerEstado(`config:${chave}`);
  try {
    return valor ? JSON.parse(valor) : null;
  } catch {
    return null;
  }
}

export async function gravarConfig(chave, objeto) {
  await gravarEstado(`config:${chave}`, JSON.stringify(objeto));
}

// ---------- Descadastros ----------

export function normalizarContato(contato) {
  if (!contato) return "";
  return contato.includes("@") ? contato.trim().toLowerCase() : contato.replace(/\D/g, "");
}

export async function estaDescadastrado(contato) {
  const chave = normalizarContato(contato);
  if (!chave) return false;
  return Boolean(await um("SELECT 1 AS x FROM descadastros WHERE contato = $1", [chave]));
}

export async function descadastrar(contato, motivo = "pedido do contato") {
  const chave = normalizarContato(contato);
  if (!chave) return;
  await q("INSERT INTO descadastros (contato, motivo) VALUES ($1, $2) ON CONFLICT DO NOTHING", [chave, motivo]);
}

// ---------- Leads ----------

const COLUNAS_LEAD = new Set([
  "nome", "nicho", "cidade", "endereco", "telefone", "whatsapp", "whatsapp_status", "email", "site", "maps_url",
  "avaliacao", "total_avaliacoes", "analise", "oportunidades", "status", "observacao", "instagram", "instagram_dados",
  "numero_wa", "agente_id", "agente_delegou_em", "responsavel", "abordagem", "pais", "idioma", "fuso", "lat", "lng", "localizado_em",
]);

/** Insere a empresa se ainda não existir. Retorna true se for nova. */
export async function inserirLead(lead) {
  const linhas = await q(
    `INSERT INTO leads (place_id, nome, nicho, cidade, endereco, telefone, site, maps_url,
                        avaliacao, total_avaliacoes, origem, token, email, instagram, instagram_dados, responsavel, anuncio, vaga,
                        pais, idioma, fuso, lat, lng, localizado_em)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24)
     ON CONFLICT (place_id) DO NOTHING RETURNING id`,
    [
      lead.place_id, lead.nome, lead.nicho, lead.cidade, lead.endereco, lead.telefone, lead.site,
      lead.maps_url, lead.avaliacao, lead.total_avaliacoes, lead.origem ?? "campanha",
      crypto.randomBytes(16).toString("hex"), lead.email ?? null, lead.instagram ?? null,
      lead.instagram_dados ? JSON.stringify(lead.instagram_dados) : null, lead.responsavel ?? null,
      lead.anuncio ? JSON.stringify(lead.anuncio) : null, lead.vaga ? JSON.stringify(lead.vaga) : null,
      lead.pais && lead.pais !== "BR" ? lead.pais : null, lead.pais && lead.pais !== "BR" ? lead.idioma ?? null : null,
      lead.pais && lead.pais !== "BR" ? lead.fuso ?? null : null,
      Number.isFinite(lead.lat) ? lead.lat : null, Number.isFinite(lead.lng) ? lead.lng : null,
      Number.isFinite(lead.lat) ? new Date().toISOString() : null,
    ]
  );
  return linhas.length > 0;
}

export async function atualizarLead(id, campos) {
  const chaves = Object.keys(campos).filter((k) => COLUNAS_LEAD.has(k));
  if (!chaves.length) return;
  const sets = chaves.map((k, i) => `${k} = $${i + 2}`).join(", ");
  await q(`UPDATE leads SET ${sets}, atualizado_em = now() WHERE id = $1`, [id, ...chaves.map((k) => campos[k])]);
}

/** Leads em um status, com as empresas sem site próprio primeiro (são a prioridade). */
export async function leadsPorStatus(status, limite = 1000) {
  return q(
    `SELECT * FROM leads WHERE status = $1
      ORDER BY (site IS NULL OR site = '' OR site ~* 'instagram\\.com|facebook\\.com|linktr\\.ee|wa\\.me|ifood\\.com') DESC, id
      LIMIT $2`,
    [status, limite]
  );
}

export async function contarLeadsPorStatus(status) {
  return (await um("SELECT count(*)::int AS n FROM leads WHERE status = $1", [status])).n;
}

/** Leads em vários status, mais recentes primeiro (abas do painel). */
export async function listarLeads(status, limite = 300) {
  const leads = await q(
    `SELECT * FROM leads WHERE status IN (${marcadores(status.length, 2)}) ORDER BY atualizado_em DESC LIMIT $1`,
    [limite, ...status]
  );
  const resumos = await resumosDaPrevia(leads.map((l) => l.id)).catch(() => ({}));
  return leads.map((l) => (resumos[l.id] ? { ...l, previa: resumos[l.id] } : l));
}

// ---------- O que o dono fez na prévia do site ----------

const TIPOS_PREVIA = ["abriu", "rolou", "tempo", "cta", "ajuste"];

/** Guarda um evento da prévia. `valor` = % rolada ou segundos na página. */
export async function registrarEventoPrevia(leadId, tipo, valor = null) {
  if (!TIPOS_PREVIA.includes(tipo)) return null;
  const v = Number.isFinite(Number(valor)) && valor !== null ? Math.max(0, Math.min(100000, Math.round(Number(valor)))) : null;
  const linha = await um("INSERT INTO previa_eventos (lead_id, tipo, valor) VALUES ($1, $2, $3) RETURNING id", [leadId, tipo, v]);
  return linha?.id ?? null;
}

/** Quantas vezes a empresa abriu a prévia, até onde rolou, o maior tempo e se tocou em "quero no ar", por lead. */
export async function resumosDaPrevia(ids) {
  if (!ids?.length) return {};
  const linhas = await q(
    `SELECT lead_id,
            count(*) FILTER (WHERE tipo = 'abriu')::int AS aberturas,
            min(criado_em) FILTER (WHERE tipo = 'abriu') AS primeira,
            max(criado_em) FILTER (WHERE tipo = 'abriu') AS ultima,
            coalesce(max(valor) FILTER (WHERE tipo = 'rolou'), 0)::int AS rolou,
            coalesce(max(valor) FILTER (WHERE tipo = 'tempo'), 0)::int AS segundos,
            count(*) FILTER (WHERE tipo = 'cta')::int AS cliques,
            count(*) FILTER (WHERE tipo = 'ajuste')::int AS ajustes
       FROM previa_eventos WHERE lead_id IN (${marcadores(ids.length)}) GROUP BY lead_id`,
    ids
  );
  return Object.fromEntries(linhas.filter((l) => l.aberturas > 0 || l.cliques > 0 || l.ajustes > 0).map((l) => [l.lead_id, l]));
}

/**
 * Empresas que abriram a prévia há mais de `horas` e não falaram mais nada depois disso (nem nós mandamos nada):
 * a hora de puxar a conversa sobre a prévia.
 */
export async function leadsQueAbriramAPrevia({ horas = 24, maxDias = 7, limite = 10 } = {}) {
  return q(
    `SELECT l.*, e.primeira FROM leads l
       JOIN (SELECT lead_id, min(criado_em) AS primeira FROM previa_eventos WHERE tipo = 'abriu' GROUP BY lead_id) e ON e.lead_id = l.id
      WHERE e.primeira < now() - ($1 || ' hours')::interval AND e.primeira > now() - ($2 || ' days')::interval
        AND l.status NOT IN ('fechado', 'descadastrado', 'sem_interesse', 'descartado')
        AND NOT EXISTS (SELECT 1 FROM respostas r WHERE r.lead_id = l.id AND r.recebida_em > e.primeira)
        AND NOT EXISTS (SELECT 1 FROM mensagens m WHERE m.lead_id = l.id AND m.criado_em > e.primeira)
      ORDER BY e.primeira LIMIT $3`,
    [String(horas), String(maxDias), limite]
  );
}

export async function buscarLead(id) {
  return um("SELECT * FROM leads WHERE id = $1", [id]);
}

export async function buscarLeadPorToken(token) {
  return um("SELECT * FROM leads WHERE token = $1", [token]);
}

/** Quais destes place_ids do Google Maps já foram capturados. */
export async function placeIdsCapturados(ids) {
  if (!ids.length) return new Set();
  const linhas = await q(`SELECT place_id FROM leads WHERE place_id IN (${marcadores(ids.length)})`, ids);
  return new Set(linhas.map((l) => l.place_id));
}

/** Quais destes domínios ("clinicax.com.br") já são o site de alguma empresa capturada, por qualquer fonte. */
export async function sitesCapturados(dominios) {
  const lista = [...new Set(dominios.filter(Boolean).map((d) => String(d).toLowerCase()))];
  if (!lista.length) return new Set();
  const linhas = await q(
    `SELECT DISTINCT d FROM (SELECT lower(regexp_replace(regexp_replace(site, '^https?://(www\\.)?', '', 'i'), '[/?#:].*$', '')) AS d
       FROM leads WHERE site IS NOT NULL) s WHERE d IN (${marcadores(lista.length)})`,
    lista
  );
  return new Set(linhas.map((l) => l.d));
}

/** Quais destes @ do Instagram já viraram empresa (pelo Instagram ou pelo link do perfil no Google). */
export async function instagramsCapturados(usuarios) {
  if (!usuarios.length) return new Set();
  const linhas = await q(
    `SELECT instagram, site, place_id FROM leads
      WHERE instagram IN (${marcadores(usuarios.length)}) OR site ~* 'instagram\\.com/'`,
    usuarios
  );
  const achados = new Set();
  for (const l of linhas) {
    if (l.instagram) achados.add(l.instagram.toLowerCase());
    const doLink = String(l.site ?? "").match(/instagram\.com\/([a-z0-9._]{2,30})/i)?.[1];
    if (doLink) achados.add(doLink.toLowerCase());
  }
  return new Set(usuarios.filter((u) => achados.has(u)));
}

/**
 * Ponto de partida da busca no Instagram: os @ das empresas já capturadas num segmento e cidade
 * e os DDDs dos telefones delas (para reconhecer as da mesma região).
 */
export async function instagramsDaBusca(nicho, cidade, limite = 10) {
  const linhas = await q(
    `SELECT instagram, site, telefone FROM leads WHERE lower(nicho) = lower($1) AND lower(cidade) = lower($2) ORDER BY id DESC LIMIT 300`,
    [nicho, cidade]
  );
  const usuarios = linhas
    .map((l) => l.instagram || String(l.site ?? "").match(/instagram\.com\/([a-z0-9._]{2,30})/i)?.[1]?.toLowerCase())
    .filter((u) => u && !["p", "reel", "reels", "stories", "explore"].includes(u));
  const ddds = linhas
    .map((l) => String(l.telefone ?? "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "").slice(0, 2))
    .filter((d) => /^[1-9][1-9]$/.test(d));
  return { usuarios: [...new Set(usuarios)].slice(0, limite), ddds: [...new Set(ddds)] };
}

/** Marca todos os contatos do lead como descadastrados e cancela o que ainda não foi enviado. */
export async function descadastrarLead(lead, motivo = "pedido do contato") {
  for (const contato of [lead.email, lead.whatsapp, lead.telefone]) await descadastrar(contato, motivo);
  await cancelarPendentes(lead.id, "contato descadastrado");
  await atualizarLead(lead.id, { status: "descadastrado" });
}

// ---------- Mensagens ----------

const COLUNAS_MENSAGEM = new Set(["assunto", "corpo", "status", "erro", "enviada_em", "message_id", "agendada_para", "numero_wa"]);

/** Evita contatar o mesmo e-mail/telefone duas vezes, mesmo vindo de empresas diferentes. */
export async function contatoJaUsado(destino, status = ["rascunho", "aprovada", "enviada"]) {
  return Boolean(
    await um(`SELECT 1 AS x FROM mensagens WHERE destino = $1 AND status IN (${marcadores(status.length, 2)}) LIMIT 1`, [
      normalizarContato(destino),
      ...status,
    ])
  );
}

export async function criarMensagem({
  lead_id, canal, destino, assunto, corpo, status = "rascunho", tipo = "inicial", responde_a = null, etapa = 1,
  enviada_em = null, em_resposta_a = null, followup = null,
}) {
  const linha = await um(
    `INSERT INTO mensagens (lead_id, canal, destino, assunto, corpo, status, tipo, responde_a, etapa, enviada_em, em_resposta_a, followup)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
    [lead_id, canal, normalizarContato(destino), assunto ?? null, corpo, status, tipo, responde_a, etapa, enviada_em, em_resposta_a, followup]
  );
  return linha.id;
}

export async function atualizarMensagem(id, campos) {
  const chaves = Object.keys(campos).filter((k) => COLUNAS_MENSAGEM.has(k));
  if (!chaves.length) return;
  const sets = chaves.map((k, i) => `${k} = $${i + 2}`).join(", ");
  await q(`UPDATE mensagens SET ${sets} WHERE id = $1`, [id, ...chaves.map((k) => campos[k])]);
}

/** Cancela mensagens ainda não enviadas do lead (ex.: ele respondeu antes do follow-up sair). */
/** Cancela o que ainda ia sair para a empresa; `exceto` = uma mensagem que deve continuar na fila. */
// Ordem da entrega: um aviso atrasado da Meta (ex.: "entregue" depois de "lida") não faz a situação voltar.
const ORDEM_DA_ENTREGA = { enviada: 1, entregue: 2, lida: 3, falhou: 4 };

/**
 * Aviso da Meta sobre uma mensagem enviada pelo WhatsApp oficial (pelo id dela na Meta): enviada, entregue, lida ou
 * falhou (com o motivo). Retorna quantas mensagens mudaram.
 */
export async function atualizarEntrega(messageId, entrega, quando = new Date(), erro = null) {
  if (!messageId || !ORDEM_DA_ENTREGA[entrega]) return 0;
  const linhas = await q(
    `UPDATE mensagens SET entrega = $2, entrega_em = $3${erro ? ", erro = $5" : ""}
      WHERE message_id = $1 AND (entrega IS NULL OR $4 > CASE entrega WHEN 'enviada' THEN 1 WHEN 'entregue' THEN 2 WHEN 'lida' THEN 3 ELSE 4 END)
      RETURNING id`,
    erro ? [messageId, entrega, new Date(quando).toISOString(), ORDEM_DA_ENTREGA[entrega], String(erro).slice(0, 300)]
      : [messageId, entrega, new Date(quando).toISOString(), ORDEM_DA_ENTREGA[entrega]]
  );
  return linhas.length;
}

export async function cancelarPendentes(leadId, motivo, exceto = null, { manterDestinos = [] } = {}) {
  const params = [leadId, motivo];
  let filtro = "";
  if (exceto) {
    params.push(Number(exceto));
    filtro += ` AND id <> $${params.length}`;
  }
  // `manterDestinos`: mensagens que vão para OUTRA pessoa (ex.: o contato indicado) continuam valendo.
  const destinos = [...new Set(manterDestinos.filter(Boolean).map(normalizarContato))];
  if (destinos.length) {
    const lugares = destinos.map((d) => {
      params.push(d);
      return `$${params.length}`;
    });
    filtro += ` AND destino NOT IN (${lugares.join(", ")})`;
  }
  await q(`UPDATE mensagens SET status = 'rejeitada', erro = $2 WHERE lead_id = $1 AND status IN ('rascunho', 'aprovada')${filtro}`, params);
}

/** Conversas que a IA parou porque do outro lado parecia um robô (fora as de agentes e as encerradas). */
export async function leadsParadosPorRobo() {
  return q(
    `SELECT l.* FROM leads l JOIN estado e ON e.chave = 'ia_pausada:' || l.id
      WHERE e.valor LIKE 'parece um atendimento automático%' AND l.agente_id IS NULL
        AND l.status NOT IN ('sem_interesse', 'descadastrado', 'fechado')
      ORDER BY l.id`
  );
}

const SELECT_MENSAGEM = `
  SELECT m.*, l.nome AS empresa, l.nicho, l.cidade, l.site, l.origem, l.maps_url, l.token, l.oportunidades, l.whatsapp_status,
         l.avaliacao, l.total_avaliacoes, l.status AS status_lead, l.numero_wa AS numero_wa_lead,
         l.pais, l.idioma, l.fuso
    FROM mensagens m JOIN leads l ON l.id = m.lead_id`;

/** `exterior`: true só as empresas de fora do Brasil, false só as daqui (o filtro vem antes do limite). */
export async function mensagensPorStatus(status, limite = 1000, { exterior = null } = {}) {
  const filtro = exterior === true ? " AND l.pais IS NOT NULL AND l.pais <> 'BR'" : exterior === false ? " AND (l.pais IS NULL OR l.pais = 'BR')" : "";
  // Enviadas: as mais recentes primeiro (senão as de hoje ficam atrás das antigas e somem depois do limite).
  const ordem = status === "enviada" ? "m.enviada_em DESC NULLS LAST, m.id DESC" : "m.lead_id, m.canal, m.etapa, m.id";
  return q(`${SELECT_MENSAGEM} WHERE m.status = $1${filtro} ORDER BY ${ordem} LIMIT $2`, [status, limite]);
}

/** As etapas de um lead em um canal (a sequência inteira). */
export async function mensagensDaSequencia(leadId, canal) {
  // Resposta só nasce como rascunho na campanha, que passa pela mesma aprovação.
  return q(`${SELECT_MENSAGEM} WHERE m.lead_id = $1 AND m.canal = $2 AND (m.tipo <> 'resposta' OR m.status = 'rascunho') ORDER BY m.etapa, m.id`, [leadId, canal]);
}

/**
 * Mensagens aprovadas que já podem sair: a etapa 1 assim que aprovada; as etapas
 * seguintes só quando a data agendada chegou (ela é definida quando a anterior sai).
 */
/** A próxima mensagem aprovada que ainda tem hora marcada neste canal (a etapa seguinte de alguma sequência). */
export async function proximaAgendadaNoCanal(canal) {
  return um(
    `SELECT m.etapa, m.tipo, m.agendada_para, l.nome AS empresa FROM mensagens m JOIN leads l ON l.id = m.lead_id
      WHERE m.status = 'aprovada' AND m.canal = $1 AND m.agendada_para > now() ORDER BY m.agendada_para LIMIT 1`,
    [canal]
  );
}

/** Há mensagem para empresa de fora do Brasil pronta para sair? (Fora do horário daqui, só elas podem sair.) */
export async function temFilaNoExterior() {
  return Boolean(await um(
    `SELECT 1 AS ok FROM mensagens m JOIN leads l ON l.id = m.lead_id
      WHERE m.status = 'aprovada' AND l.pais IS NOT NULL AND l.pais <> 'BR' AND m.canal <> 'instagram'
        AND (m.agendada_para IS NULL OR m.agendada_para <= now()) LIMIT 1`
  ));
}

export async function filaDeEnvio(limite = 100) {
  return q(
    `${SELECT_MENSAGEM}
      WHERE m.status = 'aprovada'
        AND (CASE WHEN m.etapa <= 1 THEN (m.agendada_para IS NULL OR m.agendada_para <= now())
                  ELSE (m.agendada_para IS NOT NULL AND m.agendada_para <= now()) END)
      -- Na etapa 1, as empresas sem site próprio primeiro (a abordagem principal), para não ficarem fora do limite.
      ORDER BY m.etapa,
        CASE WHEN m.etapa = 1 AND l.origem IS DISTINCT FROM 'cnpj' AND (l.site IS NULL OR l.site = '' OR l.site ~* 'instagram\\.com|facebook\\.com|linktr\\.ee|wa\\.me|ifood\\.com') THEN 0 ELSE 1 END,
        COALESCE(m.agendada_para, m.criado_em), m.id
      LIMIT $1`,
    [limite]
  );
}

/** Empresas com etapas ainda não enviadas que citam preço (escritas antes da regra do bate-papo). */
export async function leadsComPrecoPendente(limite = 10, { comPrincipal = false } = {}) {
  // A abordagem principal (prévia do site) cita a oferta do site de propósito: fica de fora enquanto a oferta vale.
  return (
    await q(
      `SELECT DISTINCT m.lead_id FROM mensagens m JOIN leads l ON l.id = m.lead_id
        WHERE m.status IN ('rascunho', 'aprovada') AND m.tipo IN ('inicial', 'sequencia') AND m.corpo ~ 'R\\$ ?[0-9]'
          AND ($2 OR l.abordagem IS DISTINCT FROM 'previa_do_site')
        LIMIT $1`,
      [limite, comPrincipal]
    )
  ).map((r) => r.lead_id);
}

/** Etapas de uma empresa que ainda podem ser reescritas (não enviadas). */
export async function etapasPendentes(leadId) {
  return q(
    `SELECT * FROM mensagens WHERE lead_id = $1 AND status IN ('rascunho', 'aprovada') AND tipo IN ('inicial', 'sequencia')
      ORDER BY canal, etapa`,
    [leadId]
  );
}

/** Próxima etapa ainda não enviada de cada sequência (empresa + canal), para mostrar nas enviadas. */
export async function proximasEtapas(leadIds) {
  if (!leadIds.length) return [];
  return q(
    `SELECT DISTINCT ON (lead_id, canal) lead_id, canal, etapa, agendada_para
       FROM mensagens
      WHERE lead_id IN (${marcadores(leadIds.length)}) AND status = 'aprovada' AND tipo IN ('inicial', 'sequencia')
      ORDER BY lead_id, canal, etapa`,
    leadIds
  );
}

/** Etapas de e-mail agendadas para menos de um dia depois da anterior (regra antiga, de tudo no mesmo dia). */
export async function emailsAgendadosNoMesmoDia() {
  return q(
    `SELECT m.id, m.etapa, a.enviada_em AS anterior_enviada_em
       FROM mensagens m
       JOIN mensagens a ON a.lead_id = m.lead_id AND a.canal = 'email' AND a.etapa = m.etapa - 1 AND a.status = 'enviada'
      WHERE m.canal = 'email' AND m.status = 'aprovada' AND m.tipo = 'sequencia' AND m.etapa > 1
        AND m.agendada_para IS NOT NULL AND m.agendada_para < a.enviada_em + interval '20 hours'`
  );
}

/** Agenda a próxima etapa da sequência (se existir e estiver aprovada). */
export async function agendarProximaEtapa(m, quando) {
  await q(
    `UPDATE mensagens SET agendada_para = $4
      WHERE lead_id = $1 AND canal = $2 AND etapa = $3 AND status = 'aprovada' AND agendada_para IS NULL`,
    [m.lead_id, m.canal, m.etapa + 1, quando]
  );
}

/** Conversa completa com um lead (o que enviamos e o que ele respondeu), em ordem. */
/** Por empresa, o que aconteceu no direct do Instagram: o que a IA mandou, o que chegou e o que a Meta recusou. */
export async function resumoDosDirects() {
  return q(
    `SELECT lead_id,
            COALESCE(SUM(enviados), 0)::int AS enviados, COALESCE(SUM(recebidos), 0)::int AS recebidos, COALESCE(SUM(recusados), 0)::int AS recusados
       FROM (
         SELECT lead_id, COUNT(*) FILTER (WHERE status = 'enviada') AS enviados, 0 AS recebidos, COUNT(*) FILTER (WHERE status = 'erro') AS recusados
           FROM mensagens WHERE canal = 'instagram' GROUP BY lead_id
         UNION ALL
         SELECT lead_id, 0, COUNT(*), 0 FROM respostas WHERE canal = 'instagram' GROUP BY lead_id
       ) t
      GROUP BY lead_id`
  );
}

export async function historicoConversa(leadId) {
  return q(
    `SELECT 'nos' AS autor, canal, assunto, corpo AS texto, enviada_em AS quando, etapa, destino AS contato, tipo, followup,
            numero_wa, entrega, erro, message_id AS msg_id
       FROM mensagens WHERE lead_id = $1 AND status = 'enviada'
     UNION ALL
     SELECT 'lead' AS autor, canal, assunto, texto, recebida_em AS quando, NULL AS etapa, de AS contato, classificacao AS tipo, NULL AS followup,
            NULL AS numero_wa, NULL AS entrega, NULL AS erro, origem_id AS msg_id
       FROM respostas WHERE lead_id = $1 AND classificacao IS DISTINCT FROM 'automatica'
     ORDER BY quando`,
    [leadId]
  );
}

export async function buscarMensagem(id) {
  return um(`${SELECT_MENSAGEM} WHERE m.id = $1`, [id]);
}

/** Encontra a mensagem enviada a que um e-mail recebido responde (In-Reply-To/References). */
export async function mensagemPorMessageIds(ids) {
  const limpos = ids.filter(Boolean);
  if (!limpos.length) return null;
  return um(`SELECT * FROM mensagens WHERE message_id IN (${marcadores(limpos.length)}) ORDER BY id DESC LIMIT 1`, limpos);
}

/** Última mensagem enviada para um contato (usado quando a resposta não traz cabeçalhos de thread). */
export async function ultimaEnviadaPara(destino) {
  return um("SELECT * FROM mensagens WHERE destino = $1 AND status = 'enviada' ORDER BY id DESC LIMIT 1", [
    normalizarContato(destino),
  ]);
}

/** Última mensagem enviada por um canal para qualquer um dos contatos informados. */
export async function ultimaEnviadaParaAlgum(destinos, canal) {
  if (!destinos.length) return null;
  return um(
    `SELECT * FROM mensagens WHERE canal = $1 AND status = 'enviada' AND destino IN (${marcadores(destinos.length, 2)})
      ORDER BY id DESC LIMIT 1`,
    [canal, ...destinos.map(normalizarContato)]
  );
}

/** Última mensagem enviada por um canal, para qualquer destino (usado no modo teste). */
export async function ultimaEnviadaNoCanal(canal) {
  return um("SELECT * FROM mensagens WHERE canal = $1 AND status = 'enviada' ORDER BY enviada_em DESC LIMIT 1", [canal]);
}

/** Mensagens de prospecção enviadas hoje (respostas de conversa não contam). Sem canal = todos. */
/** Mensagens de prospecção enviadas hoje; com `primeiroContato`, só as etapas 1 (empresas novas). */
/** Quantas empresas conversam por este número de WhatsApp (as de antes de existirem vários números são do principal). */
export async function conversasDoNumero(numero) {
  return (await um(
    `SELECT count(*)::int AS n FROM leads l
      WHERE l.numero_wa = $1
         OR ($1 = 'principal' AND l.numero_wa IS NULL AND EXISTS (
              SELECT 1 FROM mensagens m WHERE m.lead_id = l.id AND m.canal = 'whatsapp' AND m.status = 'enviada'))`,
    [numero]
  )).n;
}

/** Enviadas hoje. Com `numero`, só as que saíram por esse número de WhatsApp (as antigas, sem número, contam no "principal"). */
export async function enviadasHoje(canal = null, { primeiroContato = false, numero = null } = {}) {
  return (
    await um(
      `SELECT count(*)::int AS n FROM mensagens
        WHERE status = 'enviada' AND tipo NOT IN ('resposta', 'importada', 'prospeccao_agente') AND ($2::text IS NULL OR canal = $2::text)
          AND ($3::boolean IS FALSE OR etapa <= 1)
          AND ($4::text IS NULL OR COALESCE(numero_wa, 'principal') = $4::text)
          AND (enviada_em AT TIME ZONE $1::text)::date = (now() AT TIME ZONE $1::text)::date`,
      [config.timezone, canal, primeiroContato, numero]
    )
  ).n;
}

/** Quantas respostas já mandamos nesta conversa (para a IA passar a vez para você depois de um limite). */
/** Alguma resposta da conversa saiu desde este momento (ISO)? */
export async function respostaDaConversaDesde(leadId, desde) {
  return Boolean(await um(
    `SELECT 1 AS x FROM mensagens WHERE lead_id = $1 AND tipo = 'resposta' AND status IN ('enviando', 'enviada')
        AND criado_em >= $2::timestamptz - interval '1 minute'`,
    [leadId, desde]
  ));
}

export async function respostasEnviadasNaConversa(leadId) {
  return (await um("SELECT count(*)::int AS n FROM mensagens WHERE lead_id = $1 AND tipo = 'resposta' AND status IN ('aprovada', 'enviada')", [leadId])).n;
}

/** O texto de uma resposta (ex.: o áudio transcrito depois). */
export async function atualizarTextoDaResposta(id, texto) {
  await q("UPDATE respostas SET texto = $2 WHERE id = $1", [id, texto]);
}

export async function atualizarResposta(id, campos) {
  const permitidos = ["mensagem_id", "precisa_humano", "lida", "classificacao", "resumo", "sugestao", "temperatura", "proximo_passo"];
  const chaves = Object.keys(campos).filter((k) => permitidos.includes(k));
  if (!chaves.length) return;
  await q(`UPDATE respostas SET ${chaves.map((k, i) => `${k} = $${i + 2}`).join(", ")} WHERE id = $1`, [id, ...chaves.map((k) => campos[k])]);
}

/**
 * Quem escreveu por conta própria (no WhatsApp, ou no direct do Instagram) e é cliente em potencial
 * vira um lead já em conversa.
 */
export async function criarLeadDeContato({ nome, whatsapp = null, instagram = null, email = null, origem = "whatsapp", observacao = null }) {
  const linha = await um(
    `INSERT INTO leads (nome, whatsapp, telefone, instagram, email, origem, status, observacao, token)
     VALUES ($1, $2, $2, $3, $4, $5, 'respondeu', $6, $7) RETURNING id`,
    [nome, whatsapp, instagram, email, origem, observacao, crypto.randomBytes(16).toString("hex")]
  );
  return linha.id;
}

/** CNPJs já capturados nesta cidade (os mais recentes), para a busca trazer empresas novas. */
export async function cnpjsCapturados(cidade, limite = 800) {
  return (await q(
    `SELECT substring(place_id from 6) AS cnpj FROM leads WHERE place_id LIKE 'cnpj:%' AND cidade = $1 ORDER BY id DESC LIMIT $2`,
    [cidade, limite]
  )).map((l) => l.cnpj);
}

/** Outra empresa capturada pelo CNPJ com o mesmo telefone: é o do contador que cuida das duas. */
export async function telefoneDeOutroCnpj(telefone, placeId) {
  const digitos = String(telefone ?? "").replace(/\D/g, "");
  if (!digitos) return false;
  return Boolean(await um(
    `SELECT 1 AS x FROM leads WHERE place_id LIKE 'cnpj:%' AND place_id <> $2
        AND regexp_replace(coalesce(telefone, ''), '\\D', '', 'g') = $1 LIMIT 1`,
    [digitos, placeId]
  ));
}

// ---------- Contratos ----------

export async function criarContrato({ lead_id = null, projeto, contratante, corpo, resumo = null, valor_total = null }) {
  return (await um(
    `INSERT INTO contratos (lead_id, projeto, contratante, corpo, resumo, valor_total) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [lead_id, projeto, contratante, corpo, resumo, valor_total]
  )).id;
}

export const buscarContrato = (id) => um("SELECT * FROM contratos WHERE id = $1", [id]);

/** Os contratos, do mais novo para o mais antigo (sem o texto). */
export function listarContratos(limite = 200) {
  return q(
    `SELECT id, lead_id, projeto, contratante, resumo, valor_total, status, criado_em, atualizado_em FROM contratos ORDER BY id DESC LIMIT $1`,
    [limite]
  );
}

export async function atualizarContrato(id, campos) {
  const chaves = Object.keys(campos).filter((k) => ["projeto", "contratante", "corpo", "resumo", "status"].includes(k));
  if (!chaves.length) return;
  await q(`UPDATE contratos SET ${chaves.map((k, i) => `${k} = $${i + 2}`).join(", ")}, atualizado_em = now() WHERE id = $1`, [id, ...chaves.map((k) => campos[k])]);
}

export const excluirContrato = (id) => q("DELETE FROM contratos WHERE id = $1", [id]);

// ---------- Cobranças ----------

/** Grava as parcelas juntas: ou entram todas, ou nenhuma. */
export async function criarCobrancas(parcelas) {
  const colunas = ["contrato_id", "descricao", "valor", "vencimento", "multa", "juros", "cliente_asaas"];
  const linhas = parcelas.map((_, i) => `(${colunas.map((_, j) => `$${i * colunas.length + j + 1}`).join(", ")})`);
  await q(`INSERT INTO cobrancas (${colunas.join(", ")}) VALUES ${linhas.join(", ")}`, parcelas.flatMap((p) => colunas.map((c) => p[c])));
}

export const buscarCobranca = (id) => um("SELECT * FROM cobrancas WHERE id = $1", [id]);

/** As parcelas, a mais próxima de vencer primeiro, com o nome do projeto e do cliente. */
export function listarCobrancas({ contratoId = null } = {}) {
  return q(
    `SELECT b.*, c.projeto, c.contratante FROM cobrancas b JOIN contratos c ON c.id = b.contrato_id
      WHERE ($1::integer IS NULL OR b.contrato_id = $1::integer) ORDER BY b.vencimento, b.id LIMIT 1000`,
    [contratoId]
  );
}

/** As agendadas que vencem até a data, só de contrato que continua assinado. */
export const cobrancasParaEmitir = (ate) => q(
  `SELECT b.* FROM cobrancas b JOIN contratos c ON c.id = b.contrato_id
    WHERE b.status = 'agendada' AND b.vencimento <= $1 AND c.status = 'assinado' ORDER BY b.vencimento, b.id LIMIT 100`,
  [ate]
);

/** As que já estão no Asaas e ainda podem mudar. Paga continua na lista por um tempo, por causa de estorno. */
export const cobrancasParaConferir = () => q(
  `SELECT * FROM cobrancas WHERE asaas_id IS NOT NULL
      AND (status IN ('emitida', 'atrasada') OR (status = 'paga' AND atualizado_em > now() - interval '90 days'))
    ORDER BY id LIMIT 300`
);

export async function atualizarCobranca(id, campos) {
  const chaves = Object.keys(campos);
  await q(`UPDATE cobrancas SET ${chaves.map((k, i) => `${k} = $${i + 2}`).join(", ")}, atualizado_em = now() WHERE id = $1`, [id, ...chaves.map((k) => campos[k])]);
}

export const excluirCobrancasDoContrato = (contratoId) => q("DELETE FROM cobrancas WHERE contrato_id = $1", [contratoId]);

// ---------- Vendas (ofertas de entrada) ----------

/** Retorna o id, ou null se a empresa já tem um link em aberto desta oferta. */
export async function criarVenda({ lead_id, oferta, descricao, valor, mensal = false, diagnostico = false, token = null }) {
  const r = await um(
    `INSERT INTO vendas (lead_id, oferta, descricao, valor, mensal, diagnostico, token) VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (lead_id, oferta) WHERE status = 'aguardando' DO NOTHING RETURNING id`,
    [lead_id, oferta, descricao, valor, mensal, diagnostico, token]
  );
  return r?.id ?? null;
}

export const buscarVenda = (id) => um("SELECT * FROM vendas WHERE id = $1", [id]);
export const vendaPorLink = (link) => um("SELECT * FROM vendas WHERE asaas_link = $1", [link]);
export const vendaPorToken = (token) => um("SELECT * FROM vendas WHERE token = $1", [token]);
export const vendaPorAssinatura = (assinatura) => um("SELECT * FROM vendas WHERE asaas_assinatura = $1", [assinatura]);
export const vendaAberta = (leadId, oferta) => um("SELECT * FROM vendas WHERE lead_id = $1 AND oferta = $2 AND status = 'aguardando'", [leadId, oferta]);
export const excluirVenda = (id) => q("DELETE FROM vendas WHERE id = $1", [id]);

export const listarVendas = () => q(
  `SELECT v.*, l.nome AS empresa FROM vendas v LEFT JOIN leads l ON l.id = v.lead_id ORDER BY v.id DESC LIMIT 200`
);

/** Os links em aberto, o mais antigo primeiro. Depois de 45 dias o link já venceu e sai da conferência. */
export const vendasAguardando = () => q(
  `SELECT * FROM vendas WHERE status = 'aguardando' AND asaas_link IS NOT NULL AND criado_em > now() - interval '45 days' ORDER BY criado_em LIMIT 200`
);

/** Paga continua sendo olhada por um tempo, por causa de estorno. */
export const vendasPagasRecentes = () => q(
  `SELECT * FROM vendas WHERE status = 'paga' AND NOT mensal AND asaas_cobranca IS NOT NULL AND atualizado_em > now() - interval '90 days' ORDER BY id LIMIT 200`
);

/** Quem demonstrou interesse e não encerrou a conversa, com o canal e o contato da resposta mais recente. */
export const interessadosDaCampanha = () => q(
  `SELECT DISTINCT ON (l.id) l.id, l.nome, l.token, l.email, l.whatsapp, l.pais, r.canal, r.de, r.recebida_em,
          (SELECT max(x.recebida_em) FROM respostas x WHERE x.lead_id = l.id AND x.classificacao IS DISTINCT FROM 'automatica') AS ultima_resposta,
          (SELECT max(m.enviada_em) FROM mensagens m WHERE m.lead_id = l.id AND m.status = 'enviada') AS ultimo_envio
     FROM leads l JOIN respostas r ON r.lead_id = l.id AND r.classificacao IN ('interessado', 'quer_informacoes')
    WHERE l.status NOT IN ('sem_interesse', 'descadastrado', 'fechado', 'descartado')
    ORDER BY l.id, r.recebida_em DESC`
);

/** As mensalidades em andamento. */
export const assinaturasAtivas = () => q(
  `SELECT * FROM vendas WHERE mensal AND status IN ('paga', 'atrasada') AND asaas_assinatura IS NOT NULL ORDER BY id LIMIT 200`
);

export async function atualizarVenda(id, campos) {
  const chaves = Object.keys(campos);
  await q(`UPDATE vendas SET ${chaves.map((k, i) => `${k} = $${i + 2}`).join(", ")}, atualizado_em = now() WHERE id = $1`, [id, ...chaves.map((k) => campos[k])]);
}

/** As empresas mais recentes que chegaram por uma origem (ex.: o formulário do site). */
export async function leadsDaOrigem(origem, limite = 10) {
  return q(
    `SELECT id, nome, whatsapp, email, status, observacao, criado_em FROM leads WHERE origem = $1 ORDER BY id DESC LIMIT $2`,
    [origem, limite]
  );
}

/** Já saiu alguma mensagem de WhatsApp para esta empresa? */
export async function whatsappJaEnviado(leadId) {
  return Boolean(await um("SELECT 1 AS x FROM mensagens WHERE lead_id = $1 AND canal = 'whatsapp' AND status = 'enviada' LIMIT 1", [leadId]));
}

/** A empresa que já tem este WhatsApp ou e-mail (para quem preenche o formulário cair na conversa que já existe). */
export async function leadPorContato({ whatsapps = [], email = null }) {
  const numeros = whatsapps.map((w) => String(w).replace(/\D/g, "")).filter(Boolean);
  if (!numeros.length && !email) return null;
  return um(
    `SELECT * FROM leads
      WHERE (cardinality($1::text[]) > 0 AND regexp_replace(coalesce(whatsapp, ''), '\\D', '', 'g') = ANY($1::text[]))
         OR ($2::text IS NOT NULL AND lower(email) = lower($2::text))
      ORDER BY id DESC LIMIT 1`,
    [numeros, email]
  );
}

/** Directs de prospecção esperando você enviar pelo Instagram. */
export async function directsPendentes() {
  return (await um("SELECT count(*)::int AS n FROM mensagens WHERE canal = 'instagram' AND tipo <> 'resposta' AND status IN ('rascunho', 'aprovada')")).n;
}

/**
 * Empresas descartadas antes do direct manual só por não terem WhatsApp nem e-mail, mas com Instagram:
 * voltam para a fila de propostas, agora pelo direct. Retorna quantas voltaram.
 */
export async function recuperarLeadsParaDirect() {
  const r = await q(
    `UPDATE leads SET status = 'analisado', observacao = NULL, atualizado_em = now()
      WHERE status = 'descartado' AND instagram IS NOT NULL AND email IS NULL AND whatsapp IS NULL
        AND observacao LIKE 'sem e-mail%' AND oportunidades IS NOT NULL AND oportunidades <> '[]'
    RETURNING id`
  );
  return r.length;
}

/** A empresa (a mais recente) com este @ do Instagram. */
export async function leadPeloInstagram(usuario) {
  if (!usuario) return null;
  return um("SELECT * FROM leads WHERE lower(instagram) = lower($1) ORDER BY id DESC LIMIT 1", [String(usuario).replace(/^@/, "")]);
}

/** Empresas que receberam mensagem nossa nos últimos dias (para reconhecer quem responde de outro número). */
export async function empresasContatadasRecentes(dias = 30, limite = 300) {
  return q(
    `SELECT l.id, l.nome FROM leads l
      WHERE EXISTS (SELECT 1 FROM mensagens m WHERE m.lead_id = l.id AND m.status = 'enviada'
                     AND m.enviada_em > now() - make_interval(days => $1))
      ORDER BY l.id DESC LIMIT $2`,
    [dias, limite]
  );
}

export async function buscarLeadPorEmail(email) {
  return um("SELECT * FROM leads WHERE lower(email) = lower($1) ORDER BY id DESC LIMIT 1", [email]);
}

// ---------- Respostas ----------

/** Registra uma resposta. Retorna o id, ou null se ela já tinha sido registrada. */
export async function criarResposta(r) {
  const linha = await um(
    `INSERT INTO respostas (lead_id, canal, origem_id, de, assunto, texto, classificacao, resumo, sugestao, temperatura, proximo_passo)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT (origem_id) DO NOTHING RETURNING id`,
    [r.lead_id, r.canal, r.origem_id, r.de, r.assunto, r.texto, r.classificacao, r.resumo, r.sugestao, r.temperatura ?? null, r.proximo_passo ?? null]
  );
  return linha?.id ?? null;
}

export async function buscarResposta(id) {
  return um(`SELECT r.*, l.nome AS empresa, l.token, l.email, l.whatsapp FROM respostas r JOIN leads l ON l.id = r.lead_id WHERE r.id = $1`, [id]);
}

/**
 * Conversas da prospecção com interesse que podem precisar de follow-up: a empresa mostrou interesse,
 * a conversa está aberta (respondeu), nada na fila para ela e a nossa última mensagem saiu há mais de 1 dia.
 * O resto (pausa, quantos follow-ups já foram) é conferido conversa por conversa.
 */
export async function interessadosParaFollowup(agoraIso = new Date().toISOString(), limite = 40) {
  return q(
    `SELECT l.* FROM leads l
      WHERE l.agente_id IS NULL AND l.status = 'respondeu'
        AND (EXISTS (SELECT 1 FROM respostas r WHERE r.lead_id = l.id AND r.classificacao IN ('interessado', 'quer_informacoes'))
             -- conversa morna ou quente (ex.: ficou de ver, ou de repassar para o responsável), pela avaliação mais recente
             OR (SELECT r.temperatura FROM respostas r WHERE r.lead_id = l.id AND r.classificacao IS DISTINCT FROM 'automatica'
                  ORDER BY r.recebida_em DESC LIMIT 1) IN ('morna', 'quente'))
        AND NOT EXISTS (SELECT 1 FROM mensagens m WHERE m.lead_id = l.id AND m.status IN ('rascunho', 'aprovada', 'enviando'))
        AND (SELECT max(m.enviada_em) FROM mensagens m WHERE m.lead_id = l.id AND m.status = 'enviada') < $1::timestamptz - interval '1 day'
      ORDER BY l.id DESC LIMIT $2`,
    [agoraIso, limite]
  );
}

/**
 * Conversas de quem mostrou interesse (ou está morna/quente) e ainda não recebeu o site de exemplo: do Brasil ou de
 * Portugal, sem nada na fila e sem agente. O resto (sem site, IA pausada, recusa) é conferido em respostas/followup.js.
 */
export async function interessadosSemPrevia(limite = 40) {
  return q(
    `SELECT l.* FROM leads l
      WHERE l.agente_id IS NULL AND l.status = 'respondeu' AND (l.pais IS NULL OR l.pais IN ('BR', 'PT'))
        AND (EXISTS (SELECT 1 FROM respostas r WHERE r.lead_id = l.id AND r.classificacao IN ('interessado', 'quer_informacoes'))
             OR (SELECT r.temperatura FROM respostas r WHERE r.lead_id = l.id AND r.classificacao IS DISTINCT FROM 'automatica'
                  ORDER BY r.recebida_em DESC LIMIT 1) IN ('morna', 'quente'))
        AND NOT EXISTS (SELECT 1 FROM mensagens m WHERE m.lead_id = l.id AND m.status IN ('rascunho', 'aprovada', 'enviando'))
        AND NOT EXISTS (SELECT 1 FROM mensagens m WHERE m.lead_id = l.id AND m.status = 'enviada' AND m.corpo LIKE '%/previa/%')
      ORDER BY l.id DESC LIMIT $1`,
    [limite]
  );
}

/**
 * Empresas para a reativação: receberam a sequência inteira, nunca responderam, nada na fila para elas e a
 * última mensagem saiu antes de `antesIso` (30 dias de pausa). Quem já foi reativada é conferido pelo registro.
 */
export async function paraReativar(antesIso, limite = 40) {
  return q(
    `SELECT l.* FROM leads l
      WHERE l.agente_id IS NULL AND l.status = 'contatado'
        AND NOT EXISTS (SELECT 1 FROM respostas r WHERE r.lead_id = l.id AND r.classificacao IS DISTINCT FROM 'automatica')
        AND NOT EXISTS (SELECT 1 FROM mensagens m WHERE m.lead_id = l.id AND m.status IN ('rascunho', 'aprovada', 'enviando'))
        AND (SELECT max(m.enviada_em) FROM mensagens m WHERE m.lead_id = l.id AND m.status = 'enviada') < $1::timestamptz
      ORDER BY l.id LIMIT $2`,
    [antesIso, limite]
  );
}

/** Reativações criadas hoje (para o limite do dia). */
export async function reativacoesHoje() {
  return (await um(
    `SELECT count(*)::int AS n FROM mensagens WHERE tipo = 'reativacao'
        AND (criado_em AT TIME ZONE $1::text)::date = (now() AT TIME ZONE $1::text)::date`,
    [config.timezone]
  )).n;
}

/** Reativações enviadas antes de `antesIso` cuja empresa não respondeu depois. */
export async function reativacoesSemResposta(antesIso) {
  return q(
    `SELECT m.lead_id FROM mensagens m JOIN leads l ON l.id = m.lead_id
      WHERE m.tipo = 'reativacao' AND m.status = 'enviada' AND m.enviada_em < $1::timestamptz AND l.status = 'contatado'
        AND NOT EXISTS (SELECT 1 FROM respostas r WHERE r.lead_id = m.lead_id AND r.recebida_em > m.enviada_em
                          AND r.classificacao IS DISTINCT FROM 'automatica')`,
    [antesIso]
  );
}

/** Esta empresa já mandou exatamente este texto antes? (Robô repete a mesma mensagem.) */
export async function textoJaRecebido(leadId, texto) {
  return Boolean(await um(
    "SELECT 1 AS x FROM respostas WHERE lead_id = $1 AND lower(btrim(texto)) = lower(btrim($2)) LIMIT 1",
    [leadId, String(texto ?? "")]
  ));
}

export async function respostaJaRegistrada(origemId) {
  return Boolean(await um("SELECT 1 AS x FROM respostas WHERE origem_id = $1", [origemId]));
}

export async function listarRespostas({ apenasNaoLidas = false, limite = 200 } = {}) {
  return q(
    `SELECT r.*, l.nome AS empresa, l.nicho, l.cidade, l.status AS status_lead
       FROM respostas r JOIN leads l ON l.id = r.lead_id
      ${apenasNaoLidas ? "WHERE NOT r.lida" : ""}
      ORDER BY r.id DESC LIMIT $1`,
    [limite]
  );
}

export async function marcarRespostaLida(id) {
  await q("UPDATE respostas SET lida = true WHERE id = $1", [id]);
}

// ---------- Conversas (página de Respostas) ----------

/**
 * Uma linha por empresa que respondeu: quantas respostas, não lidas, se precisa de você,
 * a avaliação mais recente da IA, a última mensagem da conversa e a próxima que vai sair.
 */
export async function conversas() {
  const linhas = await q(
    `SELECT l.id, l.nome, l.status, l.nicho, l.cidade, l.whatsapp, l.email, l.agente_id, l.pais, l.fuso, l.origem,
            (SELECT a.nome FROM agentes a WHERE a.id = l.agente_id) AS agente_nome,
            -- Por qual número de WhatsApp a conversa sai: o guardado na empresa; conversa de antes de existirem
            -- vários números (já recebeu WhatsApp sem número guardado) é do principal; sem WhatsApp, nenhum.
            COALESCE(l.numero_wa, (SELECT 'principal' FROM mensagens m WHERE m.lead_id = l.id AND m.canal = 'whatsapp' AND m.status = 'enviada' LIMIT 1)) AS numero_conversa,
            (SELECT e.valor FROM estado e WHERE e.chave = 'ia_pausada:' || l.id) AS ia_pausada,
            count(r.id)::int AS respostas,
            count(r.id) FILTER (WHERE NOT r.lida)::int AS nao_lidas,
            count(r.id) FILTER (WHERE r.precisa_humano IS NOT NULL AND NOT r.lida)::int AS precisa_de_voce,
            coalesce(bool_or(r.classificacao IN ('interessado', 'quer_informacoes')), false) AS mostrou_interesse,
            max(r.recebida_em) AS ultima_resposta
       FROM leads l JOIN respostas r ON r.lead_id = l.id
      WHERE r.classificacao IS DISTINCT FROM 'automatica'
      GROUP BY l.id`
  );
  if (!linhas.length) return [];
  const ids = linhas.map((l) => l.id);
  const porLead = async (sql) => Object.fromEntries((await q(sql, ids)).map((r) => [r.lead_id, r]));
  const lista = marcadores(ids.length);
  const [avaliacao, recente, ultima, proxima] = await Promise.all([
    // Avaliação mais recente da IA (respostas antigas, de antes da avaliação, não têm temperatura).
    porLead(`SELECT DISTINCT ON (lead_id) lead_id, temperatura, proximo_passo
               FROM respostas WHERE lead_id IN (${lista}) AND temperatura IS NOT NULL
              ORDER BY lead_id, recebida_em DESC`),
    porLead(`SELECT DISTINCT ON (lead_id) lead_id, id, classificacao, precisa_humano, resumo
               FROM respostas WHERE lead_id IN (${lista}) AND classificacao IS DISTINCT FROM 'automatica'
              ORDER BY lead_id, recebida_em DESC`),
    porLead(`SELECT DISTINCT ON (lead_id) lead_id, autor, texto, quando, canal FROM (
               SELECT lead_id, 'nos' AS autor, corpo AS texto, enviada_em AS quando, canal FROM mensagens WHERE status = 'enviada'
               UNION ALL
               SELECT lead_id, 'lead', texto, recebida_em, canal FROM respostas WHERE classificacao IS DISTINCT FROM 'automatica'
             ) x WHERE lead_id IN (${lista}) ORDER BY lead_id, quando DESC`),
    porLead(`SELECT DISTINCT ON (lead_id) lead_id, canal, agendada_para, tipo, etapa FROM mensagens
              WHERE lead_id IN (${lista}) AND status = 'aprovada' ORDER BY lead_id, agendada_para NULLS LAST, id`),
  ]);
  return linhas.map((l) => ({
    ...l,
    avaliacao: avaliacao[l.id] ?? null,
    recente: recente[l.id] ?? null,
    ultima: ultima[l.id] ?? null,
    proxima: proxima[l.id] ?? null,
  }));
}

/**
 * A etapa em que cada empresa contatada está agora (uma etapa por empresa). É a mesma regra no funil da tela
 * Respostas e na lista de empresas de cada etapa.
 */
const SQL_ETAPAS = `
       SELECT l.id, CASE
           WHEN l.status = 'fechado' THEN 'fecharam'
           -- Recebeu o link de pagamento (checkout da FluxDeck, Asaas ou Stripe) e ainda não pagou.
           WHEN l.status NOT IN ('sem_interesse', 'descadastrado', 'descartado') AND EXISTS (
             SELECT 1 FROM mensagens lp WHERE lp.lead_id = l.id AND lp.status = 'enviada' AND lp.corpo ~* '${LINK_DE_PAGAMENTO}') THEN 'link_pagamento'
           WHEN l.status = 'agendado' THEN 'agendaram'
           WHEN l.status IN ('sem_interesse', 'descadastrado') THEN 'recusaram'
           WHEN l.status = 'descartado' THEN 'descartadas'
           WHEN NOT EXISTS (SELECT 1 FROM respostas r WHERE r.lead_id = l.id AND r.classificacao IS DISTINCT FROM 'automatica') THEN
             CASE WHEN EXISTS (SELECT 1 FROM mensagens p WHERE p.lead_id = l.id AND p.status = 'aprovada' AND p.tipo <> 'resposta')
                  THEN 'recebendo_etapas' ELSE 'sem_resposta' END
           WHEN EXISTS (SELECT 1 FROM respostas r WHERE r.lead_id = l.id AND r.classificacao IN ('interessado', 'quer_informacoes')) THEN 'interessadas'
           ELSE 'em_conversa' END AS etapa,
           lower(coalesce(nullif(btrim(l.nicho), ''), 'outros')) AS ramo
         FROM leads l
        WHERE l.agente_id IS NULL
          AND EXISTS (SELECT 1 FROM mensagens m WHERE m.lead_id = l.id AND m.status = 'enviada' AND m.tipo <> 'resposta')`;

/** A última mensagem de cada empresa em conversa ainda aberta (sem agente), para rever recusas que ficaram sem encerrar. */
export async function ultimasRespostasAbertas() {
  return q(`SELECT DISTINCT ON (r.lead_id) r.id, r.lead_id, r.texto, r.classificacao, r.canal, l.nome
              FROM respostas r JOIN leads l ON l.id = r.lead_id
             WHERE l.agente_id IS NULL AND l.status NOT IN ('sem_interesse', 'descadastrado', 'descartado', 'fechado', 'agendado')
               AND r.classificacao IS DISTINCT FROM 'automatica'
             ORDER BY r.lead_id, r.recebida_em DESC, r.id DESC`);
}

/** Números do funil: empresas contatadas, que responderam, mostraram interesse e agendaram. */
export async function funilDeConversas() {
  // Não responderam: empresas contatadas sem nenhuma resposta de verdade (a automática do
  // WhatsApp Business não conta). "Na sequência" = ainda têm etapas para receber.
  // As conversas dos agentes de atendimento não são da prospecção e ficam fora do funil.
  // "agora": onde cada empresa contatada está neste momento, numa etapa só (sem contar duas vezes).
  const f = await um(
    `WITH com_agente AS (SELECT id FROM leads WHERE agente_id IS NOT NULL),
     etapas AS (${SQL_ETAPAS}),
     sem_resposta AS (
       SELECT DISTINCT m.lead_id FROM mensagens m
        WHERE m.status = 'enviada' AND m.tipo <> 'resposta'
          AND NOT EXISTS (SELECT 1 FROM respostas r WHERE r.lead_id = m.lead_id AND r.classificacao IS DISTINCT FROM 'automatica')
     )
     SELECT
       (SELECT count(DISTINCT lead_id) FROM mensagens WHERE status = 'enviada' AND tipo <> 'resposta')::int AS contatadas,
       (SELECT count(*) FROM sem_resposta)::int AS nao_responderam,
       (SELECT count(*) FROM sem_resposta s WHERE EXISTS (
          SELECT 1 FROM mensagens p WHERE p.lead_id = s.lead_id AND p.status = 'aprovada' AND p.tipo <> 'resposta'))::int AS nao_responderam_na_sequencia,
       (SELECT count(DISTINCT lead_id) FROM respostas WHERE classificacao IS DISTINCT FROM 'automatica' AND lead_id NOT IN (SELECT id FROM com_agente))::int AS responderam,
       (SELECT count(DISTINCT lead_id) FROM respostas WHERE classificacao IN ('interessado', 'quer_informacoes') AND lead_id NOT IN (SELECT id FROM com_agente))::int AS interessadas,
       (SELECT count(*) FROM leads WHERE status = 'agendado')::int AS agendadas,
       (SELECT count(*) FROM etapas WHERE etapa = 'recusaram')::int AS recusaram,
       -- Follow-up da IA: empresas que receberam (o registro marca também os primeiros, de antes da coluna) e
       -- quantas voltaram a responder depois de um follow-up.
       (SELECT count(*) FROM (
          SELECT lead_id FROM mensagens WHERE followup IS NOT NULL AND status = 'enviada'
          UNION
          SELECT substring(chave from 13)::int FROM estado WHERE chave LIKE 'followup_ia:%' AND valor LIKE '{%'
        ) f)::int AS followup_receberam,
       (SELECT count(DISTINCT m.lead_id) FROM mensagens m
         WHERE m.followup IS NOT NULL AND m.status = 'enviada'
           AND EXISTS (SELECT 1 FROM respostas r WHERE r.lead_id = m.lead_id AND r.recebida_em > m.enviada_em
                         AND r.classificacao IS DISTINCT FROM 'automatica'))::int AS followup_responderam,
       (SELECT json_object_agg(etapa, n) FROM (SELECT etapa, count(*)::int AS n FROM etapas GROUP BY etapa) x) AS agora,
       -- Por ramo: quantas foram contatadas, responderam e se interessaram (para ver qual ramo responde mais).
       (SELECT json_agg(x) FROM (
          SELECT ramo, count(*)::int AS contatadas,
                 count(*) FILTER (WHERE etapa NOT IN ('recebendo_etapas', 'sem_resposta', 'descartadas'))::int AS responderam,
                 count(*) FILTER (WHERE etapa IN ('interessadas', 'agendaram', 'link_pagamento', 'fecharam'))::int AS interessadas
            FROM etapas GROUP BY ramo ORDER BY count(*) DESC, ramo LIMIT 12) x) AS por_ramo`
  );
  const agora = typeof f.agora === "string" ? JSON.parse(f.agora) : f.agora ?? {};
  const porRamo = typeof f.por_ramo === "string" ? JSON.parse(f.por_ramo) : f.por_ramo ?? [];
  return { ...f, por_ramo: porRamo, por_abordagem: await resultadoPorAbordagem(), agora: Object.fromEntries(ETAPAS_DO_FUNIL.map((e) => [e, Number(agora[e]) || 0])) };
}

/** Resultado de cada ramo (todos): contatadas, responderam, interessadas e quantas empresas foram capturadas. */
export async function resultadoPorRamo() {
  return q(
    `WITH etapas AS (${SQL_ETAPAS}),
     resultado AS (
       SELECT ramo, count(*)::int AS contatadas,
              count(*) FILTER (WHERE etapa NOT IN ('recebendo_etapas', 'sem_resposta', 'descartadas'))::int AS responderam,
              count(*) FILTER (WHERE etapa IN ('interessadas', 'agendaram', 'link_pagamento', 'fecharam'))::int AS interessadas
         FROM etapas GROUP BY ramo),
     capturadas AS (
       SELECT lower(btrim(nicho)) AS ramo, count(*)::int AS capturadas FROM leads
        WHERE agente_id IS NULL AND nullif(btrim(nicho), '') IS NOT NULL GROUP BY 1)
     SELECT coalesce(r.ramo, c.ramo) AS ramo, coalesce(r.contatadas, 0) AS contatadas, coalesce(r.responderam, 0) AS responderam,
            coalesce(r.interessadas, 0) AS interessadas, coalesce(c.capturadas, 0) AS capturadas
       FROM resultado r FULL JOIN capturadas c ON c.ramo = r.ramo`
  );
}

/** Teste A/B da primeira mensagem: por abordagem, quantas foram contatadas, responderam e se interessaram. */
export async function resultadoPorAbordagem() {
  return q(
    `WITH etapas AS (${SQL_ETAPAS})
     SELECT l.abordagem, count(*)::int AS contatadas,
            count(*) FILTER (WHERE e.etapa NOT IN ('recebendo_etapas', 'sem_resposta', 'descartadas'))::int AS responderam,
            count(*) FILTER (WHERE e.etapa IN ('interessadas', 'agendaram', 'link_pagamento', 'fecharam'))::int AS interessadas
       FROM etapas e JOIN leads l ON l.id = e.id
      WHERE l.abordagem IS NOT NULL
        -- A primeira mensagem que saiu pelo número oficial da Meta é o modelo aprovado, não a da IA: fica fora do teste.
        AND NOT EXISTS (SELECT 1 FROM mensagens m WHERE m.lead_id = l.id AND m.canal = 'whatsapp' AND m.etapa <= 1
                          AND m.status = 'enviada' AND m.numero_wa LIKE 'meta-%')
      GROUP BY l.abordagem ORDER BY l.abordagem`
  );
}

/** As empresas que estão agora nestas etapas do funil, com a última mensagem nossa e a última delas. */
export async function empresasDasEtapas(etapas, limite = 300) {
  const validas = etapas.filter((e) => ETAPAS_DO_FUNIL.includes(e));
  if (!validas.length) return [];
  return q(
    `WITH etapas AS (${SQL_ETAPAS})
     SELECT l.id, l.nome, l.nicho, l.cidade, l.whatsapp, l.email, l.instagram, l.status, e.etapa,
            (SELECT max(m.enviada_em) FROM mensagens m WHERE m.lead_id = l.id AND m.status = 'enviada') AS ultima_nossa,
            (SELECT max(r.recebida_em) FROM respostas r WHERE r.lead_id = l.id AND r.classificacao IS DISTINCT FROM 'automatica') AS ultima_dela
       FROM etapas e JOIN leads l ON l.id = e.id
      WHERE e.etapa IN (${marcadores(validas.length)})
      ORDER BY coalesce((SELECT max(r.recebida_em) FROM respostas r WHERE r.lead_id = l.id), l.atualizado_em) DESC
      LIMIT ${Number(limite) || 300}`,
    validas
  );
}

/** As etapas do "funil agora", na ordem em que aparecem no painel. */
export const ETAPAS_DO_FUNIL = ["recebendo_etapas", "sem_resposta", "em_conversa", "interessadas", "agendaram", "link_pagamento", "fecharam", "recusaram", "descartadas"];

/** Mensagens que ainda vão sair nesta conversa (respostas da IA e etapas agendadas). */
export async function agendadasDaConversa(leadId) {
  return q(
    `SELECT id, canal, corpo AS texto, agendada_para, tipo, etapa, destino AS contato, followup FROM mensagens
      WHERE lead_id = $1 AND status = 'aprovada' ORDER BY agendada_para NULLS LAST, id`,
    [leadId]
  );
}

/** Abriu a conversa no painel: tudo dela conta como lido. */
export async function marcarConversaLida(leadId) {
  await q("UPDATE respostas SET lida = true WHERE lead_id = $1 AND NOT lida", [leadId]);
}

/** Resposta mais recente da empresa (para o painel responder e mostrar a sugestão da IA). */
export async function ultimaRespostaDaConversa(leadId) {
  return um(
    `SELECT * FROM respostas WHERE lead_id = $1 AND classificacao IS DISTINCT FROM 'automatica' ORDER BY recebida_em DESC LIMIT 1`,
    [leadId]
  );
}

// ---------- Painel ----------

async function contagem(sql) {
  return Object.fromEntries((await q(sql)).map((r) => [r.chave, r.n]));
}

export async function empresasCapturadasHoje() {
  return (await um(
    "SELECT count(*)::int AS n FROM leads WHERE (criado_em AT TIME ZONE $1::text)::date = (now() AT TIME ZONE $1::text)::date",
    [config.timezone]
  )).n;
}

export async function estatisticas() {
  return {
    leads: await contagem("SELECT status AS chave, count(*)::int AS n FROM leads GROUP BY status"),
    mensagens: await contagem("SELECT status AS chave, count(*)::int AS n FROM mensagens GROUP BY status"),
    enviadasHoje: await enviadasHoje(),
    descadastros: (await um("SELECT count(*)::int AS n FROM descadastros")).n,
    respostas: await contagem("SELECT classificacao AS chave, count(*)::int AS n FROM respostas GROUP BY classificacao"),
    // Conversas (empresas) com mensagem nova; respostas automáticas ("obrigado pelo contato") não contam.
    respostasNaoLidas: (await um(
      "SELECT count(DISTINCT lead_id)::int AS n FROM respostas WHERE NOT lida AND classificacao IS DISTINCT FROM 'automatica'"
    )).n,
    sequenciasPendentes: (await um("SELECT count(DISTINCT (lead_id, canal))::int AS n FROM mensagens WHERE status = 'rascunho'")).n,
    // Empresas (não mensagens) que mostraram interesse e seguem no funil: a mesma regra do funil da tela Respostas
    // (interessadas que ainda não agendaram + agendaram + fecharam).
    empresasInteressadas: (await um(
      `SELECT count(*)::int AS n FROM leads l
        WHERE l.agente_id IS NULL
          AND EXISTS (SELECT 1 FROM mensagens m WHERE m.lead_id = l.id AND m.status = 'enviada' AND m.tipo <> 'resposta')
          AND (l.status IN ('agendado', 'fechado')
               OR (l.status NOT IN ('sem_interesse', 'descadastrado', 'descartado')
                   AND EXISTS (SELECT 1 FROM respostas r WHERE r.lead_id = l.id AND r.classificacao IN ('interessado', 'quer_informacoes'))))`
    )).n,
    filaEmpresas: (await um(`SELECT count(DISTINCT m.lead_id)::int AS n FROM mensagens m JOIN leads l ON l.id = m.lead_id
                              WHERE m.status = 'aprovada' AND (l.pais IS NULL OR l.pais = 'BR')`)).n,
    filaExterior: (await um(`SELECT count(DISTINCT m.lead_id)::int AS n FROM mensagens m JOIN leads l ON l.id = m.lead_id
                               WHERE m.status = 'aprovada' AND l.pais IS NOT NULL AND l.pais <> 'BR'`)).n,
    enviadasHojePorCanal: { email: await enviadasHoje("email"), whatsapp: await enviadasHoje("whatsapp") },
    // Mesma regra da página de Respostas: a última resposta pediu você e ninguém respondeu depois dela.
    precisamDeVoce: (await um(
      `SELECT count(*)::int AS n FROM (
         SELECT DISTINCT ON (lead_id) lead_id, precisa_humano, recebida_em FROM respostas
          WHERE classificacao IS DISTINCT FROM 'automatica' ORDER BY lead_id, recebida_em DESC) u
       JOIN leads l ON l.id = u.lead_id
      WHERE u.precisa_humano IS NOT NULL AND l.status NOT IN ('sem_interesse', 'descadastrado', 'descartado')
        AND NOT EXISTS (SELECT 1 FROM mensagens m WHERE m.lead_id = u.lead_id AND m.status = 'enviada' AND m.enviada_em > u.recebida_em)`
    )).n,
  };
}

// ---------- Agentes de atendimento ----------

const COLUNAS_AGENTE = ["nome", "prompt", "conhecimento", "numeros", "ligado", "delegar_modo", "delegar_mensagem", "pendencias", "max_respostas", "avatar"];
const lerAgente = (a) => a && { ...a, numeros: JSON.parse(a.numeros || "[]") };

export async function criarAgente(campos) {
  const linha = await um(
    `INSERT INTO agentes (${COLUNAS_AGENTE.join(", ")}) VALUES (${marcadores(COLUNAS_AGENTE.length)}) RETURNING id`,
    COLUNAS_AGENTE.map((k) => (k === "numeros" ? JSON.stringify(campos.numeros ?? []) : campos[k]))
  );
  return linha.id;
}

export async function atualizarAgente(id, campos) {
  const chaves = Object.keys(campos).filter((k) => COLUNAS_AGENTE.includes(k));
  if (!chaves.length) return;
  await q(`UPDATE agentes SET ${chaves.map((k, i) => `${k} = $${i + 2}`).join(", ")}, atualizado_em = now() WHERE id = $1`,
    [id, ...chaves.map((k) => (k === "numeros" ? JSON.stringify(campos[k] ?? []) : campos[k]))]);
}

export const buscarAgente = async (id) => lerAgente(await um("SELECT * FROM agentes WHERE id = $1", [id]));
export const listarAgentes = async () => (await q("SELECT * FROM agentes ORDER BY id")).map(lerAgente);
export const excluirAgente = (id) => q("DELETE FROM agentes WHERE id = $1", [id]);

export const arquivosDoAgente = (agenteId) =>
  q("SELECT id, nome, length(texto)::int AS tamanho, criado_em FROM agente_arquivos WHERE agente_id = $1 ORDER BY id", [agenteId]);
export const textosDoAgente = (agenteId) => q("SELECT nome, texto FROM agente_arquivos WHERE agente_id = $1 ORDER BY id", [agenteId]);
export async function criarArquivoDoAgente(agenteId, nome, texto) {
  return (await um("INSERT INTO agente_arquivos (agente_id, nome, texto) VALUES ($1, $2, $3) RETURNING id", [agenteId, nome, texto])).id;
}
export const excluirArquivoDoAgente = (agenteId, id) => q("DELETE FROM agente_arquivos WHERE agente_id = $1 AND id = $2", [agenteId, id]);

/** O contato que já conversa com este agente (pelo telefone, com ou sem o nono dígito). */
export async function leadDoAgente(agenteId, telefones) {
  if (!telefones.length) return null;
  return um(
    `SELECT * FROM leads WHERE agente_id = $1 AND whatsapp IN (${marcadores(telefones.length, 2)}) ORDER BY id DESC LIMIT 1`,
    [agenteId, ...telefones]
  );
}

/**
 * Mensagem recebida que veio da sincronização do WhatsApp (o histórico que já estava no celular): entra lida, com a
 * data real e sem passar pela IA. Retorna o id, ou null se ela já estava registrada.
 */
export async function importarRecebida({ lead_id, origem_id, de, texto, quando }) {
  const linha = await um(
    `INSERT INTO respostas (lead_id, canal, origem_id, de, texto, classificacao, resumo, lida, recebida_em)
     VALUES ($1, 'whatsapp', $2, $3, $4, 'outro', 'Importada do WhatsApp (sincronização)', true, $5)
     ON CONFLICT (origem_id) DO NOTHING RETURNING id`,
    [lead_id, origem_id, de, texto, new Date(quando).toISOString()]
  );
  return linha?.id ?? null;
}

/**
 * Mensagem enviada pelo número (por você no celular ou por outro sistema) que veio da sincronização. Não entra de
 * novo se o id dela já existe, nem se o sistema já tinha mandado o mesmo texto para essa conversa.
 */
export async function importarEnviada({ lead_id, destino, corpo, quando, message_id, numero_wa = null }) {
  const existe = await um(
    `SELECT 1 AS x FROM mensagens WHERE lead_id = $1 AND (message_id = $2 OR (corpo = $3 AND status = 'enviada')) LIMIT 1`,
    [lead_id, message_id, corpo]
  );
  if (existe) return null;
  return (await um(
    `INSERT INTO mensagens (lead_id, canal, destino, corpo, status, tipo, etapa, message_id, enviada_em, numero_wa)
     VALUES ($1, 'whatsapp', $2, $3, 'enviada', 'importada', 0, $4, $5, $6) RETURNING id`,
    [lead_id, normalizarContato(destino), corpo, message_id, new Date(quando).toISOString(), numero_wa]
  )).id;
}

// ---------- Mídias das conversas de WhatsApp ----------

/** Guarda a referência de uma mídia (só uma vez por mensagem). */
export async function registrarMidia({ lead_id, message_id, numero_wa = null, tipo, mime = null, nome = null, dados = null }) {
  if (!lead_id || !message_id || !tipo) return null;
  const linha = await um(
    `INSERT INTO midias_conversa (lead_id, message_id, numero_wa, tipo, mime, nome, dados) VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (message_id) DO NOTHING RETURNING id`,
    [lead_id, String(message_id), numero_wa, tipo, mime, nome, dados ? JSON.stringify(dados) : null]
  );
  return linha?.id ?? null;
}
export const midiasDaConversa = (leadId) => q(`SELECT * FROM midias_conversa WHERE lead_id = $1`, [leadId]);
export const buscarMidia = (id) => um(`SELECT * FROM midias_conversa WHERE id = $1`, [id]);

// ---------- Prospecção dos agentes: empresas e perfis achados para o cliente do agente ----------

/** Guarda um contato achado para o agente prospectar. Retorna o id, ou null se o telefone já estava na lista dele. */
export async function inserirProspecto(p) {
  const linha = await um(
    `INSERT INTO agente_prospectos (agente_id, chave, nome, telefone, cidade, categoria, grupo, fonte, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (agente_id, telefone) DO NOTHING RETURNING id`,
    [p.agente_id, p.chave ?? null, p.nome, p.telefone, p.cidade ?? null, p.categoria ?? null, p.grupo ?? null, p.fonte ?? null, p.status ?? "fila"]
  );
  return linha?.id ?? null;
}
export const proximoProspecto = (agenteId) =>
  um("SELECT * FROM agente_prospectos WHERE agente_id = $1 AND status = 'fila' ORDER BY id LIMIT 1", [agenteId]);
export async function atualizarProspecto(id, { status, lead_id = null, erro = null }) {
  await q(
    `UPDATE agente_prospectos SET status = $2, lead_id = COALESCE($3, lead_id), erro = $4,
            enviado_em = CASE WHEN $2 = 'enviado' THEN now() ELSE enviado_em END WHERE id = $1`,
    [id, status, lead_id, erro]
  );
}
/** Quantos contatos de cada situação o agente tem, e quantos saíram hoje. */
export async function resumoDosProspectos(agenteId) {
  const linhas = await q("SELECT status, count(*)::int AS n FROM agente_prospectos WHERE agente_id = $1 GROUP BY status", [agenteId]);
  const hoje = await um(
    `SELECT count(*)::int AS n FROM agente_prospectos WHERE agente_id = $1 AND status = 'enviado'
        AND (enviado_em AT TIME ZONE $2::text)::date = (now() AT TIME ZONE $2::text)::date`,
    [agenteId, config.timezone]
  );
  return { ...Object.fromEntries(linhas.map((l) => [l.status, l.n])), hoje: hoje.n };
}
export const ultimosProspectos = (agenteId, limite = 30) =>
  q(`SELECT id, nome, telefone, cidade, categoria, grupo, fonte, status, erro, lead_id, criado_em, enviado_em
       FROM agente_prospectos WHERE agente_id = $1 ORDER BY COALESCE(enviado_em, criado_em) DESC, id DESC LIMIT $2`, [agenteId, limite]);

/** Números de um agente, lidos um por vez (em sequência, para não pesar no banco). */
/**
 * As conversas do agente em que o contato ainda não escreveu nada (a prospecção mandou a mensagem e ninguém
 * respondeu, ou conversa sincronizada só com mensagens suas): no mesmo formato de conversas(), com a última enviada.
 */
export async function conversasSemRespostaDoAgente(agenteId) {
  return (await q(
    `SELECT l.id, l.nome, l.status, l.whatsapp, l.agente_id, l.origem,
            (SELECT e.valor FROM estado e WHERE e.chave = 'ia_pausada:' || l.id) AS ia_pausada,
            u.corpo AS ultima_texto, u.enviada_em AS ultima_quando
       FROM leads l
       LEFT JOIN LATERAL (SELECT corpo, enviada_em FROM mensagens m WHERE m.lead_id = l.id AND m.status = 'enviada'
                           ORDER BY enviada_em DESC LIMIT 1) u ON true
      WHERE l.agente_id = $1
        AND NOT EXISTS (SELECT 1 FROM respostas r WHERE r.lead_id = l.id AND r.classificacao IS DISTINCT FROM 'automatica')`,
    [agenteId]
  )).map(({ ultima_texto, ultima_quando, ...c }) => ({
    ...c, nao_lidas: 0, respostas: 0,
    ultima: ultima_quando ? { autor: "nos", texto: ultima_texto, quando: ultima_quando, canal: "whatsapp" } : null,
  }));
}

export async function numerosDoAgente(agenteId) {
  const n = async (sql) => (await um(sql, [agenteId])).n;
  return {
    conversas: await n("SELECT count(*)::int AS n FROM leads WHERE agente_id = $1"),
    recebidas: await n(`SELECT count(*)::int AS n FROM respostas r JOIN leads l ON l.id = r.lead_id WHERE l.agente_id = $1`),
    respostas: await n(`SELECT count(*)::int AS n FROM mensagens m JOIN leads l ON l.id = m.lead_id
                         WHERE l.agente_id = $1 AND m.tipo = 'resposta' AND m.status = 'enviada'`),
    delegacoes: await n("SELECT count(*)::int AS n FROM leads WHERE agente_id = $1 AND agente_delegou_em IS NOT NULL"),
  };
}

// Logins do CRM externo de cada agente.
export const acessosDoAgente = (agenteId) =>
  q("SELECT id, nome, usuario, criado_em FROM agente_acessos WHERE agente_id = $1 ORDER BY id", [agenteId]);
export const acessoDoCrmPorUsuario = (usuario) => um("SELECT * FROM agente_acessos WHERE usuario = $1", [usuario]);
export const acessoDoCrm = (id) => um("SELECT * FROM agente_acessos WHERE id = $1", [id]);
export async function criarAcessoDoCrm({ agente_id, nome, usuario, sal, resumo, versao }) {
  return (await um(
    `INSERT INTO agente_acessos (agente_id, nome, usuario, sal, resumo, versao) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (usuario) DO NOTHING RETURNING id`,
    [agente_id, nome, usuario, sal, resumo, versao]
  ))?.id ?? null;
}
export const excluirAcessoDoCrm = (agenteId, id) => q("DELETE FROM agente_acessos WHERE agente_id = $1 AND id = $2", [agenteId, id]);

// ---------- Slides (apresentações feitas para uma empresa) ----------

const SELECT_SLIDES = `SELECT s.*, l.nome AS empresa, l.nicho, l.cidade
  FROM slides s LEFT JOIN leads l ON l.id = s.lead_id`;

export async function criarSlides({ leadId, codigo, titulo, dados, pedido = null }) {
  const linha = await um(
    "INSERT INTO slides (lead_id, codigo, titulo, dados, pedido) VALUES ($1, $2, $3, $4, $5) RETURNING id",
    [leadId, codigo, titulo, JSON.stringify(dados), pedido]
  );
  return linha.id;
}

export async function atualizarSlides(id, { titulo, dados, pedido = null }) {
  await q("UPDATE slides SET titulo = $2, dados = $3, pedido = $4, atualizado_em = now() WHERE id = $1",
    [id, titulo, JSON.stringify(dados), pedido]);
}

export async function listarSlides() {
  return q(`${SELECT_SLIDES} ORDER BY s.atualizado_em DESC LIMIT 200`);
}

export async function buscarSlides(id) {
  return um(`${SELECT_SLIDES} WHERE s.id = $1`, [id]);
}

export async function slidesPorCodigo(codigo) {
  return um(`${SELECT_SLIDES} WHERE s.codigo = $1`, [codigo]);
}

export async function apagarSlides(id) {
  await q("DELETE FROM slides WHERE id = $1", [id]);
}

/** Empresas pelo nome, para escolher de quem são os slides (fora as dos agentes). */
export async function buscarEmpresasPorNome(texto, limite = 10) {
  const termo = String(texto ?? "").trim();
  if (termo.length < 2) return [];
  return q(
    `SELECT id, nome, nicho, cidade, status FROM leads
      WHERE agente_id IS NULL AND nome ILIKE $1
      ORDER BY (lower(nome) = lower($2)) DESC, (status IN ('respondeu', 'agendado', 'fechado')) DESC, id DESC LIMIT $3`,
    [`%${termo.replace(/[%_\\]/g, "")}%`, termo, limite]
  );
}
