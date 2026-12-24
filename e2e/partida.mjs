// Joga a partida em um navegador de verdade, clicando nos objetos 3D.
// Três trechos independentes rodam ao mesmo tempo, cada um retomando de um estado salvo.
// Uso: npm run build && npm run e2e            (tudo)
//      npm run e2e -- fuga                     (só um trecho)
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const PAGINA = pathToFileURL(new URL('../dist/index.html', import.meta.url).pathname) + '#teste'
const COMPUTADOR = { luz: true, livro: true, gaveta: true, lupa: true, logado: true }

const SO = process.argv[2]

async function trecho(titulo, salvo, jogar) {
  if (SO && SO !== titulo) return false
  const navegador = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const erros = [], inicio = Date.now()
  try {
    const p = await navegador.newPage({ viewport: { width: 640, height: 400 } })
    p.on('pageerror', e => erros.push(e.message))
    p.on('console', m => { if (m.type() === 'error') console.log(`    ${titulo}: ${m.text().slice(0, 300)}`) })
    p.setDefaultTimeout(25000)
    const espera = (f, ...a) => p.waitForFunction(f, ...a)
    const estado = () => p.evaluate(() => lab.partida().e)
    const passo = async (nome, f) => {
      const t = Date.now()
      try { await f() } catch (e) { throw new Error(`${titulo}: "${nome}" falhou\n${e.stack}`) }
      console.log(`ok  ${titulo}: ${nome} (${((Date.now() - t) / 1000).toFixed(1)} s)`)
    }
    /** Posiciona quem joga olhando para o objeto e clica no pixel onde ele aparece. */
    const clicar = async (id, x, z) => {
      await espera(() => !lab.controles.focado && !lab.controles.travado)
      await p.evaluate(([id, x, z]) => lab.olhar(id, x, z), [id, x, z])
      const c = await p.evaluate(id => lab.naTela(id), id)
      await p.mouse.click(c.x, c.y)
    }
    const digitar = async l => { await p.fill('#linha', l); await p.press('#linha', 'Enter'); return p.textContent('#saida') }
    const sentar = async () => { await clicar('pc', 0, -1.7); await p.waitForSelector('#terminal:not([hidden])') }
    await p.goto(PAGINA)
    console.log(`    ${titulo}: página carregada em ${((Date.now() - inicio) / 1000).toFixed(1)} s`)
    await espera(() => window.lab)
    console.log(`    ${titulo}: jogo pronto em ${((Date.now() - inicio) / 1000).toFixed(1)} s`)
    // Grava uma vez só, depois de carregar: um initScript rodaria de novo em cada recarga.
    if (salvo) await p.evaluate(e => { localStorage.setItem('noite-no-lab:1', JSON.stringify(e)); document.getElementById('continuar').hidden = false }, { semente: 42, ...salvo })
    await p.click(salvo ? '#continuar' : '#jogar')
    await jogar({ p, espera, estado, passo, clicar, digitar, sentar })
    assert.deepEqual(erros, [])
  } catch (e) {
    throw new Error(`${titulo}: ${e.message}\nerros da página: ${JSON.stringify(erros)}`)
  } finally { await navegador.close() }
}

const resultados = await Promise.allSettled([
  trecho('começo', null, async ({ p, espera, estado, passo, clicar, digitar, sentar }) => {
    await passo('a porta está trancada', async () => { await clicar('porta', -2.2, 0.3); assert.equal((await estado()).porta, false) })
    await passo('acende a luz', async () => { await clicar('interruptor', -2.2, -0.3); await espera(() => lab.partida().e.luz) })
    await passo('lê o livro', async () => { await clicar('livro', 1.36, -1.7); await p.click('#fecha-papel'); assert.ok((await estado()).livro) })
    await passo('acha a lupa na gaveta', async () => {
      await clicar('gaveta1', 1.0, -1.7); await espera(() => lab.partida().e.gaveta && lab.controles.focado)
      await espera(() => { lab.partida().usar('lupa'); return lab.partida().e.lupa })
    })
    await passo('lê a etiqueta pela lupa', async () => {
      await espera(() => !lab.controles.focado)
      await p.keyboard.press('l')
      await clicar('etiqueta', 0.6, -1.7)
      await espera(() => document.getElementById('fala').textContent.includes(lab.partida().senha))
      await p.keyboard.press('l')
    })
    await passo('entra no computador', async () => {
      await sentar()
      assert.match(await digitar('123456'), /Senha incorreta/)
      assert.match(await digitar(await p.evaluate(() => lab.partida().senha)), /Bem-vindo/)
      assert.match(await digitar('fechadura desafio'), /trinco ausente/)
      assert.match(await digitar('imprimir impressora/trinco_c.gcode'), /SEM FILAMENTO/)
    })
  }),
  trecho('impressão', COMPUTADOR, async ({ p, espera, estado, passo, clicar, digitar, sentar }) => {
    await passo('examina a fechadura', async () => { await clicar('fechadura', -2.3, -0.68); await espera(() => lab.partida().e.trincoVisto); await p.click('#voltar') })
    await passo('pega e instala o filamento', async () => {
      await clicar('caixas', 1.92, -1.7); await espera(() => lab.partida().e.carretel === 'mao')
      await clicar('impressora', 2.4, -1.7); await espera(() => lab.partida().e.carretel === 'impressora'); await p.click('#voltar')
    })
    const imprime = async peca => {
      await sentar()
      await digitar(`imprimir ~/impressora/${peca}.gcode`)
      await espera(q => lab.partida().e.naMesa === q, peca)
      await espera(() => { lab.partida().usar('impressora'); return lab.partida().e.naMao })
      await clicar('fechadura', -2.3, -0.68)
    }
    await passo('trinco errado não encaixa', async () => { await imprime('trinco_a'); await espera(() => lab.partida().e.naMao === null); assert.equal((await estado()).trinco, false); await p.click('#voltar') })
    await passo('trinco certo encaixa', async () => { await imprime('trinco_c'); await espera(() => lab.partida().e.trinco) })
  }),
  trecho('fuga', { ...COMPUTADOR, trincoVisto: true, carretel: 'impressora', trinco: true }, async ({ p, espera, estado, passo, clicar, digitar, sentar }) => {
    await passo('retoma o estado salvo', async () => { const e = await estado(); assert.ok(e.trinco && e.logado && !e.porta) })
    await passo('abre a porta com o tubo', async () => {
      await sentar()
      assert.match(await digitar('fechadura desafio | assinar | fechadura abrir'), /PORTA LIBERADA/)
      await espera(() => lab.partida().e.porta && !lab.controles.focado)
    })
    await passo('recarrega a página e a porta segue aberta', async () => { await p.reload(); await espera(() => window.lab); await p.click('#continuar'); assert.ok((await estado()).porta) })
    await passo('sai do laboratório', async () => { await clicar('porta', -1.6, 0.3); await p.waitForSelector('#fim:not([hidden])'); assert.match(await p.textContent('#fim-texto'), /Você saiu às 2[34]:/) })
    await passo('começa outra partida', async () => { await p.click('#de-novo'); await espera(() => !lab.partida().e.luz && !lab.partida().e.porta) })
  }),
])
if (SO && resultados.every(r => r.value === false)) { console.error(`Não existe o trecho "${SO}".`); process.exit(1) }
const falhas = resultados.filter(r => r.status === 'rejected')
for (const f of falhas) console.error('\nFALHOU', f.reason.message)
if (falhas.length) process.exit(1)
console.log(SO ? `\nTrecho "${SO}" completo.` : '\nPartida completa, do teclado à neve.')
