import { fatiar, type Peca, type Sdf } from './fatiador'

const circulo = (x: number, y: number, r: number) => Math.hypot(x, y) - r
const caixa = (x: number, y: number, a: number, b: number) => {
  const dx = Math.abs(x) - a, dy = Math.abs(y) - b
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0)
}

/** Trinco: um came com furo para o eixo e dentes na borda. */
function trinco(nome: string, furo: number, dentes: number): Peca {
  const forma: Sdf = (x, y) => {
    let d = circulo(x, y, 9)
    for (let i = 0; i < dentes; i++) {
      const a = ((i - (dentes - 1) / 2) * 42 * Math.PI) / 180
      const u = x * Math.cos(a) + y * Math.sin(a), w = -x * Math.sin(a) + y * Math.cos(a)
      d = Math.min(d, caixa(u - 11, w, 4.6, 1.9))
    }
    return Math.max(d, -circulo(x, y, furo / 2 + 0.6))
  }
  return { nome, altura: 7, raio: 17, camada: 0.7, forma, notas: { peca: 'trinco', furo_mm: furo, dentes } }
}

/** A cabeça do robô mascote, com visor rebaixado, olhos e fones. */
const robo: Peca = {
  nome: 'robo', altura: 22, raio: 17, camada: 0.8, notas: { peca: 'mascote', furo_mm: 0, dentes: 0 },
  forma: (x, y, z) => {
    const k = z - 9
    const casco = (Math.hypot(x / 12, y / 11, k / 12.4) - 1) * 11
    const visor = (Math.hypot(x / 9, (y + 10.5) / 4, (k + 0.5) / 6.4) - 1) * 4
    const olhos = Math.hypot(Math.abs(x) - 3.8, (y + 7.6) * 0.9, k + 0.8) - 2.5
    const fones = Math.max(Math.hypot(y, k) - 4.6, Math.abs(Math.abs(x) - 12.4) - 1.7)
    return Math.min(Math.max(casco, -visor), olhos, fones)
  },
}

const estrela: Peca = {
  nome: 'estrela', altura: 4, raio: 17, camada: 0.8, notas: { peca: 'enfeite', furo_mm: 3, dentes: 0 },
  forma: (x, y) => {
    const a = Math.atan2(y, x) + Math.PI / 2, s = (2 * Math.PI) / 5
    const t = Math.abs((((a + s / 2) % s) + s) % s - s / 2), r = Math.hypot(x, y)
    // Reta entre a ponta (r = 15, ângulo 0) e o vale (r = 6,5, ângulo s/2).
    const px = r * Math.cos(t), py = r * Math.sin(t), vx = 6.5 * Math.cos(s / 2), vy = 6.5 * Math.sin(s / 2)
    const nx = vy, ny = 15 - vx, d = (nx * (px - 15) + ny * py) / Math.hypot(nx, ny)
    return Math.max(d, -circulo(x, y - 10, 1.5))
  },
}

export const PECA_CERTA = 'trinco_c'
export const PECAS: Peca[] = [
  trinco('trinco_a', 4, 3), trinco('trinco_b', 5, 2), trinco(PECA_CERTA, 5, 3), trinco('trinco_d', 6, 3), robo, estrela,
]

const cache = new Map<string, string>()
export function gcodeDe(nome: string): string {
  if (!cache.has(nome)) cache.set(nome, fatiar(PECAS.find(p => p.nome === nome)!))
  return cache.get(nome)!
}
