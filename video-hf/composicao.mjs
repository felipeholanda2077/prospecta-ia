// A composição HyperFrames do Reels: um HTML com uma linha do tempo GSAP só, gravado quadro a quadro no GitHub Actions.
// Tudo é função do tempo (sem relógio, sem aleatório): o mesmo roteiro sempre dá o mesmo vídeo.
//
// O que faz diferença em relação ao vídeo antigo (desenhado em canvas, cena por cena):
// - os objetos atravessam as cenas: o cartão do ponto vira o painel, os outros viram as abas do alto,
//   o painel volta para a aba marcada, as abas descem e viram a lista do resumo;
// - profundidade de verdade (perspectiva 3D) e desfoque de movimento nas trocas;
// - fundo que nunca para (luzes que andam devagar), legenda palavra por palavra.

export const W = 1080;
export const H = 1920;
export const ASSINATURA = 1.3;

// Fundo branco em todos os vídeos (pedido do Felipe em 2026-12-12). Ciano e violeta da FluxDeck como destaque;
// o ciano puro some no branco como texto, então o texto em destaque usa o tom mais fundo (cianoTexto).
const COR = { fundo: "#f6f8fc", tinta: "#0b1120", ciano: "#00d4ff", cianoTexto: "#0096c7", violeta: "#b44df5", texto: "#0b1120", apagado: "#5a6680", painel: "#ffffff", borda: "rgba(11,17,32,.08)", linha: "#e4e9f2", erro: "#e5484d" };
const PAINEL = { x: 70, y: 235, w: 940, h: 1000 };
const T = 0.35; // meia troca: a transição começa T antes da fronteira e termina T depois

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const f = (n) => Number(n.toFixed(3));
const normal = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** As palavras do título, com as do destaque em ciano. */
function palavrasDoTitulo(titulo, destaque, id) {
  const alvo = new Set(String(destaque ?? "").split(/\s+/).filter(Boolean).map((p) => normal(p).replace(/[^\w]/g, "")));
  return String(titulo ?? "").split(/\s+/).filter(Boolean).map((p, i) => {
    const cor = alvo.has(normal(p).replace(/[^\w]/g, "")) ? ` style="color:${COR.cianoTexto}"` : "";
    return `<span class="w" id="${id}w${i}"${cor}>${esc(p)}</span>`;
  });
}

/** Tamanho do título para caber na largura: menos palavras, letra maior. */
function tamanhoDoTitulo(titulo, largura, maior = 112, menor = 58) {
  const letras = String(titulo ?? "").length;
  const linhas = letras < 18 ? 1 : letras < 34 ? 2 : 3;
  const porLinha = letras / linhas;
  return Math.round(Math.max(menor, Math.min(maior, (largura / Math.max(porLinha, 6)) * 1.75)));
}

/** Pedaços de até 3 palavras para a legenda, cortando na pontuação. */
export function pedacosDaFala(fala) {
  const palavras = String(fala ?? "").split(/\s+/).filter(Boolean);
  const pedacos = [];
  let atual = [];
  for (const p of palavras) {
    if (atual.length >= 3 || (atual.length && [...atual, p].join(" ").length > 22)) {
      pedacos.push(atual);
      atual = [];
    }
    atual.push(p);
    if (/[.!?,:;]$/.test(p)) {
      pedacos.push(atual);
      atual = [];
    }
  }
  if (atual.length) pedacos.push(atual);
  return pedacos;
}

/** Quando cada palavra é dita: o tempo da fala dividido pelo tamanho das palavras. */
export function temposDasPalavras(fala, inicio, duracao) {
  const palavras = String(fala ?? "").split(/\s+/).filter(Boolean);
  const pesos = palavras.map((p) => p.length + 2 + (/[.!?,]$/.test(p) ? 3 : 0));
  const total = pesos.reduce((a, b) => a + b, 0) || 1;
  let t = inicio;
  return palavras.map((p, i) => {
    const d = (duracao * pesos[i]) / total;
    const r = { palavra: p, inicio: t, fim: t + d };
    t += d;
    return r;
  });
}

const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
/** O dia da semana do post e uma hora coerente com o roteiro (a hora citada, ou um pouco antes do horário do post). */
export function relogioDoCelular(post, slide) {
  const texto = `${slide.titulo ?? ""} ${slide.fala ?? ""} ${slide.dado ?? ""}`;
  const m = texto.match(/\b([01]?\d|2[0-3])\s*(?:h|:)\s*([0-5]\d)?/i);
  const hora = m ? `${m[1].padStart(2, "0")}:${m[2] ?? "07"}` : `${String(Math.max(0, (post.horario ?? 12) - 1)).padStart(2, "0")}:${String(40 + (Number(post.id) % 19)).padStart(2, "0")}`;
  const d = post.dia ? new Date(`${post.dia}T12:00:00Z`) : new Date(0);
  return { hora, dia: DIAS[d.getUTCDay()] };
}

const ICONES = {
  balanca: '<path d="M12 3v18M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z"/>',
  barras: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  mapa: '<circle cx="12" cy="10" r="3"/><path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/>',
  cliente: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 15-5 16 0"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  funil: '<path d="M3 4h18l-7 8v7l-4 2v-9z"/>',
  conversa: '<path d="M4 5h16v11H9l-5 4z"/>',
  contador: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  nenhum: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4M12 16h.01"/>',
};
const icone = (nome, tamanho = 40, cor = COR.cianoTexto) => `<svg width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" fill="none" stroke="${cor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONES[nome] ?? ICONES.nenhum}</svg>`;
const CHECK = '<path d="M5 12.5 10 17 19 7"/>';

const REACOES = { neutro: "😐", choque: "😱", choro: "😭", caveira: "💀", palhaco: "🤡", rindo: "😂" };

/** O número do dado ("8 de 10" → 8), para o contador subir até ele. */
const numeroDo = (dado) => Number(String(dado ?? "").match(/\d+/)?.[0] ?? 0);

/**
 * Monta o HTML. `post` é o post do sistema; `duracoes` e `falas` vêm do pacote (a mesma conta do vídeo antigo);
 * `audio` é o caminho da faixa já mixada (voz + trilha); `clipes` são os vídeos do avatar, por cena.
 */
export function montarComposicao({ post, duracoes, falas = [], audio = null, clipes = [], empresa = "FluxDeck", arroba = "@fluxdeck_", logo = null }) {
  // A logo de verdade (public/fluxdeck-logo.jpg) aparece o vídeo todo no canto e no fim; sem ela, a inicial.
  const simbolo = logo ? `<img src="${esc(logo)}" alt="">` : `<span>${esc(empresa[0] ?? "F")}</span>`;
  const slides = post.conteudo.slides ?? [];
  const inicios = duracoes.map((_, i) => duracoes.slice(0, i).reduce((a, b) => a + b, 0));
  const fimDasCenas = duracoes.reduce((a, b) => a + b, 0);
  const total = f(fimDasCenas + ASSINATURA);
  const html = [];
  const js = [];
  const at = (n) => f(Math.max(0, n));
  const tw = (alvo, de, para, t) => js.push(`tl.fromTo(${JSON.stringify(alvo)},${JSON.stringify(de)},${JSON.stringify(para)},${at(t)});`);
  const to = (alvo, para, t) => js.push(`tl.to(${JSON.stringify(alvo)},${JSON.stringify(para)},${at(t)});`);
  const set = (alvo, v, t) => js.push(`tl.set(${JSON.stringify(alvo)},${JSON.stringify(v)},${at(t)});`);

  // Palavras do título entrando com desfoque, uma a uma; saindo para cima.
  const entrarPalavras = (sel, n, t, passo = 0.07) => {
    for (let i = 0; i < n; i++) tw(`${sel}w${i}`, { opacity: 0, filter: "blur(10px)", y: 18 }, { opacity: 1, filter: "blur(0px)", y: 0, duration: 0.32, ease: "expo.out" }, t + i * passo);
  };
  const sairPalavras = (sel, n, t) => {
    for (let i = 0; i < n; i++) to(`${sel}w${i}`, { opacity: 0, filter: "blur(8px)", y: -30, duration: 0.2, ease: "power3.in" }, t + i * 0.025);
  };

  const explicador = String(post.conteudo.estrutura ?? "").startsWith("explica_") || slides.some((s) => s.visual === "fator");
  const idxFatores = slides.findIndex((s) => s.visual === "fatores");
  const idxFator = slides.map((s, i) => (s.visual === "fator" ? i : -1)).filter((i) => i >= 0);
  const nomesDosPontos = (idxFatores >= 0 ? slides[idxFatores].rotulos : []).filter(Boolean).slice(0, 5);
  while (nomesDosPontos.length < idxFator.length) nomesDosPontos.push(slides[idxFator[nomesDosPontos.length]].titulo);
  const nPontos = Math.max(nomesDosPontos.length, idxFator.length);

  // ---------- Geometria que atravessa as cenas ----------
  const cartaoW = nPontos >= 5 ? 168 : nPontos === 4 ? 205 : 250;
  const cartaoH = Math.round(cartaoW * 1.3);
  const vao = 22;
  const larguraCartoes = nPontos * cartaoW + (nPontos - 1) * vao;
  const cartoes = Array.from({ length: nPontos }, (_, k) => ({ x: (W - larguraCartoes) / 2 + k * (cartaoW + vao), y: 860, w: cartaoW, h: cartaoH, giro: (k - (nPontos - 1) / 2) * 4 }));
  const larguraAba = (nome) => Math.round(96 + Math.min(String(nome).length, 14) * 20);
  const abasW = nomesDosPontos.map((n, k) => larguraAba(n, k));
  const totalAbas = abasW.reduce((a, b) => a + b, 0) + (abasW.length - 1) * 24;
  const escalaAbas = Math.min(1, 960 / Math.max(totalAbas, 1));
  let xa = (W - totalAbas * escalaAbas) / 2;
  const abas = abasW.map((w) => {
    const a = { x: xa, y: 120, w: w * escalaAbas, h: 70 * escalaAbas };
    xa += (w + 24) * escalaAbas;
    return a;
  });
  // O painel, em forma de transformação, partindo do retângulo de um cartão ou de uma aba.
  const doRetangulo = (r) => ({ x: f(r.x + r.w / 2 - (PAINEL.x + PAINEL.w / 2)), y: f(r.y + r.h / 2 - (PAINEL.y + PAINEL.h / 2)), scaleX: f(r.w / PAINEL.w), scaleY: f(r.h / PAINEL.h) });

  // ---------- Fundo vivo ----------
  html.push(`<div id="fundo"><div id="luz1"></div><div id="luz2"></div><div id="grade"></div><div id="inundar"></div></div>`);
  tw("#luz1", { x: -120, y: -80, scale: 1 }, { x: 160, y: 260, scale: 1.25, duration: total, ease: "none" }, 0);
  tw("#luz2", { x: 120, y: 120, scale: 1.15 }, { x: -200, y: -240, scale: 0.9, duration: total, ease: "none" }, 0);
  tw("#grade", { y: 0 }, { y: -60, duration: total, ease: "none" }, 0);
  html.push(`<div id="marca"><i class="ico${logo ? " img" : ""}">${simbolo}</i><b>${esc(empresa)}</b></div>`);

  // ---------- Abas do alto (explicador) ----------
  if (explicador && nPontos) {
    html.push(`<div id="abas">${nomesDosPontos.map((n, k) => `<div class="aba" id="aba${k}" style="left:${f(abas[k].x)}px;top:${abas[k].y}px;width:${f(abas[k].w)}px;height:${f(abas[k].h)}px;font-size:${f(28 * escalaAbas)}px"><i id="abaN${k}">${k + 1}</i><i class="ok" id="abaOk${k}"><svg width="${f(26 * escalaAbas)}" height="${f(26 * escalaAbas)}" viewBox="0 0 24 24" fill="none" stroke="${COR.tinta}" stroke-width="3.2" stroke-linecap="round">${CHECK}</svg></i><span>${esc(n)}</span></div>`).join("")}</div>`);
    for (let k = 0; k < nPontos; k++) set(`#aba${k}`, { autoAlpha: 0 }, 0);
  }

  // ---------- Cenas ----------
  let contaLista = 0;
  const pontoDaCena = new Map(idxFator.map((i, k) => [i, k]));
  slides.forEach((s, i) => {
    const S = inicios[i];
    const D = duracoes[i];
    const fim = S + D;
    const id = `c${i}`;
    const prox = slides[i + 1];
    const ant = slides[i - 1];
    const tamTitulo = tamanhoDoTitulo(s.titulo, 900);
    const palavras = palavrasDoTitulo(s.titulo, s.destaque, `#${id}t`).map((p) => p.replace(`id="#${id}t`, `id="${id}t`));
    const nTit = palavras.length;
    const cena = [];
    // Por padrão cada cena aparece no começo da troca e some no fim da troca seguinte.
    set(`#${id}`, { autoAlpha: 0 }, 0);
    set(`#${id}`, { autoAlpha: 1 }, S - T);
    set(`#${id}`, { autoAlpha: 0 }, fim + T + 0.05);

    if (s.visual === "capa") {
      const { hora, dia } = relogioDoCelular(post, s);
      const avisos = (s.rotulos?.length ? s.rotulos : [s.texto]).filter(Boolean).slice(0, 3);
      cena.push(`<h1 class="titulo" style="top:250px;font-size:${tamTitulo}px">${palavras.join(" ")}</h1>`);
      const linhas = Math.ceil(String(s.titulo ?? "").length / (900 / (tamTitulo * 0.56)));
      const topoCel = Math.round(250 + linhas * tamTitulo * 1.08 + 50);
      const escCel = f(Math.min(1, (1250 - topoCel) / 736));
      cena.push(`<div class="palco3d" style="top:${topoCel}px;transform:scale(${escCel});transform-origin:50% 0"><div class="celular" id="${id}cel"><div class="tela"><div class="ilha"></div><p class="diaCel">${esc(dia)}</p><p class="hora">${esc(hora)}</p>${avisos.map((a, k) => `<div class="aviso" id="${id}av${k}"><span class="appIco">${icone("conversa", 30, "#fff")}</span><div><b>WhatsApp · agora</b><p>${esc(a)}</p></div></div>`).join("")}</div></div></div>`);
      entrarPalavras(`#${id}t`, nTit, S + 0.05);
      tw(`#${id}cel`, { y: 900, rotationX: 40, rotationY: -18, scale: 0.8 }, { y: 0, rotationX: 10, rotationY: -12, scale: 1, duration: 0.9, ease: "expo.out" }, S + 0.15);
      // Giro lento contínuo: o celular nunca fica parado.
      to(`#${id}cel`, { rotationY: 8, rotationX: 4, duration: Math.max(1, D - 0.9), ease: "sine.inOut" }, S + 1.05);
      avisos.forEach((_, k) => {
        const t = S + 0.75 + k * Math.min(0.7, (D - 1) / Math.max(avisos.length, 1));
        tw(`#${id}av${k}`, { y: -120, opacity: 0, scale: 0.9 }, { y: 0, opacity: 1, scale: 1, duration: 0.55, ease: "back.out(1.6)" }, t);
        to(`#${id}cel`, { keyframes: [{ x: -9, duration: 0.05 }, { x: 8, duration: 0.05 }, { x: -5, duration: 0.05 }, { x: 0, duration: 0.05 }] }, t);
      });
      // Saída: o celular despenca enquanto a próxima cena sobe por cima.
      sairPalavras(`#${id}t`, nTit, fim - 0.3);
      to(`#${id}cel`, { y: 1100, rotationX: 55, scale: 0.7, duration: 0.6, ease: "power3.in" }, fim - 0.35);
    } else if (s.visual === "fatores") {
      cena.push(`<p class="kicker" id="${id}k">${esc(s.texto || "A resposta depende de")}</p>`);
      const tituloF = /\d/.test(s.titulo ?? "") ? s.titulo : `${nPontos} pontos`;
      cena.push(`<h1 class="titulo" id="${id}tt" style="top:500px;font-size:${Math.min(140, tamanhoDoTitulo(tituloF, 940, 140, 80))}px">${esc(tituloF).replace(/(\d+)/, `<span style="color:${COR.cianoTexto}">$1</span>`)}</h1>`);
      cena.push(`<div class="palco3d leque">${cartoes.map((c, k) => {
        const diag = slides[idxFator[k]]?.diagrama ?? "nenhum";
        return `<div class="cartao" id="${id}ca${k}" style="left:${f(c.x)}px;top:${c.y}px;width:${c.w}px;height:${c.h}px"><b>${k + 1}</b><span class="ico">${icone(diag, Math.round(c.w * 0.2))}</span><i></i><p style="font-size:${Math.round(c.w * 0.14)}px">${esc(nomesDosPontos[k] ?? "")}</p></div>`;
      }).join("")}</div>`);
      tw(`#${id}k`, { opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.3, ease: "expo.out" }, S + 0.05);
      tw(`#${id}tt`, { opacity: 0, scale: 1.3, filter: "blur(14px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.45, ease: "expo.out" }, S + 0.12);
      cartoes.forEach((c, k) => {
        tw(`#${id}ca${k}`, { y: 900, rotation: c.giro * 4, rotationY: -70, opacity: 0 }, { y: 0, rotation: c.giro, rotationY: 0, opacity: 1, duration: 0.85, ease: "expo.out" }, S - 0.25 + k * 0.08);
        // Cada cartão acende quando o nome dele é dito, mais ou menos.
        to(`#${id}ca${k}`, { y: -26, duration: 0.25, ease: "power2.out" }, S + 0.9 + k * ((D - 1.4) / nPontos));
        to(`#${id}ca${k}`, { y: 0, duration: 0.35, ease: "power2.inOut" }, S + 1.15 + k * ((D - 1.4) / nPontos));
      });
      // Saída: o título some, o cartão 1 vira o painel (na cena seguinte) e os outros sobem para virar as abas.
      to(`#${id}k`, { opacity: 0, y: -40, filter: "blur(8px)", duration: 0.25, ease: "power3.in" }, fim - T);
      to(`#${id}tt`, { opacity: 0, y: -60, filter: "blur(10px)", duration: 0.25, ease: "power3.in" }, fim - T);
      cartoes.forEach((c, k) => {
        if (k === 0) return set(`#${id}ca0`, { autoAlpha: 0 }, fim - T);
        const a = abas[k];
        to(`#${id}ca${k} > *`, { opacity: 0, duration: 0.15 }, fim - T);
        to(`#${id}ca${k}`, { x: f(a.x + a.w / 2 - (c.x + c.w / 2)), y: f(a.y + a.h / 2 - (c.y + c.h / 2)), scaleX: f(a.w / c.w), scaleY: f(a.h / c.h), rotation: 0, duration: 0.6, ease: "power3.inOut" }, fim - T + k * 0.04);
        set(`#${id}ca${k}`, { autoAlpha: 0 }, fim - T + 0.6 + k * 0.04);
        tw(`#aba${k}`, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.12 }, fim - T + 0.5 + k * 0.04);
      });
    } else if (s.visual === "fator") {
      const k = pontoDaCena.get(i);
      const variante = k === 0 ? "cartao" : k % 2 ? "chicote" : "aba";
      cena.push(`<div class="painelFundo" id="${id}pf" style="left:${PAINEL.x}px;top:${PAINEL.y}px;width:${PAINEL.w}px;height:${PAINEL.h}px"></div>`);
      cena.push(`<div class="painel" id="${id}p" style="left:${PAINEL.x}px;top:${PAINEL.y}px;width:${PAINEL.w}px;height:${PAINEL.h}px">
        <p class="selo" id="${id}selo"><i>${k + 1}</i> PONTO ${k + 1} DE ${nPontos}</p>
        <h2 id="${id}h" style="font-size:${Math.min(104, tamanhoDoTitulo(s.titulo, 820, 104, 60))}px">${palavras.join(" ")}</h2>
        <p class="sub" id="${id}sub">${esc(s.texto)}</p>
        <div class="diagrama" id="${id}d">${diagrama(s, `${id}d`)}</div>
      </div>`);
      // Entrada do painel conforme a variante.
      if (variante === "cartao" && idxFatores >= 0) {
        tw(`#${id}pf`, { ...doRetangulo(cartoes[0]), rotation: cartoes[0].giro, borderRadius: 30 }, { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, borderRadius: 44, duration: 0.75, ease: "power3.inOut" }, S - T);
      } else if (variante === "chicote") {
        tw(`#${id}pf`, { x: 1250, rotationY: -35, filter: "blur(18px)" }, { x: 0, rotationY: 0, filter: "blur(0px)", duration: 0.6, ease: "power3.out" }, S - 0.1);
        tw(`#${id}p`, { x: 1250, rotationY: -35 }, { x: 0, rotationY: 0, duration: 0.6, ease: "power3.out" }, S - 0.1);
      } else if (abas[k]) {
        set(`#aba${k}`, { autoAlpha: 0 }, S - T);
        tw(`#${id}pf`, { ...doRetangulo(abas[k]), borderRadius: 60 }, { x: 0, y: 0, scaleX: 1, scaleY: 1, borderRadius: 44, duration: 0.7, ease: "power3.inOut" }, S - T);
      }
      const t0 = S + (variante === "chicote" ? 0.25 : 0.3);
      tw(`#${id}selo`, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.3, ease: "expo.out" }, t0);
      entrarPalavras(`#${id}t`, nTit, t0 + 0.08);
      tw(`#${id}sub`, { opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.35, ease: "expo.out" }, t0 + 0.25);
      tw(`#${id}d`, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "power2.out" }, t0 + 0.3);
      animarDiagrama(s, `#${id}d`, t0 + 0.45, fim - 0.4, { tw, to, set });
      // A aba deste ponto fica acesa enquanto ele é explicado.
      if (abas[k] && variante !== "aba") set(`#aba${k}`, { autoAlpha: 0 }, S - T);
      // Saída: rumo ao próximo ponto ou ao resumo.
      const proximoE = prox?.visual === "fator" ? (pontoDaCena.get(i + 1) % 2 ? "chicote" : "aba") : prox?.visual;
      if (proximoE === "chicote") {
        to(`#${id}pf`, { x: -1250, rotationY: 35, filter: "blur(18px)", duration: 0.45, ease: "power3.in" }, fim - 0.35);
        to(`#${id}p`, { x: -1250, rotationY: 35, duration: 0.45, ease: "power3.in" }, fim - 0.35);
      } else {
        // O painel encolhe até a aba dele, que volta marcada.
        to(`#${id}p`, { opacity: 0, filter: "blur(10px)", duration: 0.2, ease: "power2.in" }, fim - T);
        if (abas[k]) to(`#${id}pf`, { ...doRetangulo(abas[k]), borderRadius: 60, duration: 0.55, ease: "power3.inOut" }, fim - T + 0.05);
        else to(`#${id}pf`, { scale: 0.2, opacity: 0, duration: 0.5, ease: "power3.in" }, fim - T);
        set(`#${id}pf`, { autoAlpha: 0 }, fim - T + 0.6);
      }
      if (abas[k]) {
        const volta = proximoE === "chicote" ? fim - 0.2 : fim - T + 0.55;
        set(`#aba${k}`, { autoAlpha: 1 }, volta);
        set(`#aba${k}`, { attr: { class: "aba feita" } }, volta);
        tw(`#aba${k}`, { scale: 1.25 }, { scale: 1, duration: 0.45, ease: "back.out(2)" }, volta);
      }
    } else if (s.visual === "resumo") {
      const nomes = (s.rotulos?.length ? s.rotulos : nomesDosPontos).slice(0, 5);
      const linhaY = (k) => 640 + k * 150;
      cena.push(`<h1 class="titulo" style="top:290px;font-size:${Math.min(96, tamTitulo)}px">${palavras.join(" ")}</h1>`);
      cena.push(nomes.map((n, k) => `<div class="linha" id="${id}l${k}" style="top:${linhaY(k)}px"><span class="caixa"><svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="${COR.tinta}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path id="${id}ck${k}" d="M5 12.5 10 17 19 7" stroke-dasharray="24" stroke-dashoffset="24"/></svg></span><b>${esc(n)}</b></div>`).join(""));
      entrarPalavras(`#${id}t`, nTit, S + 0.1);
      nomes.forEach((_, k) => {
        // As abas do alto descem e viram as linhas da lista.
        if (abas[k] && explicador) {
          const a = abas[k];
          to(`#aba${k}`, { x: f(90 - a.x), y: f(linhaY(k) - a.y), scale: 1.25, opacity: 0, duration: 0.55, ease: "power3.inOut" }, S - T + k * 0.06);
        }
        tw(`#${id}l${k}`, { x: -140, opacity: 0, filter: "blur(10px)" }, { x: 0, opacity: 1, filter: "blur(0px)", duration: 0.5, ease: "expo.out" }, S - 0.05 + k * 0.08);
        const t = S + 0.7 + k * Math.max(0.35, (D - 1.3) / nomes.length);
        to(`#${id}l${k} .caixa`, { backgroundColor: COR.ciano, scale: 1.18, duration: 0.18, ease: "power2.out" }, t);
        to(`#${id}l${k} .caixa`, { scale: 1, duration: 0.3, ease: "back.out(2)" }, t + 0.18);
        to(`#${id}ck${k}`, { strokeDashoffset: 0, duration: 0.3, ease: "power2.out" }, t + 0.05);
        to(`#${id}l${k}`, { borderColor: COR.ciano, duration: 0.2 }, t);
      });
      sairPalavras(`#${id}t`, nTit, fim - 0.3);
    } else if (s.visual === "cta") {
      const tudo = `${s.titulo} ${s.texto} ${s.fala}`;
      const comenta = /comenta/i.test(tudo);
      const chave = (tudo.match(/comenta\s+["“']?([A-ZÁÉÍÓÚÇÃÕ0-9]{2,})/i)?.[1] ?? "QUERO").toUpperCase();
      cena.push(`<h1 class="titulo" style="top:260px;font-size:${Math.min(100, tamTitulo)}px">${palavras.join(" ")}</h1>`);
      if (comenta) {
        cena.push(`<div class="comentarios" id="${id}cm"><div class="cLinha" id="${id}c1"><span class="av"></span><div><b>você</b> <em>agora</em><p id="${id}dig">${[...chave].map((l, k) => `<span id="${id}L${k}">${esc(l)}</span>`).join("")}<span class="cursor" id="${id}cur">|</span></p></div></div><div class="cLinha resp" id="${id}c2"><span class="av marca${logo ? " img" : ""}">${simbolo}</span><div><b>${esc(empresa)}</b> <em>autor</em><p>Te mandei no direct 👊</p></div></div><div class="cLinha fant"></div><div class="cLinha fant"></div></div>`);
        tw(`#${id}cm`, { y: 500, opacity: 0, rotationX: 30 }, { y: 0, opacity: 1, rotationX: 0, duration: 0.7, ease: "expo.out" }, S + 0.2);
        [...chave].forEach((_, k) => tw(`#${id}L${k}`, { opacity: 0 }, { opacity: 1, duration: 0.01 }, S + 0.9 + k * 0.12));
        tw(`#${id}c2`, { opacity: 0, x: 80 }, { opacity: 1, x: 0, duration: 0.5, ease: "back.out(1.6)" }, S + 1.2 + chave.length * 0.12);
      } else {
        cena.push(`<div class="perfil" id="${id}pr"><span class="av grande marca${logo ? " img" : ""}">${simbolo}</span><b>${esc(arroba)}</b><p>${esc(s.texto || "Todo dia uma ideia para vender mais")}</p><div class="botao" id="${id}bt"><span id="${id}seg">Seguir</span><span id="${id}sego">✓ Seguindo</span></div></div>`);
        tw(`#${id}pr`, { y: 500, opacity: 0, rotationX: 30 }, { y: 0, opacity: 1, rotationX: 0, duration: 0.7, ease: "expo.out" }, S + 0.2);
        set(`#${id}sego`, { autoAlpha: 0 }, 0);
        to(`#${id}bt`, { scale: 0.9, duration: 0.12, ease: "power2.in" }, S + 1.5);
        to(`#${id}bt`, { scale: 1, backgroundColor: "#e9edf5", duration: 0.35, ease: "back.out(2.4)" }, S + 1.62);
        set(`#${id}seg`, { autoAlpha: 0 }, S + 1.62);
        set(`#${id}sego`, { autoAlpha: 1 }, S + 1.62);
      }
      entrarPalavras(`#${id}t`, nTit, S + 0.05);
    } else if (s.visual === "meme") {
      const reacao = REACOES[normal(s.destaque).replace(/[^a-z]/g, "")] ?? "😂";
      cena.push(`<div class="meme" id="${id}m"><h2 style="font-size:${Math.min(84, tamanhoDoTitulo(s.titulo, 820, 84, 54))}px">${esc(s.titulo)}</h2><div class="reacao" id="${id}r">${reacao}</div><p id="${id}x">${esc(s.texto)}</p></div>`);
      tw(`#${id}m`, { y: 300, rotation: -6, opacity: 0 }, { y: 0, rotation: -1.5, opacity: 1, duration: 0.6, ease: "expo.out" }, S - 0.05);
      tw(`#${id}r`, { scale: 0, rotation: -40 }, { scale: 1, rotation: 0, duration: 0.6, ease: "back.out(2.2)" }, S + 0.6);
      tw(`#${id}x`, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.35, ease: "expo.out" }, S + Math.min(D * 0.55, 1.6));
      to(`#${id}m`, { y: -1400, rotation: -8, duration: 0.45, ease: "power3.in" }, fim - 0.3);
    } else if (s.visual === "contraste") {
      cena.push(`<div class="par"><div class="lado ruim" id="${id}a"><em>✕ Antes</em><p>${esc(s.titulo)}</p></div><div class="lado bom" id="${id}b"><em>✓ Depois</em><p>${esc(s.texto)}</p></div></div>`);
      tw(`#${id}a`, { x: -900, rotationY: 40, opacity: 0 }, { x: 0, rotationY: 0, opacity: 1, duration: 0.6, ease: "expo.out" }, S - 0.05);
      to(`#${id}a`, { scale: 0.94, opacity: 0.55, filter: "grayscale(1)", duration: 0.4, ease: "power2.inOut" }, S + D * 0.45);
      tw(`#${id}b`, { rotationX: -90, opacity: 0 }, { rotationX: 0, opacity: 1, duration: 0.7, ease: "back.out(1.4)" }, S + D * 0.45);
      to(`#${id}b`, { y: -1500, duration: 0.45, ease: "power3.in" }, fim - 0.3);
      to(`#${id}a`, { y: -1500, duration: 0.45, ease: "power3.in" }, fim - 0.35);
    } else {
      // impacto, lista, pergunta, texto e capa genérica: tipografia em movimento num palco só.
      const n = s.visual === "lista" ? ++contaLista : null;
      const grande = s.visual === "impacto";
      cena.push(`<div class="bloco" id="${id}bl">${n ? `<div class="numero" id="${id}n">${n}</div>` : ""}${s.visual === "pergunta" ? `<div class="interroga" id="${id}q">?</div>` : ""}<h1 class="titulo solto" style="font-size:${grande ? Math.min(170, tamanhoDoTitulo(s.titulo, 940, 170, 90)) : tamTitulo}px">${palavras.join(" ")}</h1>${s.texto && !grande ? `<p class="sub solto" id="${id}x">${esc(s.texto)}</p>` : ""}</div>`);
      if (grande) for (let w = 0; w < nTit; w++) tw(`#${id}tw${w}`, { scale: 2.4, opacity: 0, filter: "blur(16px)" }, { scale: 1, opacity: 1, filter: "blur(0px)", duration: 0.32, ease: "power4.out" }, S + w * 0.16);
      else entrarPalavras(`#${id}t`, nTit, S + 0.05);
      if (n) tw(`#${id}n`, { scale: 3, opacity: 0, rotation: -20 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.6, ease: "expo.out" }, S - 0.1);
      if (s.visual === "pergunta") tw(`#${id}q`, { rotationY: -180, scale: 0.4, opacity: 0 }, { rotationY: 0, scale: 1, opacity: 1, duration: 0.9, ease: "back.out(1.5)" }, S);
      if (s.texto && !grande) tw(`#${id}x`, { opacity: 0, filter: "blur(10px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.4, ease: "expo.out" }, S + 0.35 + nTit * 0.07);
      // Saída variada: zoom através da cena ou chicote para cima.
      if (i % 2) to(`#${id}bl`, { scale: 2.2, opacity: 0, filter: "blur(18px)", duration: 0.4, ease: "power3.in" }, fim - 0.3);
      else to(`#${id}bl`, { y: -1500, filter: "blur(14px)", duration: 0.4, ease: "power3.in" }, fim - 0.3);
      if (!(i % 2) && ant) tw(`#${id}bl`, { y: 1300 }, { y: 0, duration: 0.55, ease: "expo.out" }, S - 0.15);
    }

    // Avatar do Felipe, quando houver clipe: pequeno, num quadro embaixo, nunca sob o texto.
    const clipe = clipes.find((c) => c.i === i);
    if (clipe) {
      cena.push(`<div class="janela" id="${id}j"><video id="${id}v" class="clip" data-start="${at(clipe.inicio)}" data-duration="${f(clipe.fim - clipe.inicio)}" src="${esc(clipe.arquivo)}" muted playsinline></video></div>`);
      tw(`#${id}j`, { y: 400, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: "expo.out" }, clipe.inicio);
    }
    html.push(`<section class="cena" id="${id}" style="z-index:${i + 1}">${cena.join("\n")}</section>`);
  });

  // Inundação de cor na chamada final: a última cena nasce de um círculo que se abre.
  const iCta = slides.findIndex((s) => s.visual === "cta");
  if (iCta > 0) tw("#inundar", { clipPath: "circle(0% at 50% 60%)" }, { clipPath: "circle(150% at 50% 60%)", duration: 0.8, ease: "power2.inOut" }, inicios[iCta] - T);
  else set("#inundar", { autoAlpha: 0 }, 0);

  // ---------- Legenda palavra por palavra ----------
  const leg = [];
  slides.forEach((s, i) => {
    const fala = falas[i];
    if (!fala?.duracao || !s.fala || clipes.some((c) => c.i === i)) return;
    if (s.visual === "cta" && /comenta/i.test(`${s.titulo} ${s.texto}`)) return;
    const tempos = temposDasPalavras(s.fala, inicios[i] + 0.12, fala.duracao);
    let n = 0;
    pedacosDaFala(s.fala).forEach((pedaco, p) => {
      const pid = `lg${i}_${p}`;
      const primeiro = tempos[n];
      const ultimo = tempos[n + pedaco.length - 1];
      leg.push(`<div class="pedaco" id="${pid}">${pedaco.map((w, k) => `<span id="${pid}_${k}">${esc(w)}</span>`).join(" ")}</div>`);
      set(`#${pid}`, { autoAlpha: 0 }, 0);
      tw(`#${pid}`, { autoAlpha: 0, y: 14, scale: 0.94 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.14, ease: "power3.out" }, primeiro.inicio);
      set(`#${pid}`, { autoAlpha: 0 }, Math.min(ultimo.fim + 0.08, inicios[i] + duracoes[i]));
      pedaco.forEach((_, k) => {
        const t = tempos[n + k];
        set(`#${pid}_${k}`, { backgroundColor: COR.ciano, color: COR.tinta, scale: 1.08 }, t.inicio);
        set(`#${pid}_${k}`, { backgroundColor: "rgba(0,0,0,0)", color: COR.texto, scale: 1 }, t.fim);
      });
      n += pedaco.length;
    });
  });
  html.push(`<div id="legenda">${leg.join("")}</div>`);

  // ---------- Assinatura ----------
  html.push(`<div id="assinatura"><div class="logo${logo ? " img" : ""}">${simbolo}</div><b>${esc(empresa)}</b><p>${esc(arroba)}</p></div>`);
  set("#assinatura", { autoAlpha: 0 }, 0);
  tw("#assinatura", { autoAlpha: 0, scale: 0.85, filter: "blur(12px)" }, { autoAlpha: 1, scale: 1, filter: "blur(0px)", duration: 0.45, ease: "expo.out" }, fimDasCenas);

  const audioTag = audio ? `<audio id="trilha" class="clip" data-start="0" data-duration="${total}" src="${esc(audio)}"></audio>` : "";
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${W}, height=${H}" />
<script src="assets/gsap.min.js"></script>
<style>${estilo()}</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="${W}" data-height="${H}" data-fps="30" data-layout-allow-overflow data-layout-allow-overlap>
<div id="palco" class="clip" data-start="0" data-duration="${total}" data-track-index="0">
${html.join("\n")}
</div>
${audioTag}
</div>
<script>
const tl = gsap.timeline({ paused: true });
${js.join("\n")}
window.__timelines = window.__timelines || {};
window.__timelines["main"] = tl;
tl.seek(0);
</script>
</body>
</html>`;
}

/** O diagrama do ponto, em HTML e SVG. As animações ficam em animarDiagrama. */
function diagrama(s, id) {
  const r = (s.rotulos ?? []).filter(Boolean);
  const dado = esc(s.dado);
  switch (s.diagrama) {
    case "cliente":
      return `<div class="hist">${["Primeira compra", "Voltou", "Indicou alguém"].map((h, k) => `<div class="hLinha" id="${id}h${k}"><span></span><p>${h}</p><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="${COR.ciano}" stroke-width="3" stroke-linecap="round">${CHECK}</svg></div>`).join("")}</div>
        <div class="fichaCli" id="${id}f"><span class="av grande"></span><div><b>Cliente fiel</b><p>volta e indica</p></div><strong id="${id}n">${dado}</strong></div>
        <div class="tags">${(r.length ? r : ["Compra", "Recompra", "Indica"]).slice(0, 3).map((t, k) => `<span id="${id}tg${k}">✓ ${esc(t)}</span>`).join("")}</div>`;
    case "contador": {
      const tiques = Array.from({ length: 48 }, (_, k) => {
        const a = (k / 48) * Math.PI * 2 - Math.PI / 2;
        return `<line id="${id}tq${k}" x1="${f(300 + Math.cos(a) * 225)}" y1="${f(300 + Math.sin(a) * 225)}" x2="${f(300 + Math.cos(a) * 265)}" y2="${f(300 + Math.sin(a) * 265)}" stroke="${COR.linha}" stroke-width="10" stroke-linecap="round"/>`;
      }).join("");
      const alvo = numeroDo(s.dado);
      const passos = Math.min(alvo, 24);
      const numeros = Array.from({ length: passos + 1 }, (_, k) => `<span id="${id}c${k}">${Math.round((alvo * k) / Math.max(passos, 1))}</span>`).join("");
      const resto = esc(String(s.dado ?? "").replace(/^\D*\d+/, "").trim());
      return `<div class="contaNum"><svg class="anel" width="600" height="600" viewBox="0 0 600 600">${tiques}</svg>${alvo ? numeros : `<span>${dado}</span>`}<small>${r[0] && normal(r[0]).includes(normal(resto)) ? esc(r[0]) : resto || esc(r[0] ?? "")}</small></div>`;
    }
    case "funil":
      return `<svg width="760" height="620" viewBox="0 0 760 620">${[0, 1, 2].map((k) => {
        const topo = 30 + k * 190;
        const l1 = 360 - k * 95;
        const l2 = 360 - (k + 1) * 95 + 20;
        return `<polygon id="${id}cam${k}" points="${380 - l1},${topo} ${380 + l1},${topo} ${380 + l2},${topo + 170} ${380 - l2},${topo + 170}" fill="${["rgba(0,212,255,.22)", "rgba(110,140,255,.22)", "rgba(180,77,245,.28)"][k]}" stroke="${[COR.ciano, "#7d8cff", COR.violeta][k]}" stroke-width="3"/><text x="380" y="${topo + 98}" text-anchor="middle" fill="${COR.tinta}" font-size="38" font-weight="800" font-family="Inter">${esc(r[k] ?? ["Contatos", "Conversas", "Clientes"][k])}</text>`;
      }).join("")}${Array.from({ length: 12 }, (_, k) => `<circle id="${id}g${k}" cx="${200 + ((k * 53) % 360)}" cy="0" r="11" fill="${COR.violeta}"/>`).join("")}</svg><div class="dadoBaixo" id="${id}n">${dado}</div>`;
    case "balanca":
      return `<div class="dadoAlto" id="${id}n">${dado}</div><svg width="800" height="520" viewBox="0 0 800 520"><polygon points="400,170 330,480 470,480" fill="#dfe5f0"/><g id="${id}braco" style="transform-origin:400px 160px"><rect x="90" y="150" width="620" height="20" rx="10" fill="${COR.texto}"/><g id="${id}e"><line x1="110" y1="170" x2="60" y2="330" stroke="#9aa6bf" stroke-width="3"/><line x1="110" y1="170" x2="160" y2="330" stroke="#9aa6bf" stroke-width="3"/><rect x="40" y="330" width="140" height="14" rx="7" fill="${COR.ciano}"/><text x="110" y="390" text-anchor="middle" fill="${COR.apagado}" font-size="32" font-family="Inter" font-weight="700">${esc(r[0] ?? "")}</text></g><g id="${id}di"><line x1="690" y1="170" x2="640" y2="330" stroke="#9aa6bf" stroke-width="3"/><line x1="690" y1="170" x2="740" y2="330" stroke="#9aa6bf" stroke-width="3"/><rect x="620" y="330" width="140" height="14" rx="7" fill="${COR.violeta}"/><text x="690" y="390" text-anchor="middle" fill="${COR.apagado}" font-size="32" font-family="Inter" font-weight="700">${esc(r[1] ?? "")}</text></g></g><circle cx="400" cy="160" r="16" fill="${COR.ciano}"/>${[0, 1, 2].map((k) => `<rect id="${id}p${k}" x="${65 + k * 40}" y="${282 - k * 0}" width="34" height="46" rx="6" fill="${COR.ciano}"/>`).join("")}</svg>`;
    case "barras": {
      const alturas = [0.35, 0.5, 0.42, 0.7, 1, 0.62, 0.4];
      return `<div class="barras">${alturas.map((a, k) => `<div class="barra${k === 4 ? " pico" : ""}" id="${id}b${k}" style="height:${Math.round(a * 470)}px">${k === 4 ? `<em id="${id}n">${dado}</em>` : ""}</div>`).join("")}</div><p class="legDiag">${esc(r[0] ?? "o pico")}</p>`;
    }
    case "mapa":
      return `<div class="mapa"><div class="ruas"></div>${[1, 2, 3].map((k) => `<div class="raio" id="${id}r${k}" style="width:${k * 220}px;height:${k * 220}px"></div>`).join("")}<svg class="rota" width="820" height="640" viewBox="0 0 820 640"><path id="${id}rt" d="M410 320 C 500 260, 560 200, 650 140" stroke="${COR.ciano}" stroke-width="8" fill="none" stroke-dasharray="420" stroke-dashoffset="420" stroke-linecap="round"/></svg><div class="pino" id="${id}a">${icone("mapa", 56, "#fff")}</div><div class="pino destino" id="${id}b">${icone("mapa", 44, "#fff")}</div><span class="etq" id="${id}ea" style="left:330px;top:400px">${esc(r[0] ?? "Você")}</span><span class="etq" id="${id}eb" style="left:590px;top:60px">${esc(r[1] ?? "Cliente")}</span><div class="dadoMapa" id="${id}n">${dado}</div></div>`;
    case "relogio":
      return `<div class="relogio"><svg width="560" height="560" viewBox="0 0 560 560"><circle cx="280" cy="280" r="250" fill="#ffffff" stroke="${COR.linha}" stroke-width="16"/><circle id="${id}arco" cx="280" cy="280" r="250" fill="none" stroke="${COR.violeta}" stroke-width="16" stroke-dasharray="1571" stroke-dashoffset="1571" transform="rotate(-90 280 280)" stroke-linecap="round"/>${Array.from({ length: 12 }, (_, k) => `<line x1="280" y1="50" x2="280" y2="80" stroke="#9aa6bf" stroke-width="6" transform="rotate(${k * 30} 280 280)"/>`).join("")}<g id="${id}pt" style="transform-origin:280px 280px"><line x1="280" y1="280" x2="280" y2="90" stroke="${COR.ciano}" stroke-width="10" stroke-linecap="round"/></g><circle cx="280" cy="280" r="16" fill="${COR.ciano}"/></svg><div class="dadoRel" id="${id}n">${dado}</div></div>`;
    case "conversa":
      return `<div class="chat">${(r.length ? r : ["Oi, tem horário?", "Alguém aí?", "Vou ver em outro lugar"]).slice(0, 3).map((m, k) => `<div class="bolha" id="${id}m${k}">${esc(m)}<em>${String(19 + k).padStart(2, "0")}:0${k * 3}</em></div>`).join("")}<div class="digitando" id="${id}dg"><i></i><i></i><i></i></div><div class="naoLidas" id="${id}n">${dado || "sem resposta"}</div></div>`;
    default:
      return `<div class="dadoGrande" id="${id}n">${dado}</div>`;
  }
}

function animarDiagrama(s, d, t, fim, { tw, to, set }) {
  const dur = Math.max(0.8, fim - t);
  const id = d.slice(1);
  switch (s.diagrama) {
    case "cliente":
      [0, 1, 2].forEach((k) => tw(`${d}h${k}`, { opacity: 0, x: -60 }, { opacity: 1, x: 0, duration: 0.35, ease: "expo.out" }, t + k * dur * 0.18));
      tw(`${d}f`, { opacity: 0, y: 120, rotationX: 40 }, { opacity: 1, y: 0, rotationX: 0, duration: 0.6, ease: "expo.out" }, t + dur * 0.4);
      tw(`${d}n`, { scale: 2, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: "back.out(2)" }, t + dur * 0.5);
      [0, 1, 2].forEach((k) => tw(`${d}tg${k}`, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: "back.out(2.4)" }, t + dur * 0.6 + k * 0.15));
      break;
    case "contador": {
      const alvo = numeroDo(s.dado);
      const passos = Math.min(alvo, 24);
      for (let k = 0; k < 48; k++) to(`${d}tq${k}`, { stroke: k % 4 === 3 ? COR.violeta : COR.ciano, duration: 0.05 }, t + (k / 48) * dur * 0.7);
      if (alvo) {
        for (let k = 0; k <= passos; k++) {
          set(`${d}c${k}`, { autoAlpha: 0 }, 0);
          set(`${d}c${k}`, { autoAlpha: 1 }, t + (k / Math.max(passos, 1)) * dur * 0.7);
          if (k < passos) set(`${d}c${k}`, { autoAlpha: 0 }, t + ((k + 1) / Math.max(passos, 1)) * dur * 0.7);
        }
        tw(`${d}c${passos}`, { scale: 1.3 }, { scale: 1, duration: 0.4, ease: "back.out(3)" }, t + dur * 0.7);
      }
      break;
    }
    case "funil":
      [0, 1, 2].forEach((k) => tw(`${d}cam${k}`, { opacity: 0, scaleX: 0.3, transformOrigin: "50% 50%" }, { opacity: 1, scaleX: 1, duration: 0.45, ease: "expo.out" }, t + k * 0.15));
      for (let k = 0; k < 12; k++) {
        const pare = k < 5 ? 200 : k < 9 ? 390 : 560;
        tw(`${d}g${k}`, { y: 0, x: 0, opacity: 0 }, { y: pare, x: (380 - (200 + ((k * 53) % 360))) * (pare / 620), opacity: 1, duration: 0.7, ease: "power2.in" }, t + 0.4 + k * (dur * 0.5) / 12);
        if (k < 9) to(`${d}g${k}`, { opacity: 0.15, duration: 0.3 }, t + 1.1 + k * (dur * 0.5) / 12);
      }
      tw(`${d}n`, { opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(2)" }, t + dur * 0.65);
      break;
    case "balanca":
      tw(`${d}n`, { opacity: 0, y: -40 }, { opacity: 1, y: 0, duration: 0.4, ease: "expo.out" }, t);
      [0, 1, 2].forEach((k) => tw(`${d}p${k}`, { y: -400, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: "bounce.out" }, t + 0.3 + k * dur * 0.15));
      tw(`${d}braco`, { rotation: 0 }, { rotation: -9, duration: dur * 0.6, ease: "elastic.out(1,0.5)" }, t + 0.4);
      tw(`${d}e`, { rotation: 0 }, { rotation: 9, duration: dur * 0.6, ease: "elastic.out(1,0.5)", transformOrigin: "110px 170px" }, t + 0.4);
      tw(`${d}di`, { rotation: 0 }, { rotation: 9, duration: dur * 0.6, ease: "elastic.out(1,0.5)", transformOrigin: "690px 170px" }, t + 0.4);
      [0, 1, 2].forEach((k) => to(`${d}p${k}`, { y: 44, duration: dur * 0.6, ease: "elastic.out(1,0.5)" }, t + 0.4));
      break;
    case "barras":
      for (let k = 0; k < 7; k++) tw(`${d}b${k}`, { scaleY: 0, transformOrigin: "50% 100%" }, { scaleY: 1, duration: 0.55, ease: "expo.out" }, t + k * 0.08);
      to(`${d}b4`, { boxShadow: `0 0 60px ${COR.ciano}`, duration: 0.4 }, t + 0.9);
      tw(`${d}n`, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.4, ease: "back.out(2)" }, t + 0.9);
      break;
    case "mapa":
      tw(`${d}a`, { scale: 0, y: -80 }, { scale: 1, y: 0, duration: 0.5, ease: "back.out(2)" }, t);
      [1, 2, 3].forEach((k) => tw(`${d}r${k}`, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.7, ease: "expo.out" }, t + 0.2 + k * 0.2));
      tw(`${d}rt`, { strokeDashoffset: 420 }, { strokeDashoffset: 0, duration: dur * 0.45, ease: "power2.inOut" }, t + 0.8);
      tw(`${d}b`, { scale: 0 }, { scale: 1, duration: 0.45, ease: "back.out(2.4)" }, t + 0.8 + dur * 0.45);
      tw(`${d}ea`, { opacity: 0 }, { opacity: 1, duration: 0.3 }, t + 0.4);
      tw(`${d}eb`, { opacity: 0 }, { opacity: 1, duration: 0.3 }, t + 0.9 + dur * 0.45);
      tw(`${d}n`, { opacity: 0, scale: 1.5 }, { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(2)" }, t + 1 + dur * 0.45);
      break;
    case "relogio":
      tw(`${d}pt`, { rotation: 0 }, { rotation: 300, duration: dur * 0.85, ease: "power1.inOut" }, t);
      tw(`${d}arco`, { strokeDashoffset: 1571 }, { strokeDashoffset: 260, duration: dur * 0.85, ease: "power1.inOut" }, t);
      tw(`${d}n`, { opacity: 0, scale: 1.5 }, { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(2)" }, t + 0.3);
      break;
    case "conversa": {
      const passo = (dur * 0.7) / 3;
      tw(`${d}dg`, { opacity: 0 }, { opacity: 1, duration: 0.2 }, t);
      [0, 1, 2].forEach((k) => {
        tw(`${d}m${k}`, { opacity: 0, x: -80, scale: 0.8 }, { opacity: 1, x: 0, scale: 1, duration: 0.45, ease: "back.out(1.8)" }, t + 0.35 + k * passo);
      });
      to(`${d}dg`, { opacity: 0, duration: 0.2 }, t + 0.35 + 2 * passo);
      tw(`${d}n`, { opacity: 0, scale: 0 }, { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(2.6)" }, t + 0.5 + 3 * passo);
      break;
    }
    default:
      tw(`${d}n`, { opacity: 0, scale: 2, filter: "blur(16px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.5, ease: "expo.out" }, t);
  }
  void id;
}

function estilo() {
  const c = COR;
  const sombra = "0 30px 80px rgba(11,17,32,.12),0 6px 18px rgba(11,17,32,.06)";
  return `
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:${c.fundo};font-family:Inter,sans-serif;color:${c.texto}}
#root,#palco{position:absolute;inset:0;width:${W}px;height:${H}px}
#palco{perspective:1600px}
#fundo{position:absolute;inset:0;overflow:hidden;background:${c.fundo}}
#luz1,#luz2{position:absolute;width:900px;height:900px;border-radius:50%;filter:blur(150px);opacity:.22}
#luz1{left:-300px;top:-200px;background:${c.ciano}}
#luz2{right:-320px;bottom:100px;background:${c.violeta}}
#grade{position:absolute;inset:-100px 0 0 0;height:2100px;background-image:radial-gradient(rgba(11,17,32,.08) 2px,transparent 2.5px);background-size:44px 44px}
#inundar{position:absolute;inset:0;background:radial-gradient(90% 60% at 50% 60%,#eaf9ff 0%,#f3ecff 55%,${c.fundo} 100%);clip-path:circle(0% at 50% 60%)}
#marca{position:absolute;left:56px;top:52px;display:flex;align-items:center;gap:14px;font-size:32px;z-index:40}
#marca .ico{width:58px;height:58px;border-radius:17px;overflow:hidden;display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:900;color:#fff;background:linear-gradient(135deg,${c.ciano},${c.violeta});box-shadow:0 8px 22px rgba(11,17,32,.18)}
.img{background:#000 !important;overflow:hidden}.img img{width:100%;height:100%;object-fit:cover;display:block}
#marca b{font-weight:900;background:linear-gradient(90deg,${c.cianoTexto},${c.violeta});-webkit-background-clip:text;color:transparent}
.cena{position:absolute;inset:0;transform-style:preserve-3d}
#abas{position:absolute;inset:0;z-index:50}
.w{display:inline-block}
.titulo{position:absolute;left:70px;right:70px;text-align:center;font-weight:900;line-height:1.05;letter-spacing:-.03em}
.titulo.solto{position:relative;left:auto;right:auto}
.kicker{position:absolute;top:400px;left:0;right:0;text-align:center;font-size:46px;color:${c.apagado};font-weight:700}
.palco3d{position:absolute;left:0;right:0;perspective:1400px;transform-style:preserve-3d}
.celular{position:relative;margin:0 auto;width:380px;height:720px;border-radius:62px;background:#0b0f1a;border:3px solid #2a3350;padding:16px;box-shadow:0 60px 120px rgba(11,17,32,.35)}
.tela{position:relative;width:100%;height:100%;border-radius:48px;overflow:hidden;background:linear-gradient(170deg,#1b2a52 0%,#2a1550 55%,${c.violeta} 140%);padding:90px 18px 0;color:#fff}
.ilha{position:absolute;top:22px;left:50%;width:130px;height:36px;margin-left:-65px;border-radius:20px;background:#000}
.diaCel{text-align:center;font-size:30px;color:rgba(255,255,255,.8)}
.hora{text-align:center;font-size:96px;font-weight:700;letter-spacing:-.04em;margin-bottom:40px}
.aviso{display:flex;gap:16px;align-items:center;background:rgba(255,255,255,.18);border-radius:28px;padding:20px;margin-bottom:16px}
.aviso b{font-size:18px;color:rgba(255,255,255,.75);font-weight:700}.aviso p{font-size:26px;font-weight:700;line-height:1.2}
.appIco{flex:none;width:58px;height:58px;border-radius:16px;background:#25d366;display:flex;align-items:center;justify-content:center}
.leque{top:0;height:${H}px}
.cartao,.painelFundo{position:absolute;border-radius:30px;background:${c.painel};border:1px solid ${c.borda};box-shadow:${sombra}}
.cartao{padding:18px}
.cartao b{font-size:86px;font-weight:900;color:${c.cianoTexto};line-height:1}
.cartao .ico{position:absolute;right:16px;top:20px}
.cartao i{position:absolute;left:18px;bottom:76px;width:44px;height:6px;border-radius:3px;background:${c.violeta}}
.cartao p{position:absolute;left:18px;right:12px;bottom:22px;font-weight:800;line-height:1.1}
.painelFundo{border-radius:44px}
.painel{position:absolute;padding:56px 60px;text-align:center;transform-style:preserve-3d}
.selo{display:inline-flex;gap:12px;align-items:center;font-size:26px;font-weight:800;letter-spacing:2px;color:${c.cianoTexto};background:rgba(0,212,255,.12);border:2px solid rgba(0,180,220,.35);border-radius:40px;padding:10px 24px}
.selo i{font-style:normal;width:36px;height:36px;border-radius:50%;background:${c.ciano};color:${c.tinta};display:flex;align-items:center;justify-content:center}
.painel h2{font-weight:900;letter-spacing:-.03em;line-height:1.02;margin:26px 0 12px}
.sub{font-size:38px;color:${c.apagado};line-height:1.25}
.diagrama{position:absolute;left:40px;right:40px;top:370px;bottom:30px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;transform:scale(.84);transform-origin:50% 40%}
.aba{position:absolute;display:flex;align-items:center;gap:.45em;padding:0 .7em;border-radius:40px;background:#fff;border:2px solid ${c.linha};box-shadow:0 8px 24px rgba(11,17,32,.08);font-weight:800;white-space:nowrap;overflow:hidden}
.aba i{font-style:normal;flex:none;width:1.5em;height:1.5em;border-radius:50%;background:${c.linha};display:flex;align-items:center;justify-content:center;font-size:.85em}
.aba .ok{display:none;background:${c.ciano}}
.aba.feita{border-color:${c.ciano}}.aba.feita .ok{display:flex}.aba.feita i:first-child{display:none}
.linha{position:absolute;left:90px;right:90px;height:120px;border-radius:30px;background:#fff;border:2px solid ${c.linha};box-shadow:0 10px 30px rgba(11,17,32,.06);display:flex;align-items:center;gap:30px;padding:0 34px;font-size:52px}
.caixa{width:66px;height:66px;border-radius:20px;border:3px solid ${c.ciano};display:flex;align-items:center;justify-content:center}
.comentarios,.perfil{position:absolute;left:90px;right:90px;top:640px;border-radius:40px;background:#fff;color:${c.tinta};padding:40px;box-shadow:${sombra};border:1px solid ${c.borda}}
.cLinha{display:flex;gap:22px;margin-bottom:34px;font-size:30px}.cLinha p{font-size:46px;font-weight:800;margin-top:4px}
.cLinha em{color:#5f6880;font-style:normal;font-size:26px}
.cLinha.resp{margin-left:80px}.cLinha.resp p{font-size:36px;font-weight:600}
.cLinha.fant{height:60px;border-radius:14px;background:#eef1f7;margin-left:100px}
.cursor{color:#0090b0}
.av{flex:none;width:76px;height:76px;border-radius:50%;background:linear-gradient(135deg,#ffb36b,#ff5c7a)}
.av.marca{background:linear-gradient(135deg,#0096c7,${c.violeta});color:#fff;font-weight:900;font-size:40px;display:flex;align-items:center;justify-content:center}
.av.grande{width:150px;height:150px;font-size:76px}
.perfil{text-align:center;display:flex;flex-direction:column;align-items:center;gap:18px}
.perfil b{font-size:50px}.perfil p{font-size:32px;color:#4b5672}
.botao{position:relative;margin-top:18px;width:460px;height:100px;border-radius:24px;background:${c.ciano};color:${c.tinta};font-size:40px;font-weight:900}
.botao span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}
.meme{position:absolute;left:90px;right:90px;top:340px;border-radius:44px;background:#fff;color:${c.tinta};padding:60px 50px;text-align:center;box-shadow:${sombra};border:1px solid ${c.borda}}
.meme h2{font-weight:900;line-height:1.08}
.reacao{font-size:300px;line-height:1.2;margin:20px 0}
.meme p{font-size:48px;font-weight:800;color:#2b3550}
.par{position:absolute;left:80px;right:80px;top:330px;display:flex;flex-direction:column;gap:40px;perspective:1400px}
.lado{border-radius:40px;padding:50px;background:#fff;border:3px solid ${c.linha};box-shadow:${sombra}}
.lado em{font-style:normal;font-size:34px;font-weight:900;letter-spacing:2px}
.lado p{font-size:56px;font-weight:800;line-height:1.15;margin-top:18px}
.ruim em{color:${c.erro}}.bom{border-color:${c.ciano}}.bom em{color:${c.cianoTexto}}
.bloco{position:absolute;left:70px;right:70px;top:300px;bottom:680px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:34px}
.numero{font-size:260px;font-weight:900;line-height:.9;background:linear-gradient(180deg,#0096c7,${c.violeta});-webkit-background-clip:text;color:transparent}
.interroga{font-size:300px;font-weight:900;color:${c.violeta};line-height:.9}
.sub.solto{font-size:44px}
.hist{width:760px;display:flex;flex-direction:column;gap:14px}
.hLinha{display:flex;align-items:center;gap:18px;padding:18px 26px;border-radius:22px;background:#f6f8fc;border:2px solid ${c.linha};font-size:32px;font-weight:700;text-align:left}
.hLinha span{width:16px;height:16px;border-radius:50%;background:${c.violeta}}.hLinha p{flex:1}
.fichaCli{width:760px;display:flex;align-items:center;gap:28px;padding:30px;border-radius:32px;background:#fff;color:${c.tinta};text-align:left;box-shadow:${sombra};border:1px solid ${c.borda}}
.fichaCli b{font-size:44px}.fichaCli p{font-size:30px;color:#5a6480}.fichaCli div{flex:1}
.fichaCli strong{font-size:58px;font-weight:900;color:${c.violeta};max-width:250px;text-align:right;line-height:1}
.tags{display:flex;gap:16px}.tags span{font-size:30px;font-weight:800;padding:14px 24px;border-radius:30px;background:rgba(0,212,255,.14);color:${c.cianoTexto}}
.anel{position:absolute;left:0;top:0}
.contaNum{position:relative;width:600px;height:600px;display:flex;flex-direction:column;align-items:center;justify-content:center}
.contaNum span{position:absolute;font-size:170px;font-weight:900;letter-spacing:-.04em}
.contaNum small{position:absolute;top:400px;font-size:40px;color:${c.apagado};font-weight:700}
.legDiag{font-size:36px;color:${c.apagado};font-weight:700}
.dadoBaixo,.dadoAlto,.dadoGrande,.dadoRel,.dadoMapa{font-size:96px;font-weight:900;letter-spacing:-.03em;background:linear-gradient(90deg,#0096c7,${c.violeta});-webkit-background-clip:text;color:transparent}
.dadoGrande{font-size:200px}
.barras{display:flex;align-items:flex-end;gap:22px;height:520px}
.barra{position:relative;width:86px;border-radius:18px 18px 8px 8px;background:${c.linha}}
.barra.pico{background:linear-gradient(180deg,${c.ciano},${c.violeta})}
.barra em{position:absolute;bottom:100%;left:50%;transform:translateX(-50%);margin-bottom:14px;font-style:normal;white-space:nowrap;font-size:48px;font-weight:900;color:${c.cianoTexto}}
.mapa{position:relative;width:820px;height:640px;border-radius:36px;overflow:hidden;background:#eef2f8;border:2px solid ${c.linha}}
.ruas{position:absolute;inset:0;background-image:linear-gradient(#ffffff 8px,transparent 8px),linear-gradient(90deg,#ffffff 8px,transparent 8px);background-size:110px 110px}
.raio{position:absolute;left:50%;top:50%;border-radius:50%;border:3px dashed rgba(0,150,199,.6);transform:translate(-50%,-50%)}
.rota{position:absolute;inset:0}
.pino{position:absolute;left:375px;top:285px;width:72px;height:72px;border-radius:50%;background:${c.violeta};display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 14px rgba(180,77,245,.2)}
.pino.destino{left:620px;top:110px;width:60px;height:60px;background:#0096c7}
.etq{position:absolute;font-size:28px;font-weight:800;padding:8px 18px;border-radius:20px;background:#fff;box-shadow:0 6px 18px rgba(11,17,32,.1)}
.dadoMapa{position:absolute;left:30px;bottom:20px;font-size:76px}
.relogio{position:relative;width:560px;height:560px;display:flex;align-items:center;justify-content:center}
.relogio svg{position:absolute}.dadoRel{position:relative;top:150px;font-size:70px}
.chat{width:780px;display:flex;flex-direction:column;gap:22px;align-items:flex-start}
.bolha{max-width:640px;font-size:40px;font-weight:700;padding:24px 32px;border-radius:34px 34px 34px 10px;background:#fff;color:${c.tinta};box-shadow:0 10px 30px rgba(11,17,32,.08);border:1px solid ${c.borda}}
.bolha em{display:block;font-style:normal;font-size:22px;color:#6b7489;margin-top:6px;text-align:right}
.digitando{display:flex;gap:10px;padding:26px 30px;border-radius:30px;background:#fff;box-shadow:0 10px 30px rgba(11,17,32,.08)}.digitando i{width:16px;height:16px;border-radius:50%;background:#9aa6bf}
.naoLidas{align-self:center;margin-top:20px;font-size:44px;font-weight:900;padding:18px 34px;border-radius:40px;background:${c.erro};color:#fff}
.janela{position:absolute;left:60px;bottom:70px;width:270px;height:480px;border-radius:36px;overflow:hidden;border:4px solid ${c.ciano};box-shadow:0 30px 80px rgba(11,17,32,.3)}
.janela video{width:100%;height:100%;object-fit:cover}
#legenda{position:absolute;left:40px;right:40px;top:1280px;height:120px;z-index:60}
.pedaco{position:absolute;inset:0;display:flex;justify-content:center;align-items:center;gap:14px;font-size:64px;font-weight:900;letter-spacing:-.02em;text-transform:uppercase;color:${c.tinta}}
.pedaco span{display:inline-block;padding:4px 18px;border-radius:18px}
#assinatura{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;background:${c.fundo};z-index:70}
#assinatura .logo{width:190px;height:190px;border-radius:52px;background:linear-gradient(135deg,${c.ciano},${c.violeta});display:flex;align-items:center;justify-content:center;font-size:120px;font-weight:900;color:#fff}
#assinatura b{font-size:80px;font-weight:900}#assinatura p{font-size:40px;color:${c.apagado}}
`;
}
