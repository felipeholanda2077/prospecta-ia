import { config } from "../config.js";
import { semSiteProprio } from "../analise/prioridade.js";

import { paletaDaMarca } from "./marcaDaPrevia.js";

// Prévia personalizada: para a empresa SEM site próprio, um rascunho de como ficaria o site dela (nome, ramo,
// cidade, nota no Google, serviços típicos do ramo e botão de WhatsApp), numa página pública em /previa/<token>.
// A página é montada na hora com os dados públicos da própria empresa (nada é guardado e nenhum outro lead
// aparece). A IA da conversa e o follow-up oferecem o link quando a conversa toca em presença online.

// Só para empresas que nós prospectamos (o site foi conferido no Google ou no CNPJ). Quem chamou por conta própria,
// pelo formulário ou por um agente pode ter site e nós só não sabemos.
const ORIGENS_COM_PREVIA = ["campanha", "maps", "cnpj", "instagram", "manual"];
const STATUS_SEM_PREVIA = ["descadastrado", "fechado"];

/** Esta empresa pode ter a prévia? (sem site próprio, prospectada por nós e ainda não cliente nem descadastrada) */
export function podeTerPrevia(lead) {
  if (!lead?.token || !String(lead.nome ?? "").trim()) return false;
  if (!ORIGENS_COM_PREVIA.includes(lead.origem ?? "campanha")) return false;
  if (STATUS_SEM_PREVIA.includes(lead.status)) return false;
  if (lead.agente_id) return false;
  return semSiteProprio(lead.site);
}

/**
 * O link da prévia. `origem` = o endereço onde ela abre: o site da FluxDeck (fluxdeck.com.br/previa/..., que repassa
 * para o sistema) quando há site cadastrado, para o link na conversa não ser o endereço técnico do sistema.
 */
export const enderecoDaPrevia = (lead, origem = config.painel.urlPublica) => (podeTerPrevia(lead) ? `${origem}/previa/${lead.token}` : "");

/** O endereço onde a prévia abre: o do site da empresa (Configurações → Empresa) ou, sem ele, o do sistema. */
export function origemDaPrevia(campanha) {
  try {
    return new URL(String(campanha?.empresa?.site ?? "")).origin;
  } catch {
    return config.painel.urlPublica;
  }
}

// ...mas já tem site, ou disse que não quer: a prévia não faz sentido.
const JA_TEM_SITE = /\bj[aá] (?:temos|tenho|tem|possu[ií]mos|possuo)\s+(?:um\s+)?site\b|\b(?:nosso|meu)\s+site\b|\bsite\s+(?:nosso|pr[oó]prio)\s+j[aá]\b/i;
const PAISES_DA_PREVIA = ["BR", "PT"];
const NAO_QUER = /\bn[aã]o\s+(?:quero|queremos|preciso|precisamos|tenho interesse|temos interesse|me interessa|nos interessa)\b/i;

/** O link da prévia já foi mandado nesta conversa (por nós). */
export const jaOfereceuPrevia = (historico = []) => historico.some((h) => h.autor === "nos" && /\/previa\/[\w-]+/.test(h.texto ?? ""));

/**
 * A prévia está disponível para esta conversa? Retorna o link (para a IA usar) ou "" (a IA nem fica sabendo dele).
 * Precisa: empresa sem site próprio (do Brasil ou de Portugal), link ainda não mandado, sem a pessoa ter dito que já
 * tem site ou que não quer. Desde 17/11/2026 a prévia é o próximo passo da conversa no lugar da reunião: a IA manda
 * quando a pessoa mostra interesse ou pede um exemplo (pedido do usuário).
 */
export function momentoDaPrevia({ lead, historico = [], texto = "", origem }) {
  // A prévia do site é em português (do Brasil, ou de Portugal para as empresas de lá).
  if (lead?.pais && !PAISES_DA_PREVIA.includes(lead.pais)) return "";
  if (!podeTerPrevia(lead) || jaOfereceuPrevia(historico)) return "";
  const dela = [...historico.filter((h) => h.autor === "lead").map((h) => h.texto ?? ""), texto ?? ""].join("\n");
  if (JA_TEM_SITE.test(dela) || NAO_QUER.test(texto ?? "")) return "";
  return enderecoDaPrevia(lead, origem);
}

/** A pessoa pediu para ver um exemplo (ou como ficaria): aí a prévia vai, sempre, em vez de explicação ou reunião. */
export const pediuExemplo = (texto) => PEDIU_EXEMPLO.test(String(texto ?? "").replace(/^\[áudio\]\s*/, ""));
const PEDIU_EXEMPLO = /\bexemplos?\b|\bcomo (?:ficaria|fica|seria)\b|\b(?:me |nos )?mostr(?:a|ar|e|em)\b|\bquero ver\b|\bpode(?:mos)? ver\b|\bdar uma (?:olhada|vista de olhos)\b|\bmodelo\b|\bportf[oó]lio\b/i;

/** A frase da prévia que vai junto quando a IA esqueceu o link (no português de cada país). */
export const fraseDaPrevia = (lead, link) => (lead?.pais === "PT"
  ? `Preparei um exemplo de como ficaria o vosso site: ${link}\nDiga-me o que acha!`
  : `Montei um exemplo de como ficaria o site de vocês: ${link}\nMe conta o que achou!`);

// O link só sai numa conversa que segue: não para quem recusou, robô, despedida ou conversa que vai para o vendedor.
const CLASSIFICACOES_COM_PREVIA = ["interessado", "quer_informacoes", "outro"];

/** Tira da mensagem a frase (ou linha) com o link da prévia. */
export function semLinkDaPrevia(texto) {
  if (!texto || !/\/previa\//.test(texto)) return texto;
  const linhas = [];
  for (const linha of String(texto).split("\n")) {
    if (!/\/previa\//.test(linha)) { linhas.push(linha); continue; }
    // Frases terminam em . ! ? ou logo depois do link (o link costuma vir sem ponto final).
    const frases = linha.split(/(?<=[.!?]|\/previa\/[\w-]+)\s+/).filter((f) => !/\/previa\//.test(f));
    if (frases.length) linhas.push(frases.join(" "));
  }
  return linhas.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Última trava: a resposta da IA só leva o link da prévia se era a hora (`link`) e a conversa segue. */
export function previaSoNaHora(c, link) {
  if (!c?.sugestao_resposta || !/\/previa\//.test(c.sugestao_resposta)) return c;
  const pode = link && c.sugestao_resposta.includes(link) && CLASSIFICACOES_COM_PREVIA.includes(c.classificacao)
    && !c.precisa_humano && !c.robo && !c.encerrar;
  return pode ? c : { ...c, sugestao_resposta: semLinkDaPrevia(c.sugestao_resposta) };
}

// ---------- A página ----------

const escapar = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const digitos = (s) => String(s ?? "").replace(/\D/g, "");

// Conteúdo típico de cada ramo: título do topo, frase de apoio, serviços e motivos para escolher.
// `cor` = cor principal do rascunho; `icone` = emoji dos cartões de serviço.
const RAMOS = [
  {
    teste: /oficina|mec[aâ]nic|funilaria|pneu|auto ?pe[çc]as|el[eé]trica automotiva|lava ?jato|est[eé]tica automotiva/i, cor: "#374151", icone: "🔧",
    titulo: "Seu veículo em boas mãos", frase: "Serviço honesto, orçamento claro e prazo combinado.",
    servicos: [["Revisão", "Revisão completa com checklist."], ["Freios e suspensão", "Mais segurança no dia a dia."], ["Troca de óleo", "Rápida, com o óleo certo."], ["Diagnóstico", "Scanner e avaliação detalhada."], ["Elétrica", "Bateria, alternador e partida."], ["Orçamento", "Mande fotos pelo WhatsApp."]],
    motivos: ["Orçamento antes do serviço", "Peças de qualidade", "Prazo cumprido"],
  },
  {
    teste: /odonto|dent|sorriso|ortodon|implante/i, cor: "#0f8b8d", icone: "🦷",
    titulo: "Seu sorriso em boas mãos", frase: "Atendimento odontológico com cuidado, horário marcado e estrutura completa.",
    servicos: [["Limpeza e prevenção", "Consulta de rotina, limpeza e orientação."], ["Clareamento", "Sorriso mais claro com acompanhamento."], ["Implantes", "Reabilitação com planejamento e segurança."], ["Ortodontia", "Aparelhos fixos e alinhadores."], ["Restaurações", "Tratamento de cáries e reparos estéticos."], ["Urgência", "Dor de dente? Fale com a gente pelo WhatsApp."]],
    motivos: ["Agendamento rápido pelo WhatsApp", "Profissionais experientes", "Ambiente confortável e seguro"],
  },
  {
    teste: /\bpet|veterin|banho e tosa|ra[çc][aã]o/i, cor: "#c26a12", icone: "🐾",
    titulo: "Seu pet tratado como família", frase: "Banho, tosa e cuidados com carinho e segurança.",
    servicos: [["Banho e tosa", "Com produtos próprios para cada pelagem."], ["Consultas", "Atendimento veterinário com hora marcada."], ["Vacinas", "Calendário de vacinação em dia."], ["Leva e traz", "Buscamos e entregamos o seu pet."], ["Rações e acessórios", "Encomende pelo WhatsApp."], ["Hotelzinho", "Cuidado enquanto você viaja."]],
    motivos: ["Profissionais que amam animais", "Ambiente limpo e seguro", "Atendimento pelo WhatsApp"],
  },
  {
    teste: /est[eé]tica|beleza|sal[aã]o|cabel|barbear|manicure|unha|sobrancelha|depila|spa\b/i, cor: "#b8476b", icone: "✨",
    titulo: "Beleza e autoestima com hora marcada", frase: "Cuidados feitos por quem entende, num espaço pensado para você.",
    servicos: [["Cabelo", "Corte, coloração, escova e tratamentos."], ["Unhas", "Manicure, pedicure e alongamento."], ["Sobrancelhas", "Design e coloração."], ["Estética facial", "Limpeza de pele e hidratação."], ["Estética corporal", "Massagem e tratamentos corporais."], ["Pacotes", "Combos para noivas, festas e eventos."]],
    motivos: ["Horário marcado sem espera", "Produtos de qualidade", "Atendimento atencioso"],
  },
  {
    teste: /cl[ií]nica|consult[oó]rio|m[eé]dic|fisio|psic|nutri|sa[uú]de|pediatr|dermat|oftalm|laborat/i, cor: "#2563a8", icone: "🩺",
    titulo: "Cuidado com a sua saúde, perto de você", frase: "Consultas com horário marcado, atendimento humano e acompanhamento de verdade.",
    servicos: [["Consultas", "Avaliação completa com hora marcada."], ["Retornos", "Acompanhamento do seu tratamento."], ["Exames", "Pedidos e orientações sem complicação."], ["Convênios e particular", "Consulte as opções pelo WhatsApp."], ["Teleatendimento", "Quando fizer sentido, sem sair de casa."], ["Lembrete de consulta", "Confirmação e lembrete pelo WhatsApp."]],
    motivos: ["Agendamento fácil", "Equipe qualificada", "Atendimento acolhedor"],
  },
  {
    teste: /restaurante|lanchonete|pizza|hamb[uú]rg|padaria|confeit|doce|bolo|a[çc]a[ií]|caf[eé]|bar\b|marmit|comida|food|sorvet|churrasc|sushi|japon/i, cor: "#c2410c", icone: "🍽️",
    titulo: "Sabor que faz voltar", frase: "Comida feita com capricho, para comer aqui ou pedir em casa.",
    servicos: [["Cardápio", "Os pratos e preços sempre atualizados."], ["Delivery", "Peça pelo WhatsApp e receba em casa."], ["Retirada", "Peça antes e retire sem fila."], ["Encomendas", "Para festas, eventos e empresas."], ["Promoções do dia", "Ofertas especiais toda semana."], ["Reservas", "Garanta a sua mesa."]],
    motivos: ["Ingredientes frescos", "Pedido rápido pelo WhatsApp", "Atendimento caprichado"],
  },
  {
    teste: /academia|fitness|crossfit|pilates|muscula|yoga|luta|dan[çc]a|personal/i, cor: "#1d4ed8", icone: "💪",
    titulo: "Treine com quem entende de resultado", frase: "Estrutura, acompanhamento e horários que cabem na sua rotina.",
    servicos: [["Musculação", "Treino montado para o seu objetivo."], ["Aulas coletivas", "Turmas em vários horários."], ["Avaliação física", "Comece sabendo onde está."], ["Personal", "Acompanhamento individual."], ["Planos", "Mensal, trimestral e anual."], ["Aula experimental", "Agende pelo WhatsApp."]],
    motivos: ["Professores qualificados", "Equipamentos modernos", "Horários flexíveis"],
  },
  {
    teste: /concession|ve[ií]cul|carro|seminov|revenda|motos?\b|automotiv|autom[oó]veis/i, cor: "#1e3a8a", icone: "🚗",
    titulo: "O seu próximo carro está aqui", frase: "Veículos revisados, procedência garantida e negociação sem enrolação.",
    servicos: [["Estoque", "Veículos com fotos, ano e quilometragem."], ["Financiamento", "Simulação rápida pelo WhatsApp."], ["Seu usado na troca", "Avaliação justa do seu veículo."], ["Garantia", "Carros revisados e com procedência."], ["Documentação", "Cuidamos da transferência."], ["Test drive", "Agende uma visita."]],
    motivos: ["Procedência garantida", "Condições facilitadas", "Resposta rápida no WhatsApp"],
  },
  {
    teste: /advoca|advogad|jur[ií]dic|direito/i, cor: "#1f2937", icone: "⚖️",
    titulo: "Orientação jurídica clara e próxima", frase: "Atendimento sério, linguagem simples e acompanhamento do seu caso.",
    servicos: [["Consultoria", "Entenda seus direitos antes de decidir."], ["Direito civil", "Contratos, cobranças e indenizações."], ["Direito trabalhista", "Orientação para empregados e empresas."], ["Direito de família", "Divórcio, pensão e inventário."], ["Direito do consumidor", "Problemas com compras e serviços."], ["Atendimento online", "Converse pelo WhatsApp."]],
    motivos: ["Atendimento personalizado", "Transparência em cada etapa", "Experiência comprovada"],
  },
  {
    teste: /cont[aá]bil|contabilidade|contador/i, cor: "#0f766e", icone: "📊",
    titulo: "Contabilidade que simplifica a sua empresa", frase: "Impostos em dia, menos burocracia e mais tempo para o seu negócio.",
    servicos: [["Abertura de empresa", "CNPJ, alvarás e enquadramento."], ["Contabilidade mensal", "Fiscal, contábil e folha."], ["MEI", "Declarações e regularização."], ["Imposto de Renda", "Declaração de pessoa física."], ["Planejamento tributário", "Pague só o que é justo."], ["Consultoria", "Tire dúvidas pelo WhatsApp."]],
    motivos: ["Atendimento próximo", "Prazos sempre em dia", "Orientação clara"],
  },
  {
    teste: /imobili|im[oó]ve|corretor|aluguel/i, cor: "#1e40af", icone: "🏠",
    titulo: "O imóvel certo para você", frase: "Compra, venda e aluguel com segurança e atendimento próximo.",
    servicos: [["Imóveis à venda", "Casas, apartamentos e terrenos."], ["Aluguel", "Opções para morar ou trabalhar."], ["Anuncie seu imóvel", "Avaliação e divulgação."], ["Financiamento", "Ajuda com a simulação."], ["Documentação", "Tudo certo do começo ao fim."], ["Visitas", "Agende pelo WhatsApp."]],
    motivos: ["Conhecemos a região", "Negociação transparente", "Atendimento ágil"],
  },
  {
    teste: /constru|reforma|engenhar|arquitet|pintur|marcenar|vidra[çc]|serralher|el[eé]tric|hidr[aá]ulic|gesso|piso|telhad|materia(?:l|is) de constru/i, cor: "#b45309", icone: "🛠️",
    titulo: "Sua obra feita do jeito certo", frase: "Qualidade, prazo combinado e orçamento sem surpresa.",
    servicos: [["Orçamento", "Mande fotos e medidas pelo WhatsApp."], ["Reformas", "Do pequeno reparo à obra completa."], ["Projetos", "Planejamento antes de começar."], ["Acabamento", "Detalhes que fazem a diferença."], ["Manutenção", "Serviços rápidos para casa e empresa."], ["Portfólio", "Veja trabalhos já entregues."]],
    motivos: ["Orçamento sem compromisso", "Equipe experiente", "Prazo cumprido"],
  },
  {
    teste: /escola|curso|idioma|ingl[eê]s|refor[çc]o|educa|creche|col[eé]gio|faculdade|autoescola/i, cor: "#4338ca", icone: "🎓",
    titulo: "Aprender com quem se importa", frase: "Turmas, horários e um acompanhamento próximo de cada aluno.",
    servicos: [["Cursos", "Conheça as turmas e níveis."], ["Matrículas", "Faça pelo WhatsApp."], ["Aula experimental", "Conheça antes de decidir."], ["Horários", "Manhã, tarde e noite."], ["Material", "Tudo o que o aluno precisa."], ["Acompanhamento", "Retorno para alunos e pais."]],
    motivos: ["Professores dedicados", "Turmas reduzidas", "Ambiente acolhedor"],
  },
  {
    teste: /roupa|moda|boutique|loja|cal[çc]ado|acess[oó]rio|joia|semijoia|bijou|[oó]tica|perfum|cosm[eé]tic|presente|variedade/i, cor: "#9d174d", icone: "🛍️",
    titulo: "Estilo para todos os momentos", frase: "Novidades toda semana, com atendimento próximo e entrega rápida.",
    servicos: [["Novidades", "As últimas peças que chegaram."], ["Mais vendidos", "O que os clientes mais amam."], ["Compre pelo WhatsApp", "Atendimento e pedido sem complicação."], ["Entrega", "Enviamos para a sua casa."], ["Troca fácil", "Sem burocracia."], ["Vale-presente", "Para acertar no presente."]],
    motivos: ["Peças selecionadas", "Atendimento próximo", "Pagamento facilitado"],
  },
];

const RAMO_PADRAO = {
  cor: "#4f46e5", icone: "⭐",
  titulo: "Atendimento de confiança, perto de você", frase: "Qualidade, atenção a cada cliente e resposta rápida no WhatsApp.",
  servicos: [["Nossos serviços", "Conheça tudo o que fazemos."], ["Orçamento rápido", "Peça pelo WhatsApp."], ["Atendimento", "Tire suas dúvidas com a gente."], ["Onde estamos", "Endereço e como chegar."]],
  motivos: ["Atendimento próximo", "Qualidade garantida", "Resposta rápida no WhatsApp"],
};

export const ramoDaPrevia = (nicho) => RAMOS.find((r) => r.teste.test(String(nicho ?? ""))) ?? RAMO_PADRAO;

/**
 * Os serviços da bio (["Extensão de Cílios", "Design de Sobrancelhas"]) com a descrição do serviço parecido do ramo,
 * completados com os do ramo até 6.
 */
export function servicosDaBio(daBio, doRamo) {
  const chave = (t) => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+/).filter((p) => p.length > 3);
  const lista = daBio.slice(0, 6).map((t) => {
    const parecido = doRamo.find(([r]) => chave(r).some((p) => chave(t).includes(p)));
    return [t, parecido ? parecido[1] : "Fale com a gente e agende pelo WhatsApp."];
  });
  for (const s of doRamo) if (lista.length < 6 && !lista.some(([t]) => chave(t).some((p) => chave(s[0]).includes(p)))) lista.push(s);
  return lista;
}

// A ferramenta de cada ramo: a pessoa escolhe em 2 ou 3 toques e o pedido chega pronto no WhatsApp da empresa.
// `itens: true` = as opções são os serviços da própria página.
const PERIODOS = ["Manhã", "Tarde", "Noite"];
const FERRAMENTAS = {
  "🍽️": { titulo: "Monte o seu pedido", sub: "Escolha e mande direto para o nosso WhatsApp.", passos: [{ rotulo: "O que vai querer?", itens: true, varios: true }, { rotulo: "Como prefere receber?", opcoes: ["Delivery", "Retirada", "Comer no local"] }], abre: "Quero fazer um pedido" },
  "✨": { titulo: "Agende o seu horário", sub: "Três toques e o pedido de horário chega no nosso WhatsApp.", passos: [{ rotulo: "Qual serviço?", itens: true, varios: true }, { rotulo: "Que dia?", opcoes: ["Hoje", "Amanhã", "Esta semana", "Fim de semana"] }, { rotulo: "Período", opcoes: PERIODOS }], abre: "Quero agendar um horário" },
  "🩺": { titulo: "Agende a sua consulta", sub: "Escolha e confirmamos pelo WhatsApp.", passos: [{ rotulo: "Tipo de atendimento", itens: true }, { rotulo: "Que dia?", opcoes: ["O quanto antes", "Esta semana", "Próxima semana"] }, { rotulo: "Período", opcoes: PERIODOS }], abre: "Quero agendar uma consulta" },
  "🦷": { titulo: "Agende a sua avaliação", sub: "Escolha e confirmamos pelo WhatsApp.", passos: [{ rotulo: "O que procura?", itens: true }, { rotulo: "Que dia?", opcoes: ["O quanto antes", "Esta semana", "Próxima semana"] }, { rotulo: "Período", opcoes: PERIODOS }], abre: "Quero agendar uma avaliação" },
  "🐾": { titulo: "Agende o cuidado do seu pet", sub: "Escolha e confirmamos pelo WhatsApp.", passos: [{ rotulo: "Serviço", itens: true, varios: true }, { rotulo: "Porte do pet", opcoes: ["Pequeno", "Médio", "Grande"] }, { rotulo: "Período", opcoes: PERIODOS }], abre: "Quero agendar para o meu pet" },
  "🔧": { titulo: "Orçamento rápido", sub: "Diga o que precisa e mande fotos pelo WhatsApp.", passos: [{ rotulo: "O que precisa?", itens: true, varios: true }, { rotulo: "Para quando?", opcoes: ["Hoje", "Esta semana", "Sem pressa"] }], abre: "Quero um orçamento" },
  "🛠️": { titulo: "Orçamento rápido", sub: "Diga o que precisa e mande fotos e medidas pelo WhatsApp.", passos: [{ rotulo: "O que precisa?", itens: true, varios: true }, { rotulo: "Onde?", opcoes: ["Casa", "Apartamento", "Comércio"] }, { rotulo: "Para quando?", opcoes: ["Este mês", "Próximo mês", "Só orçando"] }], abre: "Quero um orçamento" },
  "💪": { titulo: "Agende a sua aula experimental", sub: "Escolha e confirmamos pelo WhatsApp.", passos: [{ rotulo: "Modalidade", itens: true }, { rotulo: "Objetivo", opcoes: ["Emagrecer", "Ganhar massa", "Saúde", "Condicionamento"] }, { rotulo: "Horário", opcoes: PERIODOS }], abre: "Quero agendar uma aula experimental" },
  "🚗": { titulo: "Encontre o seu carro", sub: "Diga o que procura e mandamos as opções.", passos: [{ rotulo: "Interesse", itens: true }, { rotulo: "Pagamento", opcoes: ["À vista", "Financiado", "Com troca"] }], abre: "Estou procurando um carro" },
};
const FERRAMENTA_PADRAO = { titulo: "Fale com a gente em 10 segundos", sub: "Escolha o assunto e a mensagem chega pronta no WhatsApp.", passos: [{ rotulo: "Assunto", itens: true }, { rotulo: "Quando?", opcoes: ["Agora", "Hoje", "Esta semana"] }], abre: "Quero mais informações" };
export const ferramentaDoRamo = (icone) => FERRAMENTAS[icone] ?? FERRAMENTA_PADRAO;

/** "São Paulo - SP" → "São Paulo". */
const cidadeCurta = (cidade) => String(cidade ?? "").split(/\s+[-–/]\s+|,/)[0].trim();

const estrelas = (nota) => {
  const cheias = Math.round(Math.max(0, Math.min(5, nota)));
  return "★".repeat(cheias) + "☆".repeat(5 - cheias);
};

// Ícones que flutuam no topo e enfeitam os cartões, pelo ícone principal do ramo.
const ENFEITES = {
  "🦷": ["🦷", "✨", "😁", "🪥", "💎"], "✨": ["✨", "💅", "💇", "🌸", "💄"], "🩺": ["🩺", "💙", "🩹", "📋", "🌿"],
  "🐾": ["🐾", "🐶", "🐱", "🦴", "💛"], "🍽️": ["🍽️", "🍕", "🍔", "🥤", "🔥"], "💪": ["💪", "🏋️", "⚡", "🥇", "🔥"],
  "🚗": ["🚗", "🔑", "🏁", "⭐", "🛞"], "🔧": ["🔧", "🚗", "⚙️", "🛞", "✅"], "🛍️": ["🛍️", "👗", "👟", "💳", "✨"],
  "⚖️": ["⚖️", "📜", "🤝", "🏛️", "✅"], "📊": ["📊", "🧾", "💼", "📈", "✅"], "🏠": ["🏠", "🔑", "🏡", "📍", "✨"],
  "🛠️": ["🛠️", "🧱", "📐", "🏗️", "✅"], "🎓": ["🎓", "📚", "✏️", "💡", "⭐"], "⭐": ["⭐", "💬", "🤝", "✅", "📍"],
};
// A galeria mostra onde entram as fotos da empresa (o rascunho não inventa fotos).
const GALERIA = ["Fachada", "Ambiente", "Equipe", "Nosso trabalho"];

// Os objetos da cena 3D do topo, pelo que a empresa oferece: cada serviço (ou o ramo) vira um objeto que faz sentido
// (unha → esmalte, musculação → haltere, dente → dente...). O primeiro é o objeto grande que gira; os outros orbitam.
const OBJETOS = [
  [/unha|manicure|pedicure|esmalte|gel\b|nail/i, "💅"], [/cabel|corte|escova|brushing|madeixa|color|penteado|cabeleir/i, "💇‍♀️"],
  [/maqui|make|batom/i, "💄"], [/sobrancel|c[ií]lio|pestana/i, "👁️"], [/depila|laser/i, "✨"], [/massag|spa\b|relax/i, "💆‍♀️"],
  [/barb|barbear/i, "💈"], [/est[eé]tica|pele|facial|limpeza de pele/i, "🧴"], [/noiva|festa|evento/i, "👰"],
  [/muscula|academia|treino|fitness|crossfit/i, "🏋️"], [/pilates|yoga|alongamento/i, "🧘"], [/luta|boxe|jiu|muay/i, "🥊"],
  [/aulas? coletiv|spinning|funcional|zumba/i, "🤸"], [/dan[çc]a/i, "💃"], [/nata[çc]|piscina/i, "🏊"], [/aula experimental|personal|avalia[çc][aã]o f[ií]sica/i, "⏱️"],
  [/clareamento|sorriso/i, "😁"], [/limpeza|preven[çc]|higien/i, "🪥"], [/dent|odonto|implante|ortodon|c[aá]rie/i, "🦷"], [/consulta|m[eé]dic|cl[ií]nica|sa[uú]de|exame/i, "🩺"],
  [/vacina/i, "💉"], [/banho|tosa/i, "🛁"], [/\bpet|c[aã]o|cachorro|gato|veterin/i, "🐾"], [/ra[çc][aã]o/i, "🦴"],
  [/pizza/i, "🍕"], [/hamb[uú]rg|lanche/i, "🍔"], [/caf[eé]/i, "☕"], [/bolo|doce|confeit/i, "🎂"], [/a[çc]a[ií]/i, "🫐"],
  [/sushi|japon/i, "🍣"], [/delivery|entrega/i, "🛵"], [/card[aá]pio|prato|restaurante|comida|marmit/i, "🍽️"], [/reserva/i, "🍷"],
  [/carro|ve[ií]cul|seminov|estoque|test drive/i, "🚗"], [/pneu/i, "🛞"], [/[oó]leo/i, "🛢️"], [/revis[aã]o|mec[aâ]nic|freio|diagn[oó]stico/i, "🔧"],
  [/financ/i, "💳"], [/direito|jur[ií]dic|advoga|contrato/i, "⚖️"], [/contab|imposto|fiscal|folha|mei\b/i, "📊"],
  [/im[oó]v|aluguel|casa|apartamento/i, "🏠"], [/constru|reforma|obra/i, "🏗️"], [/pintur/i, "🎨"], [/el[eé]tric/i, "💡"],
  [/curso|escola|idioma|ingl[eê]s|refor[çc]o/i, "🎓"], [/roupa|moda|boutique/i, "👗"], [/cal[çc]ado|t[eê]nis/i, "👟"], [/joia|semijoia|acess[oó]rio/i, "💍"],
  [/[oó]culos|[oó]tica/i, "👓"], [/perfum/i, "🌸"], [/whatsapp|or[çc]amento|atendimento/i, "💬"],
];
/** Até 4 objetos (sem repetir): o do ramo da empresa e os dos serviços dela; sem nada, o ícone do ramo. */
export function objetosDaEmpresa({ servicos = [], nicho = "", icone = "⭐" } = {}) {
  const achados = [];
  // O ramo primeiro (pizzaria → pizza, dentista → dente), depois cada serviço.
  for (const texto of [String(nicho ?? ""), ...servicos.map(([t, d]) => `${t} ${d ?? ""}`)]) {
    for (const [teste, emoji] of OBJETOS) if (teste.test(texto) && !achados.includes(emoji)) { achados.push(emoji); break; }
  }
  if (!achados.includes(icone)) achados.push(icone);
  return achados.slice(0, 4);
}

/**
 * O HTML da prévia de uma empresa. Usa só os dados públicos dela: nome, ramo, cidade, nota e número de avaliações
 * do Google, telefone/WhatsApp e, se ela tem perfil no Google Maps, o endereço. `marca` = nome da FluxDeck;
 * `telefoneMarca` = WhatsApp da FluxDeck para o "gostou?" do topo (opcional).
 * Visual: topo com fundo em movimento e um celular com uma conversa de WhatsApp animada, faixa de serviços
 * correndo, números que contam, cartões que aparecem ao rolar, galeria (onde entram as fotos), passo a passo,
 * mapa com o pino pulsando e perguntas frequentes. Quem pede menos movimento no aparelho vê tudo parado.
 */
export function paginaDaPrevia(lead, { marca = "FluxDeck", telefoneMarca = "", ano = new Date().getFullYear(), agora = new Date(), dados = {}, fotoUrl = (n) => `${n}`, logoUrl = "" } = {}) {
  // `dados` (vendas/dadosDaPrevia.js): fotos reais do perfil do Google, avaliações, horário e o que o painel acrescentou.
  const base = ramoDaPrevia(lead.nicho);
  // Os serviços e a frase que a própria empresa escreveu na bio do Instagram valem mais que os textos do ramo.
  const daBio = !dados.servicos?.length && (dados.bioServicos ?? []).length >= 2 ? servicosDaBio(dados.bioServicos, base.servicos) : null;
  const ramo = { ...base, ...(dados.servicos?.length ? { servicos: dados.servicos } : daBio ? { servicos: daBio } : {}), ...(dados.titulo ? { titulo: dados.titulo } : {}),
    ...(dados.frase ? { frase: dados.frase } : dados.bioFrase ? { frase: dados.bioFrase } : {}), ...(dados.motivos?.length ? { motivos: dados.motivos } : {}) };
  const fotos = Array.from({ length: Math.min(8, Number(dados.fotos) || 0) }, (_, i) => fotoUrl(i));
  const depoimentos = (dados.avaliacoes ?? []).filter((d) => d?.texto).slice(0, 3);
  const horario = (dados.horario ?? []).filter(Boolean).slice(0, 7);
  const sobre = String(dados.sobre ?? "").trim();
  const depoimentosHtml = depoimentos.length
    ? `<div class="depoimentos">${depoimentos.map((d, i) => `<div class="depoimento rv" style="--atraso:${i * 0.12}s"><span class="est">★★★★★</span><p>${escapar(d.texto)}</p><b>${escapar(d.nome)}</b></div>`).join("")}</div>`
    : "";
  const elegante = ramo.icone === "✨"; // beleza e estética: títulos com fonte serifada, mais sofisticada
  // As cores da marca (tiradas da logo da empresa, ou escolhidas no painel); sem elas, a cor do ramo.
  const paleta = paletaDaMarca(dados.corDaMarca) ?? paletaDaMarca(base.cor);
  paleta.luminosa = paleta.tinta !== "#ffffff"; // cor clara: o botão principal é da cor da marca, com texto escuro
  const logoImg = dados.temLogo && logoUrl ? logoUrl : "";
  // Logo larga (letreiro) vai num cartão da cor do fundo dela (preto, branco...), para não virar uma caixa solta.
  const fundoLogo = /^#[0-9a-f]{6}$/i.test(String(dados.fundoDaLogo ?? "")) ? ` style="background:${dados.fundoDaLogo}"` : "";
  const enfeites = ENFEITES[ramo.icone] ?? ENFEITES["⭐"];
  const nome = String(lead.nome).trim();
  const cidade = cidadeCurta(lead.cidade);
  const doGoogle = Boolean(lead.place_id || lead.maps_url);
  const mapa = /^https:\/\/(?:www\.)?(?:google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(lead.maps_url ?? "") ? lead.maps_url : "";
  const endereco = doGoogle ? String(lead.endereco ?? "").trim() : "";
  // O mapa de verdade do Google, no ponto exato: as coordenadas da empresa (com o nome no pino) ou, sem elas, o nome
  // e o endereço do perfil no Google. Empresa do CNPJ (endereço da Receita, que pode ser a casa da pessoa) fica sem mapa.
  const lat = Number(lead.lat);
  const lng = Number(lead.lng);
  const temCoordenadas = doGoogle && Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);
  const consultaDoMapa = temCoordenadas ? `${String(lead.nome).trim()}@${lat},${lng}` : endereco ? `${String(lead.nome).trim()}, ${endereco}` : "";
  const mapaEmbed = consultaDoMapa ? `https://www.google.com/maps?q=${encodeURIComponent(consultaDoMapa)}&z=17&hl=pt&output=embed` : "";
  const nota = Number(lead.avaliacao) || 0;
  const avaliacoes = Number(lead.total_avaliacoes) || 0;
  const temNota = doGoogle && nota > 0 && avaliacoes > 0;
  const notaTexto = nota.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const avaliacoesTexto = avaliacoes.toLocaleString("pt-BR");

  const zap = digitos(lead.whatsapp);
  const fone = digitos(lead.telefone);
  // Número do Brasil ganha o 55; o de fora já vem com o código do país (ex.: 351 de Portugal).
  const deFora = Boolean(lead.pais) && lead.pais !== "BR";
  const comPais = (d) => (deFora || d.startsWith("55") ? d : `55${d}`);
  const textoZap = encodeURIComponent(`Olá! Vi o site da ${nome} e queria mais informações.`);
  const contato = zap.length >= 10
    ? { href: `https://wa.me/${comPais(zap)}?text=${textoZap}`, rotulo: "Chamar no WhatsApp" }
    : fone.length >= 8 ? { href: `tel:+${comPais(fone)}`, rotulo: "Ligar agora" } : { href: "#contato", rotulo: "Fale com a gente" };
  const link = (classe, rotulo = contato.rotulo, href = contato.href) =>
    `<a class="${classe}" href="${escapar(href)}"${href.startsWith("#") ? "" : ' target="_blank" rel="noopener noreferrer"'}>${escapar(rotulo)}</a>`;

  const zapMarca = digitos(telefoneMarca);
  const gostou = zapMarca.length >= 10
    ? `<a href="https://wa.me/${zapMarca.startsWith("55") ? zapMarca : `55${zapMarca}`}?text=${encodeURIComponent(`Oi! Vi o rascunho do site da ${nome}.`)}" target="_blank" rel="noopener noreferrer">Gostou? Fale comigo</a>`
    : "<span>Gostou? É só responder a nossa conversa.</span>";
  // Sem faixa com o valor no topo (pedido do usuário em 18/11/2026): o "gostou? fale comigo" fica discreto no rodapé.

  const iniciais = nome.split(/\s+/).filter((p) => /^[\p{L}\p{N}]/u.test(p)).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "★";
  const subtitulo = [lead.nicho ? String(lead.nicho).trim() : "", cidade].filter(Boolean).join(" em ");
  const titulo = dados.titulo ? ramo.titulo : cidade ? `${ramo.titulo} em ${cidade}` : ramo.titulo;
  // Logo em texto (ex.: "BEAUTY" + "by Ju", como na fachada), quando sabemos como a empresa escreve o nome.
  // A logo de verdade (imagem) vem antes da logo em texto; logo larga (letreiro) já traz o nome, sem repetir ao lado.
  const logo = logoImg
    ? `<img class="logo-img${dados.logoLarga ? " larga" : ""}" src="${escapar(logoImg)}" alt="Logo ${escapar(nome)}"${dados.logoLarga ? fundoLogo : ""}>${dados.logoLarga ? "" : `<span>${escapar(nome)}</span>`}`
    : dados.logo
      ? `<span class="logo-texto">${escapar(dados.logo)}${dados.logoDetalhe ? `<small>${escapar(dados.logoDetalhe)}</small>` : ""}</span>`
      : `<span class="sigla">${escapar(iniciais)}</span><span>${escapar(nome)}</span>`;
  const [primeiro] = ramo.servicos[0];

  // Números do topo: só o que é verdade (nota e avaliações do Google, os serviços da página, o WhatsApp a um clique).
  const numeros = [
    temNota ? { valor: nota, casas: 1, texto: notaTexto, rotulo: "nota no Google", icone: "⭐" } : null,
    temNota ? { valor: avaliacoes, casas: 0, texto: avaliacoesTexto, rotulo: "avaliações", icone: "💬" } : null,
    { valor: ramo.servicos.length, casas: 0, texto: String(ramo.servicos.length), rotulo: "serviços", icone: ramo.icone },
    { valor: 1, casas: 0, texto: "1", rotulo: "clique até o WhatsApp", icone: "📲" },
  ].filter(Boolean);
  const passos = [
    ["Você chama", `Pelo WhatsApp, a qualquer hora, direto do site da ${nome}.`],
    ["A gente responde", "Tira suas dúvidas e combina o melhor horário para você."],
    ["Você é atendido", "Com cuidado, do jeito que combinamos."],
  ];
  const perguntas = [
    ["Vocês atendem pelo WhatsApp?", "Sim! Toque no botão verde e fale direto com a gente."],
    ["Onde vocês ficam?", endereco || (cidade ? `Em ${cidade}. Chame no WhatsApp que passamos o endereço.` : "Chame no WhatsApp que passamos o endereço.")],
    [`Como sei o que a ${nome} oferece?`, `Os serviços estão logo acima. Para valores e horários, fale com a gente pelo WhatsApp.`],
  ];
  // Os cartões de vidro que flutuam na cena 3D do topo: resposta rápida, o serviço principal e a nota (ou a cidade).
  const chips = [
    ["⚡", "Resposta rápida", "direto no WhatsApp"],
    [ramo.icone, primeiro, "Agende pelo WhatsApp"],
    temNota ? ["⭐", `${notaTexto} no Google`, `${avaliacoesTexto} avaliações`] : cidade ? ["📍", cidade, "Perto de você"] : ["💬", "Atendimento", "humano e próximo"],
  ];
  const objetos = objetosDaEmpresa({ servicos: ramo.servicos, nicho: lead.nicho, icone: ramo.icone });
  const marquee = ramo.servicos.map(([t]) => `<span>${ramo.icone} ${escapar(t)}</span>`).join("");
  const ferramenta = ferramentaDoRamo(ramo.icone);
  const buscaTexto = [String(lead.nicho ?? "").trim().toLowerCase() || "empresa", cidade ? `em ${cidade}` : ""].filter(Boolean).join(" ");
  const dominio = `${nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "").slice(0, 24) || "suaempresa"}.${lead.pais === "PT" ? "pt" : "com.br"}`;

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><meta name="theme-color" content="${paleta.hero1}">
<title>${escapar(nome)} · rascunho do site</title>${fotos[0] ? `<link rel="preload" as="image" href="${escapar(fotos[0])}" fetchpriority="high">` : ""}
${elegante ? '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&display=swap" rel="stylesheet">' : ""}
<script>document.documentElement.classList.add("js")</script><style>
:root{--cor:${paleta.cor};--tinta:${paleta.tinta};--forte:${paleta.forte};--escura:${paleta.escura};--hero1:${paleta.hero1};--hero2:${paleta.hero2};--clara:${paleta.clara};--cta-bg:${paleta.luminosa ? paleta.cor : "#fff"};--cta-tx:${paleta.luminosa ? paleta.tinta : paleta.forte};--bg:#f7f7fb;--card:#fff;--texto:#16171f;--suave:#5c6070;--borda:#e6e7ef}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--texto);font:16px/1.55 Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;overflow-x:hidden}
a{color:inherit}
.progresso{position:fixed;top:0;left:0;right:0;height:3px;background:var(--cor);transform:scaleX(0);transform-origin:0 50%;z-index:20}
.faixa{background:#14151f;color:#e9eaf3;font-size:13px;padding:9px 16px;display:flex;gap:6px 14px;justify-content:center;align-items:center;flex-wrap:wrap;text-align:center}
.faixa b{color:#fff}.faixa .oferta{background:#ffd166;color:#14151f;border-radius:999px;padding:2px 10px;font-weight:600}.faixa .oferta b{color:#14151f}.faixa .oferta s{opacity:.7}.faixa a{color:#fff;font-weight:600;text-decoration:underline;text-underline-offset:3px}
.topo{position:sticky;top:0;z-index:10;background:rgba(255,255,255,.97);border-bottom:1px solid var(--borda)}
.topo .in{max-width:1120px;margin:0 auto;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.logo{display:flex;align-items:center;gap:10px;font-weight:700;min-width:0}.logo span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sigla{flex:none;width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,var(--hero1),var(--hero2));color:#fff;display:grid;place-items:center;font-size:15px;letter-spacing:.02em}
nav{display:flex;gap:22px;font-size:15px;color:var(--suave)}nav a{text-decoration:none}nav a:hover{color:var(--forte)}
.botao{display:inline-flex;align-items:center;justify-content:center;gap:8px;font-weight:600;text-decoration:none;border-radius:12px;padding:13px 20px;background:var(--cor);color:var(--tinta);border:0;white-space:nowrap;transition:transform .2s,box-shadow .2s}
.botao:hover{transform:translateY(-2px);box-shadow:0 10px 24px -10px var(--cor)}.botao.claro{background:#fff;color:var(--texto);border:1px solid var(--borda)}.topo .botao{padding:9px 14px;font-size:14px}
/* Topo: fundo em movimento, bolhas e ícones flutuando, e o celular com a conversa */
.hero{position:relative;overflow:hidden;contain:paint;color:#fff;background:linear-gradient(120deg,var(--hero1),var(--hero2),color-mix(in srgb,var(--hero1) 75%,var(--cor)))}
@keyframes fundo{to{background-position:100% 100%}}
.bolha{position:absolute;border-radius:50%;opacity:.35;background:radial-gradient(closest-side,#fff,transparent);will-change:transform;animation:boia 12s ease-in-out infinite alternate}
.bolha.b1{width:260px;height:260px;top:-80px;right:-60px}.bolha.b2{width:200px;height:200px;bottom:-90px;left:-50px;animation-duration:15s;opacity:.22}
.enfeite{position:absolute;font-size:28px;opacity:.28;animation:boia 9s ease-in-out infinite alternate;pointer-events:none}
@keyframes boia{0%{transform:translate(0,0) rotate(0)}100%{transform:translate(14px,-22px) rotate(12deg)}}
.hero .in{position:relative;max-width:1120px;margin:0 auto;padding:48px 16px 56px;display:grid;gap:36px;align-items:center}
@media (min-width:880px){.hero .in{grid-template-columns:1.15fr .85fr;padding:72px 16px 80px}}
.sobe{animation:sobe .8s cubic-bezier(.2,.7,.2,1) both}.d1{animation-delay:.1s}.d2{animation-delay:.22s}.d3{animation-delay:.34s}.d4{animation-delay:.46s}
@keyframes sobe{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}
.tag{display:inline-block;font-size:13px;font-weight:600;background:rgba(255,255,255,.16);padding:5px 12px;border-radius:999px;margin-bottom:16px}.tag::first-letter{text-transform:uppercase}
h1{font-size:clamp(28px,7vw,50px);line-height:1.1;letter-spacing:-.02em;margin:0 0 14px;max-width:15em}
.hero p{font-size:clamp(16px,4.2vw,19px);opacity:.92;margin:0 0 26px;max-width:32em}
.acoes{display:flex;gap:10px;flex-wrap:wrap}.acoes .botao{background:var(--cta-bg);color:var(--cta-tx)}.acoes .botao.vazado{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.55)}
.nota{display:inline-flex;align-items:center;gap:8px;margin-top:22px;background:rgba(0,0,0,.18);padding:8px 14px;border-radius:12px;font-size:14px}.nota .est{color:#ffd166;letter-spacing:1px}
.celular{justify-self:center;width:min(300px,100%);background:#0f1115;border-radius:34px;padding:10px;box-shadow:0 30px 60px -20px rgba(0,0,0,.55);animation:sobe .9s .3s both,flutua 6s 1.2s ease-in-out infinite alternate}
@keyframes flutua{to{transform:translateY(-10px)}}
.tela{background:#efe7dd;border-radius:26px;overflow:hidden;color:#111;font-size:14px}
.tela header{background:#075e54;color:#fff;display:flex;align-items:center;gap:10px;padding:12px 14px}.tela header .sigla{width:32px;height:32px;font-size:12px;border-radius:50%}
.tela header small{display:block;opacity:.8;font-size:11px}.tela header b{display:block;font-size:14px;max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.conversa{display:flex;flex-direction:column;gap:8px;padding:16px 12px 20px;min-height:250px}
.msg{max-width:82%;padding:8px 11px;border-radius:10px;line-height:1.4;box-shadow:0 1px 1px rgba(0,0,0,.08);opacity:0}
.msg.ela{align-self:flex-end;background:#d9fdd3;border-top-right-radius:2px}.msg.nos{align-self:flex-start;background:#fff;border-top-left-radius:2px}
.msg.m1{animation:m1 11s infinite}.msg.m2{animation:m2 11s infinite}.msg.m3{animation:m3 11s infinite}
.digitando{align-self:flex-start;background:#fff;border-radius:10px;padding:10px 12px;display:flex;gap:4px;opacity:0;animation:dg 11s infinite}
.digitando i{width:6px;height:6px;border-radius:50%;background:#9aa0a6;animation:pula 1s infinite}.digitando i:nth-child(2){animation-delay:.15s}.digitando i:nth-child(3){animation-delay:.3s}
@keyframes pula{0%,60%,100%{transform:none}30%{transform:translateY(-4px)}}
@keyframes m1{0%,4%{opacity:0;transform:translateY(8px)}8%,90%{opacity:1;transform:none}96%,100%{opacity:0}}
@keyframes dg{0%,14%{opacity:0;height:0;padding:0 12px}16%,30%{opacity:1;height:auto;padding:10px 12px}32%,100%{opacity:0;height:0;padding:0 12px}}
@keyframes m2{0%,30%{opacity:0;transform:translateY(8px)}34%,90%{opacity:1;transform:none}96%,100%{opacity:0}}
@keyframes m3{0%,50%{opacity:0;transform:translateY(8px)}54%,90%{opacity:1;transform:none}96%,100%{opacity:0}}
/* Faixa de serviços correndo */
.corre{background:var(--texto);color:#fff;overflow:hidden;white-space:nowrap;padding:14px 0}
.corre .trilho{display:inline-flex;gap:40px;padding-right:40px;animation:corre 28s linear infinite;font-weight:600}
@keyframes corre{to{transform:translateX(-50%)}}
section{max-width:1120px;margin:0 auto;padding:56px 16px}h2{font-size:clamp(23px,5.5vw,32px);letter-spacing:-.01em;margin:0 0 6px}.sub{color:var(--suave);margin:0 0 26px}
/* Aparece ao rolar (sem JavaScript, tudo aparece normalmente) */
.js .rv{opacity:0;transform:translateY(26px);transition:opacity .7s ease,transform .7s cubic-bezier(.2,.7,.2,1);transition-delay:var(--atraso,0s)}.js .rv.in{opacity:1;transform:none}
.numeros{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-top:-34px;position:relative;z-index:2;padding-top:0;padding-bottom:0}
.numero{background:var(--card);border:1px solid var(--borda);border-radius:16px;padding:18px;box-shadow:0 18px 40px -26px rgba(20,21,40,.45)}
.numero b{display:block;font-size:30px;line-height:1.1;color:var(--forte);letter-spacing:-.02em}.numero span{color:var(--suave);font-size:14px}.numero em{font-style:normal;float:right;font-size:22px}
.grade{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(230px,1fr))}
.cartao{background:var(--card);border:1px solid var(--borda);border-radius:16px;padding:20px;transition:transform .25s,box-shadow .25s,border-color .25s}
.cartao:hover{transform:translateY(-4px);box-shadow:0 16px 34px -20px var(--cor);border-color:color-mix(in srgb,var(--cor) 40%,var(--borda))}
.cartao .ic{width:46px;height:46px;border-radius:14px;display:grid;place-items:center;font-size:23px;margin-bottom:12px;background:var(--clara)}
.cartao h3{margin:0 0 4px;font-size:17px}.cartao p{margin:0;color:var(--suave);font-size:15px}
.galeria{display:grid;gap:12px;grid-template-columns:repeat(4,1fr)}
.foto{position:relative;overflow:hidden;aspect-ratio:4/5;border-radius:18px;display:flex;flex-direction:column;justify-content:flex-end;padding:14px;color:#fff;background:linear-gradient(160deg,color-mix(in srgb,var(--cor) 80%,#fff),var(--escura))}
.foto:nth-child(2){background:linear-gradient(200deg,color-mix(in srgb,var(--cor) 60%,#f59e0b),var(--escura))}.foto:nth-child(3){background:linear-gradient(140deg,color-mix(in srgb,var(--cor) 65%,#ec4899),var(--escura))}.foto:nth-child(4){background:linear-gradient(180deg,color-mix(in srgb,var(--cor) 70%,#06b6d4),var(--escura))}
.foto .grande{position:absolute;inset:0;display:grid;place-items:center;font-size:54px;opacity:.9;animation:boia 7s ease-in-out infinite alternate}
.foto::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.28) 50%,transparent 70%);transform:translateX(-100%);animation:brilho 4.5s ease-in-out infinite}
.foto:nth-child(2)::after{animation-delay:.6s}.foto:nth-child(3)::after{animation-delay:1.2s}.foto:nth-child(4)::after{animation-delay:1.8s}
@keyframes brilho{0%,40%{transform:translateX(-100%)}80%,100%{transform:translateX(100%)}}
.foto b{position:relative;font-size:15px}.foto small{position:relative;opacity:.85;font-size:12px}
.passos{display:grid;gap:16px;grid-template-columns:repeat(3,1fr);position:relative;list-style:none;padding:0;margin:0}
.passos::before{content:"";position:absolute;top:24px;left:16%;right:16%;height:3px;background:var(--clara);border-radius:3px}
.passos::after{content:"";position:absolute;top:24px;left:16%;right:16%;height:3px;background:var(--cor);border-radius:3px;transform:scaleX(0);transform-origin:0 50%;transition:transform 1.4s .3s ease}
.passos.in::after,html:not(.js) .passos::after{transform:scaleX(1)}
.passo{position:relative;z-index:1;text-align:center}.passo .n{width:50px;height:50px;margin:0 auto 12px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:19px;color:var(--tinta);background:var(--cor);box-shadow:0 0 0 6px var(--bg)}
.passo h3{margin:0 0 4px;font-size:17px}.passo p{margin:0;color:var(--suave);font-size:15px}
.motivos{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));list-style:none;padding:0;margin:0}
.motivos li{display:flex;gap:10px;align-items:center;background:var(--card);border:1px solid var(--borda);border-radius:14px;padding:14px 16px;font-weight:600}
.motivos li::before{content:"✓";flex:none;width:28px;height:28px;border-radius:50%;background:var(--clara);color:var(--forte);display:grid;place-items:center;font-size:14px}
.avaliacao{background:var(--card);border:1px solid var(--borda);border-radius:18px;padding:26px;display:flex;flex-wrap:wrap;gap:18px 28px;align-items:center}
.avaliacao .grande{font-size:56px;font-weight:800;line-height:1;color:var(--texto)}.avaliacao p{margin:4px 0 0;color:var(--suave)}
.estrelas{position:relative;display:inline-block;font-size:24px;letter-spacing:3px;color:#e3e5ef}.estrelas span{position:absolute;inset:0;overflow:hidden;white-space:nowrap;color:#f5a524;width:var(--cheio);transition:width 1.4s .2s ease}
.js .estrelas:not(.in) span{width:0}
.contato{display:grid;gap:14px;grid-template-columns:1fr 1fr}
.contato .cartao b{display:block;margin-bottom:4px}.contato .cartao span{color:var(--suave);font-size:15px;word-break:break-word}
.mapa{position:relative;height:150px;border-radius:12px;margin:12px 0;overflow:hidden;background:#e8eef3;background-image:linear-gradient(#fff 3px,transparent 3px),linear-gradient(90deg,#fff 3px,transparent 3px),linear-gradient(35deg,transparent 46%,#d6dde5 46%,#d6dde5 54%,transparent 54%);background-size:46px 46px,46px 46px,100% 100%}
.mapa .rio{position:absolute;left:-10%;right:-10%;top:62%;height:16px;background:#bcdcf5;transform:rotate(-8deg);border-radius:20px}
.pino{position:absolute;left:50%;top:44%;width:26px;height:26px;margin:-26px 0 0 -13px;background:var(--cor);border-radius:50% 50% 50% 0;transform:rotate(-45deg);animation:pino 1.8s ease-in-out infinite}
.pino::after{content:"";position:absolute;inset:8px;background:#fff;border-radius:50%}
@keyframes pino{0%,100%{translate:0 0}50%{translate:0 -6px}}
.onda{position:absolute;left:50%;top:44%;width:16px;height:8px;margin:2px 0 0 -8px;border-radius:50%;background:color-mix(in srgb,var(--cor) 45%,transparent);animation:onda 1.8s ease-out infinite}
@keyframes onda{from{transform:scale(1);opacity:.9}to{transform:scale(5);opacity:0}}
details{background:var(--card);border:1px solid var(--borda);border-radius:14px;padding:4px 18px;margin-bottom:10px}
summary{cursor:pointer;font-weight:600;padding:14px 0;list-style:none;display:flex;justify-content:space-between;gap:12px}summary::-webkit-details-marker{display:none}
summary::after{content:"+";color:var(--forte);font-size:22px;line-height:1;transition:transform .25s}details[open] summary::after{transform:rotate(45deg)}
details p{margin:0 0 16px;color:var(--suave)}
.final{max-width:1088px;margin:0 16px 56px;border-radius:24px;padding:40px 24px;text-align:center;color:#fff;background:linear-gradient(120deg,var(--hero1),var(--hero2));background-size:200% 200%;animation:fundo 10s ease-in-out infinite alternate}
@media (min-width:1120px){.final{margin:0 auto 56px}}
.final h2{margin-bottom:10px}.final p{opacity:.9;margin:0 0 22px}.final .botao{background:var(--cta-bg);color:var(--cta-tx)}
${elegante ? "h1,h2,.logo-texto{font-family:'Cormorant Garamond',Georgia,serif;letter-spacing:0}h1{font-weight:600;font-size:clamp(34px,8vw,58px)}h2{font-weight:600;font-size:clamp(28px,6vw,40px)}" : ""}
.logo-texto{display:flex;align-items:baseline;gap:6px;font-weight:700;font-size:22px;letter-spacing:.12em;text-transform:uppercase;color:var(--escura)}.logo-texto small{font-size:17px;letter-spacing:0;text-transform:none;font-style:italic;font-weight:500;color:var(--forte)}
.fundo-foto{position:absolute;inset:0;background-size:cover;background-position:center;opacity:.28;mix-blend-mode:luminosity}
.foto img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .6s ease}.foto:hover img{transform:scale(1.06)}.foto.real::after{display:none}.foto.real{padding:0}
.galeria.reais{grid-template-columns:repeat(4,1fr)}.galeria.reais .foto:nth-child(1){grid-column:span 2;grid-row:span 2;aspect-ratio:auto}
.sobre{display:grid;gap:22px;align-items:center}@media (min-width:880px){.sobre{grid-template-columns:1.1fr .9fr}}.sobre p{font-size:17px;color:var(--suave);margin:0 0 12px}.sobre img{width:100%;border-radius:20px;aspect-ratio:4/3;object-fit:cover;box-shadow:0 24px 50px -28px rgba(0,0,0,.5)}
.depoimentos{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(250px,1fr))}.depoimento{background:var(--card);border:1px solid var(--borda);border-radius:18px;padding:22px;position:relative}
.depoimento::before{content:"“";position:absolute;top:-6px;right:18px;font-size:72px;line-height:1;color:var(--clara);font-family:Georgia,serif}.depoimento p{margin:8px 0 12px;font-size:15.5px}.depoimento b{font-size:14px;color:var(--suave)}.depoimento .est{color:#f5a524;letter-spacing:2px}
.horario{list-style:none;padding:0;margin:10px 0 0;font-size:14px;color:var(--suave)}.horario li{padding:4px 0;border-bottom:1px dashed var(--borda)}
@media (max-width:520px){.galeria.reais{grid-template-columns:1fr 1fr}}
.numeros + .corre{margin-top:34px}
/* Primeira dobra em 3D: o celular em perspectiva, uma esfera e anéis da cor da marca, um piso quadriculado e cartões
   de vidro em profundidades diferentes. Tudo inclina com o mouse (ou girando o celular) e balança sozinho parado. */
.hero .in{grid-template-columns:1fr}
@media (min-width:880px){.hero .in{grid-template-columns:1.05fr .95fr;padding:64px 16px 72px;min-height:min(640px,88vh)}}
.hero h1{font-size:clamp(30px,6.4vw,58px);text-shadow:0 2px 24px rgba(0,0,0,.25)}
.tag::before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:#4ade80;margin-right:8px;vertical-align:1px;animation:pulsoVerde 2s infinite}
@keyframes pulsoVerde{0%{box-shadow:0 0 0 0 rgba(74,222,128,.7)}70%{box-shadow:0 0 0 8px rgba(74,222,128,0)}100%{box-shadow:0 0 0 0 rgba(74,222,128,0)}}
.piso3d{position:absolute;left:-50%;right:-50%;bottom:-30%;height:70%;pointer-events:none;opacity:.32;
  background-image:linear-gradient(color-mix(in srgb,var(--cor) 55%,#fff) 1px,transparent 1px),linear-gradient(90deg,color-mix(in srgb,var(--cor) 55%,#fff) 1px,transparent 1px);
  background-size:56px 56px;transform:perspective(520px) rotateX(68deg);transform-origin:50% 0;
  -webkit-mask-image:linear-gradient(to top,transparent 0,#000 55%,transparent 100%);mask-image:linear-gradient(to top,transparent 0,#000 55%,transparent 100%)}
@keyframes pisoAnda{to{background-position:0 56px,0 0}}
.cena3d{position:relative;justify-self:center;width:min(460px,100%);height:540px;perspective:1100px;perspective-origin:50% 40%}
.palco{position:absolute;inset:0;transform-style:preserve-3d;transform:rotateX(6deg) rotateY(-14deg);transition:transform .6s cubic-bezier(.2,.7,.2,1);will-change:transform;animation:balanco 9s ease-in-out infinite alternate}
.palco.mexendo{animation:none}
@keyframes balanco{from{transform:rotateX(7deg) rotateY(-20deg)}to{transform:rotateX(2deg) rotateY(-6deg)}}
@keyframes balancoCurto{from{transform:rotateX(6deg) rotateY(-12deg)}to{transform:rotateX(2deg) rotateY(-3deg)}}
.camada{position:absolute;transform-style:preserve-3d}
.camada.fone{left:50%;top:50%;transform:translate3d(-50%,-50%,40px)}
.cena3d .celular{width:250px;box-shadow:0 40px 70px -24px rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.08)}
.camada.objeto{left:64%;top:-1%;transform:translateZ(70px)}
.objeto .brilho{position:absolute;left:50%;top:50%;width:230px;height:230px;margin:-115px 0 0 -115px;border-radius:50%;transform:translateZ(-40px);
  background:radial-gradient(closest-side,color-mix(in srgb,var(--cor) 75%,#fff),color-mix(in srgb,var(--cor) 40%,transparent) 55%,transparent);opacity:.6;animation:pulsaBrilho 4s ease-in-out infinite alternate}
@keyframes pulsaBrilho{to{opacity:.85}}
.obj3d{position:relative;width:150px;height:150px;transform-style:preserve-3d;will-change:transform;animation:giraObjeto 5s ease-in-out infinite alternate}
.obj3d span{position:absolute;inset:0;display:grid;place-items:center;font-size:118px;line-height:1;backface-visibility:visible}
.obj3d span:first-child{filter:drop-shadow(0 18px 24px rgba(0,0,0,.45))}
@keyframes giraObjeto{from{transform:rotateY(-38deg) rotateX(10deg) translateY(0)}to{transform:rotateY(38deg) rotateX(-4deg) translateY(-12px)}}
.giro{position:absolute;left:0;top:0;transform-style:preserve-3d;will-change:transform;animation:gira 16s linear infinite}
.sat{position:absolute;left:0;top:0;transform-style:preserve-3d;transform:rotate(var(--ang)) translateX(200px) rotate(calc(var(--ang) * -1))}
.sat i{display:grid;place-items:center;width:58px;height:58px;margin:-29px 0 0 -29px;border-radius:50%;font-style:normal;font-size:30px;
  background:color-mix(in srgb,var(--hero2) 55%,transparent);border:1px solid rgba(255,255,255,.3);box-shadow:0 14px 30px -12px rgba(0,0,0,.6);
  animation:desgira 16s linear infinite}
@keyframes desgira{from{transform:rotate(0deg) rotateX(-74deg)}to{transform:rotate(-360deg) rotateX(-74deg)}}
.camada.aneis{left:50%;top:58%;width:0;height:0;transform:translateZ(-70px) rotateX(74deg)}
.aneis>i{position:absolute;left:0;top:0;border-radius:50%;border:2px solid color-mix(in srgb,var(--cor) 60%,#fff);animation:gira 18s linear infinite}
.aneis>i:nth-child(1){width:400px;height:400px;margin:-200px 0 0 -200px;border-style:dashed;opacity:.6}
.aneis>i:nth-child(2){width:310px;height:310px;margin:-155px 0 0 -155px;opacity:.4;animation-duration:12s;animation-direction:reverse}
.aneis>i:nth-child(3){width:220px;height:220px;margin:-110px 0 0 -110px;opacity:.75;border-width:3px;border-color:transparent;border-top-color:color-mix(in srgb,var(--cor) 40%,#fff);border-right-color:color-mix(in srgb,var(--cor) 40%,#fff);animation-duration:6s}
@keyframes gira{to{transform:rotate(360deg)}}
.camada.chao{left:50%;top:90%;transform:translate3d(-50%,-50%,-10px) rotateX(82deg)}.chao i{display:block;width:320px;height:320px;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.5),transparent)}
.chip{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:16px;background:color-mix(in srgb,var(--hero2) 90%,transparent);border:1px solid rgba(255,255,255,.28);
  will-change:transform;color:#fff;font-size:12.5px;line-height:1.25;white-space:nowrap;max-width:230px;
  box-shadow:0 22px 44px -18px rgba(0,0,0,.65);animation:flutua 5s ease-in-out infinite alternate}
.chip b{display:block;font-size:14px;overflow:hidden;text-overflow:ellipsis}.chip small{display:block;opacity:.82}.chip>span:last-child{min-width:0}
.chip .ic3{flex:none;width:36px;height:36px;border-radius:11px;display:grid;place-items:center;font-size:18px;background:var(--cor);color:var(--tinta);box-shadow:0 8px 18px -8px var(--cor)}
.camada.k1{left:-6%;top:14%;transform:translateZ(120px)}.camada.k2{right:-6%;top:44%;transform:translateZ(150px)}.camada.k3{left:-2%;bottom:9%;transform:translateZ(100px)}
@media (min-width:521px) and (max-width:879px){.cena3d{height:520px;width:min(480px,100%)}}
@media (max-width:520px){.cena3d{height:430px;width:100%;margin-top:-6px}.cena3d .celular{width:200px;border-radius:28px;padding:8px}.cena3d .tela{border-radius:22px;font-size:12.5px}
  .cena3d .conversa{min-height:190px;padding:12px 10px 16px}.obj3d{width:110px;height:110px}.obj3d span{font-size:84px}.objeto .brilho{width:170px;height:170px;margin:-85px 0 0 -85px}.camada.objeto{left:63%;top:-2%;transform:translateZ(40px)}
  .sat i{width:44px;height:44px;margin:-22px 0 0 -22px;font-size:22px}
  .camada.aneis{transform:translateZ(-70px) rotateX(74deg) scale(.72)}.chao i{width:240px;height:240px}
  .chip{padding:7px 10px;gap:8px;font-size:11px;max-width:52vw;border-radius:13px}.chip b{font-size:12.5px}.chip .ic3{width:28px;height:28px;font-size:14px;border-radius:9px}
  .camada.k1{left:7%;top:5%;transform:translateZ(60px)}.camada.k2{right:6%;top:58%;transform:translateZ(80px)}.camada.k3{left:7%;bottom:6%;transform:translateZ(50px)}
  .palco{animation-name:balancoCurto}
  .hero .in{gap:12px}.piso3d{background-size:40px 40px}}
@media (prefers-reduced-motion:reduce){.palco{transform:rotateX(5deg) rotateY(-12deg)!important}}
.logo-img{flex:none;width:42px;height:42px;border-radius:12px;object-fit:cover;background:#fff;box-shadow:0 0 0 1px var(--borda)}.logo-img.larga{width:auto;max-width:170px;height:42px;object-fit:contain;border-radius:8px;padding:3px 6px;box-shadow:none}
.logo-redonda{border-radius:50%;object-fit:cover;padding:0;background:#fff}.logo-redonda.larga{object-fit:contain;padding:3px}
.hero-logo.larga{width:auto;max-width:min(300px,80%);height:auto;max-height:110px;object-fit:contain;padding:14px 22px}
.hero-logo{display:block;width:84px;height:84px;border-radius:22px;object-fit:cover;background:#fff;margin-bottom:18px;box-shadow:0 18px 40px -16px rgba(0,0,0,.55),0 0 0 4px rgba(255,255,255,.18);animation:sobe .8s cubic-bezier(.2,.7,.2,1) both,respira 5s 1s ease-in-out infinite alternate}
@keyframes respira{to{transform:translateY(-4px) scale(1.03)}}
.grade{display:flex;flex-wrap:wrap;justify-content:center}.grade>.cartao{flex:0 1 calc((100% - 28px) / 3);min-width:230px}
.galeria.reais{grid-auto-rows:210px}.foto.real{aspect-ratio:auto}
.contato{grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);align-items:stretch}.contato.sem-mapa{grid-template-columns:1fr}.contato .cartao b{margin-top:6px}
.mapa-real{border-radius:18px;overflow:hidden;border:1px solid var(--borda);min-height:380px;background:#e8eef3;box-shadow:0 24px 50px -30px rgba(0,0,0,.45)}.mapa-real iframe{display:block;width:100%;height:100%;min-height:380px;border:0}
.avaliacao + .depoimentos{margin-top:16px}
/* Movimento: foto do topo em zoom lento, brilho nos botões, sublinhado dos títulos e ícones que "saltam" */
.fundo-foto{will-change:transform;animation:zoomLento 26s ease-in-out infinite alternate}
/* Topo fora da tela: as animações dele param (voltam quando ele aparece de novo). */
.hero.fora *,.hero.fora{animation-play-state:paused!important}@keyframes zoomLento{from{transform:scale(1)}to{transform:scale(1.14) translate(-2%,-1%)}}
.botao{position:relative;overflow:hidden;isolation:isolate}.botao::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(110deg,transparent 35%,rgba(255,255,255,.4) 50%,transparent 65%);transform:translateX(-130%);animation:brilhoBotao 4.2s ease-in-out infinite}
@keyframes brilhoBotao{0%,55%{transform:translateX(-130%)}85%,100%{transform:translateX(130%)}}
section h2.rv::after{content:"";display:block;width:58px;height:3px;border-radius:3px;background:linear-gradient(90deg,var(--cor),color-mix(in srgb,var(--cor) 40%,#f5a524));margin-top:10px;transform:scaleX(0);transform-origin:0 50%;transition:transform .9s .25s cubic-bezier(.2,.7,.2,1)}
section h2.rv.in::after,html:not(.js) section h2.rv::after{transform:scaleX(1)}
.js .cartao.rv .ic{transform:scale(.3) rotate(-14deg);opacity:0}.js .cartao.rv.in .ic{animation:salta .7s calc(var(--atraso,0s) + .2s) cubic-bezier(.3,1.6,.5,1) both}
@keyframes salta{from{transform:scale(.3) rotate(-14deg);opacity:0}to{transform:none;opacity:1}}
.js .foto.real.rv{opacity:1;transform:none}.js .foto.real.rv img{clip-path:inset(100% 0 0 0);transition:clip-path 1.1s cubic-bezier(.2,.7,.2,1) var(--atraso,0s),transform .6s ease}.js .foto.real.rv.in img{clip-path:inset(0 0 0 0)}
.depoimento{transition:transform .3s,box-shadow .3s}.depoimento:hover{transform:translateY(-5px) rotate(-.4deg);box-shadow:0 18px 36px -22px var(--cor)}
.numero{transition:transform .3s}.numero:hover{transform:translateY(-4px)}
@media (max-width:879px){.contato{grid-template-columns:1fr}.mapa-real,.mapa-real iframe{min-height:300px}}
@media (prefers-reduced-motion:reduce){.js .cartao.rv .ic{opacity:1!important;transform:none!important}.js .foto.real.rv img{clip-path:none!important}}
@media (max-width:520px){.grade>.cartao{flex:0 1 calc((100% - 10px) / 2);min-width:0}.galeria.reais{grid-auto-rows:150px}.galeria.reais .foto:nth-child(1){grid-column:span 2;grid-row:span 2;aspect-ratio:auto}.numeros + .corre{margin-top:26px}}
footer{border-top:1px solid var(--borda);color:var(--suave);font-size:13px;text-align:center;padding:26px 16px 96px}
footer .gostou{display:inline-block;margin-top:8px}footer .gostou a{color:var(--forte);font-weight:600}
.flutua{position:fixed;right:16px;bottom:16px;z-index:12;width:58px;height:58px;border-radius:50%;background:#25d366;display:grid;place-items:center;box-shadow:0 10px 26px -8px rgba(0,0,0,.45);text-decoration:none}
.flutua::before{content:"";position:absolute;inset:0;border-radius:50%;background:#25d366;animation:pulso 2.2s ease-out infinite;z-index:-1}
@keyframes pulso{from{transform:scale(1);opacity:.6}to{transform:scale(1.7);opacity:0}}
.flutua svg{width:30px;height:30px;fill:#fff}
@media (max-width:879px){nav{display:none}}
@media (max-width:520px){.topo .botao{display:none}.hero .in{padding:36px 16px 44px}.acoes .botao{flex:1 1 100%}section{padding:44px 16px}
.celular{width:min(270px,100%)}.conversa{min-height:220px}
.numeros{grid-template-columns:1fr 1fr;gap:10px}.numero{padding:14px}.numero b{font-size:25px}
.grade{grid-template-columns:1fr 1fr;gap:10px}.grade .cartao{padding:14px}.cartao .ic{width:38px;height:38px;font-size:19px;margin-bottom:8px}.cartao h3{font-size:15px;line-height:1.3}.cartao p{font-size:13.5px;line-height:1.45}
.galeria{grid-template-columns:1fr 1fr;gap:10px}.foto{aspect-ratio:1}.foto .grande{font-size:42px}
.passos{grid-template-columns:1fr;gap:20px;text-align:left}.passos::before,.passos::after{top:25px;bottom:25px;left:24px;right:auto;width:3px;height:auto}.passos::after{transform:scaleY(0);transform-origin:50% 0}.passos.in::after{transform:scaleY(1)}
.passo{display:grid;grid-template-columns:50px 1fr;gap:4px 14px;text-align:left}.passo .n{margin:0;grid-row:span 2}
.contato{grid-template-columns:1fr}.final{padding:32px 18px}}
/* Camada de movimento extra: título palavra a palavra, holofote, cartões que inclinam, botão que pulsa */
.titulo-vivo{font-size:clamp(30px,7.4vw,56px);line-height:1.06;letter-spacing:-.025em;margin:0 0 14px;max-width:15em}
.titulo-vivo .pal{display:inline-block;opacity:0;filter:blur(10px);transform:translateY(.5em) rotate(2deg);animation:palavra .8s cubic-bezier(.2,.7,.2,1) forwards;animation-delay:calc(.15s + var(--i) * .08s)}
@keyframes palavra{to{opacity:1;filter:none;transform:none}}
.holofote{position:absolute;inset:0;pointer-events:none;background:radial-gradient(420px circle at var(--mx,70%) var(--my,30%),rgba(255,255,255,.22),transparent 60%);transition:background .1s}
.acoes .botao:first-child{position:relative;isolation:isolate}
.acoes .botao:first-child::after{content:"";position:absolute;inset:-4px;border-radius:15px;border:2px solid var(--cta-bg);opacity:0;animation:anel 2.6s 1.6s ease-out infinite;z-index:-1}
@keyframes anel{0%{opacity:.7;transform:scale(.96)}100%{opacity:0;transform:scale(1.18)}}
.botao{will-change:transform}
.grade .cartao{position:relative;transform-style:preserve-3d;transition:transform .2s ease-out,box-shadow .25s,border-color .25s}
.grade .cartao::before{content:"";position:absolute;inset:-1px;border-radius:inherit;padding:1px;background:radial-gradient(260px circle at var(--gx,50%) var(--gy,0%),var(--cor),transparent 60%);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;opacity:0;transition:opacity .3s}
.grade .cartao:hover::before{opacity:1}
.grade .cartao .ic{transition:transform .35s cubic-bezier(.2,.7,.2,1)}.grade .cartao:hover .ic{transform:translateZ(20px) scale(1.12) rotate(-6deg)}
/* Seção do dono: o convite para fechar */
.seu{max-width:none;padding:70px 16px;background:radial-gradient(80% 120% at 0% 0%,color-mix(in srgb,var(--cor) 22%,#fff),#fff 60%)}
.seu-in{max-width:880px;margin:0 auto;text-align:center;background:#fff;border:1px solid var(--borda);border-radius:28px;padding:40px 24px;box-shadow:0 40px 80px -50px var(--cor);position:relative;overflow:hidden}
.seu-in::before{content:"";position:absolute;inset:-40%;background:conic-gradient(from 0deg,transparent 0 70%,color-mix(in srgb,var(--cor) 35%,transparent) 80%,transparent 90%);animation:gira 8s linear infinite;z-index:0}
.seu-in::after{content:"";position:absolute;inset:2px;border-radius:26px;background:#fff;z-index:0}
.seu-in>*{position:relative;z-index:1}
@keyframes gira{to{transform:rotate(1turn)}}
.seu-tag{display:inline-block;font-size:13px;font-weight:700;color:var(--forte);background:var(--clara);border-radius:999px;padding:6px 14px;margin-bottom:14px}
.seu h2{font-size:clamp(26px,5vw,40px);margin:0 auto 12px;max-width:16em}.seu h2::after{display:none!important}
.seu p{color:var(--suave);max-width:36em;margin:0 auto 22px}
.seu-lista{list-style:none;padding:0;margin:0 auto 26px;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;max-width:720px;text-align:left}
.seu-lista li{display:flex;gap:10px;align-items:center;background:var(--bg);border-radius:12px;padding:12px 14px;font-weight:600;font-size:15px}
.seu-lista li::before{content:"✓";flex:none;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:var(--cor);color:var(--tinta);font-size:13px}
.js .seu-in.rv .seu-lista li{opacity:0;transform:translateX(-12px);transition:opacity .5s,transform .5s;transition-delay:calc(.3s + var(--i) * .08s)}.js .seu-in.rv.in .seu-lista li{opacity:1;transform:none}
.seu-cta{font-size:17px;padding:16px 28px;background:var(--cor);color:var(--tinta);animation:respira 2.4s ease-in-out infinite}
@keyframes respira{50%{transform:scale(1.04);box-shadow:0 14px 34px -14px var(--cor)}}
.seu small{display:block;margin-top:12px;color:var(--suave)}
/* Demonstração da mensagem que chega e barra fixa no celular */
.demo{position:fixed;left:16px;bottom:16px;z-index:13;display:flex;gap:12px;align-items:flex-start;max-width:340px;background:#fff;border:1px solid var(--borda);border-radius:16px;padding:12px 14px;box-shadow:0 20px 40px -18px rgba(0,0,0,.35);animation:entra .6s cubic-bezier(.2,.7,.2,1)}
.demo[hidden]{display:none}.demo-ic{flex:none;width:36px;height:36px;border-radius:50%;background:#25d366;display:grid;place-items:center}
.demo small{display:block;color:var(--suave);font-size:12px}.demo b{font-size:14px;font-weight:600}
.demo button{background:none;border:0;font-size:20px;line-height:1;color:var(--suave);cursor:pointer;padding:0 0 0 4px}
@keyframes entra{from{opacity:0;transform:translateY(20px) scale(.96)}}
.barra-zap{display:none}
@media (max-width:700px){.barra-zap{display:block;position:fixed;left:0;right:0;bottom:0;z-index:11;padding:10px 14px calc(10px + env(safe-area-inset-bottom));background:rgba(255,255,255,.96);border-top:1px solid var(--borda);transform:translateY(110%);transition:transform .35s}.barra-zap.on{transform:none}.barra-zap .botao{width:100%;background:#25d366;color:#fff}.flutua{display:none}.demo{left:10px;right:10px;bottom:82px;max-width:none}footer{padding-bottom:110px}}
/* Citação da melhor avaliação no topo */
.citacao{margin:16px 0 0;max-width:30em;font-size:15px;line-height:1.5;background:rgba(255,255,255,.12);border-left:3px solid #ffd166;border-radius:4px 12px 12px 4px;padding:10px 14px}.citacao cite{display:block;font-style:normal;font-size:12.5px;opacity:.8;margin-top:4px}
/* Ferramenta do ramo */
.ferr{background:var(--card);border:1px solid var(--borda);border-radius:24px;padding:26px;box-shadow:0 30px 60px -40px var(--cor)}
.ferr-cab{display:grid;grid-template-columns:54px 1fr;gap:16px;align-items:center;margin-bottom:8px}.ferr-cab h2{margin:0}.ferr-cab h2::after{display:none!important}.ferr-cab .sub{margin:4px 0 0}
.ferr-ic{flex:none;width:54px;height:54px;border-radius:16px;display:grid;place-items:center;font-size:28px;background:var(--clara);animation:boia 5s ease-in-out infinite alternate}
.ferr-passo{margin-top:18px}.ferr-passo>b{display:flex;align-items:center;gap:8px;font-size:15px;margin-bottom:10px}
.ferr-passo>b span{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:var(--cor);color:var(--tinta);font-size:12px}
.ferr-ops{display:flex;flex-wrap:wrap;gap:8px}
.ferr-op{font:inherit;font-size:14px;font-weight:600;padding:9px 15px;border-radius:999px;border:1px solid var(--borda);background:var(--bg);color:var(--texto);cursor:pointer;transition:all .2s}
.ferr-op:hover{border-color:var(--cor)}.ferr-op[aria-pressed=true]{background:var(--cor);border-color:var(--cor);color:var(--tinta);transform:scale(1.04)}
.ferr-pe{display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-top:22px;padding-top:18px;border-top:1px dashed var(--borda)}
.ferr-resumo{margin:0;color:var(--suave);font-size:14px;flex:1;min-width:200px}
/* Antes e depois no Google */
.ad{position:relative;border-radius:20px;overflow:hidden;border:1px solid var(--borda);background:#fff;height:330px;user-select:none}
.ad-lado{position:absolute;inset:0;padding:22px;background:#fff}.ad-com{clip-path:inset(0 0 0 var(--corte,55%));background:linear-gradient(180deg,#fff,color-mix(in srgb,var(--cor) 6%,#fff))}
.ad-rot{position:absolute;top:14px;right:16px;font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;background:#f1f2f6;color:var(--suave)}.ad-com .ad-rot{background:var(--cor);color:var(--tinta);left:auto}
.ad-busca{border:1px solid var(--borda);border-radius:999px;padding:9px 16px;font-size:14px;color:var(--suave);max-width:440px;margin-bottom:16px;background:#fff}
.ad-res{position:relative;padding:10px 0 10px 46px;max-width:520px}.ad-res i{position:absolute;left:0;top:12px;width:34px;height:34px;border-radius:50%;background:#e9eaf0;display:grid;place-items:center;font-style:normal;font-size:12px;font-weight:700}
.ad-res b{display:block;color:#1a0dab;font-weight:600}.ad-res small{color:#1e7e34;font-size:12.5px}.ad-res p{margin:4px 0;color:var(--suave);font-size:14px}
.ad-res.outro b{color:#9aa0b4}.ad-res.outro small{color:#b9bccb}.ad-res.menor{opacity:.6}
.ad-res.seu{background:#fff;border:1px solid color-mix(in srgb,var(--cor) 35%,var(--borda));border-radius:14px;padding:12px 14px 12px 58px;box-shadow:0 14px 30px -20px var(--cor);animation:pulsinho 2.6s ease-in-out infinite}
.ad-res.seu i{left:12px;background:linear-gradient(135deg,var(--hero1),var(--hero2));color:#fff}
.ad-est{color:#f5a524;font-size:13px}.ad-zap{display:inline-block;margin-left:10px;font-size:12px;font-weight:700;background:#25d366;color:#fff;border-radius:999px;padding:2px 10px}
@keyframes pulsinho{50%{transform:translateY(-2px)}}
.ad-falta{margin-top:14px;display:inline-block;font-weight:700;color:#c0392b;background:#fdecea;border-radius:10px;padding:8px 12px;font-size:14px}
.ad input{position:absolute;inset:auto 0 0;width:100%;height:100%;opacity:0;cursor:ew-resize;margin:0}
.ad::after{content:"⟷";position:absolute;top:0;bottom:0;left:var(--corte,55%);width:3px;background:var(--cor);color:var(--tinta);display:grid;place-items:center;font-size:0;pointer-events:none}
.ad::before{content:"⟷";position:absolute;z-index:2;top:50%;left:var(--corte,55%);transform:translate(-50%,-50%);width:38px;height:38px;border-radius:50%;background:var(--cor);color:var(--tinta);display:grid;place-items:center;font-size:16px;box-shadow:0 6px 16px -6px rgba(0,0,0,.4);pointer-events:none}
@media (max-width:700px){.ad{height:380px}.ad-lado{padding:16px}.ad-res{max-width:none}}
/* Pedido de ajuste */
.ajuste{margin:22px auto 0;max-width:560px;text-align:left}.ajuste summary{cursor:pointer;font-weight:600;color:var(--forte);text-align:center;list-style:none}.ajuste summary::-webkit-details-marker{display:none}
.ajuste form{display:grid;gap:10px;margin-top:12px}.ajuste textarea{font:inherit;border:1px solid var(--borda);border-radius:12px;padding:12px;resize:vertical}
.ajuste-ok{color:#1e7e34;font-weight:600;margin:0}
@media (prefers-reduced-motion:reduce){.titulo-vivo .pal{opacity:1;filter:none;transform:none}.js .seu-in.rv .seu-lista li{opacity:1;transform:none}*,*::before,*::after{animation:none!important;transition:none!important}.msg,.digitando{opacity:1!important}.digitando{display:none!important}.js .rv{opacity:1;transform:none}.js .estrelas span{width:var(--cheio)!important}}
</style></head><body>
<div class="progresso" id="progresso"></div>
<header class="topo"><div class="in"><div class="logo">${logo}</div>
<nav><a href="#servicos">Serviços</a><a href="#galeria">Galeria</a><a href="#como">Como funciona</a><a href="#contato">Contato</a></nav>${link("botao")}</div></header>
<div class="hero">${fotos[0] ? `<span class="fundo-foto" style="background-image:url('${escapar(fotos[0])}')"></span>` : ""}<span class="piso3d"></span><span class="holofote" aria-hidden="true"></span><span class="bolha b1"></span><span class="bolha b2"></span>
${enfeites.map((e, i) => `<span class="enfeite" style="left:${[6, 82, 48, 18, 70][i]}%;top:${[18, 12, 78, 70, 55][i]}%;animation-delay:-${i * 1.7}s;animation-duration:${8 + i * 1.5}s">${e}</span>`).join("")}
<div class="in"><div>
${logoImg ? `<img class="hero-logo sobe${dados.logoLarga ? " larga" : ""}" src="${escapar(logoImg)}" alt="Logo ${escapar(nome)}"${dados.logoLarga ? fundoLogo : ""}>` : ""}${subtitulo ? `<span class="tag sobe">${escapar(subtitulo)}</span>` : ""}
<h1 class="titulo-vivo" aria-label="${escapar(titulo)}">${escapar(titulo).split(" ").map((p, i) => `<span class="pal" aria-hidden="true" style="--i:${i}">${p}</span>`).join(" ")}</h1>
<p class="sobe d2">${escapar(ramo.frase)}</p>
<div class="acoes sobe d3">${link("botao")}${mapa ? link("botao vazado", "Como chegar", mapa) : link("botao vazado", "Ver serviços", "#servicos")}</div>
${temNota ? `<div class="nota sobe d4"><span class="est">${estrelas(nota)}</span><span><b>${notaTexto}</b> · ${avaliacoesTexto} avaliações no Google</span></div>` : ""}
${depoimentos[0] ? `<blockquote class="citacao sobe d4">“${escapar(depoimentos[0].texto.length > 120 ? `${depoimentos[0].texto.slice(0, 117).replace(/\s+\S*$/, "")}...` : depoimentos[0].texto)}”<cite>${escapar(depoimentos[0].nome)}, no Google</cite></blockquote>` : ""}
</div>
<div class="cena3d" aria-hidden="true"><div class="palco">
<div class="camada objeto"><span class="brilho"></span><div class="obj3d">${Array.from({ length: 5 }, (_, i) => `<span style="transform:translateZ(${(i * -4).toFixed(1)}px)${i ? `;filter:brightness(${(0.78 - i * 0.08).toFixed(2)})` : ""}">${objetos[0]}</span>`).join("")}</div></div>
<div class="camada aneis"><i></i><i></i><i></i><div class="giro">${objetos.slice(1).map((o, i, l) => `<span class="sat" style="--ang:${Math.round((360 / l.length) * i + 30)}deg"><i>${o}</i></span>`).join("")}</div></div><div class="camada chao"><i></i></div>
<div class="camada fone"><div class="celular"><div class="tela"><header>${logoImg ? `<img class="sigla logo-redonda${dados.logoLarga ? " larga" : ""}" src="${escapar(logoImg)}" alt=""${dados.logoLarga ? fundoLogo : ""}>` : `<span class="sigla">${escapar(iniciais)}</span>`}<div><b>${escapar(nome)}</b><small>online</small></div></header>
<div class="conversa"><div class="msg ela m1">Oi! Queria saber sobre ${escapar(primeiro.toLowerCase())} 😊</div><div class="digitando"><i></i><i></i><i></i></div>
<div class="msg nos m2">Oi! Claro, te explico agora. Qual o melhor horário para você?</div><div class="msg ela m3">Perfeito, obrigado pela rapidez! 🙌</div></div></div></div></div>
${chips.map((c, i) => `<div class="camada k${i + 1}"><div class="chip" style="animation-delay:-${i * 1.6}s"><span class="ic3">${c[0]}</span><span><b>${escapar(c[1])}</b><small>${escapar(c[2])}</small></span></div></div>`).join("")}
</div></div>
</div></div>
<section class="numeros">${numeros.map((x, i) => `<div class="numero rv" style="--atraso:${i * 0.1}s"><em>${x.icone}</em><b data-conta="${x.valor}" data-casas="${x.casas}">${escapar(x.texto)}</b><span>${escapar(x.rotulo)}</span></div>`).join("")}</section>
<div class="corre" aria-hidden="true"><div class="trilho">${marquee}${marquee}</div></div>
<section id="servicos"><h2 class="rv">Serviços</h2><p class="sub rv">O que a ${escapar(nome)} oferece${cidade ? ` em ${escapar(cidade)}` : ""}.</p>
<div class="grade">${ramo.servicos.map(([t, d], i) => `<div class="cartao rv" style="--atraso:${(i % 3) * 0.1}s"><div class="ic">${enfeites[i % enfeites.length]}</div><h3>${escapar(t)}</h3><p>${escapar(d)}</p></div>`).join("")}</div></section>
${contato.href.startsWith("https://wa.me/") ? `<section id="pedir"><div class="ferr rv"><div class="ferr-cab"><span class="ferr-ic">${ramo.icone}</span><div><h2>${escapar(ferramenta.titulo)}</h2><p class="sub">${escapar(ferramenta.sub)}</p></div></div>
${ferramenta.passos.map((p, i) => `<div class="ferr-passo" data-passo="${i}" data-rotulo="${escapar(p.rotulo)}"${p.varios ? " data-varios" : ""}><b><span>${i + 1}</span>${escapar(p.rotulo)}</b><div class="ferr-ops">${(p.itens ? ramo.servicos.map(([t]) => t) : p.opcoes).map((o, k) => `<button type="button" class="ferr-op" aria-pressed="${k === 0 && !p.varios ? "true" : "false"}">${escapar(o)}</button>`).join("")}</div></div>`).join("")}
<div class="ferr-pe"><p class="ferr-resumo" id="ferrresumo" aria-live="polite"></p><a class="botao" id="ferrenvia" href="${escapar(contato.href)}" target="_blank" rel="noopener noreferrer" data-zap="${escapar(contato.href.split("?")[0])}" data-abre="${escapar(ferramenta.abre)}" data-nome="${escapar(nome)}">Enviar pelo WhatsApp</a></div>
</div></section>` : ""}
<section id="antes-depois"><h2 class="rv">Quem procura ${escapar(buscaTexto)} no Google</h2><p class="sub rv">Arraste e veja a diferença que um site faz. Ilustração.</p>
<div class="ad rv"><div class="ad-lado ad-hoje"><span class="ad-rot">Hoje</span><div class="ad-busca">🔍 ${escapar(buscaTexto)}</div><div class="ad-res outro"><i></i><b>Concorrente com site</b><small>concorrente.com.br</small></div><div class="ad-res outro"><i></i><b>Outro concorrente</b><small>outroconcorrente.com.br</small></div><div class="ad-falta">A ${escapar(nome)} não aparece aqui</div></div>
<div class="ad-lado ad-com" id="adcom"><span class="ad-rot">Com o site</span><div class="ad-busca">🔍 ${escapar(buscaTexto)}</div><div class="ad-res seu"><i>${escapar(iniciais)}</i><b>${escapar(nome)}${cidade ? ` · ${escapar(cidade)}` : ""}</b><small>${escapar(dominio)}</small><p>${escapar(ramo.frase)}</p>${temNota ? `<span class="ad-est">★★★★★ ${notaTexto} (${avaliacoesTexto})</span>` : ""}<span class="ad-zap">WhatsApp</span></div><div class="ad-res outro menor"><i></i><b>Concorrente com site</b><small>concorrente.com.br</small></div></div>
<input type="range" min="0" max="100" value="55" id="adslide" aria-label="Comparar hoje e com o site"></div></section>
${sobre ? `<section id="sobre"><div class="sobre"><div><h2 class="rv">Sobre a ${escapar(nome)}</h2>${sobre.split(/\n+/).map((t) => `<p class="rv">${escapar(t)}</p>`).join("")}<p class="rv">${link("botao")}</p></div>${fotos[1] ? `<img class="rv" src="${escapar(fotos[1])}" alt="${escapar(nome)}" loading="lazy">` : ""}</div></section>` : ""}
${fotos.length ? `<section id="galeria"><h2 class="rv">Galeria</h2><p class="sub rv">O espaço e o trabalho da ${escapar(nome)}.</p>
<div class="galeria reais">${fotos.slice(0, fotos.length >= 5 ? 5 : fotos.length >= 3 ? 3 : fotos.length).map((f, i) => `<div class="foto real rv" style="--atraso:${(i % 4) * 0.08}s"><img src="${escapar(f)}" alt="${escapar(nome)}, foto ${i + 1}" loading="lazy"></div>`).join("")}</div></section>`
    : `<section id="galeria"><h2 class="rv">Galeria</h2><p class="sub rv">Aqui entram as fotos da ${escapar(nome)}: o espaço, a equipe e o trabalho de vocês.</p>
<div class="galeria">${GALERIA.map((g, i) => `<div class="foto rv" style="--atraso:${i * 0.1}s"><span class="grande" style="animation-delay:-${i * 1.3}s">${enfeites[i % enfeites.length]}</span><b>${g}</b><small>sua foto aqui</small></div>`).join("")}</div></section>`}
<section id="como"><h2 class="rv">Como funciona</h2><p class="sub rv">Simples, rápido e sem fila.</p>
<ol class="passos rv">${passos.map(([t, d], i) => `<li class="passo"><span class="n">${i + 1}</span><h3>${escapar(t)}</h3><p>${escapar(d)}</p></li>`).join("")}</ol></section>
<section><h2 class="rv">Por que escolher a ${escapar(nome)}</h2><p class="sub rv">Quem conhece, recomenda.</p>
<ul class="motivos">${ramo.motivos.map((m, i) => `<li class="rv" style="--atraso:${i * 0.1}s">${escapar(m)}</li>`).join("")}</ul></section>
${temNota ? `<section id="depoimentos"><h2 class="rv">O que os clientes dizem</h2><p class="sub rv">${depoimentos.length ? "Avaliações reais no Google." : `A nota da ${escapar(nome)} no Google.`}</p>
<div class="avaliacao rv"><div class="grande" data-conta="${nota}" data-casas="1">${notaTexto}</div><div><span class="estrelas rv" style="--cheio:${Math.round((nota / 5) * 100)}%" aria-label="${notaTexto} de 5">★★★★★<span>★★★★★</span></span><p>${avaliacoesTexto} ${avaliacoes === 1 ? "pessoa avaliou" : "pessoas avaliaram"} no Google</p></div>${mapa ? link("botao claro", "Ver as avaliações", mapa) : ""}</div>${depoimentosHtml}</section>`
    : depoimentos.length ? `<section id="depoimentos"><h2 class="rv">O que os clientes dizem</h2><p class="sub rv">Avaliações reais no Google.</p>${depoimentosHtml}</section>` : ""}
<section id="contato"><h2 class="rv">Fale com a gente</h2><p class="sub rv">Atendimento rápido pelo WhatsApp.</p>
<div class="contato${mapaEmbed ? "" : " sem-mapa"}">
<div class="cartao rv"><b>WhatsApp</b><span>${zap.length >= 10 || fone.length >= 8 ? "Resposta rápida, sem fila." : "Em breve."}</span><p style="margin:14px 0 18px">${link("botao")}</p>
${endereco || cidade ? `<b>Onde estamos</b><span>${escapar(endereco || cidade)}</span>` : ""}${horario.length ? `<b style="margin-top:14px">Horário</b><ul class="horario">${horario.map((h) => `<li>${escapar(h)}</li>`).join("")}</ul>` : ""}${mapa ? `<p style="margin:16px 0 0">${link("botao claro", "Abrir no Google Maps", mapa)}</p>` : ""}</div>
${mapaEmbed ? `<div class="mapa-real rv" style="--atraso:.1s"><iframe src="${escapar(mapaEmbed)}" title="Mapa: ${escapar(nome)}" loading="lazy" allowfullscreen referrerpolicy="no-referrer-when-downgrade"></iframe></div>` : ""}
</div></section>
<section><h2 class="rv">Perguntas frequentes</h2><p class="sub rv">As dúvidas mais comuns, respondidas.</p>
${perguntas.map(([p, r], i) => `<details class="rv" style="--atraso:${i * 0.08}s"${i === 0 ? " open" : ""}><summary>${escapar(p)}</summary><p>${escapar(r)}</p></details>`).join("")}</section>
<section class="seu" id="seu-site"><div class="seu-in rv">
<span class="seu-tag">Feito para a ${escapar(nome)}</span>
<h2>Este site pode estar no ar ainda esta semana.</h2>
<p>O que você viu aqui já é a base. Com o seu ok, colocamos as fotos e os textos de vocês, ajustamos o que quiser e publicamos com domínio próprio.</p>
<ul class="seu-lista">${["Versão perfeita no celular", "Botão do WhatsApp em todas as páginas", "Textos e SEO para aparecer no Google", "Domínio e publicação inclusos", "Pronto em até uma semana", "Tudo personalizável, agora ou depois"].map((t, i) => `<li style="--i:${i}">${t}</li>`).join("")}</ul>
${zapMarca.length >= 10 ? `<a class="botao seu-cta" id="seucta" href="https://wa.me/${zapMarca.startsWith("55") ? zapMarca : `55${zapMarca}`}?text=${encodeURIComponent(`Oi! Vi o site da ${nome} e quero colocar no ar.`)}" target="_blank" rel="noopener noreferrer">Quero este site no ar</a>
<small>Sem compromisso: você só decide depois de ver tudo pronto.</small>` : ""}
<details class="ajuste"><summary>Quer mudar alguma coisa? Peça um ajuste</summary><form id="ajusteform" data-url="/previa/${escapar(lead.token)}/ajuste"><textarea id="ajustetexto" rows="3" maxlength="600" placeholder="Ex.: trocar a cor para azul, pôr os meus preços, usar outra foto..." required></textarea><button class="botao claro" type="submit">Enviar pedido de ajuste</button><p class="ajuste-ok" id="ajusteok" hidden>Recebido! Vamos ajustar e mandar a nova versão.</p></form></details>
</div></section>
<div class="final rv"><h2>Vamos conversar?</h2><p>A ${escapar(nome)} responde rapidinho pelo WhatsApp.</p>${link("botao")}</div>
<footer>© ${escapar(ano)} ${escapar(nome)}${cidade ? ` · ${escapar(cidade)}` : ""}<br>Este é um rascunho ilustrativo feito pela ${escapar(marca)}: ainda não está no ar, e textos, serviços e imagens são exemplos do ramo.<br><span class="gostou">${gostou}</span></footer>
<div class="demo" id="demo" role="status" hidden><span class="demo-ic">💬</span><div><small>Exemplo: assim chega no WhatsApp da ${escapar(nome)}</small><b>“Oi! Vi o site e queria saber sobre ${escapar(primeiro.toLowerCase())}.”</b></div><button type="button" aria-label="Fechar" id="demofecha">×</button></div>
<div class="barra-zap" id="barrazap">${link("botao")}</div>
<a class="flutua" href="${escapar(contato.href)}"${contato.href.startsWith("#") ? "" : ' target="_blank" rel="noopener noreferrer"'} aria-label="${escapar(contato.rotulo)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg></a>
<script>
(function(){
  var parado = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var formatar = function(v, casas){ return Number(v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }); };
  var contar = function(el){
    var alvo = parseFloat(el.dataset.conta), casas = +el.dataset.casas || 0, t0 = null;
    if (parado || !(alvo > 0)) return;
    var passo = function(t){ t0 = t0 || t; var p = Math.min(1, (t - t0) / 1400); el.textContent = formatar(alvo * (1 - Math.pow(1 - p, 3)), casas); if (p < 1) requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
    setTimeout(function(){ el.textContent = formatar(alvo, casas); }, 1700); // aba pausada no meio: o número certo fica
  };
  var mostrar = function(el){ el.classList.add("in"); el.querySelectorAll("[data-conta]").forEach(contar); if (el.dataset.conta) contar(el); };
  if (!("IntersectionObserver" in window) || parado) { document.querySelectorAll(".rv").forEach(function(el){ el.classList.add("in"); }); }
  else {
    var io = new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting) { mostrar(e.target); io.unobserve(e.target); } }); }, { threshold: 0.15 });
    document.querySelectorAll(".rv").forEach(function(el){ io.observe(el); });
  }
  // Cena 3D do topo: inclina com o mouse ou girando o celular; parada, balança sozinha.
  var hero = document.querySelector(".hero"), palco = document.querySelector(".palco");
  if (hero && palco && !parado) {
    var pedido = null, alvo = null;
    var inclinar = function(x, y){
      alvo = [x, y];
      if (pedido) return;
      pedido = requestAnimationFrame(function(){ pedido = null; palco.classList.add("mexendo"); palco.style.transform = "rotateX(" + (6 - alvo[1] * 16).toFixed(2) + "deg) rotateY(" + (-12 + alvo[0] * 30).toFixed(2) + "deg)"; });
    };
    if ("IntersectionObserver" in window) new IntersectionObserver(function(es){ hero.classList.toggle("fora", !es[0].isIntersecting); }).observe(hero);
    hero.addEventListener("pointermove", function(e){ if (e.pointerType !== "mouse") return; var r = hero.getBoundingClientRect(); inclinar((e.clientX - r.left) / r.width - .5, (e.clientY - r.top) / r.height - .5); });
    hero.addEventListener("pointerleave", function(){ palco.classList.remove("mexendo"); palco.style.transform = ""; });
    addEventListener("deviceorientation", function(e){ if (e.gamma == null || e.beta == null) return; inclinar(Math.max(-1, Math.min(1, e.gamma / 35)) * .5, Math.max(-1, Math.min(1, (e.beta - 50) / 35)) * .5); });
  }
  // Holofote do topo, cartões que inclinam e brilham, botões "magnéticos"
  if (hero && !parado) hero.addEventListener("pointermove", function(e){ var r = hero.getBoundingClientRect(); hero.style.setProperty("--mx", (e.clientX - r.left) + "px"); hero.style.setProperty("--my", (e.clientY - r.top) + "px"); });
  if (!parado && matchMedia("(hover:hover)").matches) {
    document.querySelectorAll(".grade .cartao").forEach(function(c){
      c.addEventListener("pointermove", function(e){ var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        c.style.setProperty("--gx", (x * 100) + "%"); c.style.setProperty("--gy", (y * 100) + "%"); c.style.transform = "perspective(700px) rotateY(" + ((x - .5) * 10).toFixed(2) + "deg) rotateX(" + ((.5 - y) * 10).toFixed(2) + "deg) translateY(-4px)"; });
      c.addEventListener("pointerleave", function(){ c.style.transform = ""; });
    });
    document.querySelectorAll(".acoes .botao, .seu-cta, .final .botao").forEach(function(b){
      b.addEventListener("pointermove", function(e){ var r = b.getBoundingClientRect(); b.style.transform = "translate(" + ((e.clientX - r.left - r.width / 2) * .18).toFixed(1) + "px," + ((e.clientY - r.top - r.height / 2) * .25).toFixed(1) + "px)"; });
      b.addEventListener("pointerleave", function(){ b.style.transform = ""; });
    });
  }
  // Fotos reais com parallax leve ao rolar
  var fotosReais = [].slice.call(document.querySelectorAll(".foto.real img"));
  // Barra fixa do WhatsApp no celular depois do topo; exemplo da mensagem que chega, uma vez, depois de alguns segundos
  var barraZap = document.getElementById("barrazap"), demo = document.getElementById("demo");
  addEventListener("scroll", function(){
    if (barraZap && hero) barraZap.classList.toggle("on", hero.getBoundingClientRect().bottom < 0);
    if (!parado) fotosReais.forEach(function(im){ var r = im.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; im.style.transform = "scale(1.08) translateY(" + (((r.top + r.height / 2) / innerHeight - .5) * -18).toFixed(1) + "px)"; });
  }, { passive: true });
  if (demo) {
    var visto = false; try { visto = sessionStorage.getItem("demo-previa") === "1"; } catch (e) {}
    if (!visto) setTimeout(function(){ demo.hidden = false; try { sessionStorage.setItem("demo-previa", "1"); } catch (e) {} setTimeout(function(){ demo.hidden = true; }, 9000); }, 6000);
    document.getElementById("demofecha").addEventListener("click", function(){ demo.hidden = true; });
  }
  // Ferramenta do ramo: monta a mensagem com o que a pessoa escolheu
  var ferr = document.getElementById("ferrenvia");
  if (ferr) {
    var montar = function(){
      var linhas = [], resumo = [];
      document.querySelectorAll(".ferr-passo").forEach(function(p){
        var escolhas = [].slice.call(p.querySelectorAll(".ferr-op[aria-pressed=true]")).map(function(b){ return b.textContent; });
        if (escolhas.length) { linhas.push(p.dataset.rotulo + " " + escolhas.join(", ")); resumo.push(escolhas.join(", ")); }
      });
      var msg = "Olá! " + ferr.dataset.abre + " (vi o site da " + ferr.dataset.nome + "):\\n" + linhas.join("\\n");
      ferr.href = ferr.dataset.zap + "?text=" + encodeURIComponent(msg);
      document.getElementById("ferrresumo").textContent = resumo.length ? resumo.join(" · ") : "";
    };
    document.querySelectorAll(".ferr-passo").forEach(function(p){
      p.addEventListener("click", function(e){
        var b = e.target.closest(".ferr-op"); if (!b) return;
        if (p.hasAttribute("data-varios")) b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") === "true" ? "false" : "true");
        else p.querySelectorAll(".ferr-op").forEach(function(x){ x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        montar();
      });
    });
    var primeiro = document.querySelector(".ferr-passo[data-varios] .ferr-op"); if (primeiro) primeiro.setAttribute("aria-pressed", "true");
    montar();
  }
  // Antes e depois: a régua mexe sozinha uma vez quando aparece, depois é da pessoa
  var ad = document.querySelector(".ad"), adr = document.getElementById("adslide");
  if (ad && adr) {
    var corte = function(v){ ad.style.setProperty("--corte", v + "%"); };
    adr.addEventListener("input", function(){ corte(adr.value); });
    if (!parado && "IntersectionObserver" in window) {
      var adio = new IntersectionObserver(function(es){ if (!es[0].isIntersecting) return; adio.disconnect(); var t0 = null;
        var anima = function(t){ t0 = t0 || t; var p = Math.min(1, (t - t0) / 1800); var v = 55 + 33 * Math.sin(p * Math.PI * 2) * (1 - p); corte(v.toFixed(1)); adr.value = v; if (p < 1) requestAnimationFrame(anima); };
        requestAnimationFrame(anima); }, { threshold: .5 });
      adio.observe(ad);
    }
  }
  // Pedido de ajuste do dono
  var ajf = document.getElementById("ajusteform");
  if (ajf) ajf.addEventListener("submit", function(e){
    e.preventDefault(); var bt = ajf.querySelector("button"); bt.disabled = true;
    fetch(ajf.dataset.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texto: document.getElementById("ajustetexto").value }) })
      .then(function(r){ if (!r.ok) throw 0; document.getElementById("ajusteok").hidden = false; ajf.querySelector("textarea").hidden = true; bt.hidden = true; })
      .catch(function(){ bt.disabled = false; bt.textContent = "Não foi. Tente de novo"; });
  });
  // O que o dono faz na prévia: abriu (depois de 2,5 s com a página à vista), até onde rolou, tempo e "quero no ar"
  var urlEvento = location.pathname.replace(/\\/$/, "") + "/evento", inicio = Date.now(), marcas = {}, enviouTempo = false;
  var evento = function(tipo, valor){ try { var corpo = JSON.stringify({ tipo: tipo, valor: valor == null ? null : valor });
    if (navigator.sendBeacon) navigator.sendBeacon(urlEvento, new Blob([corpo], { type: "text/plain" })); else fetch(urlEvento, { method: "POST", body: corpo, headers: { "Content-Type": "text/plain" }, keepalive: true }); } catch (e) {} };
  if (/\\/previa\\/[\\w-]+$/.test(location.pathname.replace(/\\/$/, ""))) {
    setTimeout(function(){ if (document.visibilityState === "visible") evento("abriu"); }, 2500);
    addEventListener("scroll", function(){ var h = document.documentElement.scrollHeight - innerHeight; if (h <= 0) return; var p = Math.round(scrollY / h * 100);
      [50, 90].forEach(function(m){ if (p >= m && !marcas[m]) { marcas[m] = 1; evento("rolou", m); } }); }, { passive: true });
    var tempo = function(){ if (enviouTempo) return; var seg = Math.round((Date.now() - inicio) / 1000); if (seg >= 5) { enviouTempo = true; evento("tempo", seg); } };
    addEventListener("pagehide", tempo); document.addEventListener("visibilitychange", function(){ if (document.visibilityState === "hidden") tempo(); });
    var cta = document.getElementById("seucta"); if (cta) cta.addEventListener("click", function(){ evento("cta"); });
  }
  var barra = document.getElementById("progresso");
  addEventListener("scroll", function(){ var h = document.documentElement.scrollHeight - innerHeight; barra.style.transform = "scaleX(" + (h > 0 ? scrollY / h : 0) + ")"; }, { passive: true });
})();
</script>
</body></html>`;
  return lead.pais === "PT" ? paraPortugal(html) : html;
}

// Empresa de Portugal: a mesma página em português de Portugal (só textos visíveis, frase a frase).
const PORTUGAL = [
  ['lang="pt-BR"', 'lang="pt-PT"'], ["Chamar no WhatsApp", "Falar no WhatsApp"], ["Fale com a gente", "Fale connosco"],
  [">Contato<", ">Contacto<"], ["Gostou? É só responder a nossa conversa.", "Gostou? É só responder à nossa conversa."],
  ["Oi! Queria saber sobre", "Olá! Queria saber sobre"], ["Oi! Claro, te explico agora. Qual o melhor horário para você?", "Olá! Claro, explico já. Qual é o melhor horário para si?"],
  ["a equipe e o trabalho de vocês", "a equipa e o vosso trabalho"], ["sua foto aqui", "a sua foto aqui"],
  ["Você chama", "Fala connosco"], ["direto do site da", "diretamente do site da"], ["A gente responde", "Nós respondemos"],
  ["Tira suas dúvidas e combina o melhor horário para você.", "Esclarecemos as suas dúvidas e combinamos o melhor horário para si."],
  ["Você é atendido", "É atendida"], ["Simples, rápido e sem fila.", "Simples, rápido e sem filas."],
  ["Vocês atendem pelo WhatsApp?", "Atendem pelo WhatsApp?"], ["Sim! Toque no botão verde e fale direto com a gente.", "Sim! Toque no botão verde e fale connosco diretamente."],
  ["Onde vocês ficam?", "Onde ficam?"], ["Chame no WhatsApp que passamos o endereço.", "Fale connosco no WhatsApp e enviamos a morada."],
  ["fale com a gente pelo WhatsApp", "fale connosco pelo WhatsApp"], ["responde rapidinho pelo WhatsApp", "responde num instante pelo WhatsApp"],
  ["Resposta rápida, sem fila.", "Resposta rápida, sem filas."], ["direto no WhatsApp", "diretamente no WhatsApp"],
  ["Agende pelo WhatsApp", "Marque pelo WhatsApp"], ["Agende o seu horário", "Marque o seu horário"], ["Agende a sua consulta", "Marque a sua consulta"], ["Agende a sua avaliação", "Marque a sua avaliação"],
  ["Agende o cuidado do seu pet", "Marque o cuidado do seu pet"], ["Agende a sua aula experimental", "Marque a sua aula experimental"], ["Quero agendar", "Quero marcar"],
  ["Três toques e o pedido de horário chega no nosso WhatsApp.", "Três toques e o pedido de marcação chega ao nosso WhatsApp."], ["Escolha e confirmamos pelo WhatsApp.", "Escolha e confirmamos pelo WhatsApp."],
  ["Escolha e mande direto para o nosso WhatsApp.", "Escolha e envie diretamente para o nosso WhatsApp."], ["Fale com a gente em 10 segundos", "Fale connosco em 10 segundos"],
  ["Fale com a gente e agende pelo WhatsApp.", "Fale connosco e marque pelo WhatsApp."], ["Arraste e veja a diferença que um site faz. Ilustração.", "Arraste e veja a diferença que um site faz. Ilustração."],
  ["Quer mudar alguma coisa? Peça um ajuste", "Quer mudar alguma coisa? Peça um ajuste"], ["Não foi. Tente de novo", "Não foi enviado. Tente de novo"],
  ["Este site pode estar no ar ainda esta semana.", "Este site pode estar no ar ainda esta semana."], ["O que você viu aqui já é a base. Com o seu ok, colocamos as fotos e os textos de vocês, ajustamos o que quiser e publicamos com domínio próprio.", "O que viu aqui já é a base. Com o seu ok, colocamos as vossas fotos e textos, ajustamos o que quiser e publicamos com domínio próprio."],
  ["Versão perfeita no celular", "Versão perfeita no telemóvel"], ["Sem compromisso: você só decide depois de ver tudo pronto.", "Sem compromisso: só decide depois de ver tudo pronto."],
  ["Oi! Vi o site da", "Olá! Vi o site da"], ["Exemplo: assim chega no WhatsApp da", "Exemplo: é assim que chega ao WhatsApp da"], ["“Oi! Vi o site e queria saber sobre", "“Olá! Vi o site e queria saber sobre"], ["Perto de você", "Perto de si"], ["<b>Equipe</b>", "<b>Equipa</b>"],
  // Salão de beleza e estética
  ["Beleza e autoestima com hora marcada", "Beleza e autoestima, com marcação"], ["num espaço pensado para você.", "num espaço pensado para si."],
  ["Corte, coloração, escova e tratamentos.", "Corte, coloração, brushing e tratamentos."], ["Manicure, pedicure e alongamento.", "Manicure, pedicure e unhas de gel."],
  ["Horário marcado sem espera", "Marcação sem espera"], ["Combos para noivas, festas e eventos.", "Pacotes para noivas, festas e eventos."],
];
export const paraPortugal = (html) => PORTUGAL.reduce((t, [de, para]) => t.split(de).join(para), html);
