// O Reels "explicador": motion design que ensina, um ponto por cena, com diagramas que se montam na frente de
// quem assiste (balança que pesa, barras que sobem, mapa com rota, relógio, funil, conversa chegando...).
// A narração vira legenda palavra por palavra, com a palavra da vez numa pílula ciano.
// Molde: pergunta com o celular recebendo mensagens → "depende de N pontos" → um ponto por cena → resumo marcado → seguir e salvar.
// Cores da FluxDeck em fundo branco (pedido do Felipe em 2026-12-12: todos os vídeos com fundo branco).
// FUNDO é a tinta escura (texto sobre o ciano); TELA é o fundo. Ciano #00d4ff e violeta #b44df5 como destaque.
// Usado por post-reels.js (o vídeo de reserva, quando o do HyperFrames não chega).

const TELA = "#f6f8fc";
const FUNDO = "#0b1120";
const PAINEL = "#ffffff";
const PAINEL_2 = "#eef2f8";
const LINHA = "rgba(11,17,32,.10)";
const CREME = "#0b1120";
const CINZA = "#5a6680";
const ACENTO = "#00d4ff";
const VIOLETA = "#b44df5";
const NASCE = "#7fe9ff";

const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (x) => 1 - (1 - lim(x)) ** 3;
const curva = (x) => {
  const p = lim(x);
  return p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
};
const estalo = (x, forca = 1.7) => {
  const p = lim(x) - 1;
  return 1 + (forca + 1) * p ** 3 + forca * p ** 2;
};
const lerp = (a, b, t) => a + (b - a) * t;
const sorteio = (n) => {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const inter = (t, peso = 600) => `${peso} ${Math.round(t)}px Inter`;

/** O post é do estilo explicador? */
export const ehExplicador = (post) => String(post?.conteudo?.estrutura ?? "").startsWith("explica_");

/** A chamada final pede para seguir ou salvar (e não para comentar uma palavra)? */
export const chamadaDeSeguir = (tela) => !/comenta/i.test(`${tela.titulo} ${tela.texto} ${tela.fala}`) && /segu|salv|curt/i.test(`${tela.titulo} ${tela.texto} ${tela.fala}`);

// ---------- Peças ----------

function painel(ctx, x, y, w, h, r = 44, { cor = PAINEL, borda = LINHA, sombra = 60 } = {}) {
  ctx.save();
  if (sombra) {
    ctx.shadowColor = "rgba(0,0,0,.5)";
    ctx.shadowBlur = sombra;
    ctx.shadowOffsetY = sombra * 0.35;
  }
  ctx.fillStyle = cor;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.restore();
  if (borda) {
    ctx.save();
    ctx.strokeStyle = borda;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.stroke();
    ctx.restore();
  }
}

function pilula(ctx, texto, cx, cy, { tam = 30, cor = ACENTO, fundo = "rgba(0,212,255,.13)", borda = "rgba(0,212,255,.45)", peso = 700, ponto = false } = {}) {
  ctx.save();
  ctx.font = inter(tam, peso);
  const w = ctx.measureText(texto).width + tam * 1.5 + (ponto ? tam * 0.9 : 0);
  const h = tam * 1.9;
  ctx.fillStyle = fundo;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - h / 2, w, h, h / 2);
  ctx.fill();
  if (borda) {
    ctx.strokeStyle = borda;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (ponto) {
    ctx.fillStyle = cor;
    ctx.beginPath();
    ctx.arc(cx - w / 2 + tam * 0.95, cy, tam * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = cor;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(texto, cx + (ponto ? tam * 0.45 : 0), cy + 1);
  ctx.restore();
  return w;
}

function quebrar(ctx, texto, largura) {
  const linhas = [];
  let atual = "";
  for (const p of String(texto ?? "").split(/\s+/).filter(Boolean)) {
    const t = atual ? `${atual} ${p}` : p;
    if (ctx.measureText(t).width > largura && atual) {
      linhas.push(atual);
      atual = p;
    } else atual = t;
  }
  if (atual) linhas.push(atual);
  return linhas;
}

/** O maior tamanho de título que cabe na largura e na altura. */
function medirTitulo(ctx, texto, { largura, alturaMax, maior, menor, peso = 800, entre = 1.08 }) {
  let tamanho = maior;
  for (; tamanho > menor; tamanho -= 4) {
    ctx.font = inter(tamanho, peso);
    const linhas = quebrar(ctx, texto, largura);
    if (linhas.length * tamanho * entre <= alturaMax && linhas.every((l) => ctx.measureText(l).width <= largura)) break;
  }
  ctx.font = inter(tamanho, peso);
  const linhas = quebrar(ctx, texto, largura);
  return { tamanho, linhas, altura: linhas.length * tamanho * entre, entre, peso };
}

/** Título em negrito: cada palavra salta no lugar; as do destaque ficam ciano. */
function titulo(ctx, m, { x, y, largura, destaque = "", local, atraso = 0, passo = 0.06, centro = true, cor = CREME }) {
  const marcadas = new Set(String(destaque).split(/\s+/).map(semAcento).filter(Boolean));
  ctx.font = inter(m.tamanho, m.peso);
  const espaco = ctx.measureText(" ").width;
  const alt = m.tamanho * m.entre;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  let k = 0;
  m.linhas.forEach((linha, li) => {
    const pal = linha.split(" ");
    const larg = pal.map((p) => ctx.measureText(p).width);
    let xx = centro ? x + (largura - larg.reduce((s, l) => s + l, 0) - espaco * (pal.length - 1)) / 2 : x;
    const cy = y + li * alt + alt / 2;
    pal.forEach((p, n) => {
      const q = lim((local - atraso - k * passo) / 0.3);
      if (q > 0) {
        const e = estalo(q, 2);
        ctx.save();
        ctx.globalAlpha *= lim(q * 3);
        ctx.translate(xx + larg[n] / 2, cy + (1 - suave(q)) * m.tamanho * 0.35);
        ctx.scale(0.7 + 0.3 * e, 0.7 + 0.3 * e);
        ctx.fillStyle = marcadas.has(semAcento(p)) ? ACENTO : cor;
        ctx.fillText(p, -larg[n] / 2, 0);
        ctx.restore();
      }
      xx += larg[n] + espaco;
      k++;
    });
  });
  return y + m.linhas.length * alt;
}

function linhaDeApoio(ctx, texto, { cx, y, largura, tam = 40, local, inicio = 0, cor = CINZA }) {
  if (!texto) return y;
  ctx.font = inter(tam, 500);
  const linhas = quebrar(ctx, texto, largura).slice(0, 2);
  linhas.forEach((l, i) => {
    const p = suave((local - inicio - i * 0.08) / 0.3);
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.fillStyle = cor;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(l, cx, y + i * tam * 1.3 + (1 - p) * 14);
    ctx.restore();
  });
  return y + linhas.length * tam * 1.3;
}

function seta(ctx, x, y, alt = 90, escala = 1) {
  const s = (alt / 30) * escala;
  const pts = [[3, 2], [3, 21.5], [7.9, 17.2], [11.2, 24.6], [14.2, 23.3], [10.9, 16], [17.5, 16]];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.translate(-3, -2);
  ctx.beginPath();
  pts.forEach(([a, b], i) => ctx[i ? "lineTo" : "moveTo"](a, b));
  ctx.closePath();
  ctx.fillStyle = "#0b0b0b";
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1.6;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.restore();
}

function marca(ctx, x, y, r, p, cor = ACENTO) {
  if (p <= 0) return;
  ctx.save();
  ctx.strokeStyle = cor;
  ctx.lineWidth = r * 0.26;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const a = [x - r * 0.5, y + r * 0.02];
  const b = [x - r * 0.12, y + r * 0.4];
  const c = [x + r * 0.55, y - r * 0.38];
  ctx.beginPath();
  ctx.moveTo(...a);
  const p1 = lim(p / 0.4);
  ctx.lineTo(lerp(a[0], b[0], p1), lerp(a[1], b[1], p1));
  if (p > 0.4) {
    const p2 = lim((p - 0.4) / 0.6);
    ctx.lineTo(lerp(b[0], c[0], p2), lerp(b[1], c[1], p2));
  }
  ctx.stroke();
  ctx.restore();
}

function coracao(ctx, x, y, s, cor) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 24, s / 24);
  ctx.translate(-12, -12);
  ctx.beginPath();
  ctx.moveTo(12, 20.6);
  ctx.bezierCurveTo(9, 18.6, 2.6, 14.4, 2.6, 9.1);
  ctx.bezierCurveTo(2.6, 6.1, 4.9, 4, 7.5, 4);
  ctx.bezierCurveTo(9.4, 4, 11, 5, 12, 6.8);
  ctx.bezierCurveTo(13, 5, 14.6, 4, 16.5, 4);
  ctx.bezierCurveTo(19.1, 4, 21.4, 6.1, 21.4, 9.1);
  ctx.bezierCurveTo(21.4, 14.4, 15, 18.6, 12, 20.6);
  ctx.closePath();
  ctx.fillStyle = cor;
  ctx.fill();
  ctx.restore();
}

function salvar(ctx, x, y, s, cheio, cor) {
  ctx.save();
  ctx.translate(x - s / 2, y - s * 0.62);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(s, 0); ctx.lineTo(s, s * 1.24); ctx.lineTo(s / 2, s * 0.86); ctx.lineTo(0, s * 1.24); ctx.closePath();
  ctx.lineJoin = "round";
  if (cheio) {
    ctx.fillStyle = cor;
    ctx.fill();
  }
  ctx.strokeStyle = cor;
  ctx.lineWidth = s * 0.12;
  ctx.stroke();
  ctx.restore();
}

function faiscas(ctx, x, y, p, seed, n = 12, alcance = 170, cor = NASCE) {
  if (p <= 0 || p >= 1) return;
  ctx.save();
  ctx.fillStyle = cor;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + sorteio(seed + k);
    const d = suave(p) * alcance * (0.5 + sorteio(seed + k + 9) * 0.5);
    ctx.globalAlpha = 1 - p;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 3 + sorteio(seed + k + 3) * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Ícone pequeno de cada diagrama (nos cartões da cena "fatores"). */
function icone(ctx, tipo, x, y, s, cor = ACENTO) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = cor;
  ctx.fillStyle = cor;
  ctx.lineWidth = s * 0.09;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const r = s / 2;
  ctx.beginPath();
  if (tipo === "balanca") {
    ctx.moveTo(-r, -r * 0.4); ctx.lineTo(r, -r * 0.4); ctx.moveTo(0, -r * 0.7); ctx.lineTo(0, r * 0.7); ctx.moveTo(-r * 0.4, r * 0.7); ctx.lineTo(r * 0.4, r * 0.7);
    ctx.moveTo(-r, -r * 0.4); ctx.lineTo(-r * 1.2, r * 0.15); ctx.lineTo(-r * 0.8, r * 0.15); ctx.closePath();
    ctx.moveTo(r, -r * 0.4); ctx.lineTo(r * 0.8, r * 0.15); ctx.lineTo(r * 1.2, r * 0.15); ctx.closePath();
    ctx.stroke();
  } else if (tipo === "barras") {
    [[-0.7, 0.3], [-0.1, 0.9], [0.5, 0.55]].forEach(([bx, bh]) => ctx.rect(bx * r, r * 0.8 - bh * r * 1.6, r * 0.42, bh * r * 1.6));
    ctx.fill();
  } else if (tipo === "mapa") {
    ctx.arc(0, -r * 0.25, r * 0.55, Math.PI, 0);
    ctx.lineTo(0, r * 0.95);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PAINEL;
    ctx.beginPath();
    ctx.arc(0, -r * 0.25, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (tipo === "cliente") {
    ctx.arc(0, -r * 0.35, r * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, r * 0.75, r * 0.75, r * 0.5, 0, Math.PI, 0);
    ctx.fill();
  } else if (tipo === "relogio") {
    ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
    ctx.moveTo(0, 0); ctx.lineTo(0, -r * 0.5); ctx.moveTo(0, 0); ctx.lineTo(r * 0.38, r * 0.2);
    ctx.stroke();
  } else if (tipo === "funil") {
    ctx.moveTo(-r, -r * 0.8); ctx.lineTo(r, -r * 0.8); ctx.lineTo(r * 0.2, r * 0.15); ctx.lineTo(r * 0.2, r * 0.85); ctx.lineTo(-r * 0.2, r * 0.6); ctx.lineTo(-r * 0.2, r * 0.15); ctx.closePath();
    ctx.fill();
  } else if (tipo === "conversa") {
    ctx.roundRect(-r, -r * 0.75, r * 2, r * 1.3, r * 0.4);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, r * 0.5); ctx.lineTo(-r * 0.75, r); ctx.lineTo(-r * 0.05, r * 0.5);
    ctx.fill();
  } else {
    ctx.font = inter(s * 0.95, 800);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("#", 0, s * 0.04);
  }
  ctx.restore();
}

// ---------- Fundo e legenda ----------

/** Fundo do explicador: azul da marca, grade de pontos que anda devagar e duas luzes (ciano e violeta). */
export function fundoExplicador(ctx, w, h, t, pulso = 0, lado = 0) {
  ctx.fillStyle = TELA;
  ctx.fillRect(0, 0, w, h);
  const luz = (x, y, r, cor, forca) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, cor.replace("A", forca.toFixed(3)));
    g.addColorStop(1, cor.replace("A", "0"));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  };
  luz(w * (0.15 + lado * 0.1) + Math.sin(t * 0.35) * 90, h * 0.12, 950, "rgba(0,170,230,A)", 0.13 + 0.06 * pulso);
  luz(w * (0.9 - lado * 0.1) + Math.cos(t * 0.3) * 80, h * 0.92, 1000, "rgba(180,77,245,A)", 0.11 + 0.05 * pulso);
  const passo = 60;
  const dx = (t * 9) % passo;
  const dy = (t * 14) % passo;
  ctx.fillStyle = "rgba(11,17,32,.07)";
  for (let y = -passo + dy; y < h + passo; y += passo) {
    for (let x = -passo + dx; x < w + passo; x += passo) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// A voz começa 0,12 s depois da cena e cada cena ganha 0,45 s de respiro no fim (veja arquivos.js).
const INICIO_DA_FALA = 0.12;
const RESPIRO = 0.45;

/** Os pedaços da legenda: até 3 palavras e até a largura da tela. */
export function pedacosDaLegenda(fala, medirLargura, largura = 900) {
  const palavras = String(fala ?? "").split(/\s+/).filter(Boolean);
  const pedacos = [];
  let atual = [];
  for (const p of palavras) {
    const tentativa = [...atual, p];
    if (atual.length && (atual.length >= 3 || medirLargura(tentativa.join(" ")) > largura)) {
      pedacos.push(atual);
      atual = [p];
    } else atual = tentativa;
    // Termina o pedaço na pontuação: a frase seguinte começa limpa.
    if (/[.!?,:;]$/.test(p) && atual.length) {
      pedacos.push(atual);
      atual = [];
    }
  }
  if (atual.length) pedacos.push(atual);
  return pedacos;
}

/**
 * A legenda da narração, palavra por palavra (como nos Reels que mais engajam): o pedaço da vez no meio da
 * faixa e a palavra falada numa pílula ciano. O tempo de cada palavra é estimado pelo tamanho dela.
 */
export function legendaViva(ctx, { w, tela, local, dur, y, duracaoFala: medida = null }) {
  const fala = String(tela.fala ?? "").trim();
  if (!fala || !Number.isFinite(dur)) return;
  const tam = 60;
  ctx.save();
  ctx.font = inter(tam, 800);
  const maiuscula = (s) => s.toLocaleUpperCase("pt-BR").replace(/[.,!?;:"“”]/g, "");
  const pedacos = pedacosDaLegenda(fala, (s) => ctx.measureText(maiuscula(s)).width, w - 220);
  const palavras = pedacos.flat();
  const pesos = palavras.map((p) => p.length + 3);
  const total = pesos.reduce((s, x) => s + x, 0);
  // Com a narração pronta, vale a duração real da fala; sem ela (prévia do painel), a cena menos o respiro.
  const duracaoFala = medida > 0 ? medida : Math.max(0.6, dur - RESPIRO - INICIO_DA_FALA);
  const tempo = local - INICIO_DA_FALA;
  if (tempo < 0 || tempo > duracaoFala + 0.25) {
    ctx.restore();
    return;
  }
  let acumulado = 0;
  let ativa = palavras.length - 1;
  for (let k = 0; k < palavras.length; k++) {
    if (tempo < ((acumulado + pesos[k]) / total) * duracaoFala) {
      ativa = k;
      break;
    }
    acumulado += pesos[k];
  }
  let contador = 0;
  let pedaco = pedacos[0];
  let primeira = 0;
  for (const p of pedacos) {
    if (ativa < contador + p.length) {
      pedaco = p;
      primeira = contador;
      break;
    }
    contador += p.length;
  }
  const inicioDoPedaco = (pesos.slice(0, primeira).reduce((s, x) => s + x, 0) / total) * duracaoFala;
  const q = estalo((tempo - inicioDoPedaco) / 0.18, 2.4);
  const textos = pedaco.map(maiuscula);
  const espaco = ctx.measureText(" ").width;
  const larguras = textos.map((t) => ctx.measureText(t).width);
  const totalL = larguras.reduce((s, l) => s + l, 0) + espaco * (textos.length - 1);
  ctx.translate(w / 2, y);
  ctx.scale(0.86 + 0.14 * q, 0.86 + 0.14 * q);
  let x = -totalL / 2;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  textos.forEach((t, n) => {
    const daVez = primeira + n === ativa;
    if (daVez) {
      ctx.fillStyle = ACENTO;
      ctx.beginPath();
      ctx.roundRect(x - 16, -tam * 0.66, larguras[n] + 32, tam * 1.32, 18);
      ctx.fill();
    }
    ctx.lineJoin = "round";
    ctx.lineWidth = 12;
    // Fundo branco: sem contorno escuro, que embola as letras.
    ctx.fillStyle = daVez ? FUNDO : CREME;
    ctx.fillText(t, x, 2);
    x += larguras[n] + espaco;
  });
  ctx.restore();
}

// ---------- Cenas ----------
// c: { ctx, w, h, t, local, dur, tela, telas, i, area, id, empresa, logo, parado }

const NOTIFICACOES = ["Tem horário hoje?", "Qual o valor?", "Ainda tá aberto?"];

/** O horário do relógio do celular: o que o roteiro disser (22h, 23:40) ou um horário de noite. */
export function horaDoCelular(tela, id = 0) {
  const texto = `${tela.dado ?? ""} ${tela.titulo ?? ""} ${tela.fala ?? ""}`;
  const m = texto.match(/\b([01]?\d|2[0-3])\s*(?:h|:)\s*([0-5]\d)?/i);
  if (m) return `${m[1].padStart(2, "0")}:${m[2] ?? String(10 + (id % 40)).padStart(2, "0")}`;
  return `23:${String(10 + (id % 45)).padStart(2, "0")}`;
}

/** Capa: a pergunta no alto e um celular que recebe as mensagens do cliente, uma atrás da outra. */
function capaCelular(c) {
  const { ctx, area: a, local, tela, id, t } = c;
  const m = medirTitulo(ctx, tela.titulo, { largura: a.largura - 20, alturaMax: Math.min(420, (a.base - a.topo) * 0.34), maior: 118, menor: 60 });
  const fimT = titulo(ctx, m, { x: a.x + 10, y: a.topo + 10, largura: a.largura - 20, destaque: tela.destaque, local, atraso: 0.04, passo: 0.07 });
  const livre = a.base - fimT - 90;
  const escala = lim(livre / 1020, 0.3, 1);
  const pw = 560 * escala;
  const ph = 1000 * escala;
  const px = a.x + (a.largura - pw) / 2;
  const sobe = c.parado ? 1 : curva((local - 0.2) / 0.5);
  const py = fimT + 50 + (1 - sobe) * 900 + Math.sin(t * 1.3) * 6 * sobe;
  ctx.save();
  ctx.globalAlpha *= lim(sobe * 2);
  ctx.translate(px + pw / 2, py + ph / 2);
  ctx.rotate((1 - sobe) * 0.12);
  ctx.translate(-pw / 2, -ph / 2);
  ctx.shadowColor = "rgba(0,212,255,.25)";
  ctx.shadowBlur = 90;
  ctx.fillStyle = "#05070d";
  ctx.beginPath();
  ctx.roundRect(0, 0, pw, ph, 76 * escala);
  ctx.fill();
  ctx.shadowBlur = 0;
  const borda = 16 * escala;
  const tela2 = ctx.createLinearGradient(0, 0, 0, ph);
  tela2.addColorStop(0, "#1b2a4e");
  tela2.addColorStop(0.55, "#191f44");
  tela2.addColorStop(1, "#3a1d5c");
  ctx.fillStyle = tela2;
  ctx.beginPath();
  ctx.roundRect(borda, borda, pw - borda * 2, ph - borda * 2, 62 * escala);
  ctx.fill();
  ctx.fillStyle = "#05070d";
  ctx.beginPath();
  ctx.roundRect(pw / 2 - 70 * escala, borda + 16 * escala, 140 * escala, 40 * escala, 20 * escala);
  ctx.fill();
  ctx.fillStyle = "rgba(241,245,249,.75)";
  ctx.font = inter(26 * escala, 600);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("quarta-feira", pw / 2, 120 * escala);
  ctx.fillStyle = CREME;
  ctx.font = inter(150 * escala, 700);
  ctx.fillText(horaDoCelular(tela, id), pw / 2, 225 * escala);
  const lista = (tela.rotulos?.length ? tela.rotulos : NOTIFICACOES).slice(0, 3);
  lista.forEach((texto, k) => {
    const q = c.parado ? 1 : estalo((local - 0.75 - k * 0.32) / 0.3, 1.4);
    if (q <= 0) return;
    const ny = 330 * escala + k * 150 * escala;
    const nx = borda + 24 * escala;
    const nw = pw - borda * 2 - 48 * escala;
    ctx.save();
    ctx.globalAlpha *= lim(q * 2);
    ctx.translate(pw / 2, ny);
    ctx.scale(q, q);
    ctx.translate(-pw / 2, -ny);
    ctx.fillStyle = "rgba(241,245,249,.16)";
    ctx.beginPath();
    ctx.roundRect(nx, ny, nw, 128 * escala, 30 * escala);
    ctx.fill();
    ctx.fillStyle = ACENTO;
    ctx.beginPath();
    ctx.roundRect(nx + 22 * escala, ny + 26 * escala, 74 * escala, 74 * escala, 20 * escala);
    ctx.fill();
    icone(ctx, "conversa", nx + 59 * escala, ny + 63 * escala, 38 * escala, FUNDO);
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(241,245,249,.7)";
    ctx.font = inter(24 * escala, 600);
    ctx.fillText("Nova mensagem", nx + 118 * escala, ny + 42 * escala);
    ctx.textAlign = "right";
    ctx.fillText("agora", nx + nw - 24 * escala, ny + 42 * escala);
    ctx.textAlign = "left";
    ctx.fillStyle = CREME;
    ctx.font = inter(32 * escala, 700);
    let txt = texto;
    while (ctx.measureText(txt).width > nw - 150 * escala && txt.length > 4) txt = `${txt.slice(0, -2).trim()}…`;
    ctx.fillText(txt, nx + 118 * escala, ny + 86 * escala);
    ctx.restore();
  });
  // O contador de mensagens sem resposta não para de subir.
  const q = c.parado ? 1 : suave((local - 1.8) / 0.3);
  if (q > 0) {
    const n = c.parado ? 12 : 3 + Math.floor(lim((local - 1.8) / 2) * 9);
    ctx.globalAlpha *= q;
    ctx.fillStyle = VIOLETA;
    ctx.beginPath();
    ctx.roundRect(pw / 2 - 170 * escala, 820 * escala, 340 * escala, 70 * escala, 35 * escala);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = inter(30 * escala, 700);
    ctx.textAlign = "center";
    ctx.fillText(`+${n} sem resposta`, pw / 2, 856 * escala);
  }
  ctx.restore();
}

/** Os pontos do explicador: os da cena (rotulos) ou, sem eles, os títulos das cenas "fator". */
const pontosDoVideo = (tela, telas) => (tela.rotulos?.length >= 2 ? tela.rotulos : telas.filter((x) => x.visual === "fator").map((x) => x.titulo)).slice(0, 5);
const diagramaDoPonto = (telas, k, id) => telas.filter((x) => x.visual === "fator")[k]?.diagrama ?? RODIZIO[(id + k) % RODIZIO.length];

/** "Depende de N pontos": o título salta e os cartões dos pontos chegam em leque, cada um com o seu ícone. */
function fatoresLeque(c) {
  const { ctx, area: a, local, tela, telas, id, t } = c;
  const pontos = pontosDoVideo(tela, telas);
  const n = Math.max(1, pontos.length);
  const curto = a.base - a.topo < 800;
  const m = medirTitulo(ctx, tela.titulo, { largura: a.largura, alturaMax: curto ? 200 : 330, maior: curto ? 96 : 132, menor: 56 });
  const altTexto = tela.texto ? 70 : 0;
  // Os cartões ficam com o que sobra embaixo do título, sem passar da área (o avatar pode estar logo abaixo).
  const altCartao = lim(a.base - a.topo - m.altura - altTexto - 90, 150, 330);
  const bloco = m.altura + altTexto + 90 + altCartao;
  const y0 = Math.max(a.topo, a.topo + (a.base - a.topo - bloco) / 2);
  const fimT = titulo(ctx, m, { x: a.x, y: y0, largura: a.largura, destaque: tela.destaque, local, atraso: 0.02, passo: 0.08 });
  const fimA = linhaDeApoio(ctx, tela.texto, { cx: a.x + a.largura / 2, y: fimT + 18, largura: a.largura, tam: 42, local, inicio: 0.3 });
  const gap = 22;
  const larg = Math.min(300, (a.largura - gap * (n - 1)) / n);
  const total = larg * n + gap * (n - 1);
  const yC = fimA + 70;
  pontos.forEach((p, k) => {
    const q = estalo((local - 0.45 - k * 0.16) / 0.36, 1.6);
    if (q <= 0) return;
    const x = a.x + (a.largura - total) / 2 + k * (larg + gap);
    const giro = ((k - (n - 1) / 2) * 0.05) * (2 - q) + Math.sin(t * 1.4 + k) * 0.012;
    const flutua = Math.sin(t * 1.7 + k * 1.3) * 8;
    ctx.save();
    ctx.globalAlpha *= lim(q * 2);
    ctx.translate(x + larg / 2, yC + altCartao / 2 + (1 - q) * 500 + flutua);
    ctx.rotate(giro);
    ctx.translate(-larg / 2, -altCartao / 2);
    painel(ctx, 0, 0, larg, altCartao, 30, { cor: PAINEL_2, sombra: 40 });
    const g = ctx.createLinearGradient(0, 0, larg, 0);
    g.addColorStop(0, ACENTO);
    g.addColorStop(1, VIOLETA);
    ctx.fillStyle = g;
    ctx.font = inter(Math.min(130, larg * 0.5), 900);
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillText(String(k + 1), 24, 18);
    icone(ctx, diagramaDoPonto(telas, k, id), larg - 52, 60, Math.min(54, larg * 0.2), k % 2 ? VIOLETA : ACENTO);
    ctx.fillStyle = CREME;
    const mT = medirTitulo(ctx, p, { largura: larg - 40, alturaMax: altCartao * 0.38, maior: 44, menor: 22, peso: 700, entre: 1.1 });
    ctx.font = inter(mT.tamanho, 700);
    mT.linhas.forEach((l, li) => ctx.fillText(l, 22, altCartao - 24 - mT.altura + li * mT.tamanho * mT.entre));
    ctx.restore();
  });
}

const RODIZIO = ["balanca", "barras", "mapa", "relogio", "cliente", "funil", "conversa", "contador"];

/** Um ponto explicado: o selo "PONTO 2 DE 4", o nome grande, a pergunta que ele responde e o diagrama se montando. */
function fatorPainel(c) {
  const { ctx, area: a, local, tela, telas, i, id } = c;
  const fatores = telas.filter((x) => x.visual === "fator");
  const k = telas.slice(0, i + 1).filter((x) => x.visual === "fator").length;
  const p = suave(local / 0.3);
  const x = a.x;
  const y = a.topo;
  const w = a.largura;
  const h = a.base - a.topo;
  ctx.save();
  ctx.globalAlpha *= p;
  ctx.translate(0, (1 - p) * 120);
  painel(ctx, x, y, w, h, 48);
  const compacto = h < 900;
  pilula(ctx, `PONTO ${k} DE ${Math.max(k, fatores.length)}`, x + w / 2, y + (compacto ? 56 : 76), { tam: compacto ? 24 : 28, cor: ACENTO, ponto: true });
  const m = medirTitulo(ctx, tela.titulo, { largura: w - 100, alturaMax: compacto ? 120 : 230, maior: compacto ? 92 : 128, menor: 52 });
  const fimT = titulo(ctx, m, { x: x + 50, y: y + (compacto ? 96 : 130), largura: w - 100, destaque: tela.destaque, local, atraso: 0.1, passo: 0.08 });
  const fimA = linhaDeApoio(ctx, tela.texto, { cx: x + w / 2, y: fimT + 10, largura: w - 120, tam: compacto ? 32 : 40, local, inicio: 0.25 });
  const caixaD = { x: x + 40, y: fimA + 30, w: w - 80, h: y + h - 40 - (fimA + 30) };
  const tipo = tela.diagrama && DIAGRAMAS[tela.diagrama] ? tela.diagrama : RODIZIO[(id + k - 1) % RODIZIO.length];
  if (caixaD.h > 160) {
    // Nada do diagrama sai da caixa dele: embaixo vem a legenda ou o quadro do avatar.
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(caixaD.x - 30, caixaD.y - 10, caixaD.w + 60, caixaD.h + 30, 30);
    ctx.clip();
    DIAGRAMAS[tipo](ctx, caixaD, { local: c.parado ? 99 : local, t: c.t, tela, id: id + i });
    ctx.restore();
  }
  ctx.restore();
}

// ---------- Diagramas ----------
// d(ctx, caixa, { local, t, tela, id }): tudo dentro da caixa, montado entre 0,35 s e 2,3 s de cena.

const rotulo = (tela, k, padrao) => tela.rotulos?.[k] || padrao;

function textoCentral(ctx, texto, x, y, tam, cor = CREME, peso = 800, larguraMax = Infinity) {
  ctx.font = inter(tam, peso);
  while (ctx.measureText(texto).width > larguraMax && tam > 18) ctx.font = inter((tam -= 2), peso);
  ctx.fillStyle = cor;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(texto, x, y);
}

const DIAGRAMAS = {
  // Uma balança: o peso com o número cai num dos lados e ela pende para ele.
  balanca(ctx, b, { local, t, tela }) {
    const cx = b.x + b.w / 2;
    const s = Math.min(b.w / 820, b.h / 520);
    const py = b.y + b.h * 0.42;
    const base = suave((local - 0.3) / 0.3);
    ctx.save();
    ctx.globalAlpha *= base;
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.moveTo(cx, py); ctx.lineTo(cx - 70 * s, b.y + b.h * 0.9); ctx.lineTo(cx + 70 * s, b.y + b.h * 0.9); ctx.closePath();
    ctx.fill();
    ctx.fillRect(cx - 170 * s, b.y + b.h * 0.9 - 4, 340 * s, 12 * s);
    const cai = curva((local - 0.95) / 0.35);
    const ang = -0.2 * estalo((local - 1.25) / 0.5, 1.2) + Math.sin(t * 2) * 0.008 * cai;
    const braco = 330 * s;
    const ponta = (lado) => ({ x: cx + Math.cos(ang) * braco * lado, y: py + Math.sin(ang) * braco * lado });
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 14 * s;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(ponta(-1).x, ponta(-1).y); ctx.lineTo(ponta(1).x, ponta(1).y);
    ctx.stroke();
    ctx.fillStyle = ACENTO;
    ctx.beginPath(); ctx.arc(cx, py, 16 * s, 0, Math.PI * 2); ctx.fill();
    [-1, 1].forEach((lado, n) => {
      const pt = ponta(lado);
      const prato = pt.y + 120 * s;
      ctx.strokeStyle = "rgba(226,232,240,.6)";
      ctx.lineWidth = 4 * s;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y); ctx.lineTo(pt.x - 80 * s, prato);
      ctx.moveTo(pt.x, pt.y); ctx.lineTo(pt.x + 80 * s, prato);
      ctx.stroke();
      ctx.fillStyle = n === 0 ? ACENTO : VIOLETA;
      ctx.beginPath();
      ctx.ellipse(pt.x, prato, 100 * s, 18 * s, 0, 0, Math.PI);
      ctx.fill();
      textoCentral(ctx, rotulo(tela, n, n === 0 ? "Opção A" : "Opção B"), pt.x, prato + 62 * s, 38 * s, CREME, 700, 240 * s);
      // O peso com o número cai no lado da esquerda.
      if (n === 0 && local > 0.9) {
        const alvoY = prato - 56 * s;
        const yy = lerp(b.y - 60, alvoY, cai);
        const largura = Math.max(170 * s, (ctx.measureText(tela.dado || "").width || 0) + 50 * s);
        ctx.save();
        ctx.globalAlpha *= lim((local - 0.9) / 0.12);
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.roundRect(pt.x - largura / 2, yy - 44 * s, largura, 88 * s, 18 * s);
        ctx.fill();
        textoCentral(ctx, tela.dado || "+", pt.x, yy, 42 * s, FUNDO, 800, largura - 20 * s);
        ctx.restore();
        faiscas(ctx, pt.x, alvoY + 40 * s, (local - 1.28) / 0.5, 7, 10, 150 * s);
      }
    });
    ctx.restore();
  },

  // As barras dos horários: quase todas baixas, e o pico sobe aceso com o número em cima.
  barras(ctx, b, { local, t, tela, id }) {
    const n = 12;
    const picos = [7 + (id % 2), 8 + (id % 2)];
    const gap = b.w * 0.022;
    const lb = (b.w - gap * (n - 1)) / n;
    const chao = b.y + b.h - 60;
    const alto = b.h - 250;
    ctx.save();
    ctx.strokeStyle = "rgba(148,163,184,.35)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(b.x, chao + 6); ctx.lineTo(b.x + b.w, chao + 6); ctx.stroke();
    for (let k = 0; k < n; k++) {
      const pico = picos.includes(k);
      const alvo = pico ? (k === picos[1] ? 1 : 0.84) : 0.12 + sorteio(k + id) * 0.2;
      const q = estalo((local - 0.35 - k * 0.05) / 0.4, 1.3);
      const hh = Math.max(6, alto * alvo * q * (1 + (pico ? Math.sin(t * 3 + k) * 0.015 : 0)));
      const x = b.x + k * (lb + gap);
      if (pico) {
        ctx.shadowColor = "rgba(0,212,255,.6)";
        ctx.shadowBlur = 30;
      }
      ctx.fillStyle = pico ? ACENTO : "rgba(148,163,184,.32)";
      ctx.beginPath();
      ctx.roundRect(x, chao - hh, lb, hh, [lb * 0.3, lb * 0.3, 4, 4]);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    const q = estalo((local - 1.25) / 0.35, 1.6);
    if (q > 0) {
      const xm = b.x + (picos[0] + 1) * (lb + gap) - gap / 2;
      const yTopo = chao - alto - 30;
      ctx.globalAlpha *= lim(q * 2);
      ctx.strokeStyle = VIOLETA;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(xm - lb, yTopo + 14); ctx.lineTo(xm - lb, yTopo); ctx.lineTo(xm + lb, yTopo); ctx.lineTo(xm + lb, yTopo + 14);
      ctx.stroke();
      ctx.save();
      ctx.translate(xm, yTopo - 60);
      ctx.scale(q, q);
      pilula(ctx, tela.dado || "o pico", 0, 0, { tam: 40, cor: "#fff", fundo: VIOLETA, borda: null, peso: 800 });
      ctx.restore();
      if (tela.rotulos?.[0]) textoCentral(ctx, tela.rotulos[0], xm, yTopo - 130, 30, CINZA, 600, b.w * 0.6);
    }
    ctx.restore();
  },

  // O mapa do bairro: a loja no meio, o raio pulsando e a rota que se desenha até o cliente, com o tempo no canto.
  mapa(ctx, b, { local, t, tela, id }) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 30);
    ctx.clip();
    ctx.fillStyle = "#0e1628";
    ctx.fillRect(b.x, b.y, b.w, b.h);
    const p = suave((local - 0.3) / 0.4);
    ctx.strokeStyle = `rgba(148,163,184,${0.18 * p})`;
    ctx.lineWidth = 10;
    for (let k = 1; k < 7; k++) {
      const yy = b.y + (b.h / 7) * k + sorteio(k + id) * 20;
      ctx.beginPath(); ctx.moveTo(b.x, yy); ctx.lineTo(b.x + b.w * p, yy); ctx.stroke();
    }
    for (let k = 1; k < 6; k++) {
      const xx = b.x + (b.w / 6) * k + sorteio(k + id + 9) * 20;
      ctx.beginPath(); ctx.moveTo(xx, b.y); ctx.lineTo(xx, b.y + b.h * p); ctx.stroke();
    }
    const o = { x: b.x + b.w * 0.36, y: b.y + b.h * 0.58 };
    const d = { x: b.x + b.w * 0.8, y: b.y + b.h * 0.24 };
    for (let k = 0; k < 3; k++) {
      const f = ((t * 0.5 + k / 3) % 1);
      ctx.strokeStyle = `rgba(0,212,255,${0.45 * (1 - f) * p})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(o.x, o.y, 40 + f * Math.min(b.w, b.h) * 0.5, 0, Math.PI * 2); ctx.stroke();
    }
    const rota = [o, { x: o.x, y: b.y + b.h * 0.4 }, { x: b.x + b.w * 0.62, y: b.y + b.h * 0.4 }, { x: b.x + b.w * 0.62, y: d.y }, d];
    const comp = rota.slice(1).map((pt, k) => Math.hypot(pt.x - rota[k].x, pt.y - rota[k].y));
    const totalR = comp.reduce((s, x) => s + x, 0);
    let falta = curva((local - 0.75) / 0.9) * totalR;
    ctx.strokeStyle = ACENTO;
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash([2, 18]);
    ctx.beginPath();
    ctx.moveTo(o.x, o.y);
    let fim = o;
    for (let k = 0; k < comp.length && falta > 0; k++) {
      const f = Math.min(1, falta / comp[k]);
      fim = { x: lerp(rota[k].x, rota[k + 1].x, f), y: lerp(rota[k].y, rota[k + 1].y, f) };
      ctx.lineTo(fim.x, fim.y);
      falta -= comp[k];
    }
    ctx.stroke();
    ctx.setLineDash([]);
    if (local > 0.75) {
      ctx.fillStyle = VIOLETA;
      ctx.beginPath(); ctx.arc(fim.x, fim.y, 13, 0, Math.PI * 2); ctx.fill();
    }
    const pino = (pt, cor, q) => {
      if (q <= 0) return;
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.scale(q, q);
      icone(ctx, "mapa", 0, -34, 76, cor);
      ctx.restore();
    };
    pino(o, ACENTO, estalo((local - 0.4) / 0.3));
    pino(d, VIOLETA, estalo((local - 1.5) / 0.3));
    const q1 = suave((local - 0.5) / 0.3);
    ctx.globalAlpha *= q1;
    textoCentral(ctx, rotulo(tela, 0, "Você"), o.x, o.y + 46, 30, CREME, 700, 260);
    ctx.globalAlpha = q1 * suave((local - 1.6) / 0.3);
    textoCentral(ctx, rotulo(tela, 1, "Cliente"), d.x, d.y + 46, 30, CREME, 700, 260);
    ctx.globalAlpha = 1;
    ctx.restore();
    // O cronômetro no canto.
    const q = estalo((local - 0.6) / 0.3);
    if (q > 0 && tela.dado) {
      ctx.save();
      ctx.translate(b.x + 30, b.y + 30);
      ctx.scale(q, q);
      ctx.font = inter(54, 800);
      const lw = ctx.measureText(tela.dado).width + 110;
      painel(ctx, 0, 0, lw, 100, 24, { cor: "#fff", borda: null, sombra: 20 });
      icone(ctx, "relogio", 46, 50, 44, FUNDO);
      ctx.fillStyle = FUNDO;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(tela.dado, 86, 53);
      ctx.restore();
    }
  },

  // O cartão do cliente: o histórico vai marcando, o número aparece grande e as etiquetas chegam.
  cliente(ctx, caixaD, { local, tela }) {
    // Desenha em 820 de largura e amplia até encher a caixa.
    const hist = Math.min(3, Math.max(0, Math.floor((caixaD.h / Math.min(1.25, caixaD.w / 820) - 330) / 76)));
    const s = Math.min(1.25, caixaD.w / 820, caixaD.h / (hist * 76 + 340));
    ctx.save();
    ctx.translate(caixaD.x + (caixaD.w - 820 * s) / 2, caixaD.y + (caixaD.h - (hist * 76 + 330) * s) / 2);
    ctx.scale(s, s);
    const w = 820;
    const x = 0;
    const y = 0;
    try {
    for (let k = 0; k < hist; k++) {
      const q = suave((local - 0.3 - k * 0.15) / 0.3);
      if (q <= 0) continue;
      ctx.save();
      ctx.globalAlpha *= q * (0.45 + k * 0.15);
      ctx.translate((1 - q) * -80, 0);
      painel(ctx, x + 40, y + k * 76, w - 80, 60, 18, { cor: PAINEL_2, sombra: 0 });
      ctx.fillStyle = "rgba(148,163,184,.35)";
      ctx.beginPath(); ctx.roundRect(x + 80, y + k * 76 + 22, 180 + sorteio(k) * 160, 16, 8); ctx.fill();
      marca(ctx, x + w - 90, y + k * 76 + 30, 22, lim((local - 0.5 - k * 0.15) / 0.25));
      ctx.restore();
    }
    const yc = y + hist * 76 + 20;
    const q = estalo((local - 0.75) / 0.35, 1.4);
    if (q <= 0) return;
    ctx.save();
    ctx.globalAlpha *= lim(q * 2);
    ctx.translate(x + w / 2, yc + 150);
    ctx.scale(q, q);
    ctx.translate(-(x + w / 2), -(yc + 150));
    painel(ctx, x, yc, w, 300, 36, { cor: "#fff", borda: null, sombra: 40 });
    const g = ctx.createLinearGradient(x + 40, 0, x + 150, 0);
    g.addColorStop(0, ACENTO);
    g.addColorStop(1, VIOLETA);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x + 100, yc + 92, 56, 0, Math.PI * 2); ctx.fill();
    icone(ctx, "cliente", x + 100, yc + 96, 64, "#fff");
    ctx.fillStyle = FUNDO;
    ctx.font = inter(40, 800);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("Cliente fiel", x + 180, yc + 72);
    ctx.fillStyle = "#64748b";
    ctx.font = inter(28, 600);
    ctx.fillText("volta e indica", x + 180, yc + 116);
    const [num, ...resto] = String(tela.dado || "").split(/\s+/);
    if (num) {
      textoCentral(ctx, num, x + w - 110, yc + 78, 84, VIOLETA, 900, 200);
      if (resto.length) textoCentral(ctx, resto.join(" "), x + w - 110, yc + 132, 26, "#64748b", 700, 200);
    }
    const etiquetas = (tela.rotulos?.length ? tela.rotulos : ["Contato", "Confiança"]).slice(0, 3);
    let ex = x + 40;
    etiquetas.forEach((e, k) => {
      const qe = estalo((local - 1.2 - k * 0.18) / 0.3, 2);
      if (qe <= 0) return;
      ctx.font = inter(30, 700);
      const lw = ctx.measureText(e).width + 90;
      ctx.save();
      ctx.translate(ex + lw / 2, yc + 230);
      ctx.scale(qe, qe);
      ctx.fillStyle = "rgba(0,212,255,.14)";
      ctx.beginPath(); ctx.roundRect(-lw / 2, -32, lw, 64, 32); ctx.fill();
      ctx.fillStyle = ACENTO;
      ctx.beginPath(); ctx.arc(-lw / 2 + 32, 0, 15, 0, Math.PI * 2); ctx.fill();
      marca(ctx, -lw / 2 + 32, 0, 12, 1, "#fff");
      ctx.fillStyle = "#0e7490";
      ctx.textAlign = "left";
      ctx.fillText(e, -lw / 2 + 58, 2);
      ctx.restore();
      ex += lw + 16;
    });
    ctx.restore();
    } finally {
      ctx.restore();
    }
  },

  // O relógio: o arco corre, o ponteiro gira e o tempo de espera aparece no meio.
  relogio(ctx, b, { local, t, tela }) {
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2 - 10;
    const r = Math.min(b.w, b.h) * 0.36;
    const p = suave((local - 0.3) / 0.3);
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.lineWidth = r * 0.14;
    ctx.strokeStyle = "rgba(148,163,184,.16)";
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      ctx.fillStyle = "rgba(148,163,184,.5)";
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78, 4, 0, Math.PI * 2); ctx.fill();
    }
    const fim = curva((local - 0.45) / 1.4) * 0.78 + Math.max(0, local - 1.85) * 0.01;
    const g = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
    g.addColorStop(0, ACENTO);
    g.addColorStop(1, VIOLETA);
    ctx.strokeStyle = g;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + fim * Math.PI * 2); ctx.stroke();
    const a = -Math.PI / 2 + fim * Math.PI * 2;
    ctx.fillStyle = VIOLETA;
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * 0.09, 0, Math.PI * 2); ctx.fill();
    const q = estalo((local - 1) / 0.35, 1.8);
    if (q > 0) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(q, q);
      textoCentral(ctx, tela.dado || "", 0, -8, r * 0.42, CREME, 900, r * 1.4);
      if (tela.rotulos?.[0]) textoCentral(ctx, tela.rotulos[0], 0, r * 0.36, r * 0.15, CINZA, 600, r * 1.3);
      ctx.restore();
    }
    ctx.restore();
  },

  // O funil: muitos pontos entram em cima, poucos chegam embaixo.
  funil(ctx, b, { local, t, tela, id }) {
    const etapas = (tela.rotulos?.length ? tela.rotulos : ["Chamam", "Respondidos", "Fecham"]).slice(0, 3);
    const n = etapas.length;
    const alt = (b.h - 120) / n;
    const largura = (k) => b.w * (0.92 - k * (0.5 / n));
    const cx = b.x + b.w * 0.5;
    ctx.save();
    etapas.forEach((e, k) => {
      const q = suave((local - 0.3 - k * 0.15) / 0.3);
      if (q <= 0) return;
      const y = b.y + k * alt;
      const w1 = largura(k);
      const w2 = largura(k + 1);
      ctx.globalAlpha = q;
      ctx.fillStyle = [ACENTO, "#5aa9f0", VIOLETA][k % 3];
      ctx.globalAlpha = q * 0.22;
      ctx.beginPath();
      ctx.moveTo(cx - w1 / 2, y); ctx.lineTo(cx + w1 / 2, y); ctx.lineTo(cx + w2 / 2, y + alt - 10); ctx.lineTo(cx - w2 / 2, y + alt - 10); ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = q;
      ctx.strokeStyle = [ACENTO, "#5aa9f0", VIOLETA][k % 3];
      ctx.lineWidth = 3;
      ctx.stroke();
      textoCentral(ctx, e, cx, y + alt / 2 - 6, Math.min(42, alt * 0.3), CREME, 700, w2 - 40);
    });
    ctx.globalAlpha = 1;
    // Os pontos que caem: a cada etapa, a maioria sai de lado.
    for (let k = 0; k < 28; k++) {
      const nasc = 0.6 + sorteio(k + id) * 1.4;
      const f = ((local - nasc) * 0.7 + (local > 2.4 ? (t * 0.3) % 1 : 0)) % 1.6;
      if (local < nasc || f < 0) continue;
      const fica = sorteio(k + 50) < 0.18 ? n : 1 + Math.floor(sorteio(k + 90) * (n - 1));
      const yy = b.y + f * (b.h - 120) / 1;
      const etapa = Math.floor((yy - b.y) / alt);
      const sai = etapa >= fica;
      const lado = sorteio(k + 3) < 0.5 ? -1 : 1;
      const dx = sai ? lado * (yy - (b.y + fica * alt)) * 1.2 : 0;
      ctx.globalAlpha = sai ? lim(1 - (yy - (b.y + fica * alt)) / 160) : 1;
      ctx.fillStyle = sai ? CINZA : VIOLETA;
      ctx.beginPath(); ctx.arc(cx + (sorteio(k + 7) - 0.5) * largura(Math.min(n, etapa + 1)) * 0.6 + dx, yy, 9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const q = estalo((local - 1.4) / 0.3);
    if (q > 0 && tela.dado) {
      ctx.save();
      ctx.translate(cx, b.y + b.h - 50);
      ctx.scale(q, q);
      pilula(ctx, tela.dado, 0, 0, { tam: 40, cor: "#fff", fundo: VIOLETA, borda: null, peso: 800 });
      ctx.restore();
    }
    ctx.restore();
  },

  // A conversa: o cliente digita e as mensagens chegam, sem resposta, enquanto o tempo passa.
  conversa(ctx, b, { local, t, tela }) {
    const msgs = (tela.rotulos?.length ? tela.rotulos : NOTIFICACOES).slice(0, 3);
    const w = Math.min(b.w, 820);
    const x = b.x + (b.w - w) / 2;
    // Caixa baixa (com o avatar na tela): só as mensagens, sem o cabeçalho e sem o aviso de espera.
    const compacta = b.h < 420;
    ctx.save();
    painel(ctx, x, b.y, w, b.h, 34, { cor: "#0e1628", sombra: 0 });
    if (!compacta) {
    ctx.fillStyle = PAINEL_2;
    ctx.beginPath(); ctx.roundRect(x, b.y, w, 110, [34, 34, 0, 0]); ctx.fill();
    ctx.fillStyle = "rgba(148,163,184,.4)";
    ctx.beginPath(); ctx.arc(x + 66, b.y + 55, 32, 0, Math.PI * 2); ctx.fill();
    icone(ctx, "cliente", x + 66, b.y + 58, 36, CREME);
    ctx.fillStyle = CREME;
    ctx.font = inter(34, 700);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("Cliente", x + 116, b.y + 40);
    ctx.fillStyle = ACENTO;
    ctx.font = inter(24, 600);
    const digitando = msgs.some((_, k) => local > 0.35 + k * 0.5 && local < 0.6 + k * 0.5);
    ctx.fillText(digitando ? "digitando…" : "online", x + 116, b.y + 76);
    }
    let yy = b.y + (compacta ? 20 : 150);
    msgs.forEach((m, k) => {
      const nasc = 0.6 + k * 0.5;
      if (local > nasc - 0.25 && local < nasc) {
        ctx.fillStyle = PAINEL_2;
        ctx.beginPath(); ctx.roundRect(x + 30, yy, 130, 70, 30); ctx.fill();
        [0, 1, 2].forEach((j) => {
          ctx.fillStyle = `rgba(148,163,184,${0.4 + 0.6 * Math.abs(Math.sin(t * 9 + j))})`;
          ctx.beginPath(); ctx.arc(x + 65 + j * 30, yy + 35, 8, 0, Math.PI * 2); ctx.fill();
        });
      }
      const q = estalo((local - nasc) / 0.28, 1.6);
      if (q <= 0) return;
      ctx.font = inter(34, 600);
      const linhas = quebrar(ctx, m, w - 200).slice(0, 2);
      const lw = Math.max(...linhas.map((l) => ctx.measureText(l).width)) + 60;
      const lh = linhas.length * 44 + 46;
      // A conversa cabe na caixa: o que não cabe fica para a imaginação, e o aviso de espera tem o lugar dele.
      if (yy + lh > b.y + b.h - (tela.dado && !compacta ? 130 : 10)) return;
      ctx.save();
      ctx.translate(x + 30, yy + lh);
      ctx.scale(q, q);
      ctx.translate(-(x + 30), -(yy + lh));
      ctx.fillStyle = PAINEL_2;
      ctx.beginPath(); ctx.roundRect(x + 30, yy, lw, lh, [30, 30, 30, 6]); ctx.fill();
      ctx.fillStyle = CREME;
      linhas.forEach((l, li) => ctx.fillText(l, x + 60, yy + 44 + li * 44));
      ctx.restore();
      yy += lh + 22;
    });
    const q = estalo((local - 0.75 - msgs.length * 0.5) / 0.3);
    if (q > 0 && tela.dado && !compacta) {
      ctx.translate(x + w / 2, b.y + b.h - 70);
      ctx.scale(q, q);
      pilula(ctx, `sem resposta há ${tela.dado}`, 0, 0, { tam: 32, cor: "#fff", fundo: VIOLETA, borda: null, peso: 700 });
    }
    ctx.restore();
  },

  // O contador: o número corre até o valor do exemplo, com o anel enchendo e uma linha subindo embaixo.
  contador(ctx, b, { local, t, tela }) {
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h * 0.44;
    const r = Math.min(b.w * 0.36, b.h * 0.36);
    const m = String(tela.dado || "").match(/^(\D*)(\d+)(.*)$/);
    const q = curva((local - 0.35) / 1.2);
    ctx.save();
    ctx.globalAlpha *= suave((local - 0.3) / 0.3);
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2 - Math.PI / 2;
      const aceso = k / 40 < q;
      ctx.strokeStyle = aceso ? (k % 2 ? ACENTO : VIOLETA) : "rgba(148,163,184,.2)";
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.stroke();
    }
    const texto = m ? `${m[1]}${Math.round(Number(m[2]) * q)}${m[3]}` : tela.dado || "";
    textoCentral(ctx, texto, cx, cy, r * 0.5, CREME, 900, r * 1.5);
    if (tela.rotulos?.[0]) textoCentral(ctx, tela.rotulos[0], cx, cy + r * 0.45, r * 0.14, CINZA, 600, r * 1.4);
    // A linha que sobe embaixo.
    const y0 = b.y + b.h - 30;
    const pontos = Array.from({ length: 9 }, (_, k) => ({ x: b.x + 60 + (k / 8) * (b.w - 120), y: y0 - (b.h * 0.12) * (k / 8) ** 1.6 - sorteio(k) * 18 }));
    const ate = Math.max(1, Math.floor(q * 8) + 1);
    ctx.strokeStyle = ACENTO;
    ctx.lineWidth = 6;
    ctx.lineJoin = "round";
    ctx.beginPath();
    pontos.slice(0, ate + 1).forEach((pt, k) => ctx[k ? "lineTo" : "moveTo"](pt.x, pt.y));
    ctx.stroke();
    ctx.restore();
  },
};

/** O resumo: os pontos do vídeo numa lista, marcados um a um, e um risco embaixo do título. */
function resumoMarcado(c) {
  const { ctx, area: a, local, tela, telas } = c;
  const pontos = pontosDoVideo(tela, telas);
  const p = suave(local / 0.3);
  ctx.save();
  ctx.globalAlpha *= p;
  ctx.translate(0, (1 - p) * 100);
  const linha = Math.min(190, (a.base - a.topo - 420) / Math.max(1, pontos.length));
  const altura = 330 + pontos.length * linha + 40;
  const y = Math.max(a.topo, a.topo + (a.base - a.topo - altura) / 2);
  painel(ctx, a.x, y, a.largura, altura, 48);
  if (tela.texto) pilula(ctx, tela.texto.toLocaleUpperCase("pt-BR"), a.x + a.largura / 2, y + 74, { tam: 26, cor: ACENTO });
  const m = medirTitulo(ctx, tela.titulo, { largura: a.largura - 100, alturaMax: 180, maior: 112, menor: 52 });
  const fimT = titulo(ctx, m, { x: a.x + 50, y: y + 120, largura: a.largura - 100, destaque: tela.destaque, local, atraso: 0.08, passo: 0.07 });
  pontos.forEach((pt, k) => {
    const yy = fimT + 40 + k * linha;
    const q = suave((local - 0.3 - k * 0.12) / 0.3);
    if (q <= 0) return;
    ctx.save();
    ctx.globalAlpha *= q;
    ctx.translate((1 - q) * 80, 0);
    const hh = linha - 22;
    painel(ctx, a.x + 40, yy, a.largura - 80, hh, 26, { cor: PAINEL_2, sombra: 0 });
    ctx.fillStyle = k % 2 ? VIOLETA : ACENTO;
    ctx.beginPath(); ctx.arc(a.x + 40 + hh / 2 + 6, yy + hh / 2, hh * 0.3, 0, Math.PI * 2); ctx.fill();
    textoCentral(ctx, String(k + 1), a.x + 40 + hh / 2 + 6, yy + hh / 2 + 2, hh * 0.34, FUNDO, 900);
    ctx.fillStyle = CREME;
    ctx.font = inter(Math.min(58, hh * 0.42), 700);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    let txt = pt;
    while (ctx.measureText(txt).width > a.largura - 300 && txt.length > 4) txt = `${txt.slice(0, -2).trim()}…`;
    ctx.fillText(txt, a.x + 40 + hh + 30, yy + hh / 2 + 2);
    const caixaX = a.x + a.largura - 40 - hh * 0.5 - 40;
    const lado = hh * 0.5;
    const marcado = (local - 0.85 - k * 0.3) / 0.25;
    ctx.strokeStyle = marcado > 0 ? ACENTO : "rgba(148,163,184,.5)";
    ctx.lineWidth = 4;
    ctx.fillStyle = marcado > 0 ? ACENTO : "transparent";
    ctx.beginPath(); ctx.roundRect(caixaX - lado / 2, yy + hh / 2 - lado / 2, lado, lado, 10);
    if (marcado > 0) ctx.fill();
    ctx.stroke();
    marca(ctx, caixaX, yy + hh / 2, lado * 0.5, lim(marcado), FUNDO);
    faiscas(ctx, caixaX, yy + hh / 2, (marcado - 0.6) / 1.6, k * 5, 8, 90);
    ctx.restore();
  });
  // O risco à mão embaixo do título, quando todos estão marcados.
  const r = curva((local - 0.95 - pontos.length * 0.3) / 0.35);
  if (r > 0) {
    ctx.strokeStyle = VIOLETA;
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    const x0 = a.x + a.largura * 0.22;
    const x1 = a.x + a.largura * 0.78;
    ctx.beginPath();
    ctx.moveTo(x0, fimT + 6);
    for (let k = 1; k <= 20 * r; k++) ctx.lineTo(lerp(x0, x1, k / 20), fimT + 6 + Math.sin(k * 0.9) * 4);
    ctx.stroke();
  }
  ctx.restore();
}

/** Chamada final: o perfil, a seta clica em Seguir, o coração e o salvar acendem. */
function chamadaSeguir(c) {
  const { ctx, area: a, local, tela, empresa, t } = c;
  const l = c.parado ? 99 : local;
  const m = medirTitulo(ctx, tela.titulo, { largura: a.largura, alturaMax: 300, maior: 104, menor: 56 });
  const bloco = m.altura + 60 + 700;
  const y = Math.max(a.topo, a.topo + (a.base - a.topo - bloco) / 2);
  const fimT = titulo(ctx, m, { x: a.x, y, largura: a.largura, destaque: tela.destaque, local: l, atraso: 0.02, passo: 0.06 });
  const fimA = linhaDeApoio(ctx, tela.texto, { cx: a.x + a.largura / 2, y: fimT + 14, largura: a.largura, tam: 38, local: l, inicio: 0.25 });
  const cx = a.x + a.largura / 2;
  const yP = fimA + 70;
  const p = estalo((l - 0.2) / 0.35, 1.3);
  if (p <= 0) return;
  ctx.save();
  ctx.translate(cx, yP + 130);
  ctx.scale(p * 1.25, p * 1.25);
  ctx.translate(-cx, -(yP + 130));
  // A foto do perfil com o anel colorido girando.
  const g = ctx.createLinearGradient(cx - 90, yP, cx + 90, yP + 180);
  g.addColorStop(0, ACENTO);
  g.addColorStop(1, VIOLETA);
  ctx.save();
  ctx.translate(cx, yP + 90);
  ctx.rotate(t * 0.8);
  ctx.strokeStyle = g;
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(0, 0, 94, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, yP + 90, 80, 0, Math.PI * 2); ctx.clip();
  c.logo(ctx, cx - 80, yP + 10, 160);
  ctx.restore();
  textoCentral(ctx, empresa, cx, yP + 230, 46, CREME, 800, a.largura);
  // O botão: Seguir vira Seguindo no clique.
  const clique = l - 1.05;
  const seguiu = clique > 0;
  const bw = 470;
  const by = yP + 300;
  const afunda = 1 - 0.08 * Math.sin(Math.PI * lim(clique / 0.2));
  ctx.save();
  ctx.translate(cx, by + 50);
  ctx.scale(afunda, afunda);
  ctx.fillStyle = seguiu ? PAINEL_2 : ACENTO;
  ctx.beginPath(); ctx.roundRect(-bw / 2, -50, bw, 100, 50); ctx.fill();
  if (seguiu) {
    ctx.strokeStyle = "rgba(11,17,32,.18)";
    ctx.lineWidth = 3;
    ctx.stroke();
    marca(ctx, -140, 0, 26, lim(clique / 0.25), ACENTO);
  }
  textoCentral(ctx, seguiu ? "Seguindo" : "Seguir", seguiu ? 26 : 0, 2, 44, seguiu ? CREME : FUNDO, 800);
  ctx.restore();
  faiscas(ctx, cx, by + 50, clique / 0.6, 11, 14, 260);
  // Curtir e salvar.
  const qc = estalo((l - 1.45) / 0.3, 2.4);
  const qs = estalo((l - 1.75) / 0.3, 2.4);
  const yI = by + 190;
  coracao(ctx, cx - 110, yI, 84 * (qc > 0 ? qc : 1), qc > 0 ? VIOLETA : "rgba(148,163,184,.5)");
  salvar(ctx, cx + 110, yI, 54 * (qs > 0 ? qs : 1), qs > 0, qs > 0 ? ACENTO : "rgba(148,163,184,.6)");
  faiscas(ctx, cx - 110, yI, (l - 1.45) / 0.5, 21, 10, 130, VIOLETA);
  faiscas(ctx, cx + 110, yI, (l - 1.75) / 0.5, 31, 10, 130);
  ctx.restore();
  // A seta chega, clica e sai.
  if (!c.parado && l < 1.7) {
    const ida = curva((l - 0.45) / 0.55);
    // As medidas do botão estão ampliadas 1,25x a partir do perfil.
    const alvoX = cx + 60 * 1.25;
    const alvoY = yP + 130 + (by + 40 - (yP + 130)) * 1.25;
    const sx = lerp(cx + 440, alvoX, ida);
    const sy = lerp(alvoY + 160, alvoY, ida);
    seta(ctx, sx, sy, 110, clique > 0 && clique < 0.2 ? 0.88 : 1);
  }
}

/** As encenações do explicador, por tipo de cena. */
export const CENAS_EXPLICADOR = {
  capa: [capaCelular],
  fatores: [fatoresLeque],
  fator: [fatorPainel],
  resumo: [resumoMarcado],
  cta: [chamadaSeguir],
};
export { DIAGRAMAS };
