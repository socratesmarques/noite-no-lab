/** Gerador determinístico (mulberry32): a mesma semente sempre monta a mesma partida. */
export function gerador(semente: number): () => number {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const PRIMEIRAS = ['caju', 'serra', 'cajuina', 'jangada', 'rapadura', 'tapioca', 'mandacaru', 'baiao']
const SEGUNDAS = ['azul', 'verde', 'quente', 'noturna', 'binaria', 'paralela', 'dourada', 'recursiva']

/** Senha do computador. Muda a cada partida, então ler o código não adianta. */
export function senhaDaPartida(semente: number): string {
  const r = gerador(semente)
  const um = <T>(l: T[]) => l[Math.floor(r() * l.length)]
  return `${um(PRIMEIRAS)}-${um(SEGUNDAS)}-${10 + Math.floor(r() * 90)}`
}

export function bytesDaPartida(semente: number, n: number): Uint8Array {
  const r = gerador(semente ^ 0x5eed)
  return Uint8Array.from({ length: n }, () => Math.floor(r() * 256))
}
