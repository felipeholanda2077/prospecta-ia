import { z } from "zod";
import { config } from "../config.js";
import { gerarJson } from "./cliente.js";

// Linhas editoriais do perfil da FluxDeck: o assunto do post, em rodízio, para o feed não ficar repetitivo.
export const PILARES = {
  erro: "Erros que fazem empresas perderem clientes no digital (site lento, sem WhatsApp, sem aparecer no Google...)",
  dica: "Uma dica prática que o dono de empresa consegue aplicar hoje mesmo",
  mito: "Mito x verdade sobre sites, sistemas, automação e presença digital",
  teste: "Um teste ou checklist rápido (\"seu site passa nesse teste?\") que faz a pessoa se avaliar",
  tendencia: "Uma tendência (IA, automação no WhatsApp, agendamento online...) explicada de um jeito simples",
  bastidores: "Bastidores de como a FluxDeck pensa e entrega um projeto",
  transformacao: "Antes x depois: o que muda para a empresa quando o digital funciona (sem inventar números)",
  portfolio: "Um projeto do portfólio da FluxDeck: o desafio do cliente e o que foi construído (sem inventar resultados)",
  faq: "Uma das perguntas frequentes dos clientes, respondida de forma simples e honesta",
};

// Campanha com data para acabar: fica fora do rodízio, e quem decide quando sai é o agendamento dos posts.
export const PILAR_BLACK_FRIDAY = "black_friday";
const TEXTO_BLACK_FRIDAY = `Promoção de Black Friday da FluxDeck, válida só até 30 de novembro de 2026: o site profissional da empresa, rápido no celular, pronto para aparecer no Google e com o botão do WhatsApp, de R$ 950 por R$ 500, valor único, em até 12x sem juros no cartão. Para quem quer também uma IA atendendo o WhatsApp 24 horas: R$ 497 de implantação e R$ 129,90 por mês.
Este post é sobre essa promoção. Mostre o problema que ela resolve para o público do post (quem procura no Google e não acha a empresa, ou espera resposta no WhatsApp) e diga que o site fica mais barato até 30/11. No vídeo e nas telas, nunca diga nem escreva o valor: nada de "R$", "reais" ou números de preço, em nenhuma fala, título ou texto. Quem quiser saber o valor pergunta no direct ou nos comentários. Os valores aparecem só na legenda do post.
Não invente desconto em porcentagem, vagas limitadas, bônus, contagem regressiva ou resultado de cliente. A única urgência verdadeira é que a promoção vale só até 30 de novembro.
A última tela chama para o direct ou para comentar uma palavra, para saber mais sobre a promoção.`;

// Estrutura do roteiro: o jeito de contar, em rodízio separado do assunto. A mesma linha editorial
// sai diferente a cada vez (uma lista hoje, um "pare de" amanhã, um POV depois).
export const ESTRUTURAS = {
  lista: "LISTA NUMERADA: \"N sinais/erros/coisas que...\". Uma tela por item, do menos ao mais forte; o último item é o mais surpreendente. Telas dos itens com visual \"lista\".",
  pare_de: "PARE DE: abre com uma ordem forte (\"Pare de ...\"), mostra por que isso custa clientes e o que fazer no lugar. Use \"contraste\" para o errado x certo.",
  pov: "POV: abre com \"POV: você é dono de ... e ...\", conta a situação em cenas curtas e vira o jogo no fim com a solução. Cenas com visual \"texto\" e uma \"impacto\" na virada.",
  pergunta: "PERGUNTA QUE INCOMODA: abre com uma pergunta que a pessoa não sabe responder bem, cria tensão e revela a resposta aos poucos. Use \"pergunta\" na capa ou logo depois.",
  mito_verdade: "MITO x VERDADE: cada tela derruba uma crença comum. Visual \"contraste\": titulo = o mito, texto = a verdade.",
  antes_depois: "ANTES x DEPOIS: telas de contraste mostrando a mesma situação sem e com a solução. Visual \"contraste\": titulo = antes, texto = depois.",
  passo_a_passo: "PASSO A PASSO: como resolver um problema em 3 a 5 passos simples e práticos. Telas dos passos com visual \"lista\".",
  segredo: "O QUE NINGUÉM TE CONTA: uma verdade inesperada sobre o assunto, revelada em partes, com uma tela \"impacto\" na revelação.",
  comparacao: "X vs Y: compara duas escolhas (ex.: só Instagram x site próprio, planilha x sistema). Visual \"contraste\" e um veredito honesto no fim.",
  meme_ninguem: "MEME \"NINGUÉM: / EU:\": cada cena é uma piada no formato \"Ninguém: ... / Dono de empresa às 23h: ...\" sobre o dia a dia de quem atende cliente. Cenas com visual \"meme\": titulo = a situação, texto = o desfecho exagerado.",
  meme_expectativa: "MEME EXPECTATIVA x REALIDADE: a expectativa de quem abre um negócio e a realidade que ninguém conta, com humor. Cenas com visual \"meme\" (titulo = expectativa, texto = realidade), e a virada mostra como a tecnologia ajuda.",
  meme_tipos: "MEME TIPOS DE CLIENTE: \"Tipos de cliente no WhatsApp\" (o do \"oi\" sem mais nada, o do áudio de 5 minutos, o do \"tá caro\"...). Uma cena com visual \"meme\" por tipo, sem ofender ninguém; no fim, como não perder nenhum deles.",
  meme_conversa: "MEME CONVERSA: conversas engraçadas e reconhecíveis entre cliente e dono da empresa (\"Tá aberto?\" às 2h da manhã). Cenas com visual \"meme\": titulo = o que o cliente manda, texto = a resposta ou a reação do dono.",
  meme_quando: "MEME QUANDO...: \"Quando o cliente pergunta o preço e some\", \"Quando a agenda fura de novo\": uma situação por cena, com a reação exagerada. Cenas com visual \"meme\".",
  explica_decisao: "EXPLICADOR DE DECISÃO: abre com uma dúvida real do dono do negócio entre duas escolhas (\"Site próprio ou só Instagram?\", \"Atender no WhatsApp ou ter um sistema?\") e responde que depende de 3 ou 4 pontos da operação dele. Cena \"fatores\" anunciando os pontos, uma cena \"fator\" por ponto, \"resumo\" com os pontos marcados e a chamada.",
  explica_porque: "EXPLICADOR DO PORQUÊ: abre com um problema que o dono sente e não entende (\"Por que o cliente pergunta o preço e some?\") e mostra os 3 ou 4 motivos, um por cena \"fator\", depois de uma cena \"fatores\" que anuncia quantos são. Termina com \"resumo\" e a chamada.",
  explica_noite: "EXPLICADOR DO HORÁRIO: abre com o contraste entre o horário em que a empresa fecha e o cliente que continua chamando (\"Sua recepção fecha às 22h. O WhatsApp não.\"), falando o nome do ramo. Cena \"fatores\" com 3 coisas que acontecem enquanto ninguém responde, uma cena \"fator\" por coisa (o que o cliente faz, quanto tempo espera, para onde vai), \"resumo\" e a chamada.",
};

// Estruturas de meme: vídeos descontraídos, que ganham mais chance enquanto o alcance estiver baixo (veja criarPostDeHoje).
export const ESTRUTURAS_MEME = Object.keys(ESTRUTURAS).filter((k) => k.startsWith("meme_"));
// Estruturas de explicador: o estilo de motion graphics que explica com diagramas animados, um ponto por cena,
// como no vídeo de referência que o Felipe mandou (2026-12-12). Ganham a maior parte dos posts (veja criarPostDeHoje).
export const ESTRUTURAS_EXPLICADOR = Object.keys(ESTRUTURAS).filter((k) => k.startsWith("explica_"));

// Para quem o post fala: muda o exemplo, a cena e as fotos, e um post não parece o outro.
export const PUBLICOS = {
  clinica: "clínicas e consultórios (dentista, estética, médico): agenda, faltas, confirmação de consulta",
  restaurante: "restaurantes, lanchonetes e delivery: pedidos, cardápio, horário de pico",
  loja: "lojas de roupas e varejo: vitrine, estoque, venda pelo Instagram",
  beleza: "salões de beleza e barbearias: agenda cheia, encaixe, cliente que some",
  oficina: "oficinas mecânicas e autopeças: orçamento, aviso de carro pronto",
  escritorio: "escritórios de advocacia e contabilidade: prazos, documentos, atendimento",
  imobiliaria: "imobiliárias e corretores: visitas, leads, fotos de imóveis",
  academia: "academias e estúdios: matrícula, frequência, renovação",
  petshop: "pet shops e clínicas veterinárias: banho e tosa, vacina, retorno",
  escola: "escolas e cursos: matrícula, comunicado aos pais, inadimplência",
  construtora: "construtoras e prestadores de serviço: obra, orçamento, cronograma",
  startup: "quem tem uma ideia de app ou sistema e não sabe por onde começar",
};

// O jeito de falar, em rodízio próprio.
export const TONS = {
  provocador: "provocador: contraria o que todo mundo acha, com opinião clara",
  didatico: "didático: ensina como um professor paciente, com um exemplo do dia a dia",
  humor: "bem-humorado: situação engraçada que o dono de empresa reconhece na hora",
  historia: "história curta: começa no meio de uma cena (\"Segunda, 8h. O telefone não para.\") sem inventar cliente real",
  conta: "conta simples: mostra uma conta de cabeça com números hipotéticos, deixando claro que é um exemplo",
  bastidor: "bastidor em primeira pessoa: como eu, Felipe, penso e resolvo isso nos projetos",
  direto: "direto ao ponto: frases curtíssimas, sem rodeio, como um conselho de amigo",
  meme: "meme brasileiro de internet: descontraído, exagero cômico, expressões como \"socorro\", \"real oficial\", \"quem nunca\"; sem palavrão, sem zoar o cliente nem pessoas reais",
};

export const ELEMENTOS_VISUAIS = ["celular", "navegador", "grafico", "calendario", "estrelas", "notificacao", "nenhum"];

export const FORMATOS = {
  reels: "Reels (vídeo vertical curto com texto animado, trilha e narração por voz)",
  carrossel: "Carrossel de imagens (o formato que mais gera salvamentos e compartilhamentos)",
};

// Como cada tela aparece: o desenho e a animação mudam conforme o tipo.
export const VISUAIS = ["capa", "impacto", "lista", "contraste", "pergunta", "texto", "meme", "fatores", "fator", "resumo", "cta"];
// O desenho animado da cena "fator" do explicador. O `dado` aparece dentro dele.
export const DIAGRAMAS = ["balanca", "barras", "mapa", "cliente", "relogio", "funil", "conversa", "contador", "nenhum"];
// O clima da trilha do Reels.
export const TRILHAS = ["energica", "tensa", "inspiradora", "groove"];

const PostSchema = z.object({
  tema: z.string(),
  gancho: z.string(),
  trilha: z.enum(TRILHAS),
  slides: z.array(z.object({
    visual: z.enum(VISUAIS), titulo: z.string(), texto: z.string(), destaque: z.string(), fala: z.string(),
    busca_imagem: z.string(), elemento: z.enum(ELEMENTOS_VISUAIS),
    diagrama: z.enum(DIAGRAMAS).default("nenhum"), dado: z.string().default(""), rotulos: z.array(z.string()).default([]),
  })),
  legenda: z.string(),
  hashtags: z.array(z.string()),
  hashtags_extras: z.array(z.string()),
  audio: z.string(),
});

const POST_JSON_SCHEMA = {
  type: "object",
  properties: {
    tema: { type: "string", description: "o assunto do post em poucas palavras (para não repetir nos próximos dias)" },
    gancho: { type: "string", description: "a frase da capa / primeiro segundo do vídeo: no máximo 8 palavras, que faz parar de rolar o feed" },
    trilha: { type: "string", enum: TRILHAS, description: "clima da trilha do Reels: energica (ritmo, motivação), tensa (erro, alerta, problema), inspiradora (transformação, bastidores), groove (dica leve, leveza)" },
    slides: {
      type: "array",
      description: "de 5 a 7 telas (no Reels, cenas; no explicador, até 8), na ordem. A 1ª é a capa com o gancho; a última é a chamada para a ação",
      items: {
        type: "object",
        properties: {
          visual: { type: "string", enum: VISUAIS, description: "fatores (só no explicador: anuncia quantos pontos vêm; titulo = \"3 pontos\" ou parecido, rotulos = o nome de cada ponto), fator (só no explicador: um ponto explicado com diagrama animado), resumo (só no explicador: os pontos marcados um a um; rotulos = os mesmos nomes da cena fatores), meme (piada visual: titulo = a situação, texto = o desfecho curto e engraçado, destaque = UMA destas reações: neutro, choque, choro, caveira, palhaco, rindo), capa (só a 1ª tela), impacto (frase curta e forte, 2 a 5 palavras, letras gigantes), lista (item numerado), contraste (titulo = errado/antes/mito, texto = certo/depois/verdade, sem escrever \"Antes:\" ou \"Mito:\": o rótulo já aparece no cartão), pergunta, texto (frase + explicação), cta (só a última tela). Misture tipos: no máximo 3 telas seguidas do mesmo tipo" },
          titulo: { type: "string", description: "frase grande da tela, no máximo 9 palavras (impacto: até 5)" },
          texto: { type: "string", description: "complemento curto, no máximo 20 palavras (pode ficar vazio na capa e no impacto)" },
          destaque: { type: "string", description: "uma ou duas palavras do título que aparecem coloridas (copiadas exatamente do título)" },
          fala: { type: "string", description: "o que a voz diz nesta cena do Reels: 1 frase falada, natural, que acompanha o que aparece na tela (sem repetir a tela palavra por palavra). Capa e impacto: até 10 palavras; as outras: de 6 a 18. No carrossel: vazio" },
          busca_imagem: { type: "string", description: "em inglês, de 3 a 6 palavras: a foto real que combina com esta tela, descrevendo uma cena concreta com pessoas ou um lugar do público de hoje (ex.: \"dentist talking to patient clinic\", \"busy restaurant kitchen chef\"). Use em pelo menos 3 telas, sempre cenas diferentes; vazio nas outras. Nada de logos, telas de computador genéricas ou texto na imagem" },
          elemento: { type: "string", enum: ELEMENTOS_VISUAIS, description: "ilustração animada na tela, em telas sem foto: celular (conversa), navegador (site), grafico (crescimento), calendario (agenda), estrelas (avaliação), notificacao (avisos). Varie; \"nenhum\" se a tela tem busca_imagem" },
          diagrama: { type: "string", enum: DIAGRAMAS, description: "só na cena \"fator\" (nas outras: nenhum). O desenho animado que explica o ponto: balanca (duas opções na balança, pesa para um lado; rotulos = os 2 lados), barras (horários ou dias, com o pico em destaque; rotulos = [o rótulo do pico]), mapa (distância, região, raio de atendimento; rotulos = [o lugar de partida, o destino]), cliente (o cartão de um cliente fiel com o histórico; rotulos = 2 ou 3 etiquetas, ex.: Contato, Recompra), relogio (tempo de espera ou de resposta), funil (de muitos contatos para poucos clientes; rotulos = 3 etapas), conversa (mensagens do cliente chegando; rotulos = 2 ou 3 mensagens curtas que o cliente manda), contador (um número que sobe; rotulos = [o que ele conta]). Varie: nunca o mesmo diagrama duas vezes no vídeo" },
          dado: { type: "string", description: "só nas cenas \"fator\" (nas outras: vazio): o número do exemplo que aparece grande no diagrama, até 3 palavras (\"20 min\", \"2 horas\", \"8 por dia\", \"3 de 10\"). Exemplo hipotético de tempo ou quantidade, nunca dinheiro nem preço" },
          rotulos: { type: "array", items: { type: "string" }, description: "palavras curtas (1 a 3 cada) usadas pelo desenho: na cena fatores e no resumo, o nome de cada ponto, na ordem; na cena fator, as do diagrama; na capa do explicador, 2 ou 3 notificações curtas que chegam no celular (\"Tem horário hoje?\", \"Qual o valor?\"). Vazio nas outras cenas" },
        },
        required: ["visual", "titulo", "texto", "destaque", "fala", "busca_imagem", "elemento", "diagrama", "dado", "rotulos"],
        additionalProperties: false,
      },
    },
    legenda: { type: "string", description: "legenda do Instagram, sem as hashtags: gancho forte na 1ª linha (aparece antes do \"mais\"), parágrafos de 1 a 2 linhas, no máximo 3 emojis, e termina com UMA chamada clara" },
    hashtags: { type: "array", description: "as 5 hashtags mais fortes para este post, sem o #", items: { type: "string" } },
    hashtags_extras: { type: "array", description: "mais 10 hashtags relevantes para trocar quando quiser, sem o #", items: { type: "string" } },
    audio: { type: "string", description: "no Reels: estilo de áudio em alta no Instagram que combina, para quem quiser trocar a trilha na mão. No carrossel: vazio" },
  },
  required: ["tema", "gancho", "trilha", "slides", "legenda", "hashtags", "hashtags_extras", "audio"],
  additionalProperties: false,
};

function montarSistema(campanha, base) {
  const { empresa } = campanha;
  return `Você é o social media e roteirista da ${empresa.nome}${empresa.responsavel ? `, empresa de ${empresa.responsavel}` : ""}.
Seus posts param o dedo de quem rola o feed: são diretos, provocam, ensinam algo de verdade e fazem a pessoa salvar,
mandar para alguém e chamar no direct.

Tudo o que você sabe sobre a ${empresa.nome} está na base abaixo, tirada do site dela. Os posts têm que ser sobre esses
serviços, diferenciais, projetos do portfólio, missão e forma de trabalhar. Fatos, números e nomes de clientes: use só os
que estão na base, exatamente como estão.
<base_do_site>
${base}
</base_do_site>

Público: donos de pequenas e médias empresas e empreendedores no Brasil, ocupados, que não entendem de tecnologia.

O gancho (capa e primeiro segundo) decide tudo. Use uma destas armas, variando de um post para o outro:
- dor que a pessoa sente e não sabe nomear ("Seu cliente desiste antes de te chamar");
- contraste ou contradição ("Ter Instagram não é ter presença digital");
- ordem direta ("Pare de responder cliente na mão");
- pergunta que incomoda ("Quanto cliente você perdeu hoje sem saber?");
- número concreto de itens ("3 sinais de que seu site espanta clientes");
- revelação ("O que ninguém te conta sobre site barato").
Proibido gancho morno ("Dicas para sua empresa", "Você sabia?", "Confira").

Roteiro:
- Cada tela traz UMA ideia, com palavras do dia a dia, verbos fortes e frases curtas. Corte o que não for essencial.
- Crie tensão e curiosidade: a pessoa tem que querer ver a próxima tela. Guarde a melhor parte para o fim.
- Fale com "você", com exemplos concretos do dia a dia de uma empresa (WhatsApp lotado, cliente pedindo preço, agenda furada).
- O conteúdo tem valor mesmo para quem nunca contratar a ${empresa.nome}.
- A última tela (visual "cta") convida para agir, variando entre: comentar uma palavra para receber algo no direct
  ("Comenta SITE que eu te mando..."), salvar para não esquecer, mandar para um amigo empresário, chamar no direct.
  Sem cara de anúncio forçado.
- Nunca invente clientes, depoimentos, resultados, estatísticas ou números de pesquisa que não estejam na base. Não cite preços.
- Não use telefone, site ou e-mail no post: a chamada é sempre para o direct, os comentários ou o link na bio.
- Sem emojis nas telas (a legenda pode ter poucos).
- Memes: só com texto e situações do dia a dia de quem tem empresa. Nunca use imagem, nome ou bordão de pessoa real ou famosa, nem meme de marca.

Reels: as falas são a narração da voz. Juntas, contam a história em 20 a 35 segundos, com energia de criador de conteúdo,
frases faladas naturais (não leia a tela) e a primeira fala tão forte quanto o gancho. A narração vira legenda
palavra por palavra na tela: frases curtas e fáceis de ler.

Harmonia e ritmo do Reels (é isto que faz o vídeo parecer profissional e prender até o fim):
- Arco claro: gancho (1ª cena) → tensão ou problema → virada → solução ou revelação → chamada. Cada cena empurra para a próxima.
- Ritmo que respira: alterne cenas rápidas (impacto, capa, meme: fala curta) com cenas que explicam (texto, lista, contraste:
  fala média). Nunca duas falas longas seguidas. A cena logo depois da capa é rápida, para segurar quem chegou.
- Hierarquia do texto: o título é a ideia em poucas palavras fortes (o ideal são 3 a 6), o texto só completa o que o
  título não disse e nunca o repete. O destaque é a palavra que carrega a emoção ou a virada (dor, dinheiro, tempo,
  cliente), não um artigo ou palavra fraca. Uma ideia por cena; se precisa de duas linhas para entender, corte.
- Fala e tela andam juntas: a fala diz a mesma ideia da tela, com outras palavras e na mesma ordem, para o olho e o
  ouvido chegarem juntos. A fala da capa repete a força do gancho; a da chamada é calorosa e direta.
- Variedade visual dentro do vídeo: use pelo menos 3 tipos de visual diferentes e nunca 3 cenas seguidas do mesmo tipo.
  Varie também os elementos animados (não repita o mesmo elemento em cenas seguidas).
- A trilha combina com o clima do roteiro: alerta e erro pedem "tensa", virada e conquista pedem "inspiradora" ou "energica",
  dica leve e meme pedem "groove".

Explicador (estruturas que começam com "EXPLICADOR"): é o estilo que mais prende hoje, com cara de vídeo de
motion design que ensina. Siga este molde:
- Capa: uma dúvida ou um contraste em até 9 palavras, que cita o ramo do público (\"Sua recepção fecha às 22h. O WhatsApp não.\",
  \"Agenda no caderno ou sistema?\"). O destaque são as 1 ou 2 palavras da escolha ou da dor. rotulos = 2 ou 3 notificações
  curtas que o cliente manda (aparecem chegando num celular). A fala da capa é a pergunta, dita como conversa.
- 2ª cena \"fatores\": \"Depende de 3 pontos\" (ou 4), com os nomes curtos dos pontos em rotulos (uma palavra cada, se der:
  Volume, Horário, Distância, Cliente). Fala rápida, até 12 palavras.
- Uma cena \"fator\" por ponto, na mesma ordem: titulo = o nome do ponto (1 ou 2 palavras), texto = a pergunta que ele
  responde (\"quantos pedidos por dia\"), diagrama diferente em cada uma, dado = o número do exemplo. A fala explica o ponto
  com um exemplo concreto do ramo, de 12 a 24 palavras, e diz o que fazer com esse número.
- \"resumo\": titulo = \"Os seus 3 pontos\" (ou parecido), texto = \"antes de decidir\" (ou parecido), rotulos = os mesmos pontos.
  Fala curta que manda a pessoa fazer a conta dela.
- Chamada: salvar para fazer a conta depois e seguir o perfil para mais (\"Salva e me segue\"), ou comentar uma palavra.
- Com o Felipe na tela, são no máximo 6 cenas: use 3 pontos e pule o resumo.
- Total de 30 a 45 segundos de fala. Os números são exemplos hipotéticos, ditos como exemplo; nunca estatística inventada.

Hashtags: as de mais alcance no Brasil para o tema, misturando 2 bem amplas (ex.: empreendedorismo, marketingdigital),
2 do nicho do assunto e a da marca (${empresa.nome.toLowerCase().replace(/\W/g, "")}). Sem acentos, sem espaços, sem o #.`;
}

const LinkedinSchema = z.object({
  texto: z.string(),
  titulo_documento: z.string(),
  hashtags: z.array(z.string()),
  cta_titulo: z.string(),
  cta_texto: z.string(),
  cta_destaque: z.string(),
  cta_fala: z.string(),
});

const LINKEDIN_JSON_SCHEMA = {
  type: "object",
  properties: {
    texto: { type: "string", description: "o texto do post no LinkedIn, de 700 a 1.500 caracteres, sem as hashtags e sem link. As 2 primeiras linhas (até 200 caracteres) aparecem antes do \"ver mais\" e têm que fazer o gestor querer abrir. Parágrafos de 1 a 3 linhas com linha em branco entre eles" },
    titulo_documento: { type: "string", description: "título curto do vídeo ou do documento, até 60 caracteres, sem nome de arquivo" },
    hashtags: { type: "array", description: "de 3 a 5 hashtags profissionais do assunto, em português, sem o # (inclua a da marca)", items: { type: "string" } },
    cta_titulo: { type: "string", description: "a frase grande da última tela, no máximo 9 palavras. Convida para comentar a opinião ou a experiência da pessoa, marcar um colega ou falar com a empresa" },
    cta_texto: { type: "string", description: "complemento curto da última tela, no máximo 20 palavras" },
    cta_destaque: { type: "string", description: "uma ou duas palavras copiadas exatamente de cta_titulo, que aparecem coloridas" },
    cta_fala: { type: "string", description: "no vídeo: a frase que a voz diz na última tela, de 6 a 18 palavras. No carrossel: vazio" },
  },
  required: ["texto", "titulo_documento", "hashtags", "cta_titulo", "cta_texto", "cta_destaque", "cta_fala"],
  additionalProperties: false,
};

/**
 * Adapta um post do Instagram para a página da empresa no LinkedIn: o mesmo assunto e o mesmo
 * conteúdo, falando com quem decide. Retorna o texto, as hashtags e a chamada da última tela.
 */
export async function escreverParaLinkedin({ campanha, base, formato, tema, gancho, legenda, telas = [], publico = null }) {
  const { empresa } = campanha;
  const system = `Você cuida da página da ${empresa.nome} no LinkedIn. Sua tarefa é adaptar um post que já saiu no Instagram: o assunto e as ideias são os mesmos, mas quem lê é outro.

Quem está no LinkedIn: donos, sócios, diretores e gestores de pequenas e médias empresas no Brasil. Leem no intervalo entre reuniões e pensam em custo, receita perdida, tempo da equipe, processo e risco. Decidem ou influenciam a compra.

Como escrever:
- A voz é a da empresa, profissional e direta, sem ser engessada: nada de gíria de criador de conteúdo, nem "galera" ou "bora".
- Traga o raciocínio de negócio por trás do post: o que isso custa, o que muda na operação, como decidir. Um exemplo concreto vale mais que um adjetivo.
- No máximo 2 emojis, ou nenhum. Sem listas com símbolos decorativos e sem negrito (o LinkedIn não tem).
- Termine com uma pergunta que um gestor queira responder.
- Nada do que só existe no Instagram: "link na bio", "direct", "salva esse post", "arrasta para o lado", "comenta tal palavra que eu te mando". O sistema acrescenta sozinho o link de contato, então não escreva link, site, telefone nem e-mail.
- Nunca invente clientes, depoimentos, resultados, estatísticas ou números de pesquisa. Números hipotéticos, só deixando claro que são um exemplo. Não cite preços.

Tudo o que você sabe sobre a ${empresa.nome}:
<base_do_site>
${base}
</base_do_site>`;
  const pedido = `Formato: ${formato === "reels" ? "vídeo vertical curto (o texto acompanha o vídeo)" : "carrossel em documento, de passar as páginas (o texto convida a passar)"}
Assunto: ${tema}
${publico ? `Tipo de negócio de que o post fala: ${PUBLICOS[publico] ?? publico}\n` : ""}Gancho no Instagram: ${gancho}
Telas do post:
${telas.map((t, i) => `${i + 1}. ${t.titulo}${t.texto ? ` | ${t.texto}` : ""}`).join("\n")}

Legenda no Instagram:
${legenda}

Adapte para o LinkedIn.`;
  const r = await escreverComReserva({ system, pedido, jsonSchema: LINKEDIN_JSON_SCHEMA, zodSchema: LinkedinSchema });
  const hashtags = [...new Set(r.hashtags.map((t) => String(t).replace(/^#+/, "").replace(/[^\p{L}\p{N}]/gu, "")).filter(Boolean))].slice(0, 5);
  return {
    texto: r.texto.trim(), hashtags, tituloDocumento: r.titulo_documento.slice(0, 100),
    cta: { titulo: r.cta_titulo, texto: r.cta_texto, destaque: r.cta_destaque, fala: formato === "reels" ? r.cta_fala : "" },
  };
}

const COM_VALOR = /R\$\s*\d|\b\d+[\d.,]*\s*(reais|mil\b)|\b\d{1,3}\.\d{3}\b/i;
export const temValor = (texto) => COM_VALOR.test(String(texto ?? ""));

/** O vídeo e as telas não falam em valor: ele fica só na legenda. Retorna o que ainda citar. */
// ---------- Padrão de qualidade do Reels: conferido antes de virar vídeo ----------
const palavras = (t) => String(t ?? "").trim().split(/\s+/).filter(Boolean).length;
const LIMITE_FALA = { capa: 14, impacto: 12, meme: 16, fatores: 14, cta: 22 };

/**
 * O que o roteiro do Reels tem fora do padrão (lista de frases para a IA corrigir; vazia = está bom).
 * Mede o que estraga o vídeo: fala que não cabe na cena, tela com texto demais (estoura o layout),
 * vídeo curto ou longo demais, ritmo repetido e o molde do explicador quebrado.
 */
export function problemasDoRoteiro(escrito, { formato = "reels", estrutura = "", comFelipe = false } = {}) {
  const cenas = escrito?.slides ?? [];
  if (formato !== "reels" || !cenas.length) return [];
  const p = [];
  const n = (i) => `cena ${i + 1} (${cenas[i].visual})`;
  cenas.forEach((c, i) => {
    if (!String(c.fala ?? "").trim()) p.push(`${n(i)} está sem fala: toda cena do Reels tem narração`);
    else if (palavras(c.fala) > (LIMITE_FALA[c.visual] ?? 26)) p.push(`${n(i)}: fala com ${palavras(c.fala)} palavras, corte para até ${LIMITE_FALA[c.visual] ?? 26}`);
    const maxTitulo = c.visual === "capa" ? 10 : c.visual === "fator" ? 3 : 8;
    if (palavras(c.titulo) > maxTitulo) p.push(`${n(i)}: título com ${palavras(c.titulo)} palavras, use até ${maxTitulo}`);
    if (palavras(c.texto) > 14) p.push(`${n(i)}: texto da tela com ${palavras(c.texto)} palavras, use até 14`);
    if (i >= 2 && c.visual === cenas[i - 1].visual && c.visual === cenas[i - 2].visual && c.visual !== "fator") p.push(`cenas ${i - 1} a ${i + 1}: três "${c.visual}" seguidas, varie o visual`);
  });
  const total = cenas.reduce((t, c) => t + palavras(c.fala), 0);
  // ~2,6 palavras por segundo: de 18 a 50 segundos de fala.
  if (total < 45) p.push(`a narração inteira tem ${total} palavras: o vídeo fica curto demais, escreva de 70 a 120`);
  if (total > 130) p.push(`a narração inteira tem ${total} palavras: o vídeo fica longo demais, corte para 70 a 120`);
  if (cenas[0].visual !== "capa" && cenas[0].visual !== "impacto" && cenas[0].visual !== "meme") p.push("a primeira cena tem que ser o gancho (capa)");
  if (cenas.at(-1).visual !== "cta") p.push("a última cena tem que ser a chamada (cta)");
  if (comFelipe && cenas.length > 6) p.push(`com o Felipe na tela são no máximo 6 cenas, e saíram ${cenas.length}`);
  if (/^explica_/.test(estrutura)) {
    const fatores = cenas.find((c) => c.visual === "fatores");
    const pontos = cenas.filter((c) => c.visual === "fator");
    if (!fatores || pontos.length < 2) p.push('explicador sem o molde: falta a cena "fatores" e uma cena "fator" por ponto');
    else if ((fatores.rotulos ?? []).length !== pontos.length) p.push(`a cena "fatores" anuncia ${(fatores.rotulos ?? []).length} pontos, mas há ${pontos.length} cenas "fator": têm que ser iguais e na mesma ordem`);
    const diagramas = pontos.map((c) => c.diagrama).filter(Boolean);
    if (new Set(diagramas).size < diagramas.length) p.push("cada cena \"fator\" usa um diagrama diferente");
  }
  return p;
}

export const valoresNasTelas = (post) => [post?.gancho, ...(post?.slides ?? []).flatMap((s) => [s.titulo, s.texto, s.destaque, s.fala, s.dado, ...(s.rotulos ?? [])])].filter(temValor);

/** Última barreira, se a IA insistir: tira a frase da fala e troca o que está escrito na tela. */
export function tirarValoresDasTelas(post) {
  const semFrase = (texto) => (String(texto ?? "").match(/[^.!?]+[.!?]*\s*/g) ?? []).filter((f) => !temValor(f)).join("").trim();
  const seguro = (texto, troca = "") => (temValor(texto) ? troca : texto);
  return {
    ...post,
    gancho: seguro(post.gancho, "Black Friday na FluxDeck"),
    slides: (post.slides ?? []).map((s) => ({ ...s, titulo: seguro(s.titulo, "Condição especial de Black Friday"), texto: seguro(s.texto), destaque: seguro(s.destaque), fala: temValor(s.fala) ? semFrase(s.fala) : s.fala, ...(s.dado != null ? { dado: seguro(s.dado) } : {}), ...(s.rotulos ? { rotulos: s.rotulos.filter((r) => !temValor(r)) } : {}) })),
  };
}

/** Na tela de lista, o desenho já mostra o número grande: "3. Reunião marcada" repetiria. */
export const tituloSemNumero = (titulo) => String(titulo).replace(/^\s*\d+\s*[.)º:-]\s*/, "");

/**
 * Escreve o post: tema, gancho, telas (do carrossel ou cenas do Reels, com a fala de cada uma),
 * clima da trilha, legenda e hashtags. `recentes` são os posts dos últimos dias, para não repetir.
 */
// Nos Reels sem o Felipe, quem narra é uma locutora (voz feminina de IA): só motion graphics e a voz dela.
const NARRADORA = "Neste Reels o Felipe NÃO aparece: o vídeo é só motion graphics com a narração de uma locutora (voz feminina). As falas são dela, falando com o dono de empresa em nome da empresa; nada de \"eu, Felipe\" nem de primeira pessoa do Felipe. Se ela falar de si, use o feminino. Aproveite que não há rosto na tela: o visual conta a história, com cenas variadas e ritmo rápido.\n";

// O roteiro sai do modelo mais capaz. Se ele falhar ou passar do tempo, o modelo de reserva escreve no
// lugar: a Vercel corta a função em 5 minutos e o horário do post não pode ficar vazio.
export async function escreverComReserva(opcoes, { gerar = gerarJson, conf = config.conteudo } = {}) {
  try {
    return await gerar({ ...opcoes, modelo: conf.model, effort: conf.effort, maxTokens: 20000, limiteMs: 150_000, tentativas: 0 });
  } catch (e) {
    if (!conf.reserva || conf.reserva === conf.model) throw e;
    console.log(new Date().toISOString(), `⚠️  Conteúdo: ${conf.model} falhou (${e.message}); o post é escrito pelo ${conf.reserva}.`);
    return gerar({ ...opcoes, modelo: conf.reserva, effort: "medium", limiteMs: 90_000, tentativas: 1 });
  }
}

export async function gerarPost({ campanha, formato, pilar, estrutura = "lista", base, recentes = [], aprendizados = null, publico = null, tom = null, comFelipe = false, aviso = "" }) {
  const usados = recentes.map((r) => (typeof r === "string" ? { tema: r } : r));
  const primeiras = [...new Set(usados.slice(0, 12).map((p) => String(p.gancho ?? "").split(/\s+/)[0]).filter(Boolean))];
  // O que os insights do perfil mostraram: o que repetir e o que evitar.
  const doPerfil = aprendizados ? `O que os números do Instagram do perfil mostram (siga isto):
${aprendizados.fazer_mais.map((x) => `- Faça mais: ${x}`).join("\n")}
${aprendizados.evitar.map((x) => `- Evite: ${x}`).join("\n")}
${aprendizados.ganchosQueFuncionaram?.length ? `Ganchos dos posts que mais deram certo (inspire-se no jeito, sem copiar): ${aprendizados.ganchosQueFuncionaram.map((g) => `"${g}"`).join("; ")}\n` : ""}` : "";
  const pedido = `${doPerfil}Formato: ${FORMATOS[formato]}
Assunto de hoje (linha editorial): ${pilar === PILAR_BLACK_FRIDAY ? TEXTO_BLACK_FRIDAY : PILARES[pilar]}
Estrutura do roteiro: ${ESTRUTURAS[estrutura] ?? ESTRUTURAS.lista}
${publico ? `Público deste post: ${PUBLICOS[publico] ?? publico}. Os exemplos, as cenas e as fotos são desse tipo de negócio.\n` : ""}${tom ? `Tom deste post: ${TONS[tom] ?? tom}.\n` : ""}${formato !== "reels" ? "" : comFelipe ? "Neste Reels o Felipe aparece na tela como apresentador: as falas são dele, em primeira pessoa, como quem conversa com a câmera. Use no máximo 6 cenas, contando a capa e a chamada, porque ele fala em todas.\n" : NARRADORA}${usados.length ? `Posts dos últimos dias. Este post tem que parecer de outro assunto e de outro jeito: não repita o tema, o jeito do gancho, a chamada final nem as mesmas frases:\n${usados.map((p) => `- ${p.tema}${p.gancho ? ` | gancho: "${p.gancho}"` : ""}`).join("\n")}\n` : ""}${primeiras.length ? `O gancho não pode começar com: ${primeiras.join(", ")}.\n` : ""}${aviso ? `Atenção: ${aviso}\n` : ""}
Crie o post.`;
  const r = await escreverComReserva({ system: montarSistema(campanha, base), pedido, jsonSchema: POST_JSON_SCHEMA, zodSchema: PostSchema });
  const tag = (t) => String(t).replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "").toLowerCase();
  const unicas = (lista) => [...new Set(lista.map(tag).filter(Boolean))];
  const hashtags = unicas(r.hashtags).slice(0, 5);
  // Com o Felipe, são no máximo 6 cenas, as que ele consegue falar. Se vier mais, a chamada final fica.
  const cenas = comFelipe && r.slides.length > 6 ? [...r.slides.slice(0, 5), r.slides.at(-1)] : r.slides.slice(0, 8);
  const slides = cenas.map((s, i, todas) => ({
    ...s,
    titulo: s.visual === "lista" ? tituloSemNumero(s.titulo) : s.titulo,
    // A capa e a chamada ficam sempre no começo e no fim, mesmo se a IA trocar.
    visual: i === 0 ? "capa" : i === todas.length - 1 ? "cta" : ["capa", "cta"].includes(s.visual) ? "texto" : s.visual,
    fala: formato === "reels" ? s.fala : "",
    elemento: s.elemento === "nenhum" || s.busca_imagem ? null : s.elemento,
    diagrama: s.visual === "fator" && s.diagrama && s.diagrama !== "nenhum" ? s.diagrama : null,
    dado: String(s.dado ?? "").trim(),
    rotulos: (s.rotulos ?? []).map((r) => String(r).trim()).filter(Boolean).slice(0, 5),
  }));
  return {
    ...r,
    estrutura,
    slides,
    hashtags,
    hashtags_extras: unicas(r.hashtags_extras).filter((t) => !hashtags.includes(t)).slice(0, 12),
    audio: formato === "reels" ? r.audio : "",
    // O texto narrado inteiro, para o painel mostrar (a voz é gerada cena por cena).
    narracao: formato === "reels" ? slides.map((s) => s.fala).filter(Boolean).join(" ") : "",
  };
}
