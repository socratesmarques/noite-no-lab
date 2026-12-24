/**
 * Um fatiador minúsculo: recebe uma forma descrita por função de distância (SDF, em mm)
 * e devolve G-code de verdade, com contornos (marching squares) e preenchimento em zigue-zague.
 */
export type Sdf = (x: number, y: number, z: number) => number
type P = [number, number]

export interface Peca { nome: string; altura: number; raio: number; camada: number; forma: Sdf; notas: Record<string, string | number> }

const BICO = 0.8

function contornos(f: (x: number, y: number) => number, raio: number, passo: number): P[][] {
  const n = Math.ceil((2 * raio) / passo) + 1
  const v = new Float32Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) v[j * n + i] = f(-raio + i * passo, -raio + j * passo)
  const pontos = new Map<number, P>()
  const vizinhos = new Map<number, number[]>()
  // Cada aresta da grade ganha um número: horizontal = 2k, vertical = 2k + 1.
  const ponto = (i: number, j: number, vertical: boolean) => {
    const k = j * n + i, id = 2 * k + (vertical ? 1 : 0)
    if (!pontos.has(id)) {
      const a = v[k], b = v[vertical ? k + n : k + 1], t = a / (a - b)
      pontos.set(id, [-raio + (i + (vertical ? 0 : t)) * passo, -raio + (j + (vertical ? t : 0)) * passo])
    }
    return id
  }
  const liga = (a: number, b: number) => {
    if (!vizinhos.has(a)) vizinhos.set(a, [])
    if (!vizinhos.has(b)) vizinhos.set(b, [])
    vizinhos.get(a)!.push(b); vizinhos.get(b)!.push(a)
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const k = j * n + i
    const a = v[k] < 0, b = v[k + 1] < 0, c = v[k + n + 1] < 0, d = v[k + n] < 0
    const cruz: number[] = []
    if (a !== b) cruz.push(ponto(i, j, false))
    if (b !== c) cruz.push(ponto(i + 1, j, true))
    if (c !== d) cruz.push(ponto(i, j + 1, false))
    if (d !== a) cruz.push(ponto(i, j, true))
    if (cruz.length >= 2) liga(cruz[0], cruz[1])
    if (cruz.length === 4) liga(cruz[2], cruz[3])
  }
  const usados = new Set<number>(), saida: P[][] = []
  for (const inicio of pontos.keys()) {
    if (usados.has(inicio)) continue
    const linha: P[] = []
    let atual: number | undefined = inicio
    while (atual !== undefined && !usados.has(atual)) {
      usados.add(atual); linha.push(pontos.get(atual)!)
      atual = vizinhos.get(atual)?.find(x => !usados.has(x))
    }
    if (linha.length > 3) saida.push([...linha, linha[0]])
  }
  return saida
}

/** Remove pontos quase colineares para o G-code não ficar gigante. */
function simplifica(l: P[], tol = 0.05): P[] {
  const fora: P[] = [l[0]]
  for (let i = 1; i < l.length - 1; i++) {
    const a = fora[fora.length - 1], b = l[i], c = l[i + 1]
    const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
    if (area / (Math.hypot(c[0] - a[0], c[1] - a[1]) || 1) > tol) fora.push(b)
  }
  fora.push(l[l.length - 1])
  return fora
}

function recheio(f: (x: number, y: number) => number, raio: number, passo: number, girado: boolean): P[][] {
  const trechos: P[][] = []
  let vai = true
  for (let u = -raio; u <= raio; u += passo) {
    const linha: P[][] = []
    let ini: number | null = null, ant = -raio
    for (let w = -raio; w <= raio + 0.3; w += 0.3) {
      const dentro = w <= raio && (girado ? f(w, u) : f(u, w)) < 0
      if (dentro && ini === null) ini = w
      if (!dentro && ini !== null) {
        if (ant - ini > 0.8) linha.push(girado ? [[ini, u], [ant, u]] : [[u, ini], [u, ant]])
        ini = null
      }
      ant = w
    }
    if (!vai) linha.reverse().forEach(t => t.reverse())
    trechos.push(...linha); vai = !vai
  }
  return trechos
}

export function fatiar(p: Peca): string {
  const n = (x: number) => x.toFixed(2)
  const saida = [
    `; ${p.nome}.gcode`, ...Object.entries(p.notas).map(([k, v]) => `; ${k}=${v}`),
    '; material=PLA', '; fatiador=noite-no-lab', 'G21 ; milímetros', 'G90 ; coordenadas absolutas',
    'M104 S205 ; bico', 'M140 S60 ; mesa', 'G28 ; casa', 'G92 E0',
  ]
  let e = 0, x = 0, y = 0
  const percurso = (pts: P[]) => {
    saida.push(`G0 X${n(pts[0][0])} Y${n(pts[0][1])}`);
    [x, y] = pts[0]
    for (const [a, b] of pts.slice(1)) {
      e += Math.hypot(a - x, b - y) * 0.05; [x, y] = [a, b]
      saida.push(`G1 X${n(a)} Y${n(b)} E${e.toFixed(3)}`)
    }
  }
  const total = Math.round(p.altura / p.camada)
  for (let c = 0; c < total; c++) {
    const z = (c + 0.5) * p.camada, corte = (a: number, b: number) => p.forma(a, b, z)
    saida.push(`; camada ${c + 1}/${total}`, `G0 Z${n((c + 1) * p.camada)}`)
    for (const l of contornos((a, b) => corte(a, b) + BICO / 2, p.raio + 1, 0.6)) percurso(simplifica(l))
    const cheia = c < 2 || c >= total - 2
    for (const t of recheio((a, b) => corte(a, b) + BICO * 1.2, p.raio, cheia ? 0.9 : 2.6, c % 2 === 0)) percurso(t)
  }
  saida.push('M104 S0', 'M140 S0', 'G28 X0', 'M84 ; fim')
  return saida.join('\n')
}

export interface Trecho { de: [number, number, number]; ate: [number, number, number]; extruda: boolean; inicio: number; fim: number }

/** Lê o G-code de volta. A animação da impressora sai daqui, não de uma animação pronta. */
export function interpretar(gcode: string): { trechos: Trecho[]; comprimento: number; camadas: number } {
  let x = 0, y = 0, z = 0, e = 0, s = 0, camadas = 0
  const trechos: Trecho[] = []
  for (const bruta of gcode.split('\n')) {
    if (bruta.startsWith('; camada')) camadas++
    const l = bruta.split(';')[0].trim()
    if (l === 'G92 E0') e = 0
    if (!/^G[01] /.test(l)) continue
    const c: Record<string, number> = {}
    for (const m of l.matchAll(/([XYZE])(-?[\d.]+)/g)) c[m[1]] = +m[2]
    const nx = c.X ?? x, ny = c.Y ?? y, nz = c.Z ?? z, ne = c.E ?? e
    // Deslocamento sem extrusão anda mais rápido: conta um terço do comprimento.
    const extruda = ne > e, d = Math.hypot(nx - x, ny - y, nz - z) * (extruda ? 1 : 1 / 3)
    if (d > 0) trechos.push({ de: [x, y, z], ate: [nx, ny, nz], extruda, inicio: s, fim: s += d });
    [x, y, z, e] = [nx, ny, nz, ne]
  }
  return { trechos, comprimento: s, camadas }
}
