# Noite no Lab

Um escape room em 3D dentro do Laboratório de Sistemas e Dados (IFCE Maranguape). Roda no navegador, no computador ou no celular.

**[Jogar agora](https://socratesmarques.github.io/noite-no-lab/)**

![Tela inicial: o laboratório escuro, com pisca-pisca e a serra na janela](docs/inicio.jpg)

É véspera de Natal, 23:47. Você dormiu em cima do teclado, todo mundo foi embora e a fechadura digital trancou a porta. Para sair, só com o que existe na sala: uma lupa, um terminal Linux, uma impressora 3D e um robô que não para de se esconder.

![A sala com a luz acesa, montada a partir da foto do laboratório](docs/sala.jpg)

## Rodar no seu computador

```bash
npm install
npm run dev
```

`npm run build` gera um único arquivo, `dist/index.html`. Ele funciona sem internet e sem servidor: dá para abrir de um pendrive.

| Ação | Computador | Celular |
|---|---|---|
| Olhar | arrastar | arrastar |
| Andar | WASD, setas ou clique no chão | toque no chão |
| Mexer | clique | toque |
| Lupa | tecla L ou botão | botão |

O jogo salva sozinho no navegador. A senha do computador muda a cada partida.

## O que é de verdade

**A fechadura.** O jogo simula o firmware `fechadura_v2` do repositório [fechadura-digital](https://github.com/LabSisData/fechadura-digital), com as mesmas mensagens e regras: HMAC-SHA256 truncado a 128 bits, desafio de uso único que vence em 2 segundos e pulso de 500 a 2000 ms. A chave é sorteada em cada partida e não tem relação com a do laboratório.

![Caixa da fechadura aberta, com Arduino, relé e o trinco impresso](docs/fechadura.jpg)

**A impressora.** Cada peça é uma forma matemática que o próprio jogo fatia em G-code, com contorno e preenchimento. A animação lê esse G-code linha por linha: a mesa anda no Y, o carro no X e o pórtico no Z. Enquanto imprime, o motor toca "Bate o Sino".

![Impressora 3D com o robô mascote impresso em verde](docs/impressora.jpg)

**A lupa.** É uma segunda renderização da cena, só do pedaço embaixo da lente, em escala 3×.

![Lupa ampliando a etiqueta do ar-condicionado](docs/lupa.jpg)

**O terminal.** Tem pipes, `&&`, `||`, `>`, `>>`, `*`, aspas, histórico e Tab, com uns 30 comandos.

A sala, os móveis, as texturas e os sons são gerados por código. O projeto não usa nenhum modelo 3D, imagem ou áudio pronto.

## Travou?

O botão Dica tem três níveis por etapa, do empurrãozinho à resposta.

<details>
<summary>Solução completa (spoiler)</summary>

1. Acenda a luz no interruptor à direita da porta.
2. Leia o livro de Linux e pegue a lupa na gaveta do meio.
3. Use a lupa na etiqueta do ar-condicionado para ler a senha.
4. Abra a caixa cinza ao lado da porta: o trinco quebrado tem furo de 5 mm e 3 dentes.
5. Pegue o filamento nas caixas roxas e coloque na impressora.
6. No terminal, compare os modelos com `head -4 ~/impressora/trinco_*.gcode` e rode `imprimir ~/impressora/trinco_c.gcode`.
7. Encaixe a peça na caixa da porta.
8. Rode `fechadura desafio | assinar | fechadura abrir`.

</details>

## Código

| Pasta | O que tem |
|---|---|
| `src/logica` | fechadura, fatiador, G-code, shell e arquivos. Não depende da tela |
| `src/jogo` | estado da partida, dicas e conquistas |
| `src/cena` | sala, impressora, porta, robô, luzes, lupa e controles (Three.js) |
| `src/ui`, `src/som.ts` | terminal e áudio sintetizado |

```bash
npm test
npm run build && npm run e2e
```

O `npm test` confere a lógica, incluindo o HMAC contra o do Node. O `npm run e2e` joga a partida num Chromium, clicando nos objetos 3D. Na primeira vez, rode `npx playwright install chromium`.

Para mexer nos enigmas, comece por `src/jogo/estado.ts` (etapas e dicas) e `src/main.ts` (o que cada objeto faz).

## Publicar

O workflow `publicar.yml` atualiza o [site do jogo](https://socratesmarques.github.io/noite-no-lab/) a cada push na `main`. Em um fork, ative antes, uma vez, em Settings > Pages > Source: GitHub Actions. No plano gratuito do GitHub, o Pages só funciona com o repositório público.

## Créditos

Projeto de fã, não oficial. A identidade visual e o robô mascote são do [LSD](https://github.com/LabSisData/documentacao); aqui o robô foi redesenhado em 3D. Código sob licença MIT. Usa [Three.js](https://threejs.org), [noble-hashes](https://github.com/paulmillr/noble-hashes) e as fontes Montserrat, JetBrains Mono e Caveat.
