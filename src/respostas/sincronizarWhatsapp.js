import * as db from "../db.js";
import * as uazap from "../envio/uazap.js";
import { variantesWhatsappBR } from "../analise/telefone.js";
import { pausarIA, iaPausada } from "./processar.js";

// Sincronização do WhatsApp de um agente: puxa as conversas que já estão no número (a lista de conversas e as
// últimas mensagens de cada uma), registra tudo no CRM do agente e para a IA nas conversas em que alguém já
// atendeu pelo celular. Roda em partes (a Vercel corta em poucos minutos): o painel chama de novo até acabar.

export const MOTIVO_HUMANO = "atendimento humano: você já conversou com este contato pelo celular";
export const MOTIVO_SINCRONIZADA = "conversa que já estava no WhatsApp (sincronização): a IA fica desligada nela";
const POR_VEZ = 20;
const MENSAGENS_POR_CONVERSA = 100;
const chaveDoAndamento = (agenteId) => `sync_whatsapp:${agenteId}`;

const lerAndamento = async (agenteId) => {
  try { return JSON.parse((await db.lerEstado(chaveDoAndamento(agenteId))) || "null"); } catch { return null; }
};

/** Como está a sincronização do agente (ou null se nunca rodou). */
export const andamentoDaSincronizacao = lerAndamento;

/** A conversa do agente com esse telefone; cria se ainda não existe. Retorna { lead, nova }. */
async function conversaDoContato(agente, numeroId, { telefone, nome }) {
  const existente = await db.leadDoAgente(agente.id, variantesWhatsappBR(telefone));
  if (existente) return { lead: existente, nova: false };
  const id = await db.criarLeadDeContato({
    nome: nome || `+${telefone}`, whatsapp: telefone, origem: "agente",
    observacao: `Conversa que já estava no WhatsApp do agente ${agente.nome} (sincronização)`,
  });
  await db.atualizarLead(id, { agente_id: agente.id, numero_wa: numeroId });
  return { lead: await db.buscarLead(id), nova: true };
}

/**
 * Grava as mensagens de uma conversa (com as mídias) e desliga a IA nela: toda conversa que já estava no WhatsApp
 * fica com você até clicar em "Agente continua". Conversa sem mensagem nenhuma também entra (vazia e desligada).
 */
export async function sincronizarConversa(agente, numeroId, conversa, { buscar = uazap.mensagensDaConversa } = {}) {
  const mensagens = await buscar(numeroId, conversa.chatid, { limite: MENSAGENS_POR_CONVERSA });
  const { lead, nova } = await conversaDoContato(agente, numeroId, conversa);
  let importadas = 0;
  for (const m of mensagens) {
    const id = m.deMim
      ? await db.importarEnviada({ lead_id: lead.id, destino: conversa.telefone, corpo: m.texto, quando: m.quando, message_id: m.id, numero_wa: numeroId })
      : await db.importarRecebida({ lead_id: lead.id, origem_id: m.id, de: conversa.telefone, texto: m.texto, quando: m.quando });
    if (id) importadas++;
    if (m.midia) await db.registrarMidia({ lead_id: lead.id, message_id: m.id, numero_wa: numeroId, ...m.midia });
  }
  let pausada = false;
  if (!(await iaPausada(lead.id))) {
    await pausarIA(lead.id, mensagens.some((m) => m.humano) ? MOTIVO_HUMANO : MOTIVO_SINCRONIZADA);
    pausada = true;
  }
  return { importadas, pausada, nova };
}

/**
 * Uma rodada da sincronização do agente (até ~`limiteMs`). `recomecar` começa do zero. Retorna o andamento:
 * { conversas, novas, importadas, pausadas, deslocamento, total, acabou, erros }.
 */
export async function sincronizarAgente(agenteId, { recomecar = false, limiteMs = 45_000, listar = uazap.listarConversas, buscar } = {}) {
  const agente = await db.buscarAgente(agenteId);
  if (!agente) throw new Error("Agente não encontrado");
  const numeroId = agente.numeros[0];
  if (!numeroId) throw new Error("Escolha o número de WhatsApp do agente antes de sincronizar");
  const trava = `sync_whatsapp_trava:${agenteId}`;
  if (!(await db.travar(trava, limiteMs + 30_000))) throw new Error("A sincronização deste agente já está rodando. Aguarde um pouco.");
  try {
    let a = recomecar ? null : await lerAndamento(agenteId);
    if (!a || a.acabou) {
      a = { inicio: new Date().toISOString(), conversas: 0, novas: 0, importadas: 0, pausadas: 0, deslocamento: 0, total: null, acabou: false, erros: 0 };
      // Na primeira rodada: as mensagens que você mandar pelo celular daqui em diante também param a IA.
      await uazap.configurarWebhook(numeroId).catch(() => {});
    }
    const ate = Date.now() + limiteMs;
    while (Date.now() < ate) {
      const pagina = await listar(numeroId, { limite: POR_VEZ, deslocamento: a.deslocamento });
      if (pagina.total) a.total = pagina.total;
      for (const c of pagina.conversas) {
        try {
          const r = await sincronizarConversa(agente, numeroId, c, buscar ? { buscar } : {});
          a.conversas++;
          a.importadas += r.importadas;
          if (r.pausada) a.pausadas++;
          if (r.nova) a.novas++;
        } catch (e) {
          a.erros++;
          a.ultimoErro = String(e.message).slice(0, 200);
        }
      }
      a.deslocamento += pagina.vieram;
      if (pagina.vieram < POR_VEZ) {
        a.acabou = true;
        a.fim = new Date().toISOString();
        break;
      }
    }
    await db.gravarEstado(chaveDoAndamento(agenteId), JSON.stringify(a));
    return a;
  } finally {
    await db.destravar(trava);
  }
}

/**
 * Você respondeu pelo celular num número de agente (veio pelo webhook): a mensagem entra na conversa e a IA para
 * nela, porque o atendimento agora é seu. Contato que ainda não tinha conversa com o agente vira uma, já parada.
 */
export async function registrarEnvioHumano(agente, numeroId, envio) {
  if (!envio?.para) return null;
  const { lead } = await conversaDoContato(agente, numeroId, { telefone: envio.para, nome: null });
  if (envio.texto) {
    await db.importarEnviada({ lead_id: lead.id, destino: envio.para, corpo: envio.texto, quando: envio.quando, message_id: envio.id, numero_wa: numeroId });
  }
  if (envio.midia && envio.id) await db.registrarMidia({ lead_id: lead.id, message_id: envio.id, numero_wa: numeroId, ...envio.midia });
  const pausa = await iaPausada(lead.id);
  if (!pausa) await pausarIA(lead.id, MOTIVO_HUMANO);
  return lead;
}
