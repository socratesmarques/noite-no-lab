import * as T from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { anima, SALA } from './base'
import type { Sala } from './sala'

const CORES = ['#ffb000', '#ff4a3d', '#4aa8ff', '#3ddc7c'].map(c => new T.Color(c))

/** Renderizador, luzes, brilho e a lupa. Baixa a qualidade sozinho se a máquina não aguentar. */
export class Palco {
  readonly cena = new T.Scene()
  readonly camera = new T.PerspectiveCamera(62, 1, 0.03, 90)
  readonly gl: T.WebGLRenderer
  private compositor: EffectComposer
  private nivel = 2
  private teto: T.SpotLight[] = []
  private hemis = new T.HemisphereLight('#e6edf6', '#c9c2b6', 0)
  private monitor = new T.PointLight('#7fb2ff', 0.9, 3, 2)
  private lua = new T.SpotLight('#8fb4ff', 0, 12, 0.42, 0.6, 1.2)
  private natal: T.PointLight[] = []
  private rua = new T.PointLight('#a9c6ff', 0, 9, 1.4)
  private alvoLupa = new T.WebGLRenderTarget(640, 640, { type: T.HalfFloatType, samples: 4 })
  private cenaLupa = new T.Scene()
  private camLupa = new T.OrthographicCamera(0, 1, 0, 1, -1, 1)
  private disco: T.Mesh
  lupa: { x: number; y: number; d: number } | null = null
  aoFocarLupa: ((dentro: boolean) => void) | null = null
  acesa = 0

  constructor(cv: HTMLCanvasElement) {
    this.gl = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' })
    this.gl.toneMapping = T.ACESFilmicToneMapping; this.gl.toneMappingExposure = 1.05
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = T.PCFShadowMap; this.gl.shadowMap.autoUpdate = false
    this.gl.autoClear = true
    const pm = new T.PMREMGenerator(this.gl)
    this.cena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
    this.cena.background = new T.Color('#05070f')

    for (const x of [-1.6, 1.4]) {
      const s = new T.SpotLight('#f3f6ff', 0, 7, 1.25, 0.9, 1.3)
      s.position.set(x, SALA.h - 0.07, -0.2); s.target.position.set(x * 0.9, 0, -0.35)
      s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.018; s.shadow.radius = 5; s.shadow.camera.near = 0.1
      this.cena.add(s, s.target); this.teto.push(s)
    }
    this.monitor.position.set(0, 1.12, -2.1)
    this.lua.position.set(7.2, 4.4, -2.4); this.lua.target.position.set(0.4, 0.4, 0.4)
    this.lua.castShadow = true; this.lua.shadow.mapSize.set(1024, 1024); this.lua.shadow.bias = -0.0008; this.lua.shadow.normalBias = 0.02; this.lua.shadow.radius = 4
    this.rua.position.set(-SALA.x - 1.6, 2.6, 0.3)
    this.cena.add(this.hemis, this.monitor, this.lua, this.lua.target, this.rua)
    for (const [x, z, c] of [[-2.2, -2.3, '#ff8a3d'], [2.9, 1.2, '#ffb45a'], [-2.8, 1.9, '#ff6a4d']] as const) { const p = new T.PointLight(c, 0.8, 4.5, 1.8); p.position.set(x, 2.35, z); this.natal.push(p); this.cena.add(p) }

    this.compositor = new EffectComposer(this.gl, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }))
    this.compositor.addPass(new RenderPass(this.cena, this.camera))
    this.compositor.addPass(new UnrealBloomPass(new T.Vector2(4, 4), 0.26, 0.5, 1.05))
    this.compositor.addPass(new OutputPass())

    this.disco = new T.Mesh(new T.CircleGeometry(0.5, 72), new T.MeshBasicMaterial({ map: this.alvoLupa.texture, depthTest: false }))
    this.cenaLupa.add(this.disco)
    this.iluminar(0)
    addEventListener('resize', () => this.medir()); this.medir()
  }

  medir() {
    const w = innerWidth || 1, h = innerHeight || 1
    this.gl.setPixelRatio(Math.min(devicePixelRatio, [0.85, 1.25, 2][this.nivel])); this.gl.setSize(w, h, false)
    this.compositor.setPixelRatio(this.gl.getPixelRatio()); this.compositor.setSize(w, h)
    this.camera.aspect = w / h; this.camera.fov = w / h < 0.8 ? 76 : 62; this.camera.updateProjectionMatrix()
    this.camLupa.right = w; this.camLupa.bottom = 0; this.camLupa.top = h; this.camLupa.left = 0; this.camLupa.updateProjectionMatrix()
  }

  sombras() { this.gl.shadowMap.needsUpdate = true }

  private iluminar(k: number, sala?: Sala) {
    this.acesa = k
    for (const s of this.teto) s.intensity = 8 * k
    this.hemis.intensity = 0.1 + 1.0 * k
    this.cena.environmentIntensity = 0.045 + 0.3 * k
    this.monitor.intensity = 0.9 - 0.6 * k
    this.lua.intensity = 42 - 30 * k
    for (const p of this.natal) p.intensity = 1.15 - 0.7 * k
    if (sala) sala.paineis.emissiveIntensity = 2.6 * k
    this.sombras()
  }

  /** Lâmpada fria velha: pisca antes de firmar. */
  async acender(sala: Sala, ja = false) {
    if (ja) return this.iluminar(1, sala)
    await anima(0.75, t => this.iluminar(t > 0.86 ? 1 : (t > 0.12 && t < 0.2) || (t > 0.38 && t < 0.52) ? 0.65 : 0.04, sala))
    this.iluminar(1, sala)
  }
  apagar(sala: Sala) { this.rua.intensity = 0; this.iluminar(0, sala) }
  abrirRua() { this.rua.intensity = 3.6; this.sombras() }

  private cor = new T.Color()
  piscar(sala: Sala, t: number) {
    const parado = matchMedia('(prefers-reduced-motion: reduce)').matches
    for (let i = 0; i < sala.pisca.count; i++) {
      const f = parado ? 0.8 : 0.35 + 0.65 * Math.max(0, Math.sin(t * 1.6 + (i % 4) * 1.57))
      sala.pisca.setColorAt(i, this.cor.copy(CORES[i % 4]).multiplyScalar(f * 2.3))
    }
    sala.pisca.instanceColor!.needsUpdate = true
  }

  desenhar(sala: Sala) {
    if (this.nivel > 0) this.compositor.render(); else this.gl.render(this.cena, this.camera)
    if (!this.lupa) return
    // Lupa de verdade: renderiza de novo só o pedaço sob a lente, com 3 vezes a escala.
    const { x, y, d } = this.lupa, w = innerWidth, h = innerHeight, r = d / 3
    const m = sala.etiqueta.malha.material as T.MeshStandardMaterial
    m.map = sala.etiqueta.nitida
    this.camera.setViewOffset(w, h, x - r / 2, y - r / 2, r, r)
    this.gl.setRenderTarget(this.alvoLupa); this.gl.render(this.cena, this.camera); this.gl.setRenderTarget(null)
    this.camera.clearViewOffset(); m.map = sala.etiqueta.borrada
    this.disco.scale.setScalar(d); this.disco.position.set(x, h - y, 0)
    this.gl.autoClear = false; this.gl.render(this.cenaLupa, this.camLupa); this.gl.autoClear = true
  }

  private tempos: number[] = []
  /** Mede os quadros e desce um nível quando fica abaixo de ~32 fps. */
  vigiar(dt: number) {
    if (this.nivel === 0 || document.hidden) return
    this.tempos.push(dt)
    if (this.tempos.length < 70) return
    const mediana = this.tempos.sort((a, b) => a - b)[35]
    this.tempos = []
    if (mediana > 1 / 32) { this.nivel--; this.medir() }
  }
  fixarQualidade(n: number) { this.nivel = n; this.medir(); this.vigiar = () => {} }
}
