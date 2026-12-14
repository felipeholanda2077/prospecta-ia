import { config } from "../config.js";
import * as db from "../db.js";
import * as uazap from "../envio/uazap.js";
import { buscarEmpresas } from "../descoberta/googlePlaces.js";
import { buscarEmpresasNaSerpApi } from "../descoberta/serpapiMaps.js";
import { buscarEmpresasNoInstagram, buscaNoInstagram } from "../descoberta/instagram.js";
import { normalizarTelefoneBR, variantesWhatsappBR } from "../analise/telefone.js";

// Prospecção para o cliente do agente: o sistema procura empresas (Google Maps) e perfis comerciais (Instagram) nas
// cidades e ramos escolhidos, confere quem tem WhatsApp e manda a primeira mensagem pelo número do agente, uma por
// vez, no horário comercial e com intervalo sorteado entre uma e outra (para não parecer disparo em massa). Quem
// responder cai na conversa do agente, que atende com o prompt dele. É separada da prospecção da FluxDeck.

const log = (...args) => console.log(new Date().toLocaleTimeString("pt-BR", { timeZone: config.timezone }), ...args);
const chaveConfig = (agenteId) => `prospeccao_agente:${agenteId}`;
const chaveDaVez = (agenteId) => `prospeccao_agente_vez:${agenteId}`;
const chaveDoCursor = (agenteId) => `prospeccao_agente_cursor:${agenteId}`;
// Buscas do dia: só as que deram certo contam no limite. As que falham (chave recusada, sem cota) contam à parte,
// e a rodada automática para de tentar no dia depois de ERROS_POR_DIA (o botão "Buscar agora" ainda tenta).
const chaveDasBuscas = (agenteId, dia) => `prospeccao_agente_buscas_ok:${agenteId}:${dia}`;
const chaveDosErros = (agenteId, dia) => `prospeccao_agente_buscas_erro:${agenteId}:${dia}`;
const ERROS_POR_DIA = 6;
const contar = async (chave) => db.gravarEstado(chave, String((Number(await db.lerEstado(chave)) || 0) + 1));
const chaveDaUltima = (agenteId) => `prospeccao_agente_ultima:${agenteId}`;
const lerJson = async (chave) => { try { return JSON.parse((await db.lerEstado(chave)) || "null"); } catch { return null; } };

export const GRUPOS = {
  frota: "Empresas com frota",
  revenda: "Lojas e revendas de veículos",
  pessoa: "Perfis do Instagram",
};
// Com menos que isso na fila, a rodada procura mais contatos (uma busca por rodada).
const FILA_MINIMA = 10;
const BUSCAS_POR_DIA = 12;

const ehDrMonitora = (agente) => /dr\.? ?monitora/i.test(`${agente?.prompt ?? ""} ${agente?.conhecimento ?? ""}`);

/** A configuração que vem pronta para um agente novo (com textos da DR Monitora quando o agente é dela). */
export function configPadrao(agente) {
  const nome = agente?.nome || "Bruno";
  const dr = ehDrMonitora(agente);
  return {
    ligada: false,
    cidades: ["Barueri", "Carapicuíba", "Osasco", "Santana de Parnaíba", "Jandira", "Itapevi", "São Roque", "Indaiatuba", "Centro de São Paulo", "Zona Sul de São Paulo", "Zona Oeste de São Paulo"],
    categorias: [
      ...["transportadora", "empresa de entregas", "locadora de veículos", "autoescola", "empresa de mudanças"].map((termo) => ({ termo, grupo: "frota", fonte: "maps" })),
      ...["concessionária", "revenda de veículos seminovos", "loja de motos"].map((termo) => ({ termo, grupo: "revenda", fonte: "maps" })),
      ...["motorista de aplicativo", "motoboy", "carros"].map((termo) => ({ termo, grupo: "pessoa", fonte: "instagram" })),
    ],
    porDia: 15,
    intervaloMin: 10,
    intervaloMax: 20,
    horaInicio: 9,
    horaFim: 18,
    mensagens: dr ? {
      frota: `Olá, tudo bem? Aqui é o ${nome}, consultor da DR Monitora. Vi a {nome} aqui em {cidade} e queria saber: os veículos da empresa já têm rastreamento? A DR Monitora é a empresa que mais recupera veículos no Brasil, com monitoramento 24h pelo app e equipe própria de pronta resposta. Posso te passar uma cotação para a frota?`,
      revenda: `Olá, tudo bem? Aqui é o ${nome}, consultor da DR Monitora. Vi a {nome} em {cidade} e queria propor uma parceria: oferecer o rastreamento da DR Monitora para os seus clientes na hora da venda do veículo. Faz sentido a gente conversar 2 minutinhos?`,
      pessoa: `Oi, tudo bem? Aqui é o ${nome}, da DR Monitora. Vi seu perfil e queria te mostrar como proteger seu veículo com rastreamento 24h: o plano Smart sai a partir de R$ 55,90 por mês, sem franquia e sem carência. Posso te mandar os detalhes?`,
    } : {
      frota: `Olá, tudo bem? Aqui é o ${nome}. Vi a {nome} aqui em {cidade} e queria te apresentar uma solução para os veículos da empresa. Posso te explicar rapidinho?`,
      revenda: `Olá, tudo bem? Aqui é o ${nome}. Vi a {nome} em {cidade} e queria propor uma parceria. Faz sentido a gente conversar 2 minutinhos?`,
      pessoa: `Oi, tudo bem? Aqui é o ${nome}. Vi seu perfil e queria te mostrar uma solução que pode te ajudar. Posso te mandar os detalhes?`,
    },
  };
}

const numeroEntre = (v, min, max, padrao) => Math.min(max, Math.max(min, Math.round(Number(v)) || padrao));
const lista = (v) => (Array.isArray(v) ? v : String(v ?? "").split(/\n|;/)).map((x) => String(x ?? "").trim()).filter(Boolean);

/** A configuração do agente (a salva por cima da padrão). */
export async function lerConfig(agente) {
  const padrao = configPadrao(agente);
  const salva = (await db.lerConfig(chaveConfig(agente.id))) ?? {};
  return { ...padrao, ...salva, mensagens: { ...padrao.mensagens, ...(salva.mensagens ?? {}) } };
}

export async function salvarConfig(agenteId, dados) {
  const agente = await db.buscarAgente(agenteId);
  if (!agente) throw new Error("Agente não encontrado");
  const atual = await lerConfig(agente);
  const v = { ...atual, ...Object.fromEntries(Object.entries(dados ?? {}).filter(([, x]) => x !== undefined)) };
  const categorias = (Array.isArray(v.categorias) ? v.categorias : [])
    .map((c) => ({ termo: String(c?.termo ?? "").trim().slice(0, 60), grupo: GRUPOS[c?.grupo] ? c.grupo : "frota", fonte: c?.fonte === "instagram" ? "instagram" : "maps" }))
    .filter((c) => c.termo);
  const nova = {
    ligada: v.ligada === true || v.ligada === "true",
    cidades: lista(v.cidades).slice(0, 40),
    categorias: categorias.slice(0, 40),
    porDia: numeroEntre(v.porDia, 1, 60, 15),
    intervaloMin: numeroEntre(v.intervaloMin, 3, 240, 10),
    intervaloMax: 0,
    horaInicio: numeroEntre(v.horaInicio, 0, 23, 9),
    horaFim: numeroEntre(v.horaFim, 1, 24, 18),
    mensagens: Object.fromEntries(Object.keys(GRUPOS).map((g) => [g, String(v.mensagens?.[g] ?? "").trim().slice(0, 1500)])),
  };
  nova.intervaloMax = Math.max(nova.intervaloMin, numeroEntre(v.intervaloMax, 3, 480, 20));
  if (nova.horaFim <= nova.horaInicio) throw new Error("O horário de fim tem que ser depois do de início");
  if (nova.ligada) {
    if (!agente.numeros.length) throw new Error("Escolha o número de WhatsApp do agente antes de ligar a prospecção");
    if (!nova.cidades.length) throw new Error("Escreva pelo menos uma cidade");
    if (!nova.categorias.length) throw new Error("Escolha pelo menos um ramo para procurar");
    const faltando = [...new Set(nova.categorias.map((c) => c.grupo))].filter((g) => !nova.mensagens[g]);
    if (faltando.length) throw new Error(`Escreva a mensagem para: ${faltando.map((g) => GRUPOS[g]).join(", ")}`);
  }
  await db.gravarConfig(chaveConfig(agenteId), nova);
  return nova;
}

/** A primeira mensagem para um contato: o texto do grupo dele, com {nome}, {cidade} e {ramo} preenchidos. */
export function mensagemPara(cfg, p) {
  const primeiroNome = String(p.nome ?? "").replace(/\s*[-|–].*$/, "").trim();
  return String(cfg.mensagens?.[p.grupo] ?? "")
    .replace(/\{nome\}/g, primeiroNome || "sua empresa")
    .replace(/\{cidade\}/g, p.cidade || "sua região")
    .replace(/\{ramo\}/g, p.categoria || "")
    .replace(/[ \t]+/g, " ").trim();
}

const hojeAqui = (agora) => new Date(agora).toLocaleDateString("en-CA", { timeZone: config.timezone });
function noHorario(cfg, agora) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: config.timezone, hour: "numeric", hourCycle: "h23", weekday: "short" })
    .formatToParts(agora).map((x) => [x.type, x.value]));
  const hora = Number(p.hour);
  return !["Sat", "Sun"].includes(p.weekday) && hora >= cfg.horaInicio && hora < cfg.horaFim;
}

/**
 * Busca empresas no Google Maps: pela API do Google e, sem a chave ou se o Google recusar (chave sem permissão,
 * cota estourada), pela SerpApi. Se as duas falharem, o erro diz o motivo de cada uma.
 */
export async function buscarNoMaps(termo, cidade, { google = buscarEmpresas, serpapi = buscarEmpresasNaSerpApi, chave = config.googlePlacesApiKey } = {}) {
  const consulta = `${termo} em ${cidade}`;
  let erroGoogle = null;
  if (chave) {
    try {
      return await google(consulta, 20);
    } catch (e) {
      erroGoogle = /403|PERMISSION_DENIED/i.test(e.message)
        ? "o Google recusou a chave do Google Places (sem permissão)"
        : `o Google Places falhou (${String(e.message).slice(0, 120)})`;
    }
  }
  const r = await serpapi(consulta, { quantidade: 20, fonte: "maps_painel" });
  if (r.aviso && !r.empresas.length) throw new Error(erroGoogle ? `${erroGoogle}, e a SerpApi também não buscou: ${r.aviso}` : r.aviso);
  return r.empresas;
}

/**
 * Procura mais contatos para o agente: o próximo par (ramo, cidade) da lista. Guarda na fila só quem tem WhatsApp
 * (conferido pelo número do agente) e ainda não conversa com ele. Retorna { buscou, novos, semWhatsapp }.
 */
export async function procurarMais(agente, cfg, { maps = buscarNoMaps, instagram = buscarEmpresasNoInstagram, verificar = uazap.verificarNumeros } = {}) {
  const pares = cfg.categorias.flatMap((c) => cfg.cidades.map((cidade) => ({ ...c, cidade })));
  if (!pares.length) return { buscou: null, novos: 0 };
  const i = (Number(await db.lerEstado(chaveDoCursor(agente.id))) || 0) % pares.length;
  await db.gravarEstado(chaveDoCursor(agente.id), String(i + 1));
  const par = pares[i];
  const achados = par.fonte === "instagram"
    ? (await instagram({ nicho: par.termo, cidade: par.cidade.replace(/^(centro|zona \w+) de /i, ""), quantidade: 20 })).empresas.map((e) => ({ ...e, chave: e.place_id }))
    : (await maps(par.termo, par.cidade)).map((e) => ({ ...e, chave: e.place_id }));
  const comTelefone = achados
    .map((e) => ({ ...e, telefone: normalizarTelefoneBR(e.telefone) }))
    .filter((e) => e.telefone);
  const conferidos = comTelefone.length ? await verificar(comTelefone.map((e) => e.telefone), { numeroId: agente.numeros[0] }) : [];
  const temWhatsapp = new Map(conferidos.filter((c) => c.existe).map((c) => [c.consulta, c.numero || c.consulta]));
  let novos = 0;
  let semWhatsapp = 0;
  for (const e of comTelefone) {
    const numero = temWhatsapp.get(e.telefone);
    if (!numero) {
      semWhatsapp++;
      continue;
    }
    if (await db.leadDoAgente(agente.id, variantesWhatsappBR(numero))) continue;
    if (await db.estaDescadastrado(numero)) continue;
    const id = await db.inserirProspecto({
      agente_id: agente.id, chave: e.chave, nome: String(e.nome ?? "").slice(0, 120) || `+${numero}`, telefone: numero,
      cidade: par.cidade, categoria: par.termo, grupo: par.grupo, fonte: par.fonte,
    });
    if (id) novos++;
  }
  log(`🎯 Prospecção do agente ${agente.nome}: "${par.termo}" em ${par.cidade} (${par.fonte}): ${achados.length} achados, ${novos} novos na fila`);
  return { buscou: `${par.termo} em ${par.cidade}`, novos, semWhatsapp, achados: achados.length };
}

/** Manda a primeira mensagem para o próximo da fila, pelo número do agente. Retorna { enviado } ou { motivo }. */
export async function enviarProximo(agente, cfg, { enviar = uazap.enviarTexto, agora = new Date() } = {}) {
  const p = await db.proximoProspecto(agente.id);
  if (!p) return { motivo: "fila vazia" };
  const numeroId = agente.numeros[0];
  if (await db.leadDoAgente(agente.id, variantesWhatsappBR(p.telefone)) || (await db.estaDescadastrado(p.telefone))) {
    await db.atualizarProspecto(p.id, { status: "ignorado", erro: "já conversa com o agente ou pediu para não receber" });
    return { motivo: "ignorado" };
  }
  const texto = mensagemPara(cfg, p);
  if (!texto) {
    await db.atualizarProspecto(p.id, { status: "erro", erro: "sem mensagem para este grupo" });
    return { motivo: "sem mensagem" };
  }
  const leadId = await db.criarLeadDeContato({
    nome: p.nome, whatsapp: p.telefone, origem: "prospeccao_agente",
    observacao: `Prospectado para o agente ${agente.nome}: ${p.categoria ?? ""} em ${p.cidade ?? ""} (${p.fonte === "instagram" ? "Instagram" : "Google Maps"})`,
  });
  await db.atualizarLead(leadId, { agente_id: agente.id, numero_wa: numeroId, status: "contatado", nicho: p.categoria, cidade: p.cidade });
  try {
    const messageId = await enviar(p.telefone, texto, { numeroId });
    const id = await db.criarMensagem({
      lead_id: leadId, canal: "whatsapp", destino: p.telefone, corpo: texto, status: "enviada", tipo: "prospeccao_agente", etapa: 1, enviada_em: agora.toISOString(),
    });
    await db.atualizarMensagem(id, { numero_wa: numeroId, message_id: messageId });
    await db.atualizarProspecto(p.id, { status: "enviado", lead_id: leadId });
    log(`📤 Prospecção do agente ${agente.nome}: primeira mensagem para ${p.nome} (+${p.telefone})`);
    return { enviado: p.nome };
  } catch (e) {
    await db.atualizarProspecto(p.id, { status: "erro", lead_id: leadId, erro: String(e.message).slice(0, 300) });
    await db.atualizarLead(leadId, { status: "descartado", observacao: `Não deu para mandar a primeira mensagem: ${e.message}` });
    return { motivo: e.message };
  }
}

/**
 * Uma rodada para todos os agentes com a prospecção ligada (chamada pelo agendador): procura mais contatos quando a
 * fila está baixa e manda a próxima mensagem quando chegou a vez do agente.
 */
export async function rodada({ agora = new Date(), ...dep } = {}) {
  const resultado = [];
  for (const agente of await db.listarAgentes()) {
    // Roda com a IA ligada ou desligada: desligada, quem responder fica no CRM para você responder.
    if (!agente.numeros.length) continue;
    const cfg = await lerConfig(agente);
    if (!cfg.ligada) continue;
    if (!(await db.travar(`prospeccao_agente_trava:${agente.id}`, 4 * 60_000))) continue;
    const r = { agente: agente.nome };
    try {
      const resumo = await db.resumoDosProspectos(agente.id);
      const dia = hojeAqui(agora);
      const buscasHoje = Number(await db.lerEstado(chaveDasBuscas(agente.id, dia))) || 0;
      const errosHoje = Number(await db.lerEstado(chaveDosErros(agente.id, dia))) || 0;
      if ((resumo.fila ?? 0) < FILA_MINIMA && buscasHoje < BUSCAS_POR_DIA && errosHoje < ERROS_POR_DIA) {
        r.busca = await procurarMais(agente, cfg, dep).catch((e) => ({ erro: e.message }));
        await contar(r.busca.erro ? chaveDosErros(agente.id, dia) : chaveDasBuscas(agente.id, dia));
      }
      const vez = Number(await db.lerEstado(chaveDaVez(agente.id))) || 0;
      if (!noHorario(cfg, agora)) r.envio = { motivo: "fora do horário" };
      else if (resumo.hoje >= cfg.porDia) r.envio = { motivo: "já mandou o máximo de hoje" };
      else if (vez > agora.getTime()) r.envio = { motivo: "esperando a vez" };
      else if (!dep.enviar && !(await uazap.conectadoAgora(agente.numeros[0]))) r.envio = { motivo: "WhatsApp do agente desconectado" };
      else {
        r.envio = await enviarProximo(agente, cfg, { agora, ...(dep.enviar ? { enviar: dep.enviar } : {}) });
        if (r.envio.enviado) {
          const espera = (cfg.intervaloMin + Math.random() * (cfg.intervaloMax - cfg.intervaloMin)) * 60_000;
          await db.gravarEstado(chaveDaVez(agente.id), String(agora.getTime() + Math.round(espera)));
        }
      }
    } catch (e) {
      r.erro = e.message;
    } finally {
      await db.destravar(`prospeccao_agente_trava:${agente.id}`);
    }
    // O que aconteceu na última rodada (o CRM mostra: última busca, erro, por que não enviou).
    const anterior = (await lerJson(chaveDaUltima(agente.id))) ?? {};
    await db.gravarEstado(chaveDaUltima(agente.id), JSON.stringify({
      quando: agora.toISOString(), envio: r.envio ?? null, erro: r.erro ?? null,
      busca: r.busca ? { ...r.busca, quando: agora.toISOString() } : anterior.busca ?? null,
    }));
    resultado.push(r);
  }
  return resultado;
}

/**
 * Busca agora (pelo botão do CRM), sem esperar a rodada: o próximo ramo e cidade da lista entram na fila. Conta no
 * limite de buscas do dia. Não envia nada: as mensagens saem nas rodadas, no horário e com o intervalo.
 */
export async function buscarAgora(agenteId, { agora = new Date(), ...dep } = {}) {
  const agente = await db.buscarAgente(agenteId);
  if (!agente) throw new Error("Agente não encontrado");
  if (!agente.numeros.length) throw new Error("Conecte o WhatsApp do agente primeiro: é por ele que o sistema confere quem tem WhatsApp");
  const cfg = await lerConfig(agente);
  if (!cfg.categorias.length || !cfg.cidades.length) throw new Error("Preencha as cidades e os ramos e salve");
  const chave = chaveDasBuscas(agente.id, hojeAqui(agora));
  const buscasHoje = Number(await db.lerEstado(chave)) || 0;
  if (buscasHoje >= BUSCAS_POR_DIA) throw new Error(`Já foram ${BUSCAS_POR_DIA} buscas hoje (o limite do dia). Amanhã tem mais.`);
  if (!(await db.travar(`prospeccao_agente_trava:${agente.id}`, 4 * 60_000))) throw new Error("Uma busca já está rodando. Aguarde um pouco.");
  let busca;
  try {
    busca = await procurarMais(agente, cfg, dep).catch((e) => ({ erro: e.message }));
    await contar(busca.erro ? chaveDosErros(agente.id, hojeAqui(agora)) : chave);
  } finally {
    await db.destravar(`prospeccao_agente_trava:${agente.id}`);
  }
  const anterior = (await lerJson(chaveDaUltima(agente.id))) ?? {};
  await db.gravarEstado(chaveDaUltima(agente.id), JSON.stringify({ ...anterior, busca: { ...busca, quando: agora.toISOString() } }));
  return busca;
}

/** Para o painel: a configuração, os números, os últimos contatos e o que falta para a prospecção andar. */
export async function painel(agenteId, { agora = new Date() } = {}) {
  const agente = await db.buscarAgente(agenteId);
  if (!agente) throw new Error("Agente não encontrado");
  const vez = Number(await db.lerEstado(chaveDaVez(agente.id))) || 0;
  const cfg = await lerConfig(agente);
  const usaInstagram = cfg.categorias.some((c) => c.fonte === "instagram");
  const situacao = {
    agenteLigado: agente.ligado,
    temNumero: agente.numeros.length > 0,
    whatsappConectado: agente.numeros.length ? await uazap.conectadoAgora(agente.numeros[0]).catch(() => false) : false,
    noHorario: noHorario(cfg, agora),
    instagram: usaInstagram ? ((await buscaNoInstagram().catch((e) => ({ motivo: e.message }))).motivo ?? null) : null,
    usaInstagram,
    ultima: await lerJson(chaveDaUltima(agente.id)),
  };
  return {
    config: cfg, grupos: GRUPOS, resumo: await db.resumoDosProspectos(agente.id), situacao,
    proximaEm: vez > Date.now() ? new Date(vez).toISOString() : null, ultimos: await db.ultimosProspectos(agente.id, 40),
  };
}
