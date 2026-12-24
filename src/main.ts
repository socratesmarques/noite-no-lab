import './estilo.css'
import * as T from 'three'
import { anima, movimento, passoDasAnimacoes } from './cena/base'
import { Controles, type Pose } from './cena/controles'
import { Impressora } from './cena/impressora'
import { Palco } from './cena/palco'
import { Porta } from './cena/porta'
import { Robo } from './cena/robo'
import { montarSala } from './cena/sala'
import { apagar, carregar, conquistas, dicasDaEtapa, estadoInicial, objetivo, relogio, respostaDaIa, salvar } from './jogo/estado'
import { montarShell } from './logica/comandos'
import { Fechadura } from './logica/fechadura'
import { PECA_CERTA } from './logica/pecas'
import { bytesDaPartida, senhaDaPartida } from './logica/sorteio'
import { alternarSom, iniciarSom, motorCantando, som } from './som'
import { Terminal } from './ui/terminal'

const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E
const TESTE = location.hash === '#teste'
movimento.reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches

/** Nome que aparece ao passar o mouse e como chamar cada peça impressa. */
const NOMES: Record<string, string> = {
  pc: 'Computador', monitor2: 'Monitor desligado', livro: 'Livro de Linux', gaveta0: 'Gaveta', gaveta1: 'Gaveta', gaveta2: 'Gaveta com chave', lupa: 'Lupa digital',
  ar: 'Ar-condicionado', etiqueta: 'Etiqueta', caixas: 'Caixas roxas', impressora: 'Impressora 3D', fechadura: 'Caixa da fechadura', rosto: 'Reconhecimento facial', porta: 'Porta',
  interruptor: 'Interruptor', robo: 'Robô!', janela: 'Janela', quadro: 'Quadro branco', armario: 'Armário', arvore: 'Árvore de Natal', planta: 'Planta', oculos: 'Óculos de proteção', fita: 'Fita crepe',
  garrafa: 'Garrafinha', raquete: 'Raquete', orangepi: 'Orange Pi', cadeira: 'Cadeira', mural: 'Mural', tomada: 'Tomada',
}
const PECAS_PT: Record<string, string> = { trinco_a: 'trinco A', trinco_b: 'trinco B', trinco_c: 'trinco C', trinco_d: 'trinco D', robo: 'robozinho', estrela: 'estrela' }
const POSES: Record<string, Pose> = {
  pc: { de: [0, 1.1, -1.72], para: [0, 1.03, -2.36] },
  fechadura: { de: [-2.87, 1.36, -0.66], para: [-3.4, 1.32, -0.68] },
  impressora: { de: [2.47, 1.2, -1.76], para: [2.71, 0.93, -2.3] },
  gaveta: { de: [1.0, 1.42, -1.78], para: [1.0, 0.88, -2.12] },
  caixas: { de: [1.92, 1.56, -1.86], para: [1.95, 1.24, -2.5] },
  quadro: { de: [0.35, 1.52, 1.05], para: [0.35, 1.5, 2.7] },
  porta: { de: [-1.35, 1.56, 0.1], para: [-3.4, 1.2, 0.2] },
}

function iniciar(retomar: boolean, vitrine: boolean) {
  const e = (retomar && carregar()) || estadoInicial(TESTE ? 42 : crypto.getRandomValues(new Uint32Array(1))[0])
  const senha = senhaDaPartida(e.semente), chave = bytesDaPartida(e.semente, 32), fechadura = new Fechadura(chave)
  const { palco, controles } = base
  const mundo = new T.Group(); palco.cena.add(mundo)
  const sala = montarSala(mundo as unknown as T.Scene, senha), impressora = new Impressora(mundo), porta = new Porta(mundo), robo = new Robo(mundo)
  if (TESTE) impressora.duracao = 2
  let nivelDica = 0, etapaDica = '', lupaLigada = false, foco: string | null = null, pararMotor: (() => void) | null = null, ocupado = false, fim = false
  let quique = 0, seguidas = 0
  const cv = base.cv, solta = new AbortController()

  // Malhas clicáveis. As instanciadas são só enfeite.
  mundo.traverse(o => { if (o instanceof T.InstancedMesh || o.userData.passa || o instanceof T.Points) o.raycast = () => {} })

  // ---------- Fala ----------
  let sumir = 0
  const diz = (t: string, dica = false) => {
    const f = $('fala'); f.textContent = t; f.classList.toggle('dica', dica); f.hidden = false
    clearTimeout(sumir); sumir = window.setTimeout(() => { f.hidden = true }, Math.max(3200, t.length * 68))
  }
  const mudou = () => {
    $('objetivo').textContent = objetivo(e)
    $('bt-lupa').hidden = !e.lupa
    const m = e.naMao ? `Na mão: ${PECAS_PT[e.naMao]}` : e.carretel === 'mao' ? 'Na mão: filamento verde' : ''
    $('mao').textContent = m; $('mao').hidden = !m
    if (!vitrine) salvar(e)
    palco.sombras()
  }

  // ---------- Terminal ----------
  const shell = montarShell({
    agora: () => performance.now(), relogio: () => relogio(e.segundos), chave, fechadura,
    nonce: () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''),
    impressora: () => impressora.imprimindo ? 'A impressora está trabalhando.' : e.naMesa ? 'Tem uma peça pronta na mesa.' : e.carretel === 'impressora' ? 'Impressora pronta.' : 'Impressora SEM FILAMENTO.',
    imprimir: peca => {
      if (e.carretel !== 'impressora') { som.erro(); return { ok: false, texto: 'imprimir: SEM FILAMENTO. O suporte em cima da impressora está vazio.' } }
      if (impressora.imprimindo) return { ok: false, texto: 'imprimir: calma, uma peça por vez.' }
      if (e.naMesa) return { ok: false, texto: `imprimir: tire primeiro o ${PECAS_PT[e.naMesa]} que está na mesa.` }
      window.setTimeout(() => void imprimir(peca), 700)
      return { ok: true, texto: `Enviando ${peca}.gcode... Imprimindo.` }
    },
    ia: p => respostaDaIa(p, e, senha),
    abriu: () => { som.rele(); window.setTimeout(() => void abrirPorta(), 1300) },
    sair: () => void soltar(),
  })
  const term = new Terminal(shell, sala.monitor.tela, () => { sala.monitor.textura.needsUpdate = true }, solta.signal)
  term.aoTeclar = som.tecla; term.aoFechar = () => void soltar()
  term.aoEntrar = s => {
    if (s.toLowerCase() !== senha) { som.erro(); return false }
    e.logado = true; som.certo(); mudou(); return true
  }

  // ---------- Câmera ----------
  const focar = async (id: string, pose = POSES[id]) => { foco = id; ligarLupa(false); $('voltar').hidden = id === 'pc'; await controles.focar(pose) }
  const soltar = async () => { if (!foco) return; term.fechar(); foco = null; $('voltar').hidden = true; await controles.soltar() }
  const ligarLupa = (sim: boolean) => { lupaLigada = sim; $('bt-lupa').setAttribute('aria-pressed', String(sim)); cv.classList.toggle('lupa', sim) }

  // ---------- Acontecimentos ----------
  async function imprimir(peca: string) {
    term.fechar()
    await focar('impressora')
    pararMotor = motorCantando()
    impressora.aoPassar = () => palco.sombras()
    await impressora.imprimir(peca)
    pararMotor?.(); pararMotor = null
    if (fim) return
    e.naMesa = peca; if (!e.impressas.includes(peca)) e.impressas.push(peca)
    som.certo(); mudou(); diz('Pronto. Clique na impressora para tirar a peça.')
  }

  async function abrirPorta() {
    term.fechar(); e.porta = true; mudou()
    await focar('porta')
    $('voltar').hidden = true
    sala.neve.visible = true; palco.abrirRua(); som.porta()
    const id = window.setInterval(() => palco.sombras(), 60)
    await porta.destrancar(); clearInterval(id); palco.sombras()
    controles.pos.set(-1.35, 1.56, 0.3)
    await soltar(); diz('A porta abriu. Vai pra casa.')
  }

  async function sair() {
    fim = true; e.fim = true; ligarLupa(false)
    $('hud').hidden = true; $('nome').hidden = true; $('fala').hidden = true
    await controles.focar({ de: [-2.6, 1.56, 0.3], para: [-6, 1.5, 0.3] }, 1.4)
    await controles.focar({ de: [-5.4, 1.62, 0.3], para: [-14, 3.4, 0.9] }, 3.2)
    const c = conquistas(e), n = c.filter(x => x.feita).length
    $('fim-texto').textContent = `Você saiu às ${relogio(e.segundos)}, ${e.dicas ? `com ${e.dicas} ${e.dicas === 1 ? 'dica' : 'dicas'}` : 'sem nenhuma dica'} e ${n} de ${c.length} conquistas.`
    $('conquistas').replaceChildren(...c.map(x => { const li = document.createElement('li'); li.className = x.feita ? 'feita' : ''; const s = document.createElement('span'); const b = document.createElement('b'); b.textContent = x.nome; s.append(b, `: ${x.como}`); li.append(s); return li }))
    $('fim').hidden = false; apagar(); som.certo(); $('de-novo').focus({ preventScroll: true })
  }

  const abrirGaveta = async () => {
    await focar('gaveta')
    if (!e.gaveta) { e.gaveta = true; som.gaveta(); const z = sala.gaveta.position.z; await anima(0.6, t => { sala.gaveta.position.z = z + 0.24 * t; palco.sombras() }); mudou() }
    if (!e.lupa) diz('Uma lupa digital 3×, feita aqui mesmo.')
  }

  const acoes: Record<string, () => unknown> = {
    interruptor: () => {
      som.clique()
      if (e.luz) return diz('Melhor deixar acesa.')
      e.luz = true; sala.interruptor.rotation.x = 0.16; void palco.acender(sala); robo.raiz.visible = true; mudou()
      diz('Melhorou. Agora, a porta.')
    },
    pc: async () => { if (!e.luz) return diz('Só o monitor aceso não basta. Preciso de luz primeiro.'); await focar('pc'); term.abrir() },
    monitor2: () => diz('Desligado. Meu reflexo está com marca de teclado na testa.'),
    livro: () => { e.livro = true; som.clique(); mudou(); $<HTMLDialogElement>('papel').showModal() },
    gaveta0: () => diz('Cabos. Todos iguais, nenhum serve.'),
    gaveta2: () => diz('Trancada. O adesivo diz "biscoitos da coordenação".'),
    gaveta1: abrirGaveta,
    lupa: () => {
      if (!e.gaveta) return abrirGaveta()
      e.lupa = true; sala.lupa.visible = false; som.pegar(); mudou()
      diz(controles.tocou ? 'Peguei a lupa. Ligue no botão "Lupa 3×" e arraste para apontar.' : 'Peguei a lupa. Ligue no botão "Lupa 3×" ou na tecla L.'); void soltar()
    },
    ar: () => diz(lupaLigada ? 'Tem uma etiqueta branca no canto direito do ar. Aponte a lupa para ela.' : '16 °C. Quem deixa em 16 e vai embora? Tem uma etiqueta ali no canto direito.'),
    etiqueta: () => diz(lupaLigada ? `Pela lupa dá pra ler: "senha do pc da bancada: ${senha}"` : e.lupa ? 'Letra minúscula. É pra isso que serve a lupa.' : 'Tem algo escrito, mas a letra é minúscula. Não dá pra ler daqui.'),
    caixas: async () => {
      if (e.carretel !== 'caixa') return diz('Vazias. Alguém guarda caixa vazia "porque vai que precisa".')
      await focar('caixas'); som.clique()
      sala.carretelNaCaixa.visible = true
      await anima(0.5, t => { sala.tampaDaCaixa.rotation.x = -1.9 * t })
      await anima(0.8, t => { sala.carretelNaCaixa.position.y = 0.2 + 0.16 * t; sala.carretelNaCaixa.position.z = 0.12 * t })
      sala.carretelNaCaixa.visible = false; e.carretel = 'mao'; som.pegar(); mudou(); diz('Filamento verde, quase cheio. A outra caixa está vazia.'); await soltar()
    },
    impressora: async () => {
      if (impressora.imprimindo) { if (foco !== 'impressora') await focar('impressora'); return }
      if (e.carretel === 'mao') { await focar('impressora'); impressora.filamento(true); e.carretel = 'impressora'; som.encaixe(); mudou(); return diz('Carretel no lugar. Os modelos estão no computador, na pasta impressora.') }
      if (e.naMesa) {
        const p = e.naMesa
        if (foco !== 'impressora') await focar('impressora')
        impressora.limpar(); e.naMesa = null; e.naMao = p; som.pegar(); mudou(); void soltar()
        return diz(p === 'robo' ? 'Um mini robô. Não abre porta, mas valeu cada camada.' : p === 'estrela' ? 'Uma estrela pra árvore. Bonita. A porta continua trancada.' : 'Ainda está morna. Vamos ver se cabe na fechadura.')
      }
      if (e.carretel === 'caixa') return diz('O visor mostra "SEM PLA". O suporte em cima está vazio.')
      diz('Pronta. Agora é mandar imprimir pelo computador.')
    },
    fechadura: async () => {
      if (!e.luz) return diz('Não enxergo nada aqui dentro.')
      if (foco !== 'fechadura') { await focar('fechadura'); som.clique(); await porta.abrirTampa(); palco.sombras() }
      if (e.trinco) return diz('Trinco novo no lugar. O LED do Arduino está verde.')
      e.trincoVisto = true
      if (e.naMao?.startsWith('trinco')) {
        if (e.naMao !== PECA_CERTA) { som.erro(); const m = { trinco_a: 'O furo é pequeno, não entra no eixo.', trinco_b: 'Entrou no eixo, mas falta um dente. Fica girando em falso.', trinco_d: 'O furo é grande demais. Fica sambando no eixo.' }[e.naMao]; e.naMao = null; mudou(); return diz(`${m} Esse não serve.`) }
        e.naMao = null; e.trinco = true; fechadura.ligada = true; mudou()
        await porta.encaixar(); som.encaixe(); palco.sombras(); diz('Encaixou! O Arduino acordou. Agora só falta convencer ele a abrir.')
        return
      }
      mudou(); diz('O trinco quebrou. No pedaço que sobrou dá pra ler: "furo 5 mm, 3 dentes".')
    },
    rosto: () => diz(e.porta ? '"Acesso autorizado". Agora, né?' : e.trinco ? '"Olhe para a câmera." Olhei. "Rosto não reconhecido." É a marca do teclado.' : '"Acesso recusado." Ela nem olhou direito pra mim.'),
    porta: () => { if (e.porta) return void sair(); som.erro(); diz(e.luz ? (e.trincoVisto ? 'Trancada. A fechadura precisa de um trinco inteiro e de um comando.' : 'Trancada. A caixa cinza aqui do lado controla a fechadura.') : 'Trancada. E eu nem enxergo a maçaneta. Tem um interruptor por aqui.') },
    robo: async () => {
      e.robos++; som.robo(); mudou()
      diz(e.robos < 5 ? `Achei o robô! ${e.robos} de 5. Ele já se escondeu de novo.` : e.robos === 5 ? 'Cinco de cinco! Ele admite a derrota.' : 'Ele gostou da brincadeira.')
      await robo.fugir(e.robos); palco.sombras()
    },
    janela: () => diz('A Serra de Maranguape, a cidade acesa e nenhuma alma no campus.'),
    quadro: async () => { if (!e.luz) return diz('Tem algo escrito, mas está escuro.'); await focar('quadro'); diz('"NÃO dormir no laboratório." Pois é.') },
    armario: () => diz('Peças, provas antigas e um teclado sem a tecla Ç.'),
    arvore: () => diz('Montada em novembro por quem deveria estar programando.'),
    planta: () => diz('De plástico. Alguém rega mesmo assim.'),
    oculos: () => diz('Óculos de proteção. Para soldar e para ler código legado.'),
    fita: () => diz('Fita crepe. Metade deste laboratório é mantida por ela, inclusive o mural.'),
    garrafa: () => diz('Garrafinha de alguém. Não vou beber.'),
    orangepi: () => diz('Um Orange Pi 3 com câmera. É o cérebro da lupa digital.'),
    cadeira: () => diz('Já sentei demais hoje.'),
    mural: () => diz('O mural do laboratório. 40 metros de fita crepe e uma tarde inteira.'),
    tomada: () => diz('Uma tomada para a sala inteira. Coragem.'),
    raquete: () => {
      som.bola(); seguidas = quique > 0 ? seguidas + 1 : 1; quique = 1
      e.embaixadinhas = Math.max(e.embaixadinhas, seguidas)
      if (seguidas === 1) diz('Tem raquete, tem bolinha. Clique de novo antes que ela caia.')
      else if (seguidas === 10) { diz('Dez embaixadinhas! O laboratório também é CT de tênis de mesa.'); som.certo() } else diz(`${seguidas}`)
      mudou()
    },
  }

  // ---------- Clique ----------
  const raio = new T.Raycaster(), ndc = new T.Vector2()
  const visivel = (o: T.Object3D | null): boolean => !o || (o.visible && visivel(o.parent))
  function mirar(x: number, y: number): { id: string; ponto: T.Vector3; dist: number } | null {
    raio.setFromCamera(ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), palco.camera)
    let janela: { id: string; ponto: T.Vector3; dist: number } | null = null
    for (const h of raio.intersectObject(mundo, true)) {
      if (!visivel(h.object)) continue
      let o: T.Object3D | null = h.object
      while (o && !o.userData.alvo) o = o.parent
      const achado = { id: (o?.userData.alvo as string) ?? '', ponto: h.point, dist: h.distance }
      // O robô pode estar do lado de fora do vidro.
      if (achado.id === 'janela') { janela ??= achado; continue }
      if (janela && achado.id !== 'robo') return janela
      return achado
    }
    return janela
  }

  let pendente: { id: string; ponto: T.Vector3 } | null = null
  const usar = async (id: string) => {
    if (ocupado || fim) return
    ocupado = true; pendente = null; controles.parar()
    try { await acoes[id]?.() } finally { ocupado = false }
  }
  const DE_LONGE = new Set(['robo', 'janela', 'etiqueta', 'ar', 'mural', 'arvore', 'quadro'])
  const clicar = (x: number, y: number) => {
    if (fim || ocupado || controles.travado) return
    if (lupaLigada && controles.tocou) { x = innerWidth / 2; y = innerHeight / 2 }
    const m = mirar(x, y)
    if (!m) return
    if (foco) {
      // De perto, só vale mexer no que está em foco. Clicar fora volta.
      const perto: Record<string, string[]> = { gaveta: ['lupa', 'gaveta1'], impressora: ['impressora'], fechadura: ['fechadura'], pc: ['pc'], caixas: [], quadro: [], porta: [] }
      if (perto[foco]?.includes(m.id)) void usar(m.id); else if (!impressora.imprimindo) void soltar()
      return
    }
    if (m.id === 'chao') { pendente = null; controles.andarPara(m.ponto); return }
    if (!acoes[m.id]) return
    if (m.dist < 2.5 || DE_LONGE.has(m.id)) void usar(m.id)
    else { pendente = { id: m.id, ponto: m.ponto }; controles.andarPara(m.ponto) }
  }

  // ---------- Botões ----------
  const op = { signal: solta.signal }
  controles.aoClicar = clicar
  controles.aoUsar = () => clicar(controles.ponteiro.x, controles.ponteiro.y)
  $('voltar').addEventListener('click', () => void soltar(), op)
  $('fecha-terminal').addEventListener('click', () => void soltar(), op)
  $('bt-lupa').addEventListener('click', () => { som.clique(); if (foco) void soltar(); ligarLupa(!lupaLigada) }, op)
  $('bt-som').addEventListener('click', ev => (ev.currentTarget as HTMLElement).setAttribute('aria-pressed', String(alternarSom())), op)
  $('bt-dica').addEventListener('click', () => {
    const o = objetivo(e) + e.carretel + e.naMesa
    if (o !== etapaDica) { etapaDica = o; nivelDica = 0 }
    diz(dicasDaEtapa(e, senha)[nivelDica], true); if (nivelDica < 2) nivelDica++
    e.dicas++; mudou()
  }, op)
  addEventListener('keydown', ev => {
    if ((ev.target as HTMLElement).closest?.('input, dialog')) return
    if (ev.key === 'Escape') { if (lupaLigada) ligarLupa(false); else if (!impressora.imprimindo) void soltar() }
    if (ev.key.toLowerCase() === 'l' && e.lupa && !ev.ctrlKey && !ev.metaKey) { if (foco) void soltar(); ligarLupa(!lupaLigada) }
  }, op)

  // ---------- Restaura a cena a partir do estado ----------
  void palco.acender(sala, true)
  if (!e.luz) palco.apagar(sala); else { sala.interruptor.rotation.x = 0.16; robo.raiz.visible = true }
  if (e.gaveta) sala.gaveta.position.z += 0.24
  sala.lupa.visible = !e.lupa
  impressora.filamento(e.carretel === 'impressora')
  if (e.naMesa) impressora.mostrarPronta(e.naMesa)
  if (e.trinco) { fechadura.ligada = true; void porta.encaixar(true) }
  if (e.porta) { porta.aberta(); sala.neve.visible = true; palco.abrirRua() }
  robo.ir(e.robos)
  if (e.logado) term.entrar(true)
  term.espelhar(); mudou()
  document.fonts?.ready.then(() => term.espelhar())

  // ---------- Quadro a quadro ----------
  let relAntes = '', salvo = 0, prox = 0
  const nome = $('nome'), lente = $('lente'), neve = sala.neve.geometry.getAttribute('position') as T.BufferAttribute
  const passo = (dt: number, t: number) => {
    if (!vitrine && !fim && !controles.travado) {
      e.segundos += dt
      const r = relogio(e.segundos); if (r !== relAntes) $('relogio').textContent = relAntes = r
      if (e.segundos - salvo > 5) { salvo = e.segundos; salvar(e) }
    }
    impressora.passo(dt); robo.passo(t, palco.camera.position); palco.piscar(sala, t)
    if (quique > 0) {
      quique = Math.max(0, quique - dt / 1.15)
      const k = 1 - quique; sala.bola.position.y = 0.79 + 4 * 0.42 * k * (1 - k)
      if (quique === 0) { sala.bola.position.y = 0.79; seguidas = 0 }
    }
    if (sala.neve.visible && !movimento.reduzido) {
      for (let i = 0; i < neve.count; i++) { let y = neve.getY(i) - dt * (0.35 + (i % 7) * 0.06); if (y < 0) y = 6; neve.setY(i, y); neve.setX(i, neve.getX(i) + Math.sin(t + i) * dt * 0.08) }
      neve.needsUpdate = true
    }
    if (pendente) {
      const d = palco.camera.position.distanceTo(pendente.ponto)
      if (d < 1.9) void usar(pendente.id)
      else if (!controles.andando) { if (d < 3.6) void usar(pendente.id); else pendente = null }
    }
    // Nome do que está sob o ponteiro.
    if (t > prox) {
      prox = t + 0.09
      const m = !controles.tocou && !controles.travado && !foco && !lupaLigada && !fim ? mirar(controles.ponteiro.x, controles.ponteiro.y) : null
      const n = m && NOMES[m.id]
      cv.classList.toggle('usa', !!n || (!!foco && !controles.tocou)); nome.hidden = !n
      if (n) nome.textContent = n
    }
    if (!nome.hidden) nome.style.transform = `translate(${Math.min(controles.ponteiro.x + 16, innerWidth - nome.offsetWidth - 8)}px, ${controles.ponteiro.y + 18}px)`
    if (lupaLigada && !fim) {
      const d = Math.round(Math.min(innerWidth, innerHeight) * 0.46), x = controles.tocou ? innerWidth / 2 : controles.ponteiro.x, y = controles.tocou ? innerHeight / 2 : controles.ponteiro.y
      palco.lupa = { x, y, d }; lente.hidden = false; lente.style.width = lente.style.height = `${d + 12}px`; lente.style.transform = `translate(${x - d / 2 - 6}px, ${y - d / 2 - 6}px)`
    } else { palco.lupa = null; lente.hidden = true }
  }

  const encerrar = () => {
    fim = true; solta.abort(); pararMotor?.(); clearTimeout(sumir); $('fala').hidden = true; ligarLupa(false); lente.hidden = true; palco.lupa = null
    palco.cena.remove(mundo)
    mundo.traverse(o => { if (o instanceof T.Mesh || o instanceof T.Points) { o.geometry.dispose(); for (const m of [o.material].flat() as T.MeshStandardMaterial[]) { m.map?.dispose(); m.emissiveMap?.dispose(); m.dispose() } } })
  }
  return { e, senha, sala, passo, encerrar, usar, mundo, diz, mirar }
}

// As texturas da sala são desenhadas em canvas: as fontes precisam estar prontas antes.
await Promise.race([
  Promise.all(['800 20px "Montserrat Variable"', '500 20px "JetBrains Mono Variable"', '600 20px "Caveat Variable"'].map(f => document.fonts.load(f, 'LSD ção'))),
  new Promise(ok => setTimeout(ok, 2500)),
]).catch(() => {})

const cv = $<HTMLCanvasElement>('palco')
let palco: Palco
try { palco = new Palco(cv) } catch (erro) {
  $('inicio').querySelector('.botoes')!.textContent = 'Este navegador não conseguiu abrir o 3D (WebGL). Tente outro navegador ou ligue a aceleração de hardware.'
  throw erro
}
const controles = new Controles(palco.camera, cv)
const base = { cv, palco, controles }
let partida = iniciar(true, true)
$('continuar').hidden = !carregar()

if (TESTE) {
  const centro = (id: string) => {
    let o: T.Object3D | undefined
    partida.mundo.traverse(x => { if (!o && x.userData.alvo === id) o = x })
    // Gaveta fechada tem o centro dentro do móvel: mira na frente dela.
    return new T.Box3().setFromObject(id.startsWith('gaveta') ? o!.children[0] : o!).getCenter(new T.Vector3())
  }
  palco.fixarQualidade(0)
  Object.assign(window, {
    lab: {
      partida: () => partida, controles, palco,
      /** Coloca a câmera em (x, z) olhando para o objeto. */
      olhar: (id: string, x: number, z: number) => {
        const d = centro(id).sub(controles.pos.set(x, 1.56, z))
        controles.parar(); controles.yaw = Math.atan2(-d.x, -d.z); controles.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); controles.aplicar()
      },
      /** Onde o objeto aparece na tela, para o teste clicar nele de verdade. */
      naTela: (id: string) => {
        palco.camera.updateMatrixWorld()
        const c = centro(id).project(palco.camera)
        return { x: ((c.x + 1) / 2) * innerWidth, y: ((1 - c.y) / 2) * innerHeight }
      },
    },
  })
}

let ultimo = performance.now()
palco.gl.setAnimationLoop(() => {
  const agora = performance.now(), dt = Math.min((agora - ultimo) / 1000, TESTE ? 0.4 : 0.1)
  ultimo = agora
  passoDasAnimacoes(dt)
  if (controles.travado && !$('inicio').hidden) {
    // Vitrine da tela inicial: a câmera passeia devagar pela sala escura.
    const a = movimento.reduzido ? 0.4 : agora / 9000
    palco.camera.position.set(-1.5 + Math.sin(a) * 0.5, 1.62, 1.35 + Math.cos(a) * 0.25); palco.camera.lookAt(1.3, 1.5, -2.7)
  } else controles.passo(dt)
  partida.passo(dt, agora / 1000)
  palco.desenhar(partida.sala); palco.vigiar(dt)
})

function comecar(retomar: boolean) {
  iniciarSom()
  partida.encerrar()
  if (!retomar) apagar()
  partida = iniciar(retomar, false)
  $('inicio').hidden = true; $('fim').hidden = true; $('hud').hidden = false; $('voltar').hidden = true
  controles.pos.set(0.05, 1.56, -1.45); controles.focado = false; controles.yaw = 0; controles.pitch = -0.08
  if (retomar) { controles.travado = false; controles.aplicar(); return }
  // Acorda com a cara no teclado e levanta a cabeça.
  const c = palco.camera
  controles.travado = true
  void anima(2.6, t => { c.position.set(0.05, 0.86 + 0.7 * t, -2.0 + 0.55 * t); c.rotation.set(-1.15 + 1.07 * t, 0, 0.5 * (1 - t), 'YXZ') }).then(() => {
    controles.travado = false; partida.diz('Que horas são? Cadê todo mundo? Preciso achar o interruptor.')
  })
}
$('jogar').addEventListener('click', () => comecar(false))
$('continuar').addEventListener('click', () => comecar(true))
$('de-novo').addEventListener('click', () => comecar(false))
$('jogar').focus({ preventScroll: true })
