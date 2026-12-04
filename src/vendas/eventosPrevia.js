import crypto from "node:crypto";
import { config } from "../config.js";
import * as db from "../db.js";
import { enviarNotificacao } from "../envio/email.js";

// O que o dono da empresa faz na prévia do site dele: abriu (avisamos na hora, a melhor hora de chamar), até onde
// rolou, quanto tempo ficou e se tocou em "quero este site no ar". O pedido de ajuste que ele escreve na própria
// prévia vira uma resposta na tela Respostas. Quem abriu e ficou calado por 24h ganha uma mensagem sugerida
// (rascunho, para você aprovar), que fala da prévia.

const log = (...args) => console.log(new Date().toLocaleTimeString("pt-BR", { timeZone: config.timezone }), ...args);
const PAINEL = () => config.painel.urlPublica || "";

const rotulo = (lead) => `${lead.nome}${lead.cidade ? ` (${String(lead.cidade).split(/\s+-\s+|,/)[0]})` : ""}`;

/**
 * Registra o evento e avisa quando vale a pena: a primeira abertura (e a volta depois de 6h), o toque em "quero
 * este site no ar". `avisar` e `agora` são trocáveis nos testes.
 */
export async function eventoDaPrevia(lead, tipo, valor = null, { avisar = enviarNotificacao } = {}) {
  if (!lead?.id) return { ok: false };
  const antes = tipo === "abriu" ? (await db.resumosDaPrevia([lead.id]))[lead.id] : null;
  const id = await db.registrarEventoPrevia(lead.id, tipo, valor);
  if (!id) return { ok: false };
  let aviso = null;
  if (tipo === "abriu") {
    const voltou = antes?.ultima && Date.now() - new Date(antes.ultima).getTime() > 6 * 3600_000;
    if (!antes?.aberturas) aviso = [`👀 ${rotulo(lead)} abriu a prévia do site agora`, "É a melhor hora para chamar: a pessoa está com o site aberto."];
    else if (voltou) aviso = [`👀 ${rotulo(lead)} voltou à prévia do site`, `Esta é a ${antes.aberturas + 1}ª vez que abre. Interesse alto: vale chamar agora.`];
  } else if (tipo === "cta") {
    aviso = [`🔥 ${rotulo(lead)} tocou em "Quero este site no ar"`, "A mensagem pronta abriu no WhatsApp da pessoa. Se ela não enviar em alguns minutos, chame você."];
  }
  if (aviso) {
    const contato = [lead.whatsapp ? `WhatsApp: ${lead.whatsapp}` : "", lead.instagram ? `Instagram: @${lead.instagram}` : ""].filter(Boolean).join("\n");
    await avisar(aviso[0], `${aviso[1]}\n\n${contato}${PAINEL() ? `\n\nPainel: ${PAINEL()}` : ""}`).catch((e) => log(`⚠️  Aviso da prévia: ${e.message}`));
    log(aviso[0]);
  }
  return { ok: true, avisou: Boolean(aviso) };
}

/** O dono pediu um ajuste na própria prévia: vira resposta (aparece em Respostas) e aviso. */
export async function ajusteDaPrevia(lead, texto, { avisar = enviarNotificacao } = {}) {
  const pedido = String(texto ?? "").replace(/\s+/g, " ").trim().slice(0, 600);
  if (!lead?.id || pedido.length < 3) return { ok: false, erro: "Escreva o que gostaria de mudar." };
  await db.registrarEventoPrevia(lead.id, "ajuste");
  const canal = lead.whatsapp ? "whatsapp" : lead.instagram ? "instagram" : "email";
  const respostaId = await db.criarResposta({
    lead_id: lead.id, canal, origem_id: `previa-ajuste-${crypto.randomUUID()}`, de: lead.whatsapp || (lead.instagram ? `@${lead.instagram}` : lead.email || "prévia"),
    assunto: null, texto: `[Pedido de ajuste na prévia do site] ${pedido}`, classificacao: "interessado",
    resumo: `Pediu ajuste na prévia: ${pedido.slice(0, 120)}`, sugestao: null, temperatura: "quente",
    proximo_passo: "Fazer o ajuste pedido na prévia e mandar o link de novo, já puxando para fechar.",
  });
  if (!["agendado", "fechado"].includes(lead.status)) await db.atualizarLead(lead.id, { status: "respondeu" }).catch(() => {});
  await avisar(`✏️ ${rotulo(lead)} pediu um ajuste na prévia`, `"${pedido}"\n\nEstá na tela Respostas, marcado como quente.`).catch((e) => log(`⚠️  Aviso do ajuste: ${e.message}`));
  return { ok: true, respostaId };
}

/** A mensagem que puxa a conversa sobre a prévia (no português de cada país). */
export function mensagemSobreAPrevia(lead) {
  const nome = String(lead.nome ?? "").trim();
  return lead.pais === "PT"
    ? `Olá! Conseguiu ver com calma a prévia do site da ${nome}?\n\nSe quiser mudar alguma coisa (cores, fotos, textos), ajusto já. E se gostou, consigo pô-lo no ar ainda esta semana.`
    : `Oi! Conseguiu ver com calma a prévia do site da ${nome}?\n\nSe quiser mudar alguma coisa (cores, fotos, textos), eu ajusto. E se curtiu, consigo colocar no ar ainda esta semana.`;
}

/**
 * Para quem abriu a prévia há mais de 24h e não falou mais nada: deixa uma mensagem sugerida (rascunho, você aprova
 * no painel) no canal da conversa. Uma por empresa.
 */
export async function rodadaDaPreviaAberta({ horas = 24 } = {}) {
  const leads = await db.leadsQueAbriramAPrevia({ horas });
  let criadas = 0;
  for (const lead of leads) {
    const chave = `previa_followup:${lead.id}`;
    if (await db.lerEstado(chave)) continue;
    const canal = lead.whatsapp ? "whatsapp" : lead.instagram ? "instagram" : lead.email ? "email" : null;
    if (!canal) continue;
    const destino = canal === "whatsapp" ? lead.whatsapp : canal === "instagram" ? `@${lead.instagram}` : lead.email;
    await db.criarMensagem({ lead_id: lead.id, canal, destino, assunto: canal === "email" ? `A prévia do site da ${lead.nome}` : null,
      corpo: mensagemSobreAPrevia(lead), status: "rascunho", tipo: "resposta", etapa: 2 });
    await db.gravarEstado(chave, new Date().toISOString());
    criadas++;
  }
  if (criadas) log(`👀 ${criadas} mensagem(ns) sugerida(s) para quem abriu a prévia e ficou calado`);
  return { criadas };
}
