import type { Shell } from '../logica/shell'
import { FONTE, MONO } from '../cena/texturas'

const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E

/** O terminal da tela cheia e o espelho dele no monitor 3D. */
export class Terminal {
  private caixa = $('terminal')
  private saida = $('saida')
  private entrada = $<HTMLInputElement>('linha')
  private rotulo = $('prompt')
  private texto = ''
  private volta = -1
  private rascunho = ''
  logado = false
  aoEntrar: ((senha: string) => boolean) | null = null
  aoTeclar: (() => void) | null = null
  aoFechar: (() => void) | null = null
  aoRodar: (() => void) | null = null

  constructor(private shell: Shell, private tela: CanvasRenderingContext2D, private aoPintar: () => void, signal: AbortSignal) {
    // O DOM é o mesmo de uma partida para outra: sem o signal, a partida antiga engole os comandos da nova.
    const op = { signal }
    $('form-linha').addEventListener('submit', e => { e.preventDefault(); this.enviar() }, op)
    this.entrada.addEventListener('input', () => { this.aoTeclar?.(); this.espelhar() }, op)
    this.entrada.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); this.aoFechar?.() }
      if (!this.logado) return
      if (e.key === 'Tab' && !e.shiftKey && this.entrada.value.trim()) { e.preventDefault(); this.completar() }
      if (e.key === 'ArrowUp') { e.preventDefault(); this.historico(1) }
      if (e.key === 'ArrowDown') { e.preventDefault(); this.historico(-1) }
      if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); this.texto = ''; this.pintar() }
    }, op)
    $('atalhos').addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest('button')
      if (!b) return
      const t = b.dataset.t!
      if (t === 'tab') this.completar()
      else if (t === 'cima') this.historico(1)
      else { const i = this.entrada, a = i.selectionStart ?? i.value.length; i.setRangeText(t, a, i.selectionEnd ?? a, 'end') }
      this.entrada.focus(); this.espelhar()
    }, op)
    this.saida.addEventListener('click', () => { if (!getSelection()?.toString()) this.entrada.focus() }, op)
  }

  entrar(boas: boolean) {
    this.logado = true
    if (boas) this.texto = 'Bem-vindo à bancada do LSD.\nDigite "ajuda" para ver os comandos.\n\n'
    this.pintar()
  }

  abrir() { this.caixa.hidden = false; this.pintar(); this.entrada.focus() }
  fechar() { this.caixa.hidden = true; this.entrada.blur(); this.espelhar() }
  get aberto() { return !this.caixa.hidden }
  avisar(t: string) { if (!this.logado) return; this.texto += t + '\n'; this.pintar() }

  private enviar() {
    const l = this.entrada.value
    this.entrada.value = ''; this.volta = -1
    if (!this.logado) {
      if (!l.trim()) return
      if (this.aoEntrar?.(l.trim())) this.entrar(true)
      else { this.texto += 'senha: ' + '*'.repeat(Math.min(l.length, 24)) + '\nSenha incorreta.\n'; this.pintar() }
      return
    }
    this.texto += this.shell.prompt + l + '\n'
    const r = this.shell.executar(l)
    if (r.saida.includes('\f')) this.texto = r.saida.slice(r.saida.lastIndexOf('\f') + 1)
    else this.texto += r.saida
    const linhas = this.texto.split('\n')
    if (linhas.length > 600) this.texto = linhas.slice(-600).join('\n')
    this.pintar(); this.aoRodar?.()
  }

  private completar() {
    const r = this.shell.completar(this.entrada.value)
    this.entrada.value = r.linha
    if (r.opcoes.length) { this.texto += this.shell.prompt + r.linha + '\n' + r.opcoes.join('  ') + '\n'; this.pintar() }
    this.espelhar()
  }
  private historico(d: number) {
    const h = this.shell.historico
    if (this.volta === -1) this.rascunho = this.entrada.value
    this.volta = Math.max(-1, Math.min(h.length - 1, this.volta + d))
    this.entrada.value = this.volta < 0 ? this.rascunho : h[h.length - 1 - this.volta]
    this.espelhar()
  }

  private pintar() {
    this.saida.textContent = this.logado ? this.texto : `bancada, Laboratório de Sistemas e Dados\nusuário: lsd\n\n${this.texto}`
    this.rotulo.textContent = this.logado ? this.shell.prompt : 'senha: '
    $('atalhos').hidden = !this.logado
    this.saida.scrollTop = this.saida.scrollHeight
    this.espelhar()
  }

  espelhar() {
    const c = this.tela, W = 1060, H = 600
    if (!this.logado) {
      const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#111B34'); g.addColorStop(1, '#2b5876')
      c.fillStyle = g; c.fillRect(0, 0, W, H)
      c.textAlign = 'center'; c.fillStyle = '#F6F4F1'; c.font = `800 120px ${FONTE}`; c.fillText('LSD', W / 2, 235)
      c.font = `500 32px ${FONTE}`; c.fillStyle = '#C4CCDA'; c.fillText('Laboratório de Sistemas e Dados', W / 2, 295)
      c.strokeStyle = '#80899B'; c.lineWidth = 3; c.strokeRect(W / 2 - 200, 365, 400, 66)
      c.fillStyle = '#FFB000'; c.font = `600 32px ${FONTE}`; c.fillText('digite a senha', W / 2, 409); c.textAlign = 'left'
    } else {
      c.fillStyle = '#0c1428'; c.fillRect(0, 0, W, H); c.font = `500 23px ${MONO}`
      const l = (this.texto + this.shell.prompt + this.entrada.value + '█').split('\n').slice(-19)
      l.forEach((t, i) => { c.fillStyle = t.startsWith('lsd@') ? '#FFB000' : '#dbe6f7'; c.fillText(t.slice(0, 76), 24, 42 + i * 29) })
    }
    this.aoPintar()
  }
}
