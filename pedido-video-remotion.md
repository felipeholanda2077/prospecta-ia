Quero que você crie um vídeo de motion graphics com o Remotion, do zero, nesta pasta. Eu não sou programador: não me peça para escrever código, editar arquivo nem digitar comando. Instale o que precisar, monte cada cena, confira o resultado e me entregue o arquivo pronto em MP4. Fale comigo em português simples e só me pergunte algo se for impossível continuar. O vídeo tem 57 segundos e segue o roteiro abaixo, cena por cena.

O vídeo conta, com a cara do Claude, como fazer um vídeo animado sem saber animar: abre numa tela de chat escura, explica o que é o Remotion, mostra a prova (um post com os números subindo), ensina os três passos numa tela clara do Claude, mostra pedidos de mudança em português e termina com alguém comentando uma palavra num Reels. Ele acompanha uma narração de 54 segundos. A narração e os efeitos sonoros já estão prontos nesta pasta, em `audio/narracao.mp3` e `audio/efeitos.mp3`, e os tempos abaixo já estão no lugar certo para os dois. O vídeo sai com a voz e os efeitos e sem música: a música eu coloco depois, se quiser.

## Meus dados (os textos do vídeo)

- Saudação da abertura: Boa noite, coruja noturna
- Texto apagado da caixa de pergunta: Como posso ajudar você hoje?
- Modelo na caixa escura: Opus 5.5
- Frase digitada na abertura (duas linhas): Eu nunca abri o After Effects / e não sei animar.
- Título: Foi tudo feito pelo / Remotion
- Pergunta no chat: Mas o que é o Remotion?
- Resposta do chat: É um programa gratuito, de código aberto no GitHub, que faz vídeo a partir de código.
- Etiquetas: Gratuito · Código aberto · No GitHub
- Meu perfil no Instagram: ssupernova.studio
- Números do meu post: 81.300 visualizações, 4.600 curtidas, 66 comentários, 40 republicações
- Legenda do post: #motion #claude #claudecode
- Três comentários do post: Como faço? · Quero aprender ensina por favor 🙏🏻 · ensina irmao, to sofrendo no claude code 🫠
- Pergunta grande: Como faz?
- Saudação da tela clara: De volta à ação
- Modelo na tela clara: Fable 5.1 · Médio · Auto
- Frases dos passos: Abra o Claude Code · Cole o prompt · Eu te envio no fim deste vídeo · O Claude faz o resto
- Prompt que aparece colado na caixa: Quero que você crie um vídeo de motion graphics com o Remotion, do zero. Eu não sou programador: não me peça para escrever código nem digitar comando. Instale o que precisar, monte cada cena, confira o resultado e me entregue o arquivo pronto em MP4. O vídeo tem 54 segundos e segue este roteiro, cena por cena:
- Balão da mensagem enviada: Quero que você crie um vídeo de motion…
- Enquanto trabalha: Instalando o Remotion e montando as cenas…
- Arquivo de código: Video.tsx
- Na entrega: Pronto. Aqui está o seu vídeo. · video.mp4 · Arquivo pronto
- Título do vídeo de exemplo: Meu vídeo (depois do primeiro pedido: Supernova)
- Frases da segunda metade: Sem escrever / uma linha de código · Quer mudar? / Pede em português · Faz o que você quiser
- Três pedidos: Troca o nome · Muda a cor · Deixa mais lento
- Palavra do comentário: PROMPT (frase ao lado: Comenta / PROMPT)
- Resposta do autor no comentário, em duas partes: @voce te mandei o Remotion · e o prompt que fez esse vídeo 📩
- Nome que fecha o vídeo: SUPERNOVA STUDIO

Guarde todos esses textos e números num arquivo só de configuração, para eu poder pedir "troca o perfil" ou "muda os números" depois.

## Antes de começar

1. Confira se o Node está instalado (`node --version`, precisa ser 18 ou mais novo). Se não estiver, pare e me diga em uma frase como instalar pelo site nodejs.org.
2. Crie nesta pasta um projeto Remotion em branco com TypeScript, usando `npx create-video@latest --yes --blank .` (com o ponto no fim, para criar aqui mesmo, sem subpasta e sem Tailwind). Esse comando só funciona em pasta totalmente vazia: se já houver qualquer arquivo aqui, crie o projeto numa subpasta provisória, traga todos os arquivos dela para esta pasta e apague a subpasta. Apague a composição de exemplo que vem no modelo. Se mesmo assim falhar, monte o projeto na mão. Na primeira foto o Remotion baixa sozinho um navegador de uns 170 MB; é normal, espere. Não me pergunte nada nesta etapa.
3. Instale `@remotion/google-fonts` na mesma versão exata do pacote `remotion` que foi instalado.
4. Não use nenhum arquivo de imagem, vídeo, música ou fonte que não venha das bibliotecas acima (as únicas exceções são os dois arquivos de áudio desta pasta e o vídeo opcional da parte 3). Tudo é desenhado por código (SVG e HTML). Os emojis são os do próprio sistema. Não coloque música nem crie outros sons.
5. O som: copie `audio/narracao.mp3` e `audio/efeitos.mp3` para a pasta `public` do projeto (se você criou o projeto numa subpasta provisória, não apague nem perca a pasta `audio`). Os dois têm 57 segundos e tocam inteiros, do quadro 0 ao fim, no volume 1, um por cima do outro (`<Audio src={staticFile("narracao.mp3")} />` e o mesmo para os efeitos). Não corte, não mude a velocidade, não mude o volume e não desloque no tempo: os efeitos já caem no quadro certo de cada movimento. Se algum dos dois arquivos não existir, faça o vídeo assim mesmo, sem ele, e me avise no fim.
6. A composição se chama `Video` e o arquivo final é `out/video.mp4`.
7. O vídeo é grande. Construa e confira uma parte de cada vez (são cinco), cada uma no seu arquivo, e só junte no fim. Todas recebem o mesmo número de quadro do vídeo inteiro.

## O vídeo

Formato: 1920 por 1080, 30 quadros por segundo, 1710 quadros (57 segundos). Todos os tempos abaixo são em quadros do vídeo inteiro (30 quadros = 1 segundo). Medidas em px da tela de 1920 por 1080, com x a partir da esquerda e y a partir do topo, a não ser quando eu disser que são "da página", "do desenho" ou "do celular". Na parte 1, mesmo depois que a câmera aproxima, todas as medidas continuam sendo da tela. Nas partes 2 e 4, tudo o que vive dentro da janela ou da página (inclusive setas de mouse e arrastos) é medido no desenho, antes da câmera; o que eu disser que é "fixo na tela" é medido na tela.

### Aparência que vale para o vídeo inteiro

- Fundo quase preto (#0b0a0c). Nunca preto puro, nunca cor chapada.
- Brilho: uma luz laranja quente (cor 194,86,47) difusa que sobe de baixo, como luz atrás do horizonte. É uma elipse com o centro 120 px abaixo da borda de baixo da tela, raio horizontal 1560 px e raio vertical igual à "altura" mais 120. A opacidade no centro é a "força" e cai até zero na borda da elipse pela fórmula força × (1 − distância)^1,9. No repouso: força 0,4 e altura 500. Ela respira o tempo todo (força ±0,05 num ciclo de 240 quadros; altura ±40 num ciclo de 330 quadros).
- O brilho sobe e volta em quatro momentos, em forma de triângulo (sobe em linha reta até o pico e desce igual): pico no quadro 246 (26 quadros para cada lado, peso 1), no 520 (22, peso 0,7), no 692 (24, peso 1) e no 858 (22, peso 0,8). No pico de peso 1 a força ganha 0,2 e a altura ganha 110; nos outros, a força ganha 0,2 × peso² e a altura 110 × peso.
- Grão de filme bem leve, quase imperceptível: só escurece (nunca clareia o preto) e troca a cada 2 quadros. Ele fica por cima das partes 1 e 2 e por baixo das partes 3, 4 e 5 (em cima de tela clara o grão pisca e fica feio).
- Cores do mundo escuro: creme #efe6dc (títulos e textos), cinza claro #cfc7c0, laranja de destaque #d97757, laranja vivo #ff8a4c (texto que acabou de nascer), caixas escuras rgba(28,26,28,0.94) com borda de 1,5 px rgba(255,255,255,0.10) e sombra suave embaixo.
- Cores da tela clara do Claude: fundo #fcfcfb, tinta #0b0b0b, tinta de código #383835, texto de apoio #52514e, apagado #898781, balão #f0efec, caixa branca, fundo do bloco de código #f6f6f3.
- Cores do Instagram claro: folha branca, texto preto, cinza #737373, divisória #efefef, borda #dbdbdb, menção #00376b, botão de enviar #445ffe, coração curtido #ff3040, teclado #d1d3d9, teclas brancas, teclas especiais #abb0bb.
- Fontes: Source Serif 4 (pesos 400 e 600) para saudações, títulos, números grandes e para o que o Claude fala; Inter para interface e conversa; JetBrains Mono para código. Desligue as ligaduras no código, para `=>` não virar seta.
- Movimento: nada é linear, a não ser onde eu disser "em linha reta". Curva padrão: bezier (0.45, 0, 0.2, 1). Para o que chega: saída cúbica (freia no fim). Para o que sai: entrada cúbica (acelera). "Com estalo" quer dizer passar um pouco do ponto e voltar (saída com volta, `Easing.out(Easing.back(1.6))`; "estalo forte" usa 2.2). "Borrão leve" vai até uns 6 px, "borrão" até uns 14 px e "borrão forte" até uns 22 px, sempre proporcional ao movimento e zerado quando a peça para. Sombras e halos são sempre fracos: nunca um contorno duro.
- Um mundo só: o fundo, o brilho e as fontes são os mesmos do começo ao fim. Não existe corte seco. Uma parte sai (apagando, com borrão) enquanto a outra entra; por isso os quadros de início e fim das partes se sobrepõem.
- Texto que nasce: todo texto escrito pelo Claude ou digitado nasce laranja vivo, com um brilho laranja em volta, e esfria para a cor normal em uns 16 quadros.

### As peças (todas desenhadas por código)

- **Símbolo:** asterisco de 12 pontas finas saindo do centro, laranja #d97757, pontas arredondadas. Num quadro de 200 por 200: cada ponta é uma linha do centro até 94 vezes o seu comprimento. Comprimentos, na ordem: 1, 0.88, 0.95, 0.84, 0.99, 0.9, 0.96, 0.86, 1, 0.89, 0.94, 0.85. Espessuras: 6.4, 5.6, 6.2, 5.4, 6.6, 5.8, 6.2, 5.4, 6.6, 5.6, 6, 5.4. Ângulos: de 30 em 30 graus no sentido horário, a primeira ponta para cima, cada uma com um pequeno desvio (2, -3, 1.5, -2.5, 3.5, -1, 2.5, -3.5, 1, -2, 3, -1.5).
- **Botão de enviar:** quadrado laranja #d97757 de cantos bem arredondados (27% do lado), com uma seta creme para cima, de traço grosso e pontas arredondadas.
- **Seta do Mac:** preta, com contorno branco de cantos arredondados e sombra suave. Num quadro de 24 por 30, o corpo é `M3,2 L3,21.5 L7.9,17.2 L11.2,24.6 L14.2,23.3 L10.9,16 L17.5,16 Z`, com contorno branco de 2 por fora; a ponta que clica é o ponto (3,2).
- **Check de pronto:** bolinha laranja #d97757 com um visto branco de traço grosso.
- **Ícones do Instagram** (traço fino, cantos arredondados): coração, balão de comentário, duas setas de republicar, aviãozinho, marcador, foto (quadrado com montanha e sol), "GIF" num quadradinho.
- **Avatar do meu perfil:** círculo preto com a estrela da Supernova em branco no meio.
- **Pessoa sem rosto:** círculo cinza #dbdbdb com um boneco branco (cabeça e ombros). É quem comenta no fim. Os comentários de outras pessoas nunca mostram nome nem foto: no lugar do nome vai uma barrinha cinza e no lugar da foto um círculo cinza.
- **Estrela da Supernova:** `M0,-64 C5,-23 18,-6 54,0 C18,6 6,30 0,90 C-6,30 -18,6 -54,0 C-18,-6 -5,-23 0,-64Z` (x de -54 a 54, y de -64 a 90).
- **Nome do final:** se o nome for exatamente SUPERNOVA STUDIO, desenhe-o com os contornos do bloco "Contornos do nome", no fim deste pedido, copiados sem mudar nenhum número. Se eu trocar o nome, escreva-o em maiúsculas com a fonte Unbounded peso 300, do mesmo tamanho.

---

## Parte 1 (quadros 0 a 273): abertura, a frase digitada e o título

Tela parada; a câmera só aparece no item 5.

1. **0 a 24. Riscos de luz.** Quatro riscos laranja saem de fora da tela, dos pontos (-50, 300), (1290, -50), (1970, 780) e (630, 1130), um começando 0,8 quadro depois do outro, e viajam em arco aberto (todos curvando para o mesmo lado) até o centro da tela, onde chegam juntos no quadro 24. Cada risco tem a ponta brilhante (ponto de luz quase branco com halo laranja, uns 34 px de raio) e uma cauda de 720 px que afina e apaga, com um halo difuso em volta.
2. **22 a 38. O símbolo nasce.** No encontro, um clarão redondo e curto no centro (22 a 36, abrindo de 120 a 520 px de raio, quase branco no meio e laranja nas bordas); as caudas somem até o 33. O símbolo cresce do centro, do 24 ao 38, até 300 px, e gira de -70 graus até 0 entre o 24 e o 60.
3. **42 a 62. A saudação.** Do 42 ao 57 o símbolo encolhe para 86 px e desliza para a esquerda e para cima. Ao lado dele (30 px de vão) a saudação, em Source Serif 400 de 108 px, creme, sobe de baixo de uma máscara (70 px, com borrão) do 51 ao 62. O conjunto símbolo + frase fica centralizado na horizontal, com o centro na altura 392, qualquer que seja a frase.
4. **54 a 72. A caixa de pergunta.** Sobe 46 px e assenta: 1120 por 226, de x = 400 a 1520, topo em y = 500, cantos de raio 34, no cinza escuro das caixas. Dentro: o texto apagado em Inter 41 px (a 38 da esquerda e 30 do topo), um "+" fino embaixo à esquerda, o nome do modelo em Inter 24 px cinza embaixo à direita e, depois dele, o botão de enviar de 54 px a uns 20 px das bordas.
5. **98 a 116. A câmera aproxima da caixa:** tudo cresce 1,5 vez em volta do centro da caixa e a caixa sobe até o centro dela ficar na altura 370 (embaixo sobra espaço para a lixeira). A saudação e o símbolo se apagam do 98 ao 109. Borrão leve no meio do movimento.
6. **108 a 192. Digitando.** A frase entra na caixa palavra por palavra, cada palavra no quadro em que seria falada, com as letras aparecendo rápido (22 letras por segundo): "Eu" 108, "nunca" 113, "abri" 121, "o" 133, "After" 136, "Effects" 143, quebra de linha, "e" 156, "não" 164, "sei" 169, "animar." 177. Inter 41 px, creme. Cursor de texto laranja (3 por 44) aceso enquanto digita, piscando depois.
7. **122 a 190. A lixeira.** Em "After Effects" entra a piada: uma lixeira desenhada em traço creme (boca oval, corpo que afina para baixo, cinco frisos; 220 por 260) sobe de baixo da tela, com estalo, do 122 ao 136, com a boca no ponto (1500, 800) da tela (ela não cresce com a câmera). Do 136 ao 160 um ladrilho roxo com as letras "Ae" (150 px, fundo #1b1036, borda #b9a2ff, letras #c9b6ff, cantos arredondados) sobe de baixo da tela, do ponto (640, 1180), faz um arco no ar girando quase uma volta, encolhe 20% e cai dentro da lixeira no quadro 160, deixando três fantasmas apagados atrás. Na queda a lixeira dá uma tremida (achata e volta) e três tracinhos creme saltam da boca (160 a 170). O ladrilho passa por trás da frente da lixeira (desenhe a lixeira em duas camadas, fundo e frente, com a frente preenchida no escuro do fundo) e não aparece mais depois de cair: nada dele pode vazar para fora das paredes. Ela desce e sai do 178 ao 190.
8. **194 a 205. Enviar.** O botão afunda 14% e volta (194 a 200). A caixa sobe 260 px e some com borrão forte (197 a 205).
9. **205 a 248. O título.** "Foi tudo feito pelo" em Source Serif 400 de 100 px, creme, sobe de baixo de uma máscara do 205 ao 216, centralizado. Embaixo, "Remotion" em Source Serif 600 de 270 px, laranja #d97757, letras um pouco apertadas, sobe do mesmo jeito do 237 ao 248. O conjunto fica no centro da tela e cresce bem devagar (3,5% do 239 ao 300).
10. **264 a 273.** O título sobe 170 px e some com borrão, enquanto a parte 2 entra.

---

## Parte 2 (quadros 264 a 689): "Mas o que é o Remotion?"

Uma janela de aplicativo, com o chat à esquerda e o Remotion num painel à direita. A janela vive num desenho de 1920 por 1080 e uma câmera passeia por ele: ela olha para um ponto (que fica no centro da tela) e aproxima.

| Quadro | Olha para (x, y) | Aproximação | Como chega |
|---|---|---|---|
| 264 | 1040, 372 | 1,96 | |
| 298 | 1040, 372 | 2,02 | deriva em linha reta |
| 320 | 960, 540 | 1,00 | movimento com borrão |
| 324 | 960, 540 | 1,00 | parada |
| 342 | 961, 540 | 1,08 | movimento com borrão |
| 478 | 961, 540 | 1,10 | deriva em linha reta |
| 494 | 1280, 792 | 1,68 | movimento com borrão |
| 612 | 1280, 792 | 1,74 | deriva em linha reta |
| 630 | 840, 612 | 1,24 | movimento com borrão |
| 683 | 840, 612 | 1,28 | deriva em linha reta |

"Movimento com borrão" usa a curva padrão e borra a janela inteira no meio do caminho (até 7 px). A parte entra do 264 ao 276 (aparece e sobe 90 px) e sai do 683 ao 689 (apaga, cresce 30% e borra).

**A janela:** de x = 80 a 1840 e de y = 60 a 1020, cantos de raio 28, fundo rgba(21,19,21,0.86), borda fina clara, sombra grande, três bolinhas cinza no canto de cima à esquerda.

**O chat** é uma coluna de 600 px de largura. Começa em x = 660 e desliza para x = 100 quando o painel abre (300 a 320). Alturas medidas a partir do topo da janela:
- Balão da pergunta (topo 240, encostado na direita da coluna): fundo #2c2829, cantos de raio 24, Inter 30 px creme. Salta com estalo do 271 ao 281.
- Do 286 ao 325 o símbolo (44 px) aparece embaixo do balão girando rápido, "pensando".
- A resposta (topo 330, Source Serif 30 px com 44 de entrelinha, creme, na largura da coluna) entra palavra por palavra nestes quadros: É 325, um 328, programa 331, gratuito, 340, de 360, código 366, aberto 373, no 389, GitHub, 394, que 413, faz 415, vídeo 421, a 436, partir 442, de 452, código. 458. O símbolo desce e fica logo abaixo da resposta. Quase toda essa escrita acontece com o chat apagado (item abaixo) e é assim mesmo: quando o chat volta, a resposta já está inteira.
- Embaixo (topo 866) uma caixa "Responder..." de 600 por 80 com o botão de enviar de 38 px.
- O chat inteiro se apaga de todo do 326 ao 340 (a atenção vai para o painel, e as etiquetas ocupam o lugar dele) e volta do 606 ao 622.
- **O Claude escreve o código (612 a 689):** ao lado do símbolo aparece o nome "Claude" em Source Serif 600 de 52 px (612 a 624). Embaixo (topo 558) entra um bloco de código escuro (#121012, 600 de largura, cantos 16, cabeçalho "Motion.tsx") do 616 ao 628, e as 8 linhas do bloco "Código da parte 2" são escritas uma depois da outra em JetBrains Mono 18,5 px (a primeira linha começa no 626, cada uma 6 quadros depois da anterior, e cada linha leva 8 quadros). Enquanto escreve, o símbolo gira e pulsa. Do 667 ao 687 (a voz diz "Claude") o símbolo e o nome crescem 22%, o nome fica laranja e ganha um brilho, e voltam.

**O painel do Remotion:** de x = 734 a 1826 e de y = 74 a 1006 (1092 por 932), cantos de raio 18, fundo #1b1e22. Entra pela direita do 300 ao 320. De cima para baixo:
- Barra de cima (46 de altura, #15181b): um triângulo de play azul #5b9bff à esquerda, os menus File, View, Composition, Tools, Help em Inter 15,5 px e, no centro, "Remotion Studio / Motion".
- Palco (530 de altura) com a prévia do vídeo: um quadro de 860 por 484, a 116 da esquerda do painel e 69 do topo. A prévia mostra a abertura deste mesmo vídeo em miniatura, desenhada de verdade (fundo, brilho, símbolo nascendo, encolhendo para a esquerda, saudação e caixa), repetindo a cada 150 quadros e apagando no fim de cada volta.
- Controles (50 de altura): "Fit", "1x", três ícones (voltar, tocar, avançar) no centro e o botão "Render" à direita.
- Linha do tempo (o resto, a partir de 626 do topo do painel): coluna de nomes de 250 px, régua de 36 px com tracinhos, relógio no canto ("00:0S.QQ" acompanhando a prévia) e cinco faixas de 50 px, cada uma com um olhinho, o nome em JetBrains Mono 16 px e uma barra azul #3d74d6 de cantos arredondados. Nomes e barras (início e duração como fração da largura): `<Riscos>` 0 e 0,2; `<Simbolo>` 0,14 e 0,48; `<Saudacao>` 0,3 e 0,56; `<Caixa>` 0,42 e 0,58; `<Brilho>` 0 e 1. Uma agulha vermelha #e5484d anda junto com a prévia.

**O que acontece no painel:**
- **340, 368 e 394. Três etiquetas** aparecem à esquerda, fixas na tela (não andam com a câmera), uma embaixo da outra a partir de x = 50 e y = 318, uma a cada 152 px: pílulas escuras de 128 de altura com um círculo laranja de check e o texto em Inter 500 de 66 px, creme. Cada uma entra com estalo vinda da esquerda, no seu quadro. Saem juntas para a esquerda do 408 ao 418.
- **420 a 488. Cartão de código**, também fixo na tela, à esquerda (x = 50, y = 166, 600 por 470, escuro, cabeçalho "Motion.tsx"): as 8 linhas do "Código da parte 2", em versão curta (sem o que vem depois do nome de cada peça), são escritas do 432 em diante (uma linha a cada 4 quadros), em JetBrains Mono 28 px. Do 450 ao 462 uma seta laranja pontilhada sai do cartão e aponta para o painel (na altura 400, de x = 668 a 810) e, do 456 ao 482, um anel laranja acende e apaga em volta da prévia: o código vira vídeo. O cartão sai para a esquerda do 476 ao 486.
- **488 a 556. Arrastando.** Com a câmera perto da linha do tempo, uma seta de mouse (branca com contorno escuro, 30 px no desenho, uns 50 na tela) entra por baixo, pega a barra da terceira faixa e arrasta 104 px do desenho para a direita (498 a 514), vai para a segunda faixa e arrasta 84 px para a esquerda (526 a 542), e sai por baixo (544 a 556). As barras ficam no lugar novo. A barra que está sendo arrastada fica mais clara, com contorno branco e sombra.
- **555 a 612. As faixas viram texto.** O fundo da linha do tempo escurece; em cada faixa, uma depois da outra (8 quadros de diferença), o nome e a barra somem e no lugar é escrita a linha de código daquela peça, com o número da linha na frente (de 3 a 7), em JetBrains Mono 36 px, usando a largura toda da linha do tempo: `<Riscos entram="bordas" />`, `<Simbolo nasce="centro" />`, `<Saudacao texto="Boa noite" />`, `<Caixa pergunta="Como posso ajudar?" />`, `<Brilho cor="laranja" />`. Do 612 ao 624 a linha do tempo volta ao normal.
- **620 a 689.** A prévia recomeça vazia e é montada peça por peça enquanto o Claude escreve no chat: símbolo (640 a 652), símbolo encolhe (652 a 663), saudação (663 a 673), caixa (667 a 679).

Cores do código: textos entre aspas #e8926f, nomes das peças creme, `/>` creme apagado, `export` e `const` #a99fb8, o resto cinza claro.

---

## Parte 3 (quadros 686 a 892): a prova

Fundo escuro. Um celular à esquerda com o feed do Instagram claro, os números à direita.

- **O celular:** de x = 190 a 790, topo em y = 30 e 1240 de altura (ele passa da borda de baixo da tela: só a parte de cima aparece), cantos de raio 54, branco, borda cinza clara, sombra grande e um halo laranja fraco. Entra do 686 ao 696 (aparece, diminui de 120% para 100%, com borrão).
- **Dentro dele:** barra de cima de 74 px com a palavra "Instagram" em Inter 700 de 30 px e os ícones de coração e aviãozinho. Embaixo, o feed rola rápido e para com um leve passar do ponto (686 a 703): passa um post de outra pessoa todo coberto (bolinha e barrinhas cinza, um retângulo cinza de 600 de altura) e para no meu post: cabeçalho de 66 px (meu avatar de 44 px, o nome do perfil em Inter 600 de 21 px, "Áudio original" embaixo, "···" à direita), o vídeo do post (600 por 800), a linha de ações (coração com o número de curtidas, balão com o número de comentários, republicar com 40, aviãozinho e, na ponta direita, o marcador) e a legenda (nome do perfil em negrito e as hashtags em #00376b).
- **O vídeo do post:** se existir um arquivo `public/meu-post.mp4`, toque-o sem som cobrindo a área. Se não existir, desenhe no lugar um quadro escuro com o brilho laranja embaixo e o símbolo girando devagar no meio.
- **Números (coluna da direita, a partir de x = 900 e y = 250):** as visualizações em Source Serif 600 de 216 px, laranja, com a palavra "visualizações" embaixo em Inter 42 px cinza; 70 px abaixo, lado a lado com 110 px de vão, curtidas e comentários em Source Serif 600 de 112 px, creme, com o rótulo embaixo em Inter 36 px. Cada linha entra subindo (a primeira no 698, as outras 12 e 24 quadros depois). Os números contam de zero até o valor final freando no fim: visualizações do 700 ao 775, curtidas do 714 ao 775, comentários do 728 ao 775; chegam os três juntos no 775, quando o número grande dá um pulso (cresce 7% e volta em 12 quadros). Os contadores de dentro do celular sobem junto. Formato: abaixo de mil, o número inteiro; acima, "81,3 mil" (sempre com uma casa, inclusive "12,0 mil", com vírgula, sem arredondar para cima). São três entradas: visualizações no 698, curtidas no 710 e comentários no 722. Nos cartões escuros de comentário, a foto coberta é um círculo cinza escuro, não o cinza claro.
- **783 a 792.** Os números sobem 70 px e somem com borrão.
- **792, 809 e 826. Três comentários** entram no lugar dos números, um embaixo do outro (x = 900, o do meio 34 px mais para a direita; topos em y = 232, 454 e 676): cartões escuros de 840 de largura, cantos de raio 34, com a foto coberta (círculo de 76 px) e o nome coberto (barrinha), e o texto em Inter 500, creme (62 px no primeiro, 44 px nos outros). Cada um entra com estalo, levemente torto (-1,2°, 0,9°, -0,6°), e todos sobem devagar (0,42 px por quadro) enquanto estão na tela.
- **849 a 862. "Como faz?"** Tudo o que está na tela vai para trás (apaga 72%, borra, o celular encolhe 5%) e a pergunta toma a tela: Source Serif 600 de 330 px, laranja, letras apertadas, centralizada, com um brilho laranja em volta. Entra do 851 ao 862 diminuindo de 125% para 100% com borrão e depois cresce devagar (7% até o 892).
- **882 a 892.** Tudo sobe 120 px e some com borrão.

---

## Parte 4 (quadros 886 a 1507): os três passos e os pedidos, dentro do Claude claro

A tela fica clara. É uma página comprida só (1920 de largura e uns 2200 de altura) e quem muda é a câmera. As medidas desta parte são da página, a não ser as do símbolo do canto e das teclas, que ficam fixos na tela.

### A câmera

Ela olha para um ponto da página (que fica no centro da tela), aproxima e pode inclinar. Monte assim: um contêiner com perspectiva 2600 e, dentro, a página com a origem das transformações no canto de cima à esquerda e esta sequência exata: `translate(960px, 540px) rotateX(cima) rotateY(lado) translate(-x × aproximação, -y × aproximação) scale(aproximação)`, onde x e y são o ponto para onde a câmera olha. Os ângulos têm os sinais do CSS. Confira num quadro parado que o ponto olhado caiu mesmo no centro da tela. Se, com a câmera parada, o texto sair mole (fora de foco) em tamanho real, desenhe a página com o dobro do tamanho e compense na aproximação.

| Quadro | Olha para (x, y da página) | Aproximação | Lado | Cima | Como chega |
|---|---|---|---|---|---|
| 886 | 960, 345 | 1,34 | 0 | 0 | |
| 918 | 960, 343 | 1,27 | 0 | 0 | deriva |
| 930 | 960, 505 | 1,00 | 0 | 0 | movimento |
| 969 | 960, 500 | 1,04 | 0 | 0 | deriva |
| 981 | 960, 650 | 1,20 | 0 | 0 | movimento |
| 1068 | 960, 656 | 1,245 | 0 | 0 | deriva |
| 1082 | 980, 262 | 1,30 | -4° | 1,5° | movimento |
| 1094 | 970, 266 | 1,32 | -2° | 0 | deriva |
| 1106 | 770, 328 | 1,70 | 3° | 0 | movimento |
| 1112 | 772, 330 | 1,72 | 3° | 0 | deriva |
| 1124 | 810, linha da vez | 1,52 | 8° | 2° | movimento |
| 1140 | 805, linha da vez | 1,55 | 4° | 1° | deriva |
| 1160 | 800, linha da vez | 1,58 | 0 | 0 | deriva |
| 1180 | 800, linha da vez | 1,60 | -3° | 0 | deriva |
| 1196 | 760, 1508 | 1,66 | 0 | 0 | movimento |
| 1206 | 655, 1766 | 1,50 | -3° | 2° | movimento |
| 1244 | 649, 1775 | 1,57 | -1° | 0,5° | deriva |
| 1266 | 1010, 1798 | 1,23 | 4° | 1° | movimento |
| 1318 | 1012, 1800 | 1,25 | 0,5° | 0,5° | deriva |
| 1366 | 1009, 1800 | 1,25 | -3° | 0 | deriva |
| 1452 | 1012, 1802 | 1,25 | 2° | 0 | deriva |
| 1466 | 1330, 1804 | 1,38 | -3° | 1° | movimento |
| 1507 | 1330, 1806 | 1,41 | 0 | 0 | deriva |

- "Deriva" é em linha reta e sem borrão. "Movimento" usa a curva padrão e borra a página inteira no meio do caminho, proporcional à velocidade, até 22 px.
- "Linha da vez" é a altura da linha de código que está sendo escrita naquele quadro, menos 50 px, suavizada (média de 10 quadros para cada lado) para a câmera descer sem trancos.
- Texto precisa estar nítido sempre que a câmera estiver em deriva.

### O símbolo do canto e as frases (fixos na tela)

Um símbolo pequeno (76 px) mora no canto de cima à esquerda da tela, com o centro em (118, 130). Entra com estalo do 886 ao 897, gira devagar o tempo todo, flutua uns 4 px e tem um halo laranja fraco em volta. É dele que saem as frases de cada passo: Source Serif 400 de 76 px, na cor da tinta, começando 64 px à direita do centro do símbolo. Cada frase sai do símbolo em 12 quadros (vem da esquerda, cresce de 30% a 100%, com estalo e borrão, nascendo laranja), fica com um movimento bem leve de vai e volta, como se já fosse voltar, e volta para dentro dele em 10 quadros. O símbolo dá um pulso (cresce 20%) a cada saída e a cada volta.

| Sai | Volta | Frase |
|---|---|---|
| 909 | 956 | Abra o Claude Code |
| 967 | 998 | Cole o prompt |
| 1010 | 1066 | Eu te envio no fim deste vídeo |
| 1079 | 1106 | O Claude faz o resto |
| 1258 | 1308 | Sem escrever / uma linha de código (duas linhas, 70 px) |
| 1319 | 1366 | Quer mudar? / Pede em português (duas linhas, 70 px) |
| 1457 | 1486 | Faz o que você quiser |

O símbolo do canto se recolhe do 1116 ao 1125 (a câmera desce para o código) e volta com estalo no 1248. Ele continua na parte 5 e vira a assinatura.

### Passo 1: a tela abre (886 a 969)

- **889 a 907.** O símbolo nasce grande no ponto (960, 345) da página, sobre o fundo ainda escuro: de 70 para 400 px, com estalo (889 a 897). Do 896 ao 907 o fundo claro #fcfcfb abre a partir dele como um círculo de borda macia (uns 90 px de borda; raio de 60 a 1380 px da tela, crescendo com a curva padrão, com o centro no centro da tela e preso à tela, não à página) até tomar a tela inteira. Sem anel, sem risco.
- **906 a 930.** O símbolo encolhe para 92 px e vai para a esquerda (906 a 918), e a saudação da tela clara aparece ao lado dele (28 px de vão), em Source Serif 400 de 104 px: é escrita da esquerda para a direita (909 a 925), chegando em perspectiva (começa virada uns 56° e endireita até o 928), nasce laranja e esfria para a tinta, com a ponta que está sendo escrita acesa e borrada. O conjunto fica centralizado em x = 960, na altura 345.
- **920 a 941. A caixa de pergunta** sobe 190 px com borrão e assenta: branca, 1500 por 230, de x = 210 a 1710, topo em y = 470, cantos de raio 34, sombra bem leve e um contorno fino de 2 px (tinta a 14%). Dentro: o texto apagado em Inter 46 px #898781 (a 56 da esquerda e 36 do topo), um "+" fino embaixo à esquerda e, embaixo à direita, dois ícones de traço fino: microfone e barrinhas de voz. Embaixo da caixa, fora dela (do 928 ao 941): "Projeto ⌄" à esquerda e o modelo à direita, em Inter 31 px.

### Passo 2: colar e enviar (946 a 1080)

- **946 a 984.** A seta do Mac (uns 150 px de altura na página) entra pela direita e por baixo, do ponto (1660, 1040), e para com a ponta dentro da caixa, em (490, 548), no quadro 964. Clica (964 a 972: a seta encolhe 12% e volta, o contorno da caixa escurece, aparece um cursor de texto piscando). A saudação se apaga do 970 ao 980 e a seta do 978 ao 984.
- **978 a 1008. Teclas.** No alto da tela, fixas e centralizadas (topo em y = 74), duas teclas brancas de 112 px, "⌘" e "V", com sombra de tecla embaixo. Aparecem do 978 ao 986, afundam juntas do 987 ao 997 e somem do 1000 ao 1008.
- **991 a 1001. O prompt é colado.** A caixa cresce para 470 de altura (com estalo) e o texto do prompt aparece inteiro de uma vez, revelado de cima para baixo em 10 quadros: Inter 43 px com 61 de entrelinha, numa largura de 1412. Nasce laranja e esfria para a tinta em 26 quadros. Cabem cinco linhas; a última some num degradê (o texto continua). Os ícones de microfone e voz dão lugar ao botão de enviar laranja de 76 px, que entra com estalo. A linha "Projeto" desce junto.
- **1042 a 1082. Enviar.** A seta volta, do ponto (1390, 1110) até a ponta ficar em cima do botão, em (1632, 868), no quadro 1062. Clica (1063 a 1071: o botão afunda 14%). No 1066 um anel fino laranja abre a partir do botão (de 48 a 238 px de raio em 16 quadros) e some. A seta se apaga do 1071 ao 1077.
- **1068 a 1080. A caixa vira o balão.** Tudo o que está dentro da caixa se apaga (1068 a 1073) e ela encolhe e sobe até virar o balão da mensagem, no alto à direita: de x = 1070 a 1630, topo em y = 150, 96 de altura, cantos de raio 28, cor #f0efec, sem sombra, com o texto do balão em Inter 34 px numa linha só, cortado com reticências onde a largura acabar (o corte é de propósito; depois disso a câmera nem mostra o balão inteiro).

### Passo 3: o Claude trabalha e entrega (1090 a 1244)

A coluna da conversa vai de x = 290 a x = 1630.

- **1090 a 1098.** Linha de status em x = 290, com o centro em y = 322: o símbolo de 46 px girando rápido (7° por quadro, até o 1184) e o texto em Source Serif 40 px, nascendo laranja.
- **1109 a 1180. O bloco de código.** Entra do 1109 ao 1121 (sobe 90 px com borrão): x = 290, topo em y = 392, largura 1340, cantos de raio 20, fundo #f6f6f3, borda fina. No topo, o nome do arquivo em Inter 22 px apagado. As linhas começam 70 abaixo do topo, uma a cada 40, em JetBrains Mono 24 px, cor #383835, com 34 px de recuo por nível. A escrita vai do 1116 ao 1180, em ritmo constante, em pedaços de 3 letras, com um respiro a cada troca de linha (o tempo de 5 letras): são as 23 linhas do bloco "Código que o Claude escreve". Cada pedaço nasce laranja forte (#f0621f) com brilho e esfria para a cor do código entre 5 e 28 quadros depois. O bloco cresce junto com a escrita (sempre umas 3 linhas de folga abaixo da linha da vez), até 1020 de altura. Ele se apaga do 1214 ao 1232, quando já saiu da tela.
- **1186 a 1194.** A linha da entrega, em x = 290 com o centro em y = 1498: símbolo de 46 px parado e o texto em Source Serif 40 px.
- **1194 a 1219. O cartão do vídeo** entra do 1194 ao 1204 (sobe 60 px com borrão): branco, x = 290, topo em y = 1560, 700 de largura, cantos de raio 26, sombra leve e contorno fino. Dentro, a 18 px das bordas, a miniatura em 16:9 (664 por 373,5, cantos de raio 12): fundo escuro do vídeo com o brilho laranja embaixo, um símbolo pequeno no canto e um botão de play redondo no meio (106 px, escuro translúcido, borda creme, triângulo creme). Embaixo, numa faixa de 84 de altura, o nome do arquivo à esquerda em Inter 34 px e, à direita, a partir do quadro 1203, o check de pronto (46 px, entra com estalo forte e solta um anel laranja que abre e some em 16 quadros) seguido de "Arquivo pronto" em Inter 500 de 32 px, laranja.

### Os pedidos (1246 a 1507)

- **1246 a 1268. O cartão vira painel.** A linha da entrega se apaga e o cartão desliza e cresce para a direita: passa a ir de x = 930 a 1730 (800 de largura; a miniatura cresce junto, 764 por 430). Do 1258 ao 1268 o botão de play some e o vídeo de exemplo começa a tocar dentro da miniatura: uma animação curta que se repete a cada 53 quadros, com o símbolo (84 px) no alto ao centro, o título em Source Serif 600 de 80 px, creme (só nasce laranja no quadro em que vira "Supernova"), subindo e assentando no primeiro quarto do ciclo e apagando no fim, e embaixo uma barrinha de progresso (280 por 6) enchendo.
- **1304 a 1325. A caixa de resposta** sobe 130 px com borrão, à esquerda do painel: branca, x = 290, topo em y = 1936, 560 por 156 (o pé dela alinha com o pé do painel), cantos de raio 28, com o texto apagado "Responder" em Inter 44 px e um "+" embaixo. No 1319 ganha o cursor de texto e o contorno escurece.
- **Os três pedidos.** Cada um é digitado na caixa de resposta, uma letra por quadro, em Inter 46 px (cada letra nasce laranja); ao começar a digitar aparece o botão de enviar de 58 px, que afunda no envio. No envio, o texto sobe da caixa e vira um balão (#f0efec, 80 de altura, Inter 38 px) encostado na direita da coluna da caixa. Entre o envio e a mudança, o rodapé do painel troca o check por um símbolo girando rápido e "Atualizando…"; na mudança o check volta com um pulso e o painel acende um contorno na cor do símbolo (laranja; azul depois do pedido de cor) que sobe e desce em 14 quadros: no auge, no meio, é um anel de 5 px a 75% com um halo fraco.

| Pedido | Começa a digitar | Envia | O vídeo muda | Topo do balão (y) | O que muda |
|---|---|---|---|---|---|
| Troca o nome | 1373 | 1390 | 1396 | 1588 | o título passa de "Meu vídeo" para "Supernova" (nasce laranja) e a animação recomeça |
| Muda a cor | 1399 | 1413 | 1419 | 1694 | em 9 quadros o brilho vai do laranja (194,86,47) para azul (58,96,235) e o símbolo e a barrinha de (217,119,87) para (125,155,255) |
| Deixa mais lento | 1424 | 1443 | 1449 | 1800 | em 4 quadros a animação do vídeo de exemplo cai para 28% da velocidade |

- **1456 a 1466.** A caixa de resposta e os balões se apagam e a câmera fica só no painel.
- **1490 a 1501.** A parte clara se apaga, crescendo 25% com borrão, e volta o fundo escuro.

---

## Parte 5 (quadros 1490 a 1710): o comentário e a assinatura

Fundo escuro de novo. À esquerda, um iPhone com os comentários de um Reels do Instagram claro, em close; à direita, o símbolo com a frase.

### O celular

Desenhe a tela do celular em pontos, num quadro de 430 por 932 ("pontos do celular"), cantos de raio 56, fundo preto, borda fina clara, sombra e um halo laranja fraco. Uma câmera própria aproxima esse quadro e o posiciona na tela:

| Quadro | Aproximação | Borda esquerda do celular (x na tela) | Topo do celular (y na tela) |
|---|---|---|---|
| 1490 | 2,2 | 120 | -330 |
| 1505 | 3,1 | 22 | -1195 |
| 1531 | 3,16 | 16 | -1215 |
| 1543 | 3,1 | 24 | -1120 |
| 1606 | 3,16 | 16 | -1140 |

O celular entra do 1490 ao 1501 (sobe 320 px, com borrão). Ele já entra com os comentários e o teclado abertos: a cena vai direto para a digitação. Entre uma linha e outra da tabela o movimento usa a curva padrão. É um close: com esses números só aparece o miolo do celular (o fim da lista, a faixa de reações, o campo e as duas primeiras fileiras do teclado). O Reel, a hora e a terceira fileira ficam quase sempre fora da tela, e é assim mesmo.

**A tela (em pontos do celular), com o teclado aberto:**
- No alto, o Reel encolhido: um retângulo escuro com o brilho laranja (x = 138, y = 65, 154 por 206, cantos de raio 18) e a hora "9:41" no canto.
- A folha de comentários: branca, largura toda, topo em y = 280, cantos de cima com raio 22. Nela: uma alça cinza no topo, "Para você ⌄" em 13,5 pt cinza à esquerda e "···" à direita. A lista começa 64 pt abaixo do topo da folha. Cada comentário ocupa 74 pt: foto coberta (círculo de 35 pt), nome coberto (barrinha) seguido do tempo ("2 h", "3 h", "5 h"), o texto em 15,5 pt preto, "Responder" em 13 pt cinza e um coraçãozinho de traço à direita. São os três comentários dos meus dados.
- Faixa de reações, com o centro em y = 485: ❤️ 🙌 🔥 👏 😢 😍 😮 😂, com uma divisória fina em cima.
- Campo de comentário, com o centro em y = 537: à esquerda um círculo cinza claro com o ícone de foto; depois o campo (de x = 75 a 412, 47 de altura, cantos bem redondos, borda #dbdbdb) com o texto apagado "Adicione um comentário..." em 16 pt, os ícones de foto e GIF à direita e um cursor de texto azul piscando.
- Teclado do iPhone claro, do y = 566 até o pé: fundo #d1d3d9, uma faixa de sugestão no topo e as teclas brancas de 35,5 por 46 pt com cantos de raio 6 e uma sombra fina embaixo, em maiúsculas: QWERTYUIOP, ASDFGHJKL, ZXCVBNM (com a tecla de maiúsculas ligada à esquerda e a de apagar, cinza, à direita) e a fileira de baixo (123, emoji, espaço, @, #).

**O que acontece:**
- **1507 a 1531. Digitando.** A palavra do comentário é digitada no campo, uma letra a cada 4 quadros (P no 1507, T no 1527). A tecla da vez escurece e cresce um pouco. Cada letra nasce laranja e esfria para o preto; a faixa de sugestão do teclado repete o que foi digitado entre aspas. Com a primeira letra, os ícones do campo dão lugar ao botão de enviar: uma pílula azul #445ffe de 54 por 34 pt com uma seta branca para cima, que entra com estalo.
- **1531. Enviar.** Um toque de dedo aparece em cima da pílula (um círculo cinza translúcido de 34 pt que chega, aperta e some, soltando um anel azul que abre). A pílula afunda.
- **1532 a 1541.** O teclado desce e sai; a folha cresce (o topo dela vai para y = 373, a faixa de reações para y = 813 e o campo para y = 866) e o comentário novo aparece no topo da lista, empurrando os outros 74 pt para baixo (ele aparece junto com o empurrão, sem ficar em cima do comentário de baixo): a pessoa sem rosto, "voce agora", a palavra (nascendo laranja) e um fundo azul bem claro (#eef3ff) que some em uns 25 quadros.
- **1541 a 1549. O autor responde (primeira parte).** Embaixo do comentário novo, recuada (alinhada com o texto dele), entra a resposta, empurrando os outros 100 pt para baixo: meu avatar de 28 pt, o nome do perfil em negrito seguido de "agora · Autor" e o texto "@voce te mandei o Remotion", com a menção em #00376b.
- **1560 a 1567. Curtida.** O coração do comentário novo fica vermelho e cheio, com estalo, ganha o número 1 embaixo, e ao lado do "agora" aparece "· ❤ pelo autor".
- **1570 a 1577. Segunda parte da resposta.** O resto da frase aparece nascendo laranja: " e o" no fim da primeira linha e "prompt que fez esse vídeo 📩" na segunda. (Na narração, é quando a voz diz essa parte.)
- **1604 a 1615.** O celular se apaga, encolhendo 6% com borrão.

### O símbolo e a frase

O símbolo do canto da parte 4 não some na troca: do 1490 ao 1504 ele atravessa a tela, da posição (118, 130) até x = 1450 na mesma altura, com borrão, e fica à direita do celular. Do 1507 ao 1597 sai dele a frase do comentário em duas linhas (Source Serif de 76 px, creme, com a palavra em laranja vivo e peso 600), do mesmo jeito das frases da parte 4.

### A assinatura

1. **1606 a 1621.** O símbolo vai para o centro da tela, crescendo até 300 px e girando.
2. **1621 a 1635. Claude + Supernova.** O símbolo desliza para a esquerda e diminui para 230 px (1621 a 1634, com borrão leve). A estrela da Supernova, creme, chega pela direita (1622 a 1632, vindo de 90 px, com borrão, crescendo de 70% a 100%), com 270 px de altura. Entre os dois aparece um "+" creme (1626 a 1635, girando de -90° a 0 e crescendo), de 76 px, traço de 4,5 com pontas arredondadas. O conjunto fica centralizado: símbolo, 200 px de vão com o "+" no meio, estrela.
3. **1653 a 1665. O nome.** O conjunto sai junto, 70 px para a esquerda, com borrão e apagando (1653 a 1659). O nome entra pela direita (1658 a 1665, 70 px, com borrão) e fica sozinho no centro, creme, com 1180 px de largura. Até o fim ele cresce bem devagar (de 97% a 103%). O vídeo termina no quadro 1709 com o nome nítido na tela.

---

## Como conferir antes de me entregar

1. Renderize quadros parados e olhe você mesmo cada um: 20, 40, 90, 150, 185, 245, 290, 346, 400, 460, 510, 590, 660, 700, 770, 830, 870, 900, 940, 995, 1060, 1110, 1150, 1212, 1240, 1290, 1340, 1397, 1420, 1450, 1480, 1515, 1528, 1550, 1590, 1640 e 1700.
2. Quadros no meio de um movimento rápido de câmera podem ficar borrados; o que não pode é texto borrado com a câmera parada. Corrija se: algum texto sair cortado, torto ou ilegível com a câmera parada; duas partes aparecerem misturadas fora dos quadros de passagem; a tela ficar toda preta, toda branca ou toda laranja sem nada em cima; o grão aparecer em cima de tela clara; a seta do mouse não estiver com a ponta em cima do que ela clica; a frase do canto ficar em cima de outro texto; o símbolo aparecer duplicado perto do 1490; faltar o "+" entre o símbolo e a estrela; aparecer nome ou foto de alguém nos comentários.
3. Olhe em tamanho real (1920 por 1080, sem reduzir) pelo menos os quadros 150, 590, 940, 1060, 1160, 1340, 1450 e 1590: é só assim que texto mole aparece. Se algum texto estiver fora de foco com a câmera parada, corrija antes de renderizar.
4. Confira que o vídeo tem 57 segundos (1710 quadros) e que o nome do final fica nítido na tela por pelo menos 1 segundo.
5. Renderize o vídeo final em MP4 em `out/video.mp4`, com o som (as fotos de conferência não precisam de som). Depois confira que o arquivo tem uma faixa de áudio de 57 segundos e que ela não está em silêncio. Só se os dois arquivos de áudio estiverem faltando, renderize com a opção `--muted`. O arquivo deve ficar com menos de 60 MB; se passar, aumente a compressão em vez de mexer no visual.
6. No fim, me diga só três coisas, sem nenhum comando: onde está o arquivo, que basta eu pedir "abre a prévia" para você abrir no navegador, e uma frase com o que eu posso pedir para mudar (por exemplo: "troca o perfil e os números", "muda os três pedidos", "troca a palavra do comentário", "troca o nome do final", "troca a narração pela minha voz").

## Código da parte 2

As 8 linhas que aparecem no chat (versão completa). No cartão de código entra a versão curta: as mesmas linhas, sem o que vem depois do nome de cada peça (`<Riscos />`, `<Simbolo />`, `<Saudacao />`, `<Caixa />`).

```
export const Motion = () => (
  <>
    <Riscos entram="bordas" />
    <Simbolo nasce="centro" />
    <Saudacao texto="Boa noite" />
    <Caixa pergunta="Como posso ajudar?" />
  </>
);
```

## Código que o Claude escreve

Copie exatamente estas 23 linhas na parte 4 (as linhas em branco contam; o número na frente é o nível de recuo e não aparece na tela):

```
0 | import { Easing, interpolate, useCurrentFrame } from "remotion";
0 |
0 | type Props = { text: string; delay: number };
0 |
0 | export const Title: React.FC<Props> = ({ text, delay }) => {
1 | const frame = useCurrentFrame() - delay;
1 | const opacity = interpolate(frame, [0, 18], [0, 1], {
2 | extrapolateLeft: "clamp",
2 | extrapolateRight: "clamp",
1 | });
1 | const rise = interpolate(frame, [0, 24], [40, 0], {
2 | easing: Easing.out(Easing.cubic),
2 | extrapolateLeft: "clamp",
2 | extrapolateRight: "clamp",
1 | });
1 | const blur = Math.max(0, 12 - frame);
0 |
1 | return (
2 | <h1 style={{ opacity, top: rise, filter: `blur(${blur}px)` }}>
3 | {text}
2 | </h1>
1 | );
0 | };
```

## Contornos do nome

O nome SUPERNOVA STUDIO é desenhado letra por letra com os contornos abaixo, preenchidos em creme. As medidas estão em unidades de fonte: a linha de base é y = 0 e o topo das maiúsculas é y = -750. Cada letra é desenhada deslocada para a sua posição x. A moldura do nome vai de x = 40.5 a x = 13520 e de y = -750 a y = 0; é essa moldura que tem 1180 px de largura na tela.

Contorno de cada letra:

```
S: M40.5,-243L135.5,-243Q142.5,-190 177.5,-150Q212.5,-110 270.25,-88.25Q328,-66.5 403,-66.5Q515.5,-66.5 582,-105Q648.5,-143.5 648.5,-210Q648.5,-261 607.25,-288Q566,-315 462.5,-327L318,-344.5Q180.5,-361 120.5,-410.25Q60.5,-459.5 60.5,-543.5Q60.5,-611 100.75,-660.25Q141,-709.5 213.5,-736.25Q286,-763 382.5,-763Q480,-763 555.25,-733.5Q630.5,-704 675,-651.25Q719.5,-598.5 723.5,-528L628.5,-528Q623,-575.5 590.75,-610Q558.5,-644.5 505,-664Q451.5,-683.5 380.5,-683.5Q277.5,-683.5 216,-647Q154.5,-610.5 154.5,-546Q154.5,-496 195,-469.25Q235.5,-442.5 332.5,-430.5L475,-412Q573.5,-399.5 632.25,-376.75Q691,-354 716.75,-315.5Q742.5,-277 742.5,-218Q742.5,-147 700,-95Q657.5,-43 580.75,-15Q504,13 401.5,13Q298.5,13 218.75,-19.25Q139,-51.5 92,-109.25Q45,-167 40.5,-243Z
U: M174.5,-315Q174.5,-241 205.25,-186.25Q236,-131.5 292.75,-101.75Q349.5,-72 426.5,-72Q504.5,-72 560.75,-101.75Q617,-131.5 647.75,-186.25Q678.5,-241 678.5,-315L678.5,-750L772.5,-750L772.5,-312.5Q772.5,-215.5 728.75,-142.25Q685,-69 607.5,-28Q530,13 426.5,13Q324,13 246,-28Q168,-69 124.25,-142.25Q80.5,-215.5 80.5,-312.5L80.5,-750L174.5,-750Z
P: M475,-750Q553.5,-750 611.5,-721.75Q669.5,-693.5 701.75,-643Q734,-592.5 734,-526.5Q734,-460.5 701.75,-410Q669.5,-359.5 611.5,-331.25Q553.5,-303 475,-303L132.5,-303L132.5,-385L473,-385Q549,-385 593.5,-423.25Q638,-461.5 638,-526.5Q638,-591.5 593.5,-629.75Q549,-668 473,-668L142.5,-668L184.5,-713.5L184.5,0L90.5,0L90.5,-750Z
E: M90.5,-750L691,-750L691,-668L184.5,-668L184.5,-415L669,-415L669,-335L184.5,-335L184.5,-82L696,-82L696,0L90.5,0Z
R: M156,-396L477.5,-396Q552,-396 596.25,-432.75Q640.5,-469.5 640.5,-532Q640.5,-595 596.25,-631.5Q552,-668 477.5,-668L142.5,-668L184.5,-717.5L184.5,0L90.5,0L90.5,-750L481,-750Q557,-750 614,-722.5Q671,-695 703.25,-646Q735.5,-597 735.5,-532Q735.5,-468 703.25,-419Q671,-370 614,-342.5Q557,-315 481,-315L156,-315ZM322,-351L437.5,-351L751,0L634,0Z
N: M783,-47L736.5,-44L736.5,-750L827.5,-750L827.5,0L707,0L135.5,-706L181.5,-709L181.5,0L90.5,0L90.5,-750L213,-750Z
O: M469.5,13Q344.5,13 249.27,-36Q154.03,-85 101.02,-172.5Q48,-260 48,-375.25Q48,-490.5 101.02,-577.84Q154.03,-665.17 249.27,-714.09Q344.5,-763 469.75,-763Q595,-763 690.07,-714.09Q785.14,-665.17 838.07,-577.84Q891,-490.5 891,-375.25Q891,-260 838.07,-172.5Q785.14,-85 690.05,-36Q594.97,13 469.5,13ZM469.5,-72Q569,-72 642,-109.25Q715,-146.5 755,-214.75Q795,-283 795,-375.25Q795,-467.5 755,-535.5Q715,-603.5 642,-640.75Q569,-678 469.5,-678Q370.62,-678 297.56,-640.75Q224.5,-603.5 184.25,-535.51Q144,-467.52 144,-375Q144,-283 184.25,-214.75Q224.5,-146.5 297.56,-109.25Q370.62,-72 469.5,-72Z
V: M456.5,-37L408,-37L748.5,-750L850.5,-750L482,0L379.5,0L11,-750L113,-750Z
A: M167.5,-186L167.5,-265.5L695.5,-265.5L695.5,-186ZM490.5,-750L860,0L758,0L410.5,-718L460.5,-718L112.5,0L10.5,0L380,-750Z
T: M336.5,-704.5L430.5,-704.5L430.5,0L336.5,0ZM14.5,-750L752.5,-750L752.5,-667L14.5,-667Z
D: M411.5,-750Q537,-750 631.75,-702.75Q726.5,-655.5 779.5,-571Q832.5,-486.5 832.5,-375Q832.5,-263.5 779.5,-179Q726.5,-94.5 631.75,-47.25Q537,0 411.5,0L90.5,0L90.5,-750ZM184.5,-25L125,-82.5L416,-82.5Q511.5,-82.5 583.75,-119.5Q656,-156.5 696.25,-222.5Q736.5,-288.5 736.5,-375Q736.5,-462.5 696.25,-528Q656,-593.5 583.75,-630.5Q511.5,-667.5 416,-667.5L125,-667.5L184.5,-725Z
I: M90.5,-750L184.5,-750L184.5,0L90.5,0Z
```

Posição x de cada letra, na ordem do nome (o espaço entre as duas palavras já está nas posições):

```
S 0 | U 885.5 | P 1838.5 | E 2698.5 | R 3549.5 | N 4437.5 | O 5455.5 | V 6456 | A 7297 | S 8602.5 | T 9453.5 | U 10320.5 | D 11273.5 | I 12254 | O 12629
```
