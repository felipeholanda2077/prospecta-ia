import { test } from "node:test";
import assert from "node:assert/strict";

process.env.DB_PATH = ":memory:";
process.env.TZ = "America/Sao_Paulo";
const db = await import("../src/db.js");
const hf = await import("../src/conteudo/hyperframes.js");
const { montarComposicao, pedacosDaFala, temposDasPalavras, relogioDoCelular } = await import("../video-hf/composicao.mjs");

const explicador = {
  estrutura: "explica_decisao", trilha: "groove",
  slides: [
    { visual: "capa", titulo: "Minha loja precisa de app?", texto: "", destaque: "app?", fala: "Toda semana me perguntam: preciso de app?", rotulos: ["Tem no P?", "Manda o link"] },
    { visual: "fatores", titulo: "Depende de 3 pontos", texto: "o que eu olho", destaque: "", fala: "Eu olho três coisas.", rotulos: ["Recompra", "Volume", "Origem"] },
    { visual: "fator", titulo: "Recompra", texto: "quantas vezes volta", destaque: "", fala: "Se volta duas vezes por mês, app faz sentido.", diagrama: "cliente", dado: "2 por mês", rotulos: ["Compra", "Recompra"] },
    { visual: "fator", titulo: "Volume", texto: "pedidos por dia", destaque: "", fala: "Com trinta pedidos por dia, penso em app.", diagrama: "contador", dado: "30 por dia", rotulos: ["pedidos"] },
    { visual: "fator", titulo: "Origem", texto: "de onde vem", destaque: "", fala: "Oito de dez vêm do Instagram.", diagrama: "funil", dado: "8 de 10", rotulos: ["Instagram", "Site", "Compra"] },
    { visual: "resumo", titulo: "Antes de decidir", texto: "", destaque: "", fala: "Recompra, volume e origem.", rotulos: ["Recompra", "Volume", "Origem"] },
    { visual: "cta", titulo: "Comenta APP e eu te ajudo", texto: "", destaque: "APP", fala: "Comenta APP aqui." },
  ],
};
const duracoes = [3, 3, 5, 5, 5, 4, 4];
const falas = duracoes.map((d) => ({ duracao: d - 0.6 }));

test("composição HyperFrames: uma linha do tempo registrada, todas as cenas, abas e legenda palavra por palavra", () => {
  const html = montarComposicao({ post: { id: 7, dia: "2026-12-12", horario: 12, conteudo: explicador }, duracoes, falas, audio: "assets/som.mp3" });
  assert.match(html, /window\.__timelines\["main"\] = tl/);
  assert.match(html, /data-composition-id="main"/);
  assert.match(html, /data-duration="30.3"/); // 29 s de cenas + assinatura
  for (let i = 0; i < 7; i++) assert.match(html, new RegExp(`id="c${i}"`));
  for (let k = 0; k < 3; k++) assert.match(html, new RegExp(`id="aba${k}"`));
  assert.match(html, /<audio id="trilha"/);
  assert.match(html, /sábado/); // o dia do post, não um dia fixo
  // A palavra falada acende na hora certa (pílula ciano).
  assert.match(html, /backgroundColor":"#00d4ff"/);
  // Nada de relógio nem aleatório: o mesmo roteiro sempre dá o mesmo vídeo.
  assert.doesNotMatch(html, /Math\.random|Date\.now|setTimeout/);
  assert.equal(html, montarComposicao({ post: { id: 7, dia: "2026-12-12", horario: 12, conteudo: explicador }, duracoes, falas, audio: "assets/som.mp3" }));
});

test("composição HyperFrames: as cenas dos outros estilos também montam, com o texto escapado", () => {
  const slides = ["capa", "impacto", "lista", "contraste", "pergunta", "texto", "meme", "cta"].map((visual) => ({
    visual, titulo: `Título <b>${visual}</b>`, texto: "Um texto & outro", destaque: visual === "meme" ? "caveira" : "", fala: "Uma fala curta, para a legenda.",
  }));
  const html = montarComposicao({ post: { id: 8, dia: "2026-12-13", conteudo: { slides } }, duracoes: slides.map(() => 3), falas: slides.map(() => ({ duracao: 2 })) });
  assert.doesNotMatch(html, /<b>impacto<\/b>/);
  assert.match(html, /&lt;b&gt;/);
  assert.match(html, /💀/);
  assert.match(html, /Seguir/); // chamada sem "comenta" vira o botão de seguir
});

test("legenda: pedaços de até 3 palavras, cortando na pontuação, e tempos que somam a fala", () => {
  assert.deepEqual(pedacosDaFala("Toda semana um lojista me pergunta: preciso de app?"), [["Toda", "semana", "um"], ["lojista", "me", "pergunta:"], ["preciso", "de", "app?"]]);
  const t = temposDasPalavras("um dois três", 1, 3);
  assert.equal(t[0].inicio, 1);
  assert.ok(Math.abs(t.at(-1).fim - 4) < 1e-9);
  assert.deepEqual(relogioDoCelular({ dia: "2026-12-12", horario: 18, id: 1 }, { titulo: "Sexta, 19h30: chega um oi" }), { hora: "19:30", dia: "sábado" });
});

test("vídeo HyperFrames: entra no lugar do de canvas só se for do roteiro atual, e a fila respeita as tentativas", async () => {
  const hoje = new Date("2026-12-13T12:00:00Z"); // 9h em Brasília
  const id = await db.criarPost({ dia: "2026-12-13", formato: "reels", pilar: "dica", tema: "app", conteudo: explicador, horario: 12 });
  const carrossel = await db.criarPost({ dia: "2026-12-13", formato: "carrossel", pilar: "dica", tema: "x", conteudo: explicador, horario: 18 });
  let fila = await hf.reelsParaGravar(hoje);
  assert.deepEqual(fila.map((r) => r.id), [id]);
  assert.ok(!fila.some((r) => r.id === carrossel));

  // O pacote conta a tentativa e guarda o som num link assinado.
  const pacote = await hf.prepararPacote(id, "FluxDeck", { pacote: async () => ({ duracoes, falas, duracao: 30.3, som: Buffer.from("mp3"), clipes: [] }) });
  assert.match(pacote.som, /\/api\/midia\/post-\d+-hf-som\.mp3\?a=/);
  assert.equal(pacote.versao, hf.versaoDoRoteiro(await db.buscarPost(id)));

  const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(20_000)]);
  await assert.rejects(hf.guardarVideo(id, "outra-versao", mp4), /roteiro mudou/);
  await assert.rejects(hf.guardarVideo(id, pacote.versao, Buffer.alloc(20_000)), /MP4/);
  await assert.rejects(hf.guardarVideo(id, pacote.versao, Buffer.concat([mp4, Buffer.alloc(4_300_000)])), /limite/);
  await hf.guardarVideo(id, pacote.versao, mp4);
  const post = await db.buscarPost(id);
  assert.deepEqual(await hf.videoGravado(post), mp4);
  assert.deepEqual(await hf.reelsParaGravar(hoje), []);

  // O vídeo antigo usa o gravado sem desenhar nada.
  const { videoDoReels } = await import("../src/conteudo/arquivos.js");
  assert.deepEqual(await videoDoReels(post, "FluxDeck"), mp4);

  // Roteiro refeito: o vídeo velho não serve mais e o post volta para a fila.
  const outro = { ...post, conteudo: { ...post.conteudo, slides: post.conteudo.slides.map((s, i) => (i === 0 ? { ...s, titulo: "Outro gancho" } : s)) } };
  assert.equal(await hf.videoGravado(outro), null);

  // Três tentativas sem vídeo: o post fica com o de canvas.
  const id2 = await db.criarPost({ dia: "2026-12-13", formato: "reels", pilar: "dica", tema: "y", conteudo: { ...explicador, trilha: "tensa" }, horario: 18 });
  for (let i = 0; i < hf.MAX_GRAVACOES; i++) await hf.prepararPacote(id2, "FluxDeck", { pacote: async () => ({ duracoes, falas, duracao: 30, som: Buffer.from("x"), clipes: [] }) });
  assert.ok(!(await hf.reelsParaGravar(hoje)).some((r) => r.id === id2));
  // Horário já passou: não adianta gravar.
  assert.ok(!(await hf.reelsParaGravar(new Date("2026-12-13T16:00:00Z"))).some((r) => r.id === id));
});

test("gravador de Reels: só o workflow reels-hyperframes.yml deste repositório na main", async () => {
  const { conferirClaims } = await import("../src/agendamento/github.js");
  const certo = { repository: "felipeholanda2077/prospecta-ia", ref: "refs/heads/main", event_name: "schedule",
                  workflow_ref: "felipeholanda2077/prospecta-ia/.github/workflows/reels-hyperframes.yml@refs/heads/main" };
  assert.equal(conferirClaims(certo, "reels-hyperframes.yml"), true);
  assert.equal(conferirClaims(certo), false); // o token do gravador não serve para os envios
  assert.equal(conferirClaims({ ...certo, workflow_ref: certo.workflow_ref.replace("reels-hyperframes", "envios") }, "reels-hyperframes.yml"), false);
});

test("logo de verdade no vídeo HyperFrames: no canto o vídeo todo e na assinatura", () => {
  const html = montarComposicao({ post: { id: 7, dia: "2026-12-12", conteudo: explicador }, duracoes, falas, logo: "assets/logo.jpg" });
  assert.ok((html.match(/<img src="assets\/logo\.jpg"/g) ?? []).length >= 3); // canto, comentário/perfil e assinatura
  assert.match(html, /<div id="marca"><i class="ico img">/);
});

test("padrão do roteiro: aponta fala longa, tela cheia, vídeo curto e explicador sem molde", async () => {
  const { problemasDoRoteiro } = await import("../src/ia/conteudo.js");
  assert.deepEqual(problemasDoRoteiro({ slides: explicador.slides.map((s) => ({ ...s, fala: `${s.fala} ${"palavra ".repeat(3)}` })) }, { estrutura: "explica_decisao" }), []);
  const ruim = explicador.slides.map((s, i) => (i === 2 ? { ...s, fala: "uma ".repeat(40), titulo: "Recompra de quem já comprou antes" } : i === 1 ? { ...s, rotulos: ["A", "B"] } : s));
  const p = problemasDoRoteiro({ slides: ruim }, { estrutura: "explica_decisao" });
  assert.ok(p.some((x) => /cena 3 \(fator\): fala com 40 palavras/.test(x)));
  assert.ok(p.some((x) => /título com 6 palavras/.test(x)));
  assert.ok(p.some((x) => /anuncia 2 pontos, mas há 3/.test(x)));
  assert.ok(problemasDoRoteiro({ slides: explicador.slides.slice(0, 2).concat(explicador.slides.at(-1)) }).some((x) => /curto demais/.test(x)));
  assert.deepEqual(problemasDoRoteiro({ slides: explicador.slides }, { formato: "carrossel" }), []);
});

test("voz dos Reels: a da Fish Audio só quando escolhida, e todas passam pelo tratamento de estúdio", async () => {
  const fish = await import("../src/conteudo/fishaudio.js");
  assert.equal(await fish.vozDosReels("feminina"), null); // sem chave: vozes grátis
  await db.gravarConfig("fishaudio", { chave: "x", reels: { feminina: { id: "abc", nome: "Ana" } } });
  assert.equal(await fish.vozDosReels("feminina"), null); // a chave não abre: não tenta a Fish
  const { cifrar } = await import("../src/segredos.js");
  await db.gravarConfig("fishaudio", { chave: cifrar("chave-teste"), reels: { feminina: { id: "abc", nome: "Ana" } } });
  assert.deepEqual(await fish.vozDosReels("feminina"), { id: "abc", nome: "Ana", modelo: "s2.1-pro" });
  assert.equal(await fish.vozDosReels("masculina"), null);
  // Salvar só a masculina não apaga a feminina; tirar a escolha volta para a voz grátis.
  await fish.salvar({ reels: { masculina: { id: "def", nome: "Beto" } } });
  assert.equal((await fish.situacao()).reels.feminina.id, "abc");
  await fish.salvar({ reels: { feminina: null } });
  assert.equal(await fish.vozDosReels("feminina"), null);
  assert.equal((await fish.vozDosReels("masculina")).id, "def");
  const { filtroDoSom, TRATAR_VOZ } = await import("../src/conteudo/arquivos.js");
  const f = filtroDoSom({ temVoz: true, comClipe: [], primeiroClipe: 3 }).join(";");
  assert.ok(f.includes(TRATAR_VOZ));
  assert.match(f, /loudnorm=I=-14/);
});
