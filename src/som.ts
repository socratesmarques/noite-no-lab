/** Todo o som é sintetizado na hora: não há nenhum arquivo de áudio no projeto. */
let ctx: AudioContext | null = null, mestre: GainNode, ligado = true

export function iniciarSom() {
  if (ctx) { void ctx.resume(); return }
  try { ctx = new AudioContext() } catch { return }
  mestre = ctx.createGain(); mestre.gain.value = ligado ? 0.5 : 0; mestre.connect(ctx.destination)
  // Zumbido do ar-condicionado.
  const n = ctx.sampleRate * 3, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0)
  let v = 0
  for (let i = 0; i < n; i++) { v = v * 0.985 + (Math.random() * 2 - 1) * 0.015; d[i] = v * 3 * Math.min(1, i / 4000, (n - i) / 4000) }
  const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420
  const g = ctx.createGain(); g.gain.value = 0.16
  s.connect(f).connect(g).connect(mestre); s.start()
}
export function alternarSom() { ligado = !ligado; if (ctx) mestre.gain.setTargetAtTime(ligado ? 0.5 : 0, ctx.currentTime, 0.03); return ligado }

function nota(f: number, em: number, dur: number, vol: number, tipo: OscillatorType = 'triangle', desliza = 1, corte = 6000) {
  if (!ctx) return
  const t = ctx.currentTime + em, o = ctx.createOscillator(), g = ctx.createGain(), b = ctx.createBiquadFilter()
  o.type = tipo; o.frequency.setValueAtTime(f, t); if (desliza !== 1) o.frequency.exponentialRampToValueAtTime(f * desliza, t + dur)
  b.type = 'lowpass'; b.frequency.value = corte
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0004, t + dur)
  o.connect(b).connect(g).connect(mestre); o.start(t); o.stop(t + dur + 0.03)
}

export const som = {
  clique: () => { nota(1700, 0, 0.03, 0.12, 'square', 0.5, 2600); nota(240, 0.012, 0.05, 0.18) },
  tecla: () => nota(900 + Math.random() * 700, 0, 0.022, 0.05, 'square', 0.6, 2200),
  pegar: () => { nota(520, 0, 0.09, 0.16); nota(780, 0.07, 0.14, 0.16) },
  erro: () => { nota(190, 0, 0.13, 0.14, 'square', 1, 900); nota(150, 0.14, 0.2, 0.14, 'square', 1, 900) },
  certo: () => [523, 659, 784, 1047].forEach((f, i) => nota(f, i * 0.085, 0.26, 0.15)),
  robo: () => [880, 1320, 990, 1560].forEach((f, i) => nota(f, i * 0.07, 0.09, 0.1, 'square', 1.15, 3000)),
  gaveta: () => { for (let i = 0; i < 6; i++) nota(120 + i * 14, i * 0.05, 0.06, 0.09, 'sawtooth', 0.8, 500) },
  bola: () => nota(1250, 0, 0.05, 0.22, 'sine', 0.8),
  encaixe: () => { nota(300, 0, 0.05, 0.25, 'square', 0.4, 1500); nota(1400, 0.05, 0.05, 0.12, 'square', 1, 3000) },
  rele: () => { nota(2300, 0, 0.02, 0.2, 'square', 0.4, 4000); nota(95, 0.02, 0.7, 0.24, 'sawtooth', 1, 420) },
  porta: () => { for (let i = 0; i < 9; i++) nota(210 + Math.sin(i * 1.7) * 45, i * 0.16, 0.18, 0.035, 'sawtooth', 1.1, 900) },
}

// "Bate o Sino" (James Lord Pierpont, 1857, domínio público): [semitons a partir do dó 4, tempos].
const SINO: [number, number][] = [
  [4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, 0.5], [4, 4],
  [5, 1], [5, 1], [5, 1.5], [5, 0.5], [5, 1], [4, 1], [4, 1], [4, 0.5], [4, 0.5], [4, 1], [2, 1], [2, 1], [4, 1], [2, 2], [7, 2],
  [4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, 0.5], [4, 4],
  [5, 1], [5, 1], [5, 1.5], [5, 0.5], [5, 1], [4, 1], [4, 1], [4, 0.5], [4, 0.5], [7, 1], [7, 1], [5, 1], [2, 1], [0, 4],
]
/** Motor de passo cantando, como as impressoras fazem de verdade. Devolve a função de parar. */
export function motorCantando(): () => void {
  let i = 0, vivo = true, id = 0
  const toca = () => {
    if (!vivo) return
    const [s, d] = SINO[i++ % SINO.length], t = d * 0.27, f = 261.63 * 2 ** (s / 12)
    nota(f / 2, 0, t * 0.93, 0.13, 'sawtooth', 1, 1500); nota(f, 0, t * 0.93, 0.06, 'square', 1, 2200)
    id = window.setTimeout(toca, t * 1000)
  }
  toca()
  return () => { vivo = false; clearTimeout(id) }
}
