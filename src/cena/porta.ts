import * as T from 'three'
import { PECA_CERTA } from '../logica/pecas'
import { alvo, anima, caixa, cilindro, contato, grupo, malha, mat, SALA, tubo } from './base'
import { plastico } from './impressora'
import { FONTE, rotulo } from './texturas'

export class Porta {
  readonly folha: T.Group
  readonly caixa: T.Group
  private tampa: T.Group
  private quebrada: T.Group
  private nova: T.InstancedMesh | null = null
  private eixo: T.Group
  private led = mat('#300', 0.4, 0, { emissive: '#ff2a1a', emissiveIntensity: 1.6 })
  private tela: { c: CanvasRenderingContext2D; t: T.CanvasTexture }

  constructor(pai: T.Object3D) {
    const W = SALA.x, metal = mat('#b4babf', 0.3, 0.85), preto = mat('#15171b', 0.5)
    // Batente
    const bat = mat('#5d6b7c', 0.55, 0.2)
    caixa(pai, 0.18, 2.14, 0.05, bat, -W - 0.05, 1.07, -0.16); caixa(pai, 0.18, 2.14, 0.05, bat, -W - 0.05, 1.07, 0.76); caixa(pai, 0.18, 0.05, 0.97, bat, -W - 0.05, 2.12, 0.3)
    this.folha = alvo(grupo(pai, -W - 0.03, 0, 0.735), 'porta')
    const az = mat('#23425f', 0.5)
    caixa(this.folha, 0.045, 2.08, 0.87, az, 0, 1.05, -0.435)
    for (const y of [0.55, 1.5]) caixa(this.folha, 0.008, 0.72, 0.66, mat('#2b5070', 0.5), 0.024, y, -0.435, 0.003)
    caixa(this.folha, 0.05, 0.012, 0.13, metal, 0.05, 1.02, -0.8); cilindro(this.folha, 0.022, 0.022, 0.03, metal, 0.03, 1.02, -0.82, 20).rotation.z = Math.PI / 2
    const pl = malha(this.folha, new T.PlaneGeometry(0.34, 0.12), new T.MeshStandardMaterial({ map: rotulo('LSD', '#ffb000', '#111B34', 512, 180, 130), roughness: 0.6 }), 0.0295, 1.68, -0.435); pl.rotation.y = Math.PI / 2
    contato(pai, 0.5, 1.3, -W + 0.1, 0, 0.3)

    // Painel do reconhecimento facial
    const painel = alvo(grupo(pai, -W + 0.012, 1.72, -0.68), 'rosto'); painel.rotation.y = Math.PI / 2
    caixa(painel, 0.27, 0.18, 0.022, preto)
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 320
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; this.tela = { c: cv.getContext('2d')!, t }
    malha(painel, new T.PlaneGeometry(0.245, 0.153), new T.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: t, emissiveIntensity: 0.85, roughness: 0.2 }), 0, 0, 0.0118)
    caixa(painel, 0.08, 0.028, 0.03, preto, 0, 0.108, 0.006, 0.01); cilindro(painel, 0.009, 0.009, 0.006, mat('#2b3a55', 0.1, 0.6), 0, 0.108, 0.022, 20).rotation.x = Math.PI / 2

    // Caixa com Arduino, relé e trinco
    this.caixa = alvo(grupo(pai, -W, 1.32, -0.68), 'fechadura'); this.caixa.rotation.y = Math.PI / 2
    const cinza = mat('#9da3a8', 0.55), fundo = mat('#6f767c', 0.7)
    caixa(this.caixa, 0.32, 0.26, 0.012, fundo, 0, 0, 0.006)
    caixa(this.caixa, 0.32, 0.012, 0.09, cinza, 0, 0.124, 0.045); caixa(this.caixa, 0.32, 0.012, 0.09, cinza, 0, -0.124, 0.045)
    caixa(this.caixa, 0.012, 0.26, 0.09, cinza, -0.154, 0, 0.045); caixa(this.caixa, 0.012, 0.26, 0.09, cinza, 0.154, 0, 0.045)
    this.tampa = grupo(this.caixa, 0.16, 0, 0.092)
    caixa(this.tampa, 0.32, 0.26, 0.008, cinza, -0.16, 0, 0); cilindro(this.tampa, 0.01, 0.01, 0.01, metal, -0.295, 0, 0.006, 16).rotation.x = Math.PI / 2
    const aviso = malha(this.tampa, new T.PlaneGeometry(0.19, 0.05), new T.MeshStandardMaterial({ map: rotulo('FECHADURA', '#ffb000', '#111B34', 640, 168, 92), roughness: 0.7 }), -0.16, 0.05, 0.0045); aviso.castShadow = false
    // Placa do Arduino
    const uno = grupo(this.caixa, 0.075, 0.035, 0.018)
    caixa(uno, 0.1, 0.075, 0.004, mat('#0d6f78', 0.5), 0, 0, 0, 0.001); caixa(uno, 0.022, 0.018, 0.016, metal, -0.045, 0.018, 0.008, 0.001); caixa(uno, 0.02, 0.014, 0.014, preto, -0.045, -0.022, 0.008, 0.001)
    caixa(uno, 0.045, 0.011, 0.007, preto, 0.02, -0.012, 0.005, 0); caixa(uno, 0.07, 0.005, 0.012, preto, 0.01, 0.033, 0.006, 0); caixa(uno, 0.06, 0.005, 0.012, preto, 0.015, -0.033, 0.006, 0)
    malha(uno, new T.SphereGeometry(0.0042, 12, 8), this.led, 0.04, 0.012, 0.005)
    const rele = grupo(this.caixa, 0.095, -0.07, 0.018)
    caixa(rele, 0.055, 0.045, 0.004, mat('#123f8a', 0.5), 0, 0, 0, 0.001); caixa(rele, 0.022, 0.018, 0.018, mat('#2a6fd6', 0.45), 0.008, 0, 0.01, 0.001)
    for (const [c, d] of [['#c22a2a', 0], ['#ffb000', 0.006], ['#22a35a', 0.012]] as const) tubo(this.caixa, [[0.05 + d, 0.003, 0.028], [0.03 + d, -0.03, 0.045], [0.05, -0.055 - d, 0.035], [0.07, -0.065 - d, 0.024]], 0.0017, mat(c, 0.5), 20)
    // Mecanismo: eixo, engrenagem quebrada, lingueta
    this.eixo = grupo(this.caixa, -0.078, 0, 0.014)
    caixa(this.caixa, 0.11, 0.2, 0.004, mat('#42484e', 0.6, 0.3), -0.078, 0, 0.0135, 0.004)
    cilindro(this.eixo, 0.0062, 0.0062, 0.05, metal, 0, 0, 0.022, 20).rotation.x = Math.PI / 2
    caixa(this.caixa, 0.075, 0.018, 0.012, metal, -0.095, -0.07, 0.022, 0.003)
    this.quebrada = grupo(this.eixo, 0, 0, 0.012)
    const vermelho = mat('#d2453a', 0.45)
    const meia = new T.Shape(); meia.absarc(0, 0, 0.022, 0.3, 4.4, false); meia.lineTo(-0.004, -0.008); meia.lineTo(0.006, -0.003); meia.closePath()
    const furo = new T.Path(); furo.absarc(0, 0.001, 0.0066, 0, 7, true); meia.holes.push(furo)
    malha(this.quebrada, new T.ExtrudeGeometry(meia, { depth: 0.014, bevelEnabled: false, curveSegments: 30 }), vermelho)
    for (const [a, l] of [[1.9, 0.012], [2.63, 0.012], [3.36, 0.004]]) { const d = caixa(this.quebrada, l, 0.009, 0.014, vermelho, Math.cos(a) * (0.021 + l / 2), Math.sin(a) * (0.021 + l / 2), 0.007, 0.001); d.rotation.z = a }
    this.escreve('Acesso recusado', '#ff8a80')
  }

  escreve(texto: string, cor: string) {
    const { c, t } = this.tela
    c.fillStyle = '#0c1428'; c.fillRect(0, 0, 512, 320)
    c.strokeStyle = cor; c.lineWidth = 7
    for (const [x, y, a, b] of [[176, 40, 1, 1], [336, 40, -1, 1], [176, 210, 1, -1], [336, 210, -1, -1]]) { c.beginPath(); c.moveTo(x + 34 * a, y); c.lineTo(x, y); c.lineTo(x, y + 34 * b); c.stroke() }
    c.fillStyle = '#3d5684'; c.beginPath(); c.arc(256, 104, 34, 0, 7); c.fill(); c.beginPath(); c.ellipse(256, 200, 58, 44, 0, Math.PI, 0); c.fill()
    c.fillStyle = cor; c.textAlign = 'center'; c.font = `700 40px ${FONTE}`; c.fillText(texto, 256, 280)
    t.needsUpdate = true
  }

  abrirTampa() { const de = this.tampa.rotation.y; return anima(0.7, t => { this.tampa.rotation.y = de + (1.9 - de) * t }) }

  encaixar(jaPronto = false) {
    this.quebrada.visible = false
    this.nova = plastico(PECA_CERTA).malha
    this.nova.scale.setScalar(0.53); this.nova.rotation.x = Math.PI / 2; this.nova.rotation.z = 0
    this.eixo.add(this.nova)
    this.led.emissive.set('#26ff6a'); this.escreve('Olhe para a câmera', '#86c5ff')
    if (jaPronto) { this.nova.position.z = 0.012; return Promise.resolve() }
    return anima(1.1, t => { this.nova!.position.z = 0.16 - 0.148 * t; this.nova!.rotation.y = (1 - t) * 2 })
  }

  async destrancar() {
    this.escreve('Acesso autorizado', '#7ff0a8')
    await anima(0.6, t => { this.eixo.rotation.z = -1.1 * t })
    await anima(1.8, t => { this.folha.rotation.y = -1.75 * t })
  }
  aberta() { this.escreve('Acesso autorizado', '#7ff0a8'); this.eixo.rotation.z = -1.1; this.folha.rotation.y = -1.75 }
}
