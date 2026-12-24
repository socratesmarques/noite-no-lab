import * as T from 'three'
import { anima, SALA } from './base'

/** Obstáculos no chão: [x0, x1, z0, z1]. */
const MOVEIS = [
  [-1.15, 3.4, -2.7, -1.98], [-0.2, 1.3, 0.46, 1.24], [-2.91, -1.99, 2.24, 2.7], [2.3, 3.4, 1.6, 2.7],
  [-0.9, -0.34, -1.7, -1.14], [0.0, 0.5, 1.3, 1.8], [1.5, 2.0, 0.5, 1.0],
]
const CORPO = 0.2
const livre = (x: number, z: number) =>
  Math.abs(x) < SALA.x - 0.28 && Math.abs(z) < SALA.z - 0.28 && !MOVEIS.some(([a, b, c, d]) => x > a - CORPO && x < b + CORPO && z > c - CORPO && z < d + CORPO)

export interface Pose { de: [number, number, number]; para: [number, number, number] }

/** Olhar arrastando, andar com WASD/setas ou tocando no chão. Sem pointer lock: funciona em celular e em iframe. */
export class Controles {
  yaw = 0
  pitch = -0.08
  travado = true
  focado = false
  readonly pos = new T.Vector3(0.05, 1.56, -1.45)
  readonly ponteiro = new T.Vector2(innerWidth / 2, innerHeight / 2)
  tocou = false
  private teclas = new Set<string>()
  private destino: T.Vector3 | null = null
  private vel = new T.Vector3()
  private ida = 0
  aoClicar: ((x: number, y: number) => void) | null = null
  aoUsar: (() => void) | null = null

  constructor(private camera: T.PerspectiveCamera, el: HTMLElement) {
    let ini: { x: number; y: number; lx: number; ly: number; id: number } | null = null, andou = 0
    el.addEventListener('pointerdown', e => {
      ini = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, id: e.pointerId }; andou = 0
      this.tocou = e.pointerType === 'touch'; this.ponteiro.set(e.clientX, e.clientY)
      try { el.setPointerCapture(e.pointerId) } catch { /* ponteiro sintético */ }
      ;(document.activeElement as HTMLElement | null)?.blur()
    })
    el.addEventListener('pointermove', e => {
      this.ponteiro.set(e.clientX, e.clientY)
      if (!ini || e.pointerId !== ini.id) return
      const dx = e.clientX - ini.lx, dy = e.clientY - ini.ly
      ini.lx = e.clientX; ini.ly = e.clientY; andou += Math.abs(dx) + Math.abs(dy)
      if (this.travado || this.focado || andou < 6) return
      const s = (this.tocou ? 0.0058 : 0.0042)
      this.yaw += dx * s; this.pitch = T.MathUtils.clamp(this.pitch + dy * s, -1.25, 1.25)
    })
    const fim = (e: PointerEvent) => { if (ini && e.pointerId === ini.id) { if (andou < 9 && e.type === 'pointerup') this.aoClicar?.(e.clientX, e.clientY); ini = null } }
    el.addEventListener('pointerup', fim); el.addEventListener('pointercancel', fim)
    addEventListener('keydown', e => {
      if ((e.target as HTMLElement).closest?.('input, button, textarea, a, dialog') || e.ctrlKey || e.metaKey || e.altKey) return
      if (/^(Key[WASDQE]|Arrow\w+|Enter|Space)$/.test(e.code)) e.preventDefault()
      if ((e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') && !e.repeat) this.aoUsar?.()
      this.teclas.add(e.code)
    })
    addEventListener('keyup', e => this.teclas.delete(e.code))
    addEventListener('blur', () => this.teclas.clear())
  }

  andarPara(p: T.Vector3) { this.destino = p.clone() }
  get andando() { return this.destino !== null }
  parar() { this.destino = null; this.vel.set(0, 0, 0) }

  passo(dt: number) {
    if (this.travado || this.focado) return
    const k = this.teclas, tem = (...c: string[]) => c.some(x => k.has(x))
    this.yaw += ((tem('ArrowLeft', 'KeyQ') ? 1 : 0) - (tem('ArrowRight') ? 1 : 0)) * 1.9 * dt
    const f = (tem('KeyW', 'ArrowUp') ? 1 : 0) - (tem('KeyS', 'ArrowDown') ? 1 : 0), l = (tem('KeyD') ? 1 : 0) - (tem('KeyA') ? 1 : 0)
    const quer = new T.Vector3()
    if (f || l) { this.destino = null; quer.set(l, 0, -f).normalize().applyAxisAngle(new T.Vector3(0, 1, 0), this.yaw).multiplyScalar(1.9) }
    else if (this.destino) {
      quer.subVectors(this.destino, this.pos).setY(0)
      const d = quer.length()
      if (d < 0.08) { this.destino = null; quer.set(0, 0, 0) } else quer.multiplyScalar(Math.min(2.2, d * 4 + 0.4) / d)
    }
    this.vel.lerp(quer, 1 - Math.exp(-11 * dt))
    const nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt
    const ax = livre(nx, this.pos.z), az = livre(this.pos.x, nz)
    // Desliza na quina do móvel em vez de travar.
    if (livre(nx, nz)) { this.pos.x = nx; this.pos.z = nz } else if (ax) this.pos.x = nx; else if (az) this.pos.z = nz
    if (this.destino && !ax && !az) this.destino = null
    this.ida += this.vel.length() * dt
    this.aplicar()
  }

  aplicar() {
    this.camera.position.copy(this.pos); this.camera.position.y += Math.sin(this.ida * 7.5) * 0.011
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
  }

  private voo(p1: T.Vector3, q1: T.Quaternion, s: number) {
    const p0 = this.camera.position.clone(), q0 = this.camera.quaternion.clone()
    return anima(s, t => { this.camera.position.lerpVectors(p0, p1, t); this.camera.quaternion.slerpQuaternions(q0, q1, t) })
  }

  /** Aproxima a câmera de um objeto. */
  focar(p: Pose, s = 0.9) {
    this.focado = true; this.parar()
    const de = new T.Vector3(...p.de), m = new T.Matrix4().lookAt(de, new T.Vector3(...p.para), new T.Vector3(0, 1, 0))
    return this.voo(de, new T.Quaternion().setFromRotationMatrix(m), s)
  }
  async soltar(s = 0.7) {
    if (!this.focado) return
    // Volta olhando para o mesmo lado em que estava.
    const e = new T.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ')
    this.yaw = e.y; this.pitch = T.MathUtils.clamp(e.x, -0.9, 0.9)
    await this.voo(this.pos, new T.Quaternion().setFromEuler(new T.Euler(this.pitch, this.yaw, 0, 'YXZ')), s)
    this.focado = false
  }
}
