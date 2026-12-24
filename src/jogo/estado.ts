import { PECA_CERTA } from '../logica/pecas'

/** Tudo que precisa sobreviver a um recarregamento da página. A cena é desenhada a partir daqui. */
export interface Estado {
  semente: number
  segundos: number
  dicas: number
  luz: boolean
  livro: boolean
  gaveta: boolean
  lupa: boolean
  logado: boolean
  trincoVisto: boolean
  carretel: 'caixa' | 'mao' | 'impressora'
  /** Peça pronta na mesa da impressora. */
  naMesa: string | null
  /** Peça na mão de quem joga. */
  naMao: string | null
  trinco: boolean
  porta: boolean
  fim: boolean
  robos: number
  impressas: string[]
  embaixadinhas: number
}

export const estadoInicial = (semente: number): Estado => ({
  semente, segundos: 0, dicas: 0, luz: false, livro: false, gaveta: false, lupa: false, logado: false, trincoVisto: false,
  carretel: 'caixa', naMesa: null, naMao: null, trinco: false, porta: false, fim: false, robos: 0, impressas: [], embaixadinhas: 0,
})

const CHAVE = 'noite-no-lab:1'
export function salvar(e: Estado) { try { localStorage.setItem(CHAVE, JSON.stringify(e)) } catch { /* sem armazenamento: segue o jogo */ } }
export function apagar() { try { localStorage.removeItem(CHAVE) } catch { /* idem */ } }
export function carregar(): Estado | null {
  try {
    const d = JSON.parse(localStorage.getItem(CHAVE) ?? 'null')
    if (!d || typeof d.semente !== 'number' || d.fim) return null
    return { ...estadoInicial(d.semente), ...d }
  } catch { return null }
}

/** Três níveis por etapa: empurrãozinho, direção, resposta. */
export function dicasDaEtapa(e: Estado, senha: string): [string, string, string] {
  if (!e.luz) return ['Está escuro demais. Todo laboratório tem um interruptor.', 'O interruptor fica na parede, do lado da porta.', 'Vire para a porta e clique no interruptor à direita dela.']
  if (!e.logado) {
    if (!e.livro) return ['O computador pede senha. Alguém sempre anota a senha em algum lugar.', 'Tem um livro de Linux na prateleira da bancada, com um papel dentro.', 'Clique no livro branco ao lado das caixas roxas.']
    if (!e.lupa) return ['A senha está na etiqueta do ar-condicionado, mas a letra é minúscula.', 'O laboratório fez uma lupa digital. Alguém guardou numa gaveta.', 'Abra o gaveteiro embaixo da prateleira e pegue a lupa.']
    return ['Use a lupa na etiqueta do ar-condicionado.', 'Ligue a lupa, chegue perto do ar e aponte para a etiqueta branca da direita.', `A senha do computador é: ${senha}`]
  }
  if (!e.trinco) {
    if (e.naMao === PECA_CERTA) return ['Essa peça tem dono.', 'O trinco vai na caixa da fechadura.', 'Clique na caixa cinza ao lado da porta para encaixar o trinco.']
    if (!e.trincoVisto) return ['A porta não abre. Descubra o que há de errado com ela.', 'A caixa da fechadura fica ao lado da porta.', 'Clique na caixa cinza ao lado da porta e olhe a peça quebrada.']
    if (e.carretel === 'caixa') return ['Peça quebrada se resolve com impressora 3D. Mas ela está sem filamento.', 'Filamento fica em caixa. Olhe em cima da prateleira.', 'Clique nas caixas roxas para pegar o carretel verde.']
    if (e.carretel === 'mao') return ['Você está com o carretel na mão.', 'Ele encaixa no topo da impressora.', 'Clique na impressora 3D para colocar o filamento.']
    if (e.naMesa) return ['Tem uma peça pronta na impressora.', 'Clique na impressora para tirar a peça.', 'Se for o trinco certo, leve para a caixa da porta. Se não for, imprima outro.']
    return ['O trinco quebrado tem furo de 5 mm e 3 dentes. Qual arquivo é igual?', 'No terminal: cd impressora, depois head -4 trinco_*.gcode', 'No terminal: imprimir ~/impressora/trinco_c.gcode']
  }
  if (!e.porta) return ['O Arduino voltou. Leia no terminal: man fechadura', 'Dois segundos é pouco para copiar e colar. Ligue os programas com a barra |', 'No terminal: fechadura desafio | assinar | fechadura abrir']
  return ['A porta está aberta!', 'Vá até a porta.', 'Clique na porta e vá para casa.']
}

export function objetivo(e: Estado): string {
  if (!e.luz) return 'Ache o interruptor'
  if (!e.logado) return e.livro ? (e.lupa ? 'Leia a etiqueta do ar com a lupa' : 'Ache um jeito de ler letra minúscula') : 'Descubra a senha do computador'
  if (!e.trinco) return e.naMao === PECA_CERTA ? 'Encaixe o trinco na fechadura' : e.trincoVisto ? 'Imprima um trinco novo' : 'Descubra por que a porta travou'
  return e.porta ? 'Saia' : 'Abra a porta pelo terminal'
}

/** Respostas da LSD-IA do jogo. São regras fixas, não um modelo de linguagem. */
export function respostaDaIa(p: string, e: Estado, senha: string): string {
  const t = p.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const tem = (...l: string[]) => l.some(x => t.includes(x))
  if (tem('robo', 'mascote')) return `ele se escondeu em 5 lugares. Você achou ${e.robos}.`
  if (tem('trinco', 'dente', 'furo', 'peca')) return e.trincoVisto ? 'a peça da porta tem furo de 5 mm e 3 dentes. Compare com o começo dos arquivos em ~/impressora.' : 'olhe a caixa da fechadura primeiro. Eu não tenho olhos.'
  if (tem('filamento', 'impress')) return e.carretel === 'impressora' ? 'a impressora está pronta. Use: imprimir ARQUIVO.gcode' : 'a impressora está sem filamento. Costuma ficar nas caixas roxas.'
  if (tem('tubo', 'pipe', 'barra', '|')) return 'comando1 | comando2 liga a saída do primeiro na entrada do segundo. Leia: man tubos'
  if (tem('porta', 'sair', 'saio', 'abr', 'fechadura', 'desafio', 'ajuda', 'dica', 'socorro')) return dicasDaEtapa(e, senha)[1]
  if (tem('natal', 'noel')) return 'feliz Natal. Minha família também está desligada hoje.'
  if (tem('quem e voce', 'seu nome', 'voce e')) return 'sou a LSD-IA de mentirinha deste jogo: um punhado de regras. A de verdade roda no servidor do laboratório.'
  if (tem('oi', 'ola', 'bom dia', 'boa noite')) return 'boa noite. Você deveria estar em casa.'
  return 'não sei responder isso. Pergunte sobre a porta, a impressora, o trinco ou o robô.'
}

export interface Conquista { nome: string; como: string; feita: boolean }
export const conquistas = (e: Estado): Conquista[] => [
  { nome: 'Sem cola', como: 'saiu sem pedir dica', feita: e.dicas === 0 },
  { nome: 'Pique-esconde', como: 'achou o robô nos 5 esconderijos', feita: e.robos >= 5 },
  { nome: 'Maker', como: 'imprimiu algo que não precisava', feita: e.impressas.some(p => p !== PECA_CERTA) },
  { nome: 'Mesatenista', como: 'fez 10 embaixadinhas com a raquete', feita: e.embaixadinhas >= 10 },
  { nome: 'Ceia em casa', como: 'saiu em menos de 13 minutos, antes da meia-noite', feita: e.segundos < 780 },
]

/** O jogo começa às 23:47 do dia 24. */
export function relogio(segundos: number): string {
  const t = (23 * 3600 + 47 * 60 + Math.floor(segundos)) % 86400
  return [t / 3600, (t / 60) % 60, t % 60].map(x => String(Math.floor(x)).padStart(2, '0')).join(':')
}
