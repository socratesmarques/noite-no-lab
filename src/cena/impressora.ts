import * as T from 'three'
import { interpretar, type Trecho } from '../logica/fatiador'
import { gcodeDe, PECAS } from '../logica/pecas'
import { alvo, caixa, cilindro, contato, grupo, malha, mat, placa, tubo, zona } from './base'
import { carretel } from './sala'
import { rotulo } from './texturas'

/** Metros por milímetro de G-code. As peças saem ampliadas para dar para ver. */
const E = 0.0045
const eixo = new T.Vector3(1, 0, 0), dir = new T.Vector3(), giro = new T.Quaternion(), meio = new T.Vector3(), esc = new T.Vector3(), M = new T.Matrix4()

/** Transforma os trechos de G-code em fios de plástico instanciados. */
export function plastico(peca: string, cor: T.ColorRepresentation = '#22c964'): { malha: T.InstancedMesh; trechos: Trecho[]; ordem: number[]; comprimento: number; camadas: number } {
  const { trechos, comprimento, camadas } = interpretar(gcodeDe(peca)), cam = PECAS.find(p => p.nome === peca)!.camada * E
  const ext = trechos.filter(t => t.extruda)
  const g = new T.CylinderGeometry(0.5, 0.5, 1, 6, 1); g.rotateZ(Math.PI / 2)
  const malha = new T.InstancedMesh(g, mat(cor, 0.36), ext.length)
  const ordem: number[] = []
  ext.forEach((t, i) => {
    // G-code: X para a direita, Y para o fundo, Z para cima.
    dir.set(t.ate[0] - t.de[0], 0, -(t.ate[1] - t.de[1])).multiplyScalar(E)
    const c = dir.length()
    giro.setFromUnitVectors(eixo, dir.normalize())
    meio.set((t.de[0] + t.ate[0]) / 2, 0, -(t.de[1] + t.ate[1]) / 2).multiplyScalar(E); meio.y = t.ate[2] * E - cam / 2
    malha.setMatrixAt(i, M.compose(meio, giro, esc.set(c + 0.0022, cam * 1.12, 0.0042)))
    ordem.push(t.fim)
  })
  malha.castShadow = malha.receiveShadow = true
  malha.frustumCulled = false
  return { malha, trechos, ordem, comprimento, camadas }
}

export class Impressora {
  readonly raiz: T.Group
  readonly mesa: T.Group
  readonly suporte: T.Group
  private portico: T.Group
  private carro: T.Group
  private carretel = carretel()
  private bico: T.MeshStandardMaterial
  private painel: { c: CanvasRenderingContext2D; t: T.CanvasTexture }
  private obra: { p: ReturnType<typeof plastico>; s: number; i: number; nome: string; fim: () => void } | null = null
  private peca: T.Object3D | null = null
  duracao = 36
  aoPassar: ((progresso: number) => void) | null = null

  constructor(pai: T.Object3D) {
    const g = this.raiz = alvo(grupo(pai, 2.72, 0.74, -2.3), 'impressora')
    g.rotation.y = -0.16
    const preto = mat('#1a1c20', 0.45, 0.3), aco = mat('#c4c8cc', 0.3, 0.9), escuro = mat('#0e0f12', 0.6)
    for (const x of [-0.12, 0.12]) { caixa(g, 0.04, 0.045, 0.42, preto, x, 0.045, 0); for (const z of [-0.17, 0.17]) cilindro(g, 0.018, 0.021, 0.022, escuro, x, 0.011, z, 16) }
    caixa(g, 0.28, 0.04, 0.04, preto, 0, 0.045, 0.02); caixa(g, 0.28, 0.04, 0.04, preto, 0, 0.045, -0.19)
    caixa(g, 0.04, 0.035, 0.44, preto, 0, 0.085, 0)
    for (const x of [-0.19, 0.19]) { caixa(g, 0.04, 0.44, 0.022, preto, x, 0.27, -0.03); caixa(g, 0.006, 0.42, 0.003, mat('#33373e', 0.5, 0.4), x, 0.27, -0.0175, 0) }
    caixa(g, 0.42, 0.022, 0.04, preto, 0, 0.5, -0.03)
    cilindro(g, 0.004, 0.004, 0.4, aco, -0.155, 0.28, -0.03, 10)
    // Fonte com ventoinha.
    caixa(g, 0.05, 0.2, 0.11, mat('#aeb3b8', 0.4, 0.8), 0.245, 0.19, -0.05)
    malha(g, new T.TorusGeometry(0.028, 0.003, 8, 28), preto, 0.271, 0.24, -0.05).rotation.y = Math.PI / 2
    for (let i = 0; i < 4; i++) { const p = caixa(g, 0.002, 0.052, 0.006, preto, 0.271, 0.24, -0.05, 0); p.rotation.x = (i * Math.PI) / 4 }
    // Visor da frente.
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace
    this.painel = { c: cv.getContext('2d')!, t }
    const lcd = grupo(g, 0.16, 0.055, 0.25); lcd.rotation.x = -0.75
    caixa(lcd, 0.12, 0.085, 0.018, preto)
    const tela = placa(lcd, 0.075, 0.047, t, -0.012, 0.008, 0.0095); tela.material = new T.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: t, emissiveIntensity: 0.9 })
    cilindro(lcd, 0.01, 0.01, 0.012, escuro, 0.044, -0.016, 0.014, 20).rotation.x = Math.PI / 2
    placa(lcd, 0.05, 0.011, rotulo('LSD-3D', '#1a1c20', '#c9ccd1', 256, 56, 42), -0.012, -0.03, 0.0095)

    this.suporte = grupo(g, 0, 0.6, -0.03)
    caixa(this.suporte, 0.03, 0.12, 0.02, preto, 0, -0.045, -0.055); cilindro(this.suporte, 0.014, 0.014, 0.11, preto, 0, 0, 0, 18).rotation.x = Math.PI / 2
    this.carretel.visible = false; this.suporte.add(this.carretel)

    this.mesa = grupo(g, 0, 0.115, 0)
    caixa(this.mesa, 0.235, 0.004, 0.235, mat('#32353b', 0.7, 0.2), 0, -0.006, 0); caixa(this.mesa, 0.23, 0.004, 0.23, mat('#15171b', 0.75), 0, -0.002, 0)
    for (const x of [-0.1, 0.1]) for (const z of [-0.1, 0.1]) { cilindro(this.mesa, 0.014, 0.014, 0.008, mat('#2e5aa7', 0.5), x, -0.026, z, 16); cilindro(this.mesa, 0.004, 0.004, 0.018, aco, x, -0.016, z, 8) }

    this.portico = grupo(g, 0, 0.115, -0.03)
    caixa(this.portico, 0.4, 0.02, 0.02, preto, 0, 0.045, 0.022)
    for (const x of [-0.19, 0.19]) caixa(this.portico, 0.055, 0.06, 0.012, escuro, x, 0.045, 0.012)
    this.carro = grupo(this.portico, 0, 0, 0.03)
    caixa(this.carro, 0.05, 0.05, 0.026, preto, 0, 0.05, 0.016); caixa(this.carro, 0.028, 0.022, 0.012, mat('#c22a2a', 0.5, 0.4), 0, 0.03, 0)
    cilindro(this.carro, 0.013, 0.013, 0.008, escuro, 0, 0.06, 0.03, 18).rotation.x = Math.PI / 2
    this.bico = mat('#c79a3a', 0.3, 0.9, { emissive: '#ff5a1f', emissiveIntensity: 0 })
    malha(this.carro, new T.ConeGeometry(0.005, 0.014, 14), this.bico, 0, 0.008, 0).rotation.x = Math.PI
    cilindro(this.carro, 0.005, 0.005, 0.02, mat('#d8dadd', 0.4, 0.7), 0, 0.022, 0, 12)
    // Tubo guia branco, como na foto.
    tubo(g, [[-0.19, 0.2, 0], [-0.13, 0.36, 0.05], [0, 0.34, 0.05], [0.02, 0.19, 0.03]], 0.002, mat('#eef1f4', 0.4))
    contato(g, 0.62, 0.62, 0, 0, 0)
    zona(g, 0.5, 0.52, 0.46, 0, 0.26, 0.01)
    this.descansar(); this.escreve()
  }

  get imprimindo() { return this.obra !== null }

  filamento(sim: boolean) { this.carretel.visible = sim; this.escreve() }

  imprimir(nome: string): Promise<void> {
    this.limpar()
    const p = plastico(nome)
    p.malha.count = 0; this.mesa.add(p.malha); this.peca = p.malha
    this.bico.emissiveIntensity = 0.7
    return new Promise(fim => { this.obra = { p, s: 0, i: 0, nome, fim } })
  }

  /** Coloca a peça pronta na mesa sem animar (partida retomada). */
  mostrarPronta(nome: string) { this.limpar(); const p = plastico(nome); this.mesa.add(p.malha); this.peca = p.malha; this.escreve('PRONTO') }

  limpar() { if (this.peca) { this.mesa.remove(this.peca); this.peca = null } this.escreve() }

  passo(dt: number) {
    const o = this.obra
    if (!o) return
    o.s = Math.min(o.p.comprimento, o.s + (o.p.comprimento / this.duracao) * dt)
    while (o.i < o.p.trechos.length - 1 && o.p.trechos[o.i].fim < o.s) o.i++
    const t = o.p.trechos[o.i], k = Math.min(1, Math.max(0, (o.s - t.inicio) / (t.fim - t.inicio))), em = (e: 0 | 1 | 2) => (t.de[e] + (t.ate[e] - t.de[e]) * k) * E
    // Quem se mexe é a máquina: X no carro, Y na mesa, Z no pórtico.
    this.carro.position.x = em(0); this.mesa.position.z = em(1); this.portico.position.y = 0.115 + em(2)
    let c = o.p.malha.count
    while (c < o.p.ordem.length && o.p.ordem[c] <= o.s) c++
    o.p.malha.count = c
    this.carretel.rotation.z = o.s * 0.004
    const prog = o.s / o.p.comprimento
    this.escreve(`${Math.floor(prog * 100)}%`, prog)
    this.aoPassar?.(prog)
    if (o.s >= o.p.comprimento) { this.obra = null; this.bico.emissiveIntensity = 0; this.descansar(); this.escreve('PRONTO'); o.fim() }
  }

  private descansar() { this.portico.position.y = 0.115 + 0.11; this.carro.position.x = -0.1; this.mesa.position.z = 0.03 }

  private ultimo = ''
  private escreve(texto = this.carretel.visible ? 'PRONTA' : 'SEM PLA', prog = 0) {
    if (this.ultimo === texto) return
    this.ultimo = texto
    const { c, t } = this.painel
    c.fillStyle = '#0a2a6b'; c.fillRect(0, 0, 256, 160); c.fillStyle = '#e8f2ff'
    c.font = '700 44px ui-monospace, monospace'; c.fillText(texto, 18, 70)
    c.strokeStyle = '#e8f2ff'; c.lineWidth = 4; c.strokeRect(18, 100, 220, 30); c.fillRect(24, 106, 208 * prog, 18)
    t.needsUpdate = true
  }
}
