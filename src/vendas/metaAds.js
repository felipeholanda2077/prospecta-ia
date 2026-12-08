import * as db from "../db.js";
import { cifrar, decifrar } from "../segredos.js";
import { config } from "../config.js";

// Anúncios pagos na Meta (Facebook e Instagram) pela Marketing API, com a conta de anúncios de um Business Manager.
// O token (de preferência de um usuário do sistema do BM, que não vence) fica criptografado no banco. O anúncio leva
// a pessoa direto para uma conversa no WhatsApp ligado à página do Facebook, onde o agente de IA atende.
// Tudo é criado pausado e só é ligado no final: se a Meta recusar alguma parte, nada fica rodando nem gastando.

const VERSAO = process.env.META_ADS_API_VERSION || config.whatsapp.apiVersion;
const HOST = `https://graph.facebook.com/${VERSAO}`;
const CHAVE = "meta_ads";
const CHAVE_CAMPANHAS = "meta_ads_campanhas";
// A Meta recusa orçamento diário muito baixo; abaixo disso nem tenta.
export const ORCAMENTO_DIARIO_MINIMO = 6;
export const DIAS_MAXIMOS = 90;

// Regiões de São Paulo que não são cidades: a Meta não tem "Zona Sul", então vira um raio em volta de um ponto.
export const REGIOES_SP = {
  "centro de sp": [{ nome: "Centro de SP", latitude: -23.5489, longitude: -46.6388, raio: 5 }],
  "zona sul de sp": [
    { nome: "Zona Sul de SP (Santo Amaro)", latitude: -23.6526, longitude: -46.7084, raio: 7 },
    { nome: "Zona Sul de SP (Vila Mariana e Saúde)", latitude: -23.6080, longitude: -46.6300, raio: 5 },
  ],
  "zona oeste de sp": [
    { nome: "Zona Oeste de SP (Pinheiros e Butantã)", latitude: -23.5677, longitude: -46.7120, raio: 5 },
    { nome: "Zona Oeste de SP (Lapa)", latitude: -23.5230, longitude: -46.7040, raio: 4 },
  ],
};
const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const chaveDaRegiao = (nome) => {
  const n = semAcento(nome).replace(/\bsao paulo\b/g, "sp").replace(/^regi(ao|oes) (do |da )?/, "").replace(/\s+/g, " ");
  return Object.keys(REGIOES_SP).find((k) => n === k || n === k.replace(" de sp", "") || n === `${k.replace(" de sp", "")} sp`) ?? null;
};

/**
 * Cada conta conectada tem um "dono": null é a conta da FluxDeck (painel); um número é o agente que conectou a conta
 * dele pelo CRM. As contas e as campanhas de um dono nunca se misturam com as de outro.
 */
const chaveDe = (dono) => (dono == null ? CHAVE : `${CHAVE}:agente:${Number(dono)}`);
const chaveCampanhasDe = (dono) => (dono == null ? CHAVE_CAMPANHAS : `${CHAVE_CAMPANHAS}:agente:${Number(dono)}`);
const semConta = (dono) => new Error(dono == null ? "Conecte a conta de anúncios da Meta em Configurações" : "Conecte a conta de anúncios da Meta primeiro");

async function lerConfig(dono = null) {
  const c = (await db.lerConfig(chaveDe(dono))) ?? {};
  return { ...c, token: c.token ? decifrar(c.token) : null };
}

/** Chama a Graph API. `params` vão na URL (GET/DELETE) ou no corpo, como formulário (POST). */
export async function chamar(token, caminho, { method = "GET", params = {}, buscar = fetch } = {}) {
  const url = new URL(`${HOST}/${caminho.replace(/^\//, "")}`);
  const campos = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, access_token: token })) {
    if (v === undefined || v === null) continue;
    campos.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
  }
  if (method === "GET" || method === "DELETE") url.search = campos.toString();
  let resp;
  try {
    resp = await buscar(url, {
      method, ...(method === "POST" ? { body: campos, headers: { "Content-Type": "application/x-www-form-urlencoded" } } : {}),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new Error("Não deu para falar com a Meta agora. Tente de novo em instantes.");
  }
  const dados = await resp.json().catch(() => ({}));
  if (!resp.ok || dados.error) {
    const e = dados.error ?? {};
    const detalhe = e.error_user_msg || e.error_user_title || e.message || `HTTP ${resp.status}`;
    const erro = new Error(`Meta: ${detalhe}`);
    erro.codigo = e.code;
    erro.subcodigo = e.error_subcode;
    throw erro;
  }
  return dados;
}

const STATUS_DA_CONTA = { 1: "ativa", 2: "desativada", 3: "com pagamento pendente", 7: "em análise", 9: "em período de carência", 100: "fechando", 101: "fechada" };
const idDaConta = (id) => `act_${String(id ?? "").replace(/^act_/, "").replace(/\D/g, "")}`;

/** O que o token enxerga: { usuario, contas: [{ id, nome, moeda, situacao }], paginas: [{ id, nome }] }. */
export async function opcoesDoToken(token, { buscar = fetch } = {}) {
  const t = String(token ?? "").trim();
  if (t.length < 30) throw new Error("Cole o token de acesso da Meta (ele é bem comprido)");
  const eu = await chamar(t, "me", { params: { fields: "id,name" }, buscar });
  const contas = await chamar(t, "me/adaccounts", { params: { fields: "account_id,name,currency,account_status", limit: 100 }, buscar });
  const paginas = await chamar(t, "me/accounts", { params: { fields: "id,name", limit: 100 }, buscar }).catch(() => ({ data: [] }));
  return {
    usuario: eu.name ?? eu.id,
    contas: (contas.data ?? []).map((c) => ({ id: idDaConta(c.account_id ?? c.id), nome: c.name, moeda: c.currency, situacao: STATUS_DA_CONTA[c.account_status] ?? String(c.account_status) })),
    paginas: (paginas.data ?? []).map((p) => ({ id: String(p.id), nome: p.name })),
  };
}

/**
 * Conecta: confere o token e guarda com a conta de anúncios escolhida. Sem `token`, troca só a conta (com o token que
 * já estava salvo). Retorna o estado.
 */
export async function conectar({ token, contaId }, { buscar = fetch, dono = null } = {}) {
  const atual = await lerConfig(dono);
  const t = String(token ?? "").trim() || atual.token;
  if (!t) throw new Error("Cole o token de acesso da Meta");
  const opcoes = await opcoesDoToken(t, { buscar });
  if (!opcoes.contas.length) throw new Error("Esse token não enxerga nenhuma conta de anúncios. No Business Manager, dê ao usuário do sistema acesso à conta de anúncios.");
  const conta = opcoes.contas.find((c) => c.id === idDaConta(contaId)) ?? (opcoes.contas.length === 1 ? opcoes.contas[0] : null);
  if (!conta) return { escolherConta: true, ...opcoes };
  await db.gravarConfig(chaveDe(dono), { token: cifrar(t), conta, usuario: opcoes.usuario, conectadoEm: new Date().toISOString() });
  return estado({ buscar, dono });
}

export async function desconectar({ dono = null } = {}) {
  await db.gravarConfig(chaveDe(dono), {});
}

/** { conectado, trancada, conta, usuario, paginas } (as páginas só quando conectado). */
export async function estado({ buscar = fetch, comPaginas = true, dono = null } = {}) {
  const guardado = (await db.lerConfig(chaveDe(dono))) ?? {};
  if (!guardado.token) return { conectado: false };
  const c = await lerConfig(dono);
  if (!c.token) return { conectado: false, trancada: true, conta: guardado.conta };
  let paginas = [];
  if (comPaginas) {
    paginas = (await chamar(c.token, "me/accounts", { params: { fields: "id,name,instagram_business_account{username}", limit: 100 }, buscar }).catch(() => ({ data: [] })))
      .data?.map((p) => ({ id: String(p.id), nome: p.name, instagram: p.instagram_business_account?.username ?? null })) ?? [];
  }
  return { conectado: true, conta: c.conta, usuario: c.usuario, conectadoEm: c.conectadoEm, paginas };
}

/** Uma cidade brasileira na Meta: { key, nome } ou null. Prefere a do estado `uf` (padrão SP). */
export async function buscarCidade(token, nome, { uf = "SP", buscar = fetch } = {}) {
  const r = await chamar(token, "search", {
    params: { type: "adgeolocation", location_types: ["city"], q: nome, country_code: "BR", limit: 10 }, buscar,
  });
  const lista = (r.data ?? []).filter((c) => c.type === "city" && c.country_code === "BR");
  const alvo = semAcento(nome);
  const doEstado = (c) => semAcento(c.region) === semAcento(uf) || semAcento(c.region) === "sao paulo";
  const achou = lista.find((c) => semAcento(c.name) === alvo && doEstado(c)) ?? lista.find((c) => semAcento(c.name) === alvo) ?? null;
  return achou ? { key: String(achou.key), nome: `${achou.name} - ${achou.region ?? uf}` } : null;
}

/**
 * Transforma a lista de lugares (um por linha: cidade, ou "Zona Sul de SP", "Centro de SP"...) no público da Meta.
 * Retorna { geo, lugares (o que entrou), naoAchados }.
 */
export async function montarLugares(token, linhas, { buscar = fetch } = {}) {
  const cidades = [];
  const pontos = [];
  const lugares = [];
  const naoAchados = [];
  for (const bruto of [...new Set(linhas.map((l) => String(l ?? "").trim()).filter(Boolean))]) {
    const regiao = chaveDaRegiao(bruto);
    if (regiao) {
      for (const p of REGIOES_SP[regiao]) {
        pontos.push({ latitude: p.latitude, longitude: p.longitude, radius: p.raio, distance_unit: "kilometer" });
        lugares.push(`${p.nome} (raio de ${p.raio} km)`);
      }
      continue;
    }
    const [nome, uf] = bruto.split(/\s+-\s+|\//).map((s) => s.trim());
    const c = await buscarCidade(token, nome, { uf: uf || "SP", buscar });
    if (!c) {
      naoAchados.push(bruto);
      continue;
    }
    if (!cidades.some((x) => x.key === c.key)) {
      cidades.push({ key: c.key });
      lugares.push(c.nome);
    }
  }
  const geo = { location_types: ["home", "recent"] };
  if (cidades.length) geo.cities = cidades;
  if (pontos.length) geo.custom_locations = pontos;
  return { geo, lugares, naoAchados };
}

const campanhasSalvas = async (dono = null) => (await db.lerConfig(chaveCampanhasDe(dono)))?.campanhas ?? [];

/**
 * Cria e publica um anúncio que abre conversa no WhatsApp. `imagem` em base64 (JPG ou PNG).
 * destino "whatsapp": botão "Enviar mensagem" do WhatsApp ligado à página (objetivo Engajamento, otimizado para
 * conversas). destino "link": o anúncio leva para wa.me/<whatsapp> (objetivo Tráfego), para página sem WhatsApp ligado.
 * Retorna a campanha salva.
 */
export async function criarAnuncio(dados, { buscar = fetch, agora = new Date(), publicar = true, dono = null } = {}) {
  const c = await lerConfig(dono);
  if (!c.token) throw semConta(dono);
  const conta = c.conta.id;
  const nome = String(dados.nome ?? "").trim().slice(0, 120) || `Anúncio ${agora.toLocaleDateString("pt-BR")}`;
  const texto = String(dados.texto ?? "").trim().slice(0, 2000);
  const titulo = String(dados.titulo ?? "").trim().slice(0, 120);
  const orcamento = Math.round(Number(String(dados.orcamentoDiario ?? "").replace(",", ".")) * 100) / 100;
  const dias = Math.round(Number(dados.dias));
  const destino = dados.destino === "link" ? "link" : "whatsapp";
  const whatsapp = String(dados.whatsapp ?? "").replace(/\D/g, "");
  const paginaId = String(dados.paginaId ?? "").trim();
  if (!paginaId) throw new Error("Escolha a página do Facebook que vai assinar o anúncio");
  if (!texto) throw new Error("Escreva o texto do anúncio");
  if (!(orcamento >= ORCAMENTO_DIARIO_MINIMO)) throw new Error(`O orçamento mínimo é R$ ${ORCAMENTO_DIARIO_MINIMO} por dia (a Meta recusa menos que isso)`);
  if (!(dias >= 1 && dias <= DIAS_MAXIMOS)) throw new Error(`Escolha de 1 a ${DIAS_MAXIMOS} dias`);
  if (destino === "link" && whatsapp.length < 12) throw new Error("Informe o WhatsApp com DDI e DDD (ex.: 5511999998888)");
  const imagem = String(dados.imagem ?? "").replace(/^data:[^,]+,/, "");
  if (imagem.length < 1000) throw new Error("Escolha a imagem do anúncio");
  const idadeMin = Math.min(65, Math.max(18, Math.round(Number(dados.idadeMin) || 18)));
  const idadeMax = Math.min(65, Math.max(idadeMin, Math.round(Number(dados.idadeMax) || 65)));

  const { geo, lugares, naoAchados } = await montarLugares(c.token, String(dados.lugares ?? "").split(/\n|;/), { buscar });
  if (!geo.cities && !geo.custom_locations) throw new Error("Nenhum dos lugares foi encontrado na Meta. Escreva uma cidade por linha (ex.: Osasco).");

  const inicio = new Date(agora.getTime() + 10 * 60_000);
  const fim = new Date(inicio.getTime() + dias * 24 * 3600_000);
  const criados = {};
  try {
    const img = await chamar(c.token, `${conta}/adimages`, { method: "POST", params: { bytes: imagem }, buscar });
    const hash = Object.values(img.images ?? {})[0]?.hash;
    if (!hash) throw new Error("A Meta não aceitou a imagem");

    const camp = await chamar(c.token, `${conta}/campaigns`, {
      method: "POST", buscar,
      params: {
        name: nome, objective: destino === "whatsapp" ? "OUTCOME_ENGAGEMENT" : "OUTCOME_TRAFFIC", status: "PAUSED",
        special_ad_categories: [], is_adset_budget_sharing_enabled: false,
      },
    });
    criados.campanha = camp.id;

    const conjunto = await chamar(c.token, `${conta}/adsets`, {
      method: "POST", buscar,
      params: {
        name: `${nome} · público`, campaign_id: camp.id, status: "ACTIVE",
        daily_budget: Math.round(orcamento * 100), billing_event: "IMPRESSIONS", bid_strategy: "LOWEST_COST_WITHOUT_CAP",
        start_time: inicio.toISOString(), end_time: fim.toISOString(),
        ...(destino === "whatsapp"
          ? { optimization_goal: "CONVERSATIONS", destination_type: "WHATSAPP", promoted_object: { page_id: paginaId, ...(whatsapp ? { whatsapp_phone_number: whatsapp } : {}) } }
          : { optimization_goal: "LINK_CLICKS", destination_type: "WEBSITE" }),
        targeting: {
          geo_locations: geo, age_min: idadeMin, age_max: idadeMax,
          publisher_platforms: ["facebook", "instagram"], targeting_automation: { advantage_audience: 0 },
        },
      },
    });
    criados.conjunto = conjunto.id;

    const link = destino === "whatsapp" ? "https://api.whatsapp.com/send" : `https://wa.me/${whatsapp}`;
    const criativo = await chamar(c.token, `${conta}/adcreatives`, {
      method: "POST", buscar,
      params: {
        name: `${nome} · criativo`,
        object_story_spec: {
          page_id: paginaId,
          link_data: {
            image_hash: hash, message: texto, link, ...(titulo ? { name: titulo } : {}),
            call_to_action: destino === "whatsapp"
              ? { type: "WHATSAPP_MESSAGE", value: { app_destination: "WHATSAPP" } }
              : { type: "CONTACT_US", value: { link } },
          },
        },
      },
    });

    const anuncio = await chamar(c.token, `${conta}/ads`, {
      method: "POST", buscar, params: { name: nome, adset_id: conjunto.id, creative: { creative_id: criativo.id }, status: "ACTIVE" },
    });
    criados.anuncio = anuncio.id;
    if (publicar) await chamar(c.token, camp.id, { method: "POST", params: { status: "ACTIVE" }, buscar });
  } catch (e) {
    // Desfaz o que já foi criado: nada fica pela metade na conta.
    if (criados.campanha) await chamar(c.token, criados.campanha, { method: "DELETE", buscar }).catch(() => {});
    if (destino === "whatsapp" && /whatsapp|promoted|destination|page/i.test(e.message)) {
      e.message += " Confira se o WhatsApp está ligado à página do Facebook (na página: Configurações → WhatsApp). Se não estiver, escolha \"Link do WhatsApp\" como destino.";
    }
    throw e;
  }

  const salva = {
    id: criados.campanha, conjuntoId: criados.conjunto, anuncioId: criados.anuncio, nome, agenteId: dados.agenteId ? Number(dados.agenteId) : null,
    destino, paginaId, orcamentoDiario: orcamento, dias, inicio: inicio.toISOString(), fim: fim.toISOString(), lugares, naoAchados,
    criadaEm: agora.toISOString(), conta,
  };
  await db.gravarConfig(chaveCampanhasDe(dono), { campanhas: [salva, ...(await campanhasSalvas(dono))].slice(0, 200) });
  return salva;
}

const conversasDas = (acoes = []) =>
  Number(acoes.find((a) => /messaging_conversation_started/.test(a.action_type))?.value ?? 0);

/** As campanhas criadas por aqui (de um agente, se `agenteId`), com situação e resultados da Meta. */
export async function campanhas({ agenteId = null, buscar = fetch, dono = null } = {}) {
  const c = await lerConfig(dono);
  const lista = (await campanhasSalvas(dono)).filter((x) => agenteId == null || x.agenteId === Number(agenteId));
  if (!c.token) return lista;
  return Promise.all(lista.slice(0, 30).map(async (x) => {
    try {
      const info = await chamar(c.token, x.id, { params: { fields: "effective_status,status" }, buscar });
      const ins = (await chamar(c.token, `${x.id}/insights`, { params: { fields: "spend,impressions,reach,clicks,actions", date_preset: "maximum" }, buscar })).data?.[0] ?? {};
      return {
        ...x, situacao: info.effective_status ?? info.status, gasto: Number(ins.spend ?? 0), alcance: Number(ins.reach ?? 0),
        impressoes: Number(ins.impressions ?? 0), cliques: Number(ins.clicks ?? 0), conversas: conversasDas(ins.actions),
      };
    } catch (e) {
      return { ...x, situacao: /does not exist|Unsupported get/i.test(e.message) ? "APAGADA" : "ERRO", erro: e.message };
    }
  }));
}

/** Liga (ACTIVE) ou pausa (PAUSED) uma campanha criada por aqui. */
export async function mudarSituacao(campanhaId, ativa, { buscar = fetch, dono = null } = {}) {
  const c = await lerConfig(dono);
  if (!c.token) throw semConta(dono);
  if (!(await campanhasSalvas(dono)).some((x) => x.id === String(campanhaId))) throw new Error("Campanha não encontrada");
  await chamar(c.token, String(campanhaId), { method: "POST", params: { status: ativa ? "ACTIVE" : "PAUSED" }, buscar });
  return { ok: true };
}
