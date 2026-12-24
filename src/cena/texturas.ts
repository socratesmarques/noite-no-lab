import * as T from 'three'
import { gerador } from '../logica/sorteio'

export function tela(w: number, h: number, pinta: (c: CanvasRenderingContext2D) => void, cor = true): T.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = w; cv.height = h
  pinta(cv.getContext('2d')!)
  const t = new T.CanvasTexture(cv)
  if (cor) t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const r = gerador(2026)

export function piso() {
  const t = tela(1024, 1024, c => {
    c.fillStyle = '#a7a49c'; c.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = ['#8c8982', '#c3c0b7', '#77746e', '#d3cfc4', '#97836e'][Math.floor(r() * 5)]
      c.globalAlpha = 0.25 + r() * 0.5
      c.beginPath(); c.ellipse(r() * 1024, r() * 1024, 1 + r() * 4, 1 + r() * 3, r() * 3, 0, 7); c.fill()
    }
    c.globalAlpha = 0.5; c.strokeStyle = '#7a776f'; c.lineWidth = 3
    for (const p of [0, 512]) { c.strokeRect(p, -9, 512, 1050); c.strokeRect(-9, p, 1050, 512) }
  })
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3.6, 2.9)
  return t
}

export function madeira(base = '#d9bf97', veio = '#b5946a') {
  const t = tela(1024, 256, c => {
    c.fillStyle = base; c.fillRect(0, 0, 1024, 256)
    c.strokeStyle = veio
    for (let i = 0; i < 90; i++) {
      c.globalAlpha = 0.08 + r() * 0.22; c.lineWidth = 0.6 + r() * 1.8
      const y = r() * 256, a = r() * 7
      c.beginPath(); c.moveTo(0, y)
      for (let x = 0; x <= 1024; x += 32) c.lineTo(x, y + Math.sin(x / 160 + a) * 4 + Math.sin(x / 47 + a) * 1.2)
      c.stroke()
    }
  })
  t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}

/** O mural geométrico do canto, traçado por cima da foto do laboratório. */
export function mural() {
  const X = (x: number) => (x - 735) * 2, Y = (y: number) => (y - 215) * 2
  return tela(780, 1900, c => {
    const caminho = (p: number[][]) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))) }
    c.fillStyle = '#2b5876'
    caminho([[845, 222], [1130, 222], [1130, 1165], [900, 1165], [935, 1085], [905, 1040], [780, 900], [735, 805], [820, 738], [903, 655], [860, 682], [860, 600], [820, 517], [882, 522], [915, 453]])
    c.fill()
    c.save(); c.clip()
    c.strokeStyle = '#dcd9d2'; c.lineWidth = 19
    const fitas = [
      [[846, 222], [1032, 485]], [[942, 222], [1002, 478]], [[962, 290], [1090, 358]], [[1090, 362], [985, 432]], [[915, 466], [1092, 492]],
      [[880, 522], [1050, 536]], [[1092, 488], [918, 572]], [[880, 526], [1112, 712]], [[1090, 545], [1008, 632]], [[908, 560], [900, 960]],
      [[962, 588], [850, 880]], [[1092, 222], [1090, 500], [1112, 870]], [[912, 450], [1055, 800], [1115, 870]], [[930, 648], [1120, 868]],
      [[820, 736], [778, 905]], [[1045, 775], [1000, 880]], [[1002, 700], [998, 880]], [[1090, 1020], [1080, 1165]], [[935, 1080], [1010, 1165]], [[905, 1040], [1000, 1000]],
    ]
    for (const f of fitas) { caminho(f); c.stroke() }
    c.restore()
  })
}

/** Céu, Serra de Maranguape e luzes da cidade: um panorama só, visto pela janela e pela porta. */
export function panorama() {
  return tela(4096, 1024, c => {
    const g = c.createLinearGradient(0, 0, 0, 1024)
    g.addColorStop(0, '#060b1e'); g.addColorStop(0.36, '#12224a'); g.addColorStop(0.5, '#2f4c7c'); g.addColorStop(0.52, '#0a1022'); g.addColorStop(1, '#070a14')
    c.fillStyle = g; c.fillRect(0, 0, 4096, 1024)
    for (let i = 0; i < 1500; i++) {
      c.globalAlpha = 0.25 + r() * 0.75; c.fillStyle = r() < 0.2 ? '#ffe2b0' : '#dfe9ff'
      const q = 0.8 + r() * r() * 1.6
      c.beginPath(); c.ellipse(r() * 4096, r() * 440, q, q / 2, 0, 0, 7); c.fill()
    }
    c.globalAlpha = 1
    const serra = (base: number, alt: number, cor: string, f: number) => {
      c.fillStyle = cor; c.beginPath(); c.moveTo(0, 1024)
      for (let x = 0; x <= 4096; x += 8) {
        const a = (x / 4096) * Math.PI * 2
        c.lineTo(x, base - alt * (0.55 + 0.3 * Math.sin(a * 3 + f) + 0.16 * Math.sin(a * 7 + f * 2) + 0.05 * Math.sin(a * 23 + f) + 0.018 * Math.sin(a * 61)))
      }
      c.lineTo(4096, 1024); c.fill()
    }
    serra(530, 165, '#1d3157', 0.4); serra(535, 100, '#122040', 2.1)
    for (let i = 0; i < 900; i++) {
      c.globalAlpha = 0.35 + r() * 0.65; c.fillStyle = r() < 0.75 ? '#ffc069' : '#fff1d0'
      const q = 1 + r() * 1.3
      c.beginPath(); c.ellipse(r() * 4096, 506 + r() * r() * 34, q, q / 2, 0, 0, 7); c.fill()
    }
    c.globalAlpha = 1
  })
}

export function sombraMacia() {
  return tela(128, 128, c => {
    const g = c.createRadialGradient(64, 64, 8, 64, 64, 64)
    g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(0.55, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)')
    c.fillStyle = g; c.fillRect(0, 0, 128, 128)
  })
}

const FONTE = '"Montserrat Variable", Montserrat, system-ui, sans-serif'
const MONO = '"JetBrains Mono Variable", ui-monospace, monospace'

export function etiquetaDoAr(senha: string | null) {
  return tela(1024, 640, c => {
    c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, 1024, 640)
    c.fillStyle = '#17344f'; c.fillRect(0, 0, 1024, 150)
    c.fillStyle = '#fff'; c.font = `800 84px ${FONTE}`; c.fillText('SPLIT 12.000', 44, 106)
    c.fillStyle = '#1f2933'; c.font = `600 40px ${FONTE}`
    c.fillText('220 V   60 Hz   Classe A', 44, 226)
    c.strokeStyle = '#9aa3ad'; c.lineWidth = 3; c.strokeRect(44, 270, 936, 320)
    if (senha) {
      c.font = `500 46px ${MONO}`; c.fillStyle = '#17447b'
      c.fillText('senha do pc da bancada:', 84, 372)
      c.font = `700 62px ${MONO}`; c.fillText(senha, 84, 460)
      c.font = `500 34px ${MONO}`; c.fillStyle = '#45536a'; c.fillText('(não conte pra ninguém)', 84, 540)
    } else {
      // Sem a lupa, só dá para ver que tem alguma coisa escrita.
      c.strokeStyle = '#6d8bab'; c.lineWidth = 9
      for (const [y, l] of [[358, 560], [442, 470], [528, 420]]) {
        c.beginPath(); c.moveTo(84, y)
        for (let x = 0; x < l; x += 9) c.lineTo(84 + x, y + (r() - 0.5) * 22)
        c.stroke()
      }
    }
  })
}

export function quadro() {
  return tela(1536, 900, c => {
    c.fillStyle = '#f4f6f6'; c.fillRect(0, 0, 1536, 900)
    c.globalAlpha = 0.05; c.fillStyle = '#17447b'
    for (let i = 0; i < 26; i++) c.fillRect(r() * 1300, r() * 800, 260, 16)
    c.globalAlpha = 1
    const mao = '"Caveat Variable", cursive'
    c.fillStyle = '#17447b'; c.font = `700 96px ${mao}`; c.fillText('Antes do recesso', 80, 120)
    c.font = `500 60px ${mao}`
    const itens: [string, boolean][] = [['lupa digital', true], ['LSD-IA no ar', true], ['consertar o trinco da porta', false], ['regar a planta (é de plástico)', true], ['NÃO dormir no laboratório', false]]
    itens.forEach(([t, ok], i) => {
      const y = 215 + i * 78
      c.strokeStyle = '#17447b'; c.lineWidth = 5; c.strokeRect(86, y - 34, 36, 36)
      if (ok) { c.strokeStyle = '#1f8a5b'; c.lineWidth = 8; c.beginPath(); c.moveTo(90, y - 18); c.lineTo(104, y - 2); c.lineTo(134, y - 46); c.stroke() }
      c.fillStyle = '#26364f'; c.fillText(t, 152, y)
    })
    // O desenho do protocolo é uma dica para quem reparar.
    c.strokeStyle = c.fillStyle = '#a43d35'; c.lineWidth = 6
    const bloco = (x: number, y: number, t: string) => { c.strokeRect(x, y, 230, 92); c.font = `600 56px ${mao}`; c.textAlign = 'center'; c.fillText(t, x + 115, y + 60); c.textAlign = 'left' }
    bloco(1180, 170, 'desafio'); bloco(1180, 380, 'assinar'); bloco(1180, 590, 'abrir')
    for (const y of [272, 482]) { c.beginPath(); c.moveTo(1295, y); c.lineTo(1295, y + 94); c.moveTo(1272, y + 66); c.lineTo(1295, y + 96); c.lineTo(1318, y + 66); c.stroke() }
    c.font = `700 66px ${mao}`; c.fillText('tudo em 2 s!!', 1140, 770)
    c.fillStyle = '#1f8a5b'; c.font = `700 74px ${mao}`; c.fillText('Boas festas, LSD', 90, 800)
  })
}

export function capaDoLivro() {
  return tela(420, 600, c => {
    c.fillStyle = '#f7f5f0'; c.fillRect(0, 0, 420, 600)
    c.fillStyle = '#b5202b'; c.fillRect(0, 0, 420, 26)
    c.fillStyle = '#1f2933'; c.font = `800 72px ${FONTE}`; c.fillText('Linux', 34, 130)
    c.font = `600 34px ${FONTE}`; c.fillText('na prática', 36, 176)
    // Pinguim em gravura.
    c.translate(210, 400); c.fillStyle = '#23272e'
    c.beginPath(); c.ellipse(0, 0, 92, 130, 0, 0, 7); c.fill()
    c.fillStyle = '#f7f5f0'; c.beginPath(); c.ellipse(0, 28, 62, 92, 0, 0, 7); c.fill()
    c.beginPath(); c.arc(-24, -78, 17, 0, 7); c.arc(24, -78, 17, 0, 7); c.fill()
    c.fillStyle = '#23272e'; c.beginPath(); c.arc(-20, -76, 7, 0, 7); c.arc(20, -76, 7, 0, 7); c.fill()
    c.fillStyle = '#e79a1b'; c.beginPath(); c.moveTo(-22, -58); c.lineTo(22, -58); c.lineTo(0, -34); c.fill()
    c.beginPath(); c.ellipse(-46, 128, 40, 15, -0.2, 0, 7); c.ellipse(46, 128, 40, 15, 0.2, 0, 7); c.fill()
  })
}

export function rotulo(texto: string, fundo: string, cor: string, w = 512, h = 512, tam = 74) {
  return tela(w, h, c => {
    c.fillStyle = fundo; c.fillRect(0, 0, w, h)
    c.fillStyle = cor; c.textAlign = 'center'; c.font = `800 ${tam}px ${FONTE}`
    const l = texto.split('\n')
    l.forEach((t, i) => c.fillText(t, w / 2, h / 2 + (i - (l.length - 1) / 2) * tam * 1.15 + tam * 0.35))
  })
}

export { FONTE, MONO }
