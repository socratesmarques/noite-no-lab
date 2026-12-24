import * as T from 'three'
import { alvo, anima, cilindro, grupo, malha, mat } from './base'

/** Onde ele se esconde: posição do centro da cabeça e para onde olha. */
const LUGARES: { p: [number, number, number]; y: number; desce: number }[] = [
  { p: [-0.68, 1.245, -2.52], y: 0.3, desce: 0.3 },
  { p: [-2.5, 2.05, 2.45], y: Math.PI, desce: 0.3 },
  { p: [3.72, 1.42, -0.8], y: -Math.PI / 2, desce: 0.45 },
  { p: [0.62, 2.45, -2.56], y: 0, desce: 0.3 },
  { p: [2.28, 0.62, 2.42], y: -2.75, desce: 0.75 },
]

/** O mascote do laboratório, redesenhado em 3D: capacete, visor, fones azuis e gorro. */
export class Robo {
  readonly raiz: T.Group
  private olhos: T.Group[] = []
  private lugar = 0
  private ocupado = false
  constructor(pai: T.Object3D) {
    const g = this.raiz = alvo(grupo(pai), 'robo')
    const casco = mat('#eef3fa', 0.28), azul = mat('#3f86cf', 0.35), visor = mat('#0b1629', 0.12, 0.3), dourado = mat('#ffb000', 0.35)
    const cab = malha(g, new T.SphereGeometry(0.1, 40, 28), casco); cab.scale.set(1.02, 1, 0.95)
    const faixa = malha(g, new T.TorusGeometry(0.099, 0.006, 10, 30, 1.7), azul, 0, 0.004, 0.012); faixa.rotation.set(-0.5, 0, 0.72)
    const v = malha(g, new T.SphereGeometry(0.088, 36, 24), visor, 0, -0.008, 0.03); v.scale.set(0.97, 0.74, 0.82)
    for (const s of [-1, 1]) {
      const f = cilindro(g, 0.036, 0.04, 0.026, azul, s * 0.105, -0.004, 0, 28); f.rotation.z = Math.PI / 2
      cilindro(g, 0.014, 0.014, 0.008, s > 0 ? dourado : casco, s * 0.12, -0.004, 0, 20).rotation.z = Math.PI / 2
      const o = grupo(g, s * 0.036, -0.004, 0.082)
      const iris = malha(o, new T.SphereGeometry(0.0235, 24, 18), mat('#a9e2ff', 0.3, 0, { emissive: '#58bdf5', emissiveIntensity: 0.9 })); iris.scale.set(0.86, 1.05, 0.62)
      const pup = grupo(o); malha(pup, new T.SphereGeometry(0.0115, 18, 14), mat('#0e1f3b', 0.2), 0, 0, 0.0085).scale.z = 0.75
      malha(pup, new T.SphereGeometry(0.0037, 10, 8), new T.MeshBasicMaterial({ color: '#fff' }), -0.0035, 0.0045, 0.0165)
      this.olhos.push(pup)
      // Luvas apoiadas na borda.
      const m = grupo(g, s * 0.092, -0.066, 0.062)
      for (let i = 0; i < 4; i++) { const d = malha(m, new T.CapsuleGeometry(0.0085, 0.02, 6, 10), casco, (i - 1.5) * 0.0145, i === 0 || i === 3 ? -0.002 : 0.003, 0.006); d.rotation.x = 0.5 }
    }
    // Gorro de Natal
    const go = grupo(g, 0.012, 0.075, -0.012); go.rotation.z = -0.28
    const verm = mat('#c8342c', 0.85), pelo = mat('#f7f4ee', 0.95)
    malha(go, new T.TorusGeometry(0.066, 0.014, 12, 36), pelo).rotation.x = Math.PI / 2
    malha(go, new T.ConeGeometry(0.066, 0.13, 32), verm, 0, 0.065, 0); malha(go, new T.SphereGeometry(0.018, 16, 12), pelo, 0, 0.134, 0)
    this.ir(0); g.visible = false
  }

  /** Lugar atual de acordo com quantas vezes já foi achado. */
  ir(n: number) {
    this.lugar = n % LUGARES.length
    const l = LUGARES[this.lugar]
    this.raiz.position.set(...l.p); this.raiz.rotation.y = l.y
  }

  /** Some de um esconderijo e aparece no próximo. */
  async fugir(n: number) {
    if (this.ocupado) return
    this.ocupado = true
    const d = LUGARES[this.lugar].desce, y0 = this.raiz.position.y
    await anima(0.35, t => { this.raiz.position.y = y0 + 0.05 * Math.sin(t * Math.PI) - d * t })
    this.raiz.visible = false; this.ir(n)
    const l = LUGARES[this.lugar]
    this.raiz.visible = true
    await anima(0.6, t => { this.raiz.position.y = l.p[1] - l.desce * (1 - t) })
    this.ocupado = false
  }

  private v = new T.Vector3()
  passo(t: number, camera: T.Vector3) {
    if (!this.raiz.visible) return
    this.raiz.worldToLocal(this.v.copy(camera)).normalize()
    const pisca = Math.sin(t * 0.9) > 0.985 ? 0.15 : 1
    for (const o of this.olhos) { o.position.set(T.MathUtils.clamp(this.v.x, -0.8, 0.8) * 0.01, T.MathUtils.clamp(this.v.y, -0.8, 0.8) * 0.01, 0); o.scale.y = pisca }
    if (!this.ocupado) { this.raiz.rotation.z = Math.sin(t * 1.3) * 0.045; this.raiz.position.y = LUGARES[this.lugar].p[1] + Math.sin(t * 1.9) * 0.004 }
  }
}
