import * as T from 'three'
import { alvo, caixa, cilindro, contato, grupo, malha, mat, placa, SALA, tubo, zona } from './base'
import * as X from './texturas'

export interface Sala {
  raiz: T.Group
  monitor: { textura: T.CanvasTexture; tela: CanvasRenderingContext2D; malha: T.Mesh }
  gaveta: T.Group
  lupa: T.Group
  etiqueta: { malha: T.Mesh; borrada: T.Texture; nitida: T.Texture }
  tampaDaCaixa: T.Group
  carretelNaCaixa: T.Group
  bola: T.Mesh
  paineis: T.MeshStandardMaterial
  interruptor: T.Mesh
  pisca: T.InstancedMesh
  neve: T.Points
}

export function carretel(): T.Group {
  const g = new T.Group(), preto = mat('#17181b', 0.45), verde = mat('#19c25c', 0.38)
  for (const z of [-0.031, 0.031]) {
    const aro = malha(g, new T.RingGeometry(0.03, 0.098, 40), new T.MeshStandardMaterial({ color: '#17181b', roughness: 0.45, side: T.DoubleSide }), 0, 0, z)
    aro.castShadow = true
    malha(g, new T.TorusGeometry(0.097, 0.0035, 8, 48), preto, 0, 0, z)
  }
  cilindro(g, 0.082, 0.082, 0.058, verde, 0, 0, 0, 48).rotation.x = Math.PI / 2
  for (let i = -5; i <= 5; i++) malha(g, new T.TorusGeometry(0.082, 0.0026, 6, 48), verde, 0, 0, i * 0.0053)
  return g
}

export function montarSala(cena: T.Scene, senha: string): Sala {
  const raiz = grupo(cena)
  const { x: W, z: D, h: H } = SALA
  const branca = mat('#dedbd3', 0.92), azul = mat('#2b5876', 0.88), metal = mat('#aab0b6', 0.35, 0.85), preto = mat('#16181c', 0.5)
  const texMadeira = X.madeira(), madeira = new T.MeshStandardMaterial({ map: texMadeira, roughness: 0.55 })

  // ---------- Casca ----------
  const chao = malha(raiz, new T.PlaneGeometry(2 * W, 2 * D), new T.MeshStandardMaterial({ map: X.piso(), roughness: 0.42 }))
  chao.rotation.x = -Math.PI / 2; chao.castShadow = false; alvo(chao, 'chao')
  const teto = malha(raiz, new T.PlaneGeometry(2 * W, 2 * D), mat('#d6d5d0', 0.95), 0, H, 0)
  teto.rotation.x = Math.PI / 2
  caixa(raiz, 2 * W, H, 0.12, branca, 0, H / 2, -D - 0.06, 0)
  caixa(raiz, 2 * W, H, 0.12, branca, 0, H / 2, D + 0.06, 0)
  // Parede azul com o vão da janela.
  const J = { z0: -1.75, z1: 0.15, y0: 1.28, y1: 2.4 }
  // Peça única com furo: caixas emendadas deixavam uma risca de luz na junção.
  const comVao = (x: number, esp: number, m: T.Material, v: { z0: number; z1: number; y0: number; y1: number }) => {
    const f = new T.Shape([[-D, 0], [D, 0], [D, H], [-D, H]].map(([a, b]) => new T.Vector2(a, b)))
    f.holes.push(new T.Path([[-v.z1, v.y0], [-v.z0, v.y0], [-v.z0, v.y1], [-v.z1, v.y1]].map(([a, b]) => new T.Vector2(a, b))))
    malha(raiz, new T.ExtrudeGeometry(f, { depth: esp, bevelEnabled: false }), m, x).rotation.y = Math.PI / 2
  }
  comVao(W, 0.16, azul, J)
  // Parede da porta, com o vão.
  const P = { z0: -0.15, z1: 0.75, y1: 2.1 }
  comVao(-W - 0.14, 0.14, branca, { ...P, y0: 0.001 })
  // Rodapé e roda-teto.
  const rodape = mat('#8d8a83', 0.6)
  caixa(raiz, 2 * W, 0.08, 0.015, rodape, 0, 0.04, -D + 0.008, 0); caixa(raiz, 2 * W, 0.08, 0.015, rodape, 0, 0.04, D - 0.008, 0)
  caixa(raiz, 0.015, 0.08, 2 * D, rodape, W - 0.008, 0.04, 0, 0)
  caixa(raiz, 0.015, 0.08, D + P.z0, rodape, -W + 0.008, 0.04, (P.z0 - D) / 2, 0); caixa(raiz, 0.015, 0.08, D - P.z1, rodape, -W + 0.008, 0.04, (P.z1 + D) / 2, 0)

  const m = placa(raiz, 1.15, 2.8, X.mural(), W - 0.575, H / 2, -D + 0.004, { transparent: true, roughness: 0.9 })
  alvo(m, 'mural')

  // ---------- Janela ----------
  const janela = alvo(grupo(raiz, W + 0.02, 0, 0), 'janela'), alum = mat('#b9bec2', 0.35, 0.7), zc = (J.z0 + J.z1) / 2, yc = (J.y0 + J.y1) / 2, jl = J.z1 - J.z0, ja = J.y1 - J.y0
  caixa(janela, 0.1, 0.045, jl, alum, 0, J.y1 - 0.02, zc); caixa(janela, 0.1, 0.045, jl, alum, 0, J.y0 + 0.02, zc)
  for (const z of [J.z0 + 0.02, zc - 0.02, zc + 0.02, J.z1 - 0.02]) caixa(janela, 0.09, ja, 0.045, alum, 0, yc, z)
  caixa(janela, 0.2, 0.05, jl + 0.12, mat('#8f8a86', 0.7), -0.06, J.y0 - 0.025, zc)
  const vidro = malha(janela, new T.PlaneGeometry(jl, ja), new T.MeshStandardMaterial({ color: '#9fc4e8', transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.4, depthWrite: false }), 0.02, yc, zc)
  vidro.rotation.y = -Math.PI / 2; vidro.castShadow = false

  // ---------- Lá fora ----------
  const pan = X.panorama()
  const ceu = new T.Mesh(new T.SphereGeometry(40, 48, 24), new T.MeshBasicMaterial({ map: pan, side: T.BackSide, fog: false }))
  ceu.position.y = 1; ceu.userData.passa = true; raiz.add(ceu)
  const lua = new T.Mesh(new T.SphereGeometry(1.5, 32, 16), new T.MeshBasicMaterial({ color: new T.Color(2.6, 2.5, 2.2) }))
  lua.position.set(33, 8.2, -7); lua.userData.passa = true; raiz.add(lua)
  const lua2 = lua.clone(); lua2.position.set(-33, 10.5, -11); raiz.add(lua2)
  const patio = malha(raiz, new T.PlaneGeometry(76, 80), mat('#e8eef8', 0.9), -W - 38.14, -0.02, 0)
  patio.rotation.x = -Math.PI / 2; patio.visible = true
  const flocos = new Float32Array(900 * 3)
  for (let i = 0; i < 900; i++) flocos.set([-W - 0.4 - Math.random() * 9, Math.random() * 6, (Math.random() - 0.5) * 11], i * 3)
  const neve = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(flocos, 3)), new T.PointsMaterial({ color: '#fff', size: 0.05, map: ponto(), transparent: true, depthWrite: false }))
  neve.visible = false; raiz.add(neve)

  // ---------- Luminárias ----------
  const paineis = new T.MeshStandardMaterial({ color: '#f2f5f8', emissive: '#eaf2ff', emissiveIntensity: 0 })
  for (const x of [-1.6, 1.4]) { caixa(raiz, 1.24, 0.05, 0.34, metal, x, H - 0.025, -0.2); caixa(raiz, 1.18, 0.02, 0.28, paineis, x, H - 0.052, -0.2) }

  // ---------- Bancada ----------
  const xb0 = -1.15, comp = W - xb0, tampo = 0.74
  const bancada = grupo(raiz)
  alvo(caixa(bancada, comp, 0.035, 0.72, madeira, xb0 + comp / 2, tampo - 0.018, -D + 0.37), 'bancada')
  for (const x of [xb0 + 0.03, 1.1, W - 0.05]) caixa(bancada, 0.03, tampo - 0.035, 0.62, mat('#cbb189', 0.6), x, (tampo - 0.035) / 2, -D + 0.36)
  contato(raiz, comp + 0.4, 1.2, xb0 + comp / 2, 0, -D + 0.42)

  const monitorEm = (x: number, giro: number, com?: T.Texture) => {
    const g = grupo(raiz, x, tampo, -D + 0.3); g.rotation.y = giro
    cilindro(g, 0.115, 0.125, 0.012, preto, 0, 0.006, 0)
    caixa(g, 0.045, 0.15, 0.03, preto, 0, 0.09, -0.01)
    caixa(g, 0.56, 0.345, 0.032, preto, 0, 0.3, 0.02)
    const t = malha(g, new T.PlaneGeometry(0.53, 0.3), com
      ? new T.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: com, emissiveIntensity: 1, roughness: 1 })
      : new T.MeshStandardMaterial({ color: '#07080a', roughness: 0.16, metalness: 0.3 }), 0, 0.31, 0.0368)
    t.castShadow = false
    contato(g, 0.42, 0.36, 0, 0, 0)
    return { g, t }
  }
  const cv = document.createElement('canvas'); cv.width = 1060; cv.height = 600
  const textura = new T.CanvasTexture(cv); textura.colorSpace = T.SRGBColorSpace; textura.anisotropy = 8
  const pc = monitorEm(0, 0, textura); alvo(pc.g, 'pc')
  alvo(monitorEm(-0.66, 0.34).g, 'monitor2')
  // Teclado, mouse e mousepad azul.
  const tec = alvo(grupo(raiz, 0, tampo, -D + 0.56), 'pc')
  caixa(tec, 0.42, 0.016, 0.135, mat('#1c1f24', 0.6), 0, 0.012, 0)
  const teclas = new T.InstancedMesh(new T.BoxGeometry(0.0215, 0.008, 0.02), mat('#31363e', 0.55), 5 * 16), mm = new T.Matrix4()
  for (let j = 0; j < 5; j++) for (let i = 0; i < 16; i++) teclas.setMatrixAt(j * 16 + i, mm.setPosition(-0.19 + i * 0.0253, 0.023, -0.05 + j * 0.025))
  tec.add(teclas)
  cilindro(raiz, 0.095, 0.095, 0.004, mat('#2e5aa7', 0.9), 0.36, tampo + 0.002, -D + 0.55, 40)
  const rato = malha(raiz, new T.SphereGeometry(0.03, 20, 14), mat('#e9ebee', 0.35), 0.36, tampo + 0.012, -D + 0.55); rato.scale.set(1, 0.62, 1.65)

  // Gaveteiro em cima da bancada, segurando a prateleira.
  const gav = grupo(raiz, 1.0, tampo, -D + 0.32)
  caixa(gav, 0.42, 0.36, 0.44, mat('#cdb48b', 0.6), 0, 0.18, -0.01)
  contato(gav, 0.62, 0.62, 0, 0, 0)
  let gaveta!: T.Group
  for (let i = 0; i < 3; i++) {
    const g = alvo(grupo(gav, 0, 0.06 + i * 0.118, 0.215), `gaveta${i}`)
    caixa(g, 0.4, 0.11, 0.018, madeira, 0, 0, 0.004)
    cilindro(g, 0.011, 0.011, 0.014, metal, i === 2 ? 0.12 : 0, i === 2 ? 0.012 : 0, 0.018, 20).rotation.x = Math.PI / 2
    const fundo = mat('#b89e74', 0.8)
    caixa(g, 0.37, 0.006, 0.36, fundo, 0, -0.045, -0.18); caixa(g, 0.006, 0.075, 0.36, fundo, -0.183, -0.01, -0.18); caixa(g, 0.006, 0.075, 0.36, fundo, 0.183, -0.01, -0.18)
    if (i === 1) gaveta = g
  }
  const lupa = alvo(grupo(gaveta, 0, -0.03, -0.12), 'lupa')
  malha(lupa, new T.TorusGeometry(0.052, 0.008, 12, 40), mat('#ffb000', 0.35), 0, 0.012, 0).rotation.x = Math.PI / 2
  cilindro(lupa, 0.05, 0.05, 0.003, new T.MeshStandardMaterial({ color: '#9fd4ff', transparent: true, opacity: 0.45, roughness: 0.05 }), 0, 0.012, 0)
  const cabo = caixa(lupa, 0.026, 0.018, 0.1, preto, 0.075, 0.012, 0.055); cabo.rotation.y = 0.95

  const yPrat = tampo + 0.385
  alvo(caixa(raiz, 1.62, 0.028, 0.34, madeira, 1.55, yPrat, -D + 0.24), 'prateleira')
  caixa(raiz, 0.028, 0.37, 0.3, madeira, 2.33, tampo + 0.185, -D + 0.24)
  const ys = yPrat + 0.014

  // Em cima da prateleira, na ordem da foto.
  const fita = alvo(malha(raiz, new T.TorusGeometry(0.042, 0.016, 12, 36), mat('#ece4cf', 0.8), 0.86, ys + 0.02, -D + 0.3), 'fita'); fita.rotation.x = Math.PI / 2; fita.scale.z = 1.4
  const vaso = alvo(grupo(raiz, 1.04, ys, -D + 0.22), 'planta')
  cilindro(vaso, 0.045, 0.034, 0.085, mat('#c9ccd1', 0.25, 0.75), 0, 0.043, 0, 12)
  const folha = mat('#8a3b2c', 0.7), galho = mat('#5b4330', 0.8)
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, rr = 0.015 + (i % 5) * 0.014, y = 0.115 + ((i * 7) % 11) * 0.0085
    malha(vaso, new T.SphereGeometry(0.0085, 8, 6), folha, Math.cos(a) * rr, y, Math.sin(a) * rr)
    if (i % 3 === 0) tubo(vaso, [[0, 0.07, 0], [Math.cos(a) * rr * 0.5, y * 0.8, Math.sin(a) * rr * 0.5], [Math.cos(a) * rr, y, Math.sin(a) * rr]], 0.0016, galho, 6)
  }
  const livros = alvo(grupo(raiz, 1.36, ys, -D + 0.23), 'livro')
  const capa = X.capaDoLivro(), papel = mat('#f2efe7', 0.8)
  for (let i = 0; i < 3; i++) {
    const l = grupo(livros, -0.05 + i * 0.035, 0, -0.05 + i * 0.045); l.rotation.set(-0.1, 0.12, 0)
    caixa(l, 0.165, 0.235, 0.028, papel, 0, 0.118, 0, 0.002)
    if (i === 2) { placa(l, 0.163, 0.233, capa, 0, 0.118, 0.0146); caixa(l, 0.03, 0.05, 0.002, mat('#ffe25c', 0.8), 0.045, 0.245, 0, 0) }
  }
  const oculos = alvo(grupo(raiz, 1.5, ys + 0.018, -D + 0.36), 'oculos')
  for (const x of [-0.034, 0.034]) { const a = malha(oculos, new T.TorusGeometry(0.028, 0.003, 8, 24), preto, x, 0.012, 0); a.scale.y = 0.75 }
  tubo(oculos, [[-0.062, 0.015, 0], [-0.075, 0.012, -0.06], [-0.06, 0, -0.11]], 0.0025, preto, 12); tubo(oculos, [[0.062, 0.015, 0], [0.075, 0.012, -0.06], [0.06, 0, -0.11]], 0.0025, preto, 12)

  const caixas = alvo(grupo(raiz, 0, ys, -D + 0.21), 'caixas'), roxo = mat('#3a1f86', 0.45), rot = X.rotulo('PLA\n1,75 mm', '#3a1f86', '#ffffff', 512, 512, 92)
  for (const x of [1.79, 2.05]) { caixa(caixas, 0.245, 0.22, 0.09, roxo, x, 0.11, 0, 0.003); placa(caixas, 0.2, 0.2, rot, x, 0.11, 0.0462) }
  const tampaDaCaixa = grupo(caixas, 2.05, 0.22, -0.045)
  caixa(tampaDaCaixa, 0.245, 0.003, 0.09, roxo, 0, 0.002, 0.045, 0)
  const carretelNaCaixa = alvo(grupo(caixas, 2.05, 0.2, 0), 'caixas'); carretelNaCaixa.add(carretel()); carretelNaCaixa.visible = false

  zona(caixas, 0.52, 0.24, 0.11, 1.92, 0.12, 0); zona(oculos, 0.16, 0.05, 0.14, 0, 0.01, -0.05); zona(vaso, 0.15, 0.22, 0.15, 0, 0.11, 0)

  // Garrafinha.
  const gar = alvo(grupo(raiz, 3.16, tampo, -D + 0.52), 'garrafa')
  cilindro(gar, 0.036, 0.034, 0.17, mat('#b9bdc1', 0.28, 0.85), 0, 0.085, 0); cilindro(gar, 0.037, 0.037, 0.035, mat('#8cc4d8', 0.5), 0, 0.185, 0)
  malha(gar, new T.SphereGeometry(0.036, 20, 12, 0, 7, 0, 1.57), mat('#8cc4d8', 0.5), 0, 0.2, 0); caixa(gar, 0.016, 0.02, 0.034, mat('#e98a3d', 0.5), 0, 0.238, 0)
  contato(gar, 0.13, 0.13, 0, 0, 0)

  // Eletroduto e tomada na parede azul.
  const cano = mat('#5f6c78', 0.55), yCano = 1.04
  const c1 = cilindro(raiz, 0.014, 0.014, 4.3, cano, W - 0.02, yCano, -0.5, 14); c1.rotation.x = Math.PI / 2
  const tomada = alvo(grupo(raiz, W - 0.03, yCano, -1.25), 'tomada')
  caixa(tomada, 0.05, 0.09, 0.14, cano); caixa(tomada, 0.008, 0.06, 0.085, mat('#eef0f1', 0.4), -0.027, 0, 0)
  tubo(raiz, [[W - 0.06, yCano, -1.25], [W - 0.13, 0.95, -1.3], [W - 0.1, 0.8, -1.7], [W - 0.12, 0.757, -2.05], [2.95, 0.75, -2.2]], 0.005, preto)

  // ---------- Ar-condicionado com a hera de plástico ----------
  const ar = alvo(grupo(raiz, 0.42, 2.2, -D), 'ar'), plast = mat('#eceeed', 0.35)
  caixa(ar, 0.98, 0.29, 0.21, plast, 0, 0, 0.105, 0.035)
  caixa(ar, 0.88, 0.012, 0.11, mat('#d2d5d6', 0.4), 0, -0.118, 0.165).rotation.x = 0.5
  caixa(ar, 0.9, 0.05, 0.06, mat('#3b4045', 0.8), 0, -0.105, 0.17, 0.01)
  caixa(ar, 0.9, 0.008, 0.002, mat('#b4bac0', 0.5), 0, -0.055, 0.2105, 0)
  const hera = new T.Shape(); hera.moveTo(0, 0); hera.bezierCurveTo(0.024, 0.004, 0.03, 0.026, 0.017, 0.03); hera.lineTo(0, 0.052); hera.lineTo(-0.017, 0.03); hera.bezierCurveTo(-0.03, 0.026, -0.024, 0.004, 0, 0)
  const folhas = new T.InstancedMesh(new T.ShapeGeometry(hera, 6), new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, side: T.DoubleSide }), 84)
  const o = new T.Object3D(), cor = new T.Color(), rama = new T.CatmullRomCurve3([[-0.6, -0.3, 0.05], [-0.54, -0.05, 0.1], [-0.5, 0.15, 0.13], [-0.2, 0.165, 0.16], [0.15, 0.163, 0.15], [0.46, 0.158, 0.14], [0.53, -0.02, 0.1], [0.55, -0.26, 0.05]].map(p => new T.Vector3(...(p as [number, number, number]))))
  malha(ar, new T.TubeGeometry(rama, 60, 0.0028, 6), mat('#2f5a2c', 0.8))
  for (let i = 0; i < 84; i++) {
    rama.getPoint(i / 83, o.position)
    o.position.add(new T.Vector3(Math.sin(i * 5.1), Math.sin(i * 3.7), Math.sin(i * 2.3)).multiplyScalar(0.018))
    o.rotation.set(Math.sin(i * 1.7) * 0.7, Math.sin(i * 2.9) * 0.8, i * 2.1); o.scale.setScalar(0.65 + 0.4 * Math.abs(Math.sin(i * 4.3))); o.updateMatrix()
    folhas.setMatrixAt(i, o.matrix); folhas.setColorAt(i, cor.setHSL(0.31 + 0.02 * Math.sin(i), 0.45, 0.2 + 0.09 * Math.abs(Math.sin(i * 2.2))))
  }
  folhas.castShadow = true; ar.add(folhas)
  const borrada = X.etiquetaDoAr(null), nitida = X.etiquetaDoAr(senha)
  const etq = alvo(placa(ar, 0.14, 0.0875, borrada, 0.37, 0.01, 0.2115), 'etiqueta')

  // ---------- Parede da frente: armário, quadro e árvore ----------
  const arm = alvo(grupo(raiz, -2.45, 0, D - 0.24), 'armario'), aco = mat('#8f979d', 0.5, 0.35)
  caixa(arm, 0.92, 1.9, 0.44, aco, 0, 0.97, 0)
  for (const x of [-0.228, 0.228]) { caixa(arm, 0.45, 1.84, 0.012, mat('#9ba3a9', 0.48, 0.3), x, 0.97, -0.226); for (let i = 0; i < 5; i++) caixa(arm, 0.2, 0.008, 0.004, preto, x, 1.62 + i * 0.03, -0.234, 0) }
  caixa(arm, 0.02, 0.13, 0.025, metal, 0.04, 1.02, -0.243); contato(raiz, 1.3, 0.8, -2.45, 0, D - 0.26)

  const qd = alvo(grupo(raiz, 0.35, 1.5, D - 0.012), 'quadro'); qd.rotation.y = Math.PI
  caixa(qd, 1.96, 1.18, 0.02, metal); placa(qd, 1.9, 1.113, X.quadro(), 0, 0, 0.012, { roughness: 0.3 })
  caixa(qd, 0.7, 0.02, 0.07, metal, 0, -0.6, 0.04)
  for (const [x, c] of [[-0.2, '#17447b'], [-0.05, '#a43d35'], [0.1, '#1f8a5b']] as const) cilindro(qd, 0.008, 0.008, 0.12, mat(c, 0.4), x, -0.58, 0.05, 12).rotation.z = Math.PI / 2

  const arv = alvo(grupo(raiz, 2.75, 0, 2.05), 'arvore')
  cilindro(arv, 0.13, 0.1, 0.2, mat('#a5342d', 0.6), 0, 0.1, 0); cilindro(arv, 0.03, 0.035, 0.3, mat('#5e4229', 0.9), 0, 0.3, 0, 12)
  const pinho = new T.InstancedMesh(new T.ConeGeometry(0.02, 0.17, 4), mat('#ffffff', 0.85), 620)
  for (let i = 0; i < 620; i++) {
    const t = i / 620, a = i * 2.39996, raio = (1 - t) * 0.42 + 0.015
    o.position.set(Math.cos(a) * raio * 0.72, 0.36 + t * 1.12, Math.sin(a) * raio * 0.72)
    o.rotation.set(0, -a, -1.95 + t * 1.5, 'YXZ'); o.scale.setScalar(1.15 - t * 0.45); o.updateMatrix()
    pinho.setMatrixAt(i, o.matrix); pinho.setColorAt(i, cor.setHSL(0.39, 0.45, 0.13 + 0.08 * Math.abs(Math.sin(i * 1.3))))
  }
  pinho.castShadow = pinho.receiveShadow = true; arv.add(pinho)
  for (let i = 0; i < 24; i++) {
    const t = (i + 0.5) / 25, a = i * 2.4 + 0.6, raio = (1 - t) * 0.42 + 0.05
    malha(arv, new T.SphereGeometry(0.026, 16, 12), mat(['#ffb000', '#c8342c', '#86c5ff'][i % 3], 0.2, 0.5), Math.cos(a) * raio, 0.36 + t * 1.05, Math.sin(a) * raio)
  }
  const est = new T.Shape(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 + Math.PI / 2, rr = i % 2 ? 0.035 : 0.085; i ? est.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : est.moveTo(Math.cos(a) * rr, Math.sin(a) * rr) }
  const topo = malha(arv, new T.ExtrudeGeometry(est, { depth: 0.015, bevelSize: 0.006, bevelThickness: 0.006 }), mat('#ffb000', 0.3, 0.3, { emissive: '#ffb000', emissiveIntensity: 1.4 }), 0, 1.56, 0); topo.rotation.y = -2.3
  zona(arv, 0.6, 1.6, 0.6, 0, 0.85, 0)
  contato(raiz, 1, 1, 2.75, 0, 2.05)

  // ---------- Mesa do meio ----------
  const mesa = grupo(raiz, 0.55, 0, 0.85)
  alvo(caixa(mesa, 1.5, 0.03, 0.78, new T.MeshStandardMaterial({ map: X.madeira('#c9b08a', '#9c7f58'), roughness: 0.5 }), 0, 0.735, 0), 'mesa')
  for (const x of [-0.68, 0.68]) for (const z of [-0.32, 0.32]) cilindro(mesa, 0.018, 0.018, 0.72, preto, x, 0.36, z, 14)
  contato(raiz, 2, 1.2, 0.55, 0, 0.85)
  const raq = alvo(grupo(mesa, -0.42, 0.757, 0.08), 'raquete'); raq.rotation.y = 0.7
  const disco = cilindro(raq, 0.077, 0.077, 0.012, mat('#c22a2a', 0.75), 0, 0.004, 0, 40); disco.scale.z = 1.07
  cilindro(raq, 0.0775, 0.0775, 0.005, mat('#d9b27c', 0.6), 0, 0.004, 0, 40).scale.z = 1.07
  caixa(raq, 0.028, 0.02, 0.1, mat('#b98a55', 0.6), 0, 0.004, 0.125, 0.008)
  const bola = alvo(malha(mesa, new T.SphereGeometry(0.02, 24, 16), mat('#ff9d3c', 0.35), -0.42, 0.79, 0.08), 'raquete')
  zona(raq, 0.18, 0.08, 0.3, 0, 0.03, 0.05)
  // Orange Pi com a câmera da lupa digital.
  const opi = alvo(grupo(mesa, 0.32, 0.75, -0.08), 'orangepi'); opi.rotation.y = -0.3
  caixa(opi, 0.12, 0.004, 0.08, mat('#1c4f8f', 0.5), 0, 0.012, 0, 0.001); caixa(opi, 0.03, 0.004, 0.03, preto, 0.005, 0.016, 0, 0)
  for (const [x, z, w, h, d] of [[0.045, -0.02, 0.024, 0.016, 0.018], [0.045, 0.015, 0.024, 0.016, 0.02], [-0.045, 0.025, 0.012, 0.007, 0.014], [-0.045, -0.02, 0.014, 0.008, 0.018]]) caixa(opi, w, h, d, metal, x, 0.014 + h / 2, z, 0.001)
  caixa(opi, 0.05, 0.008, 0.005, preto, 0, 0.018, -0.035, 0)
  tubo(opi, [[0.055, 0.022, 0.015], [0.11, 0.015, 0.03], [0.16, 0.012, -0.02], [0.2, 0.03, -0.05]], 0.0028, preto)
  const cam = grupo(opi, 0.2, 0, -0.06); cilindro(cam, 0.03, 0.035, 0.01, preto, 0, 0.005, 0); cilindro(cam, 0.005, 0.005, 0.05, preto, 0, 0.03, 0, 10); caixa(cam, 0.07, 0.035, 0.03, preto, 0, 0.07, 0, 0.01); cilindro(cam, 0.011, 0.011, 0.008, mat('#2b3a55', 0.1, 0.6), 0, 0.07, 0.018, 20).rotation.x = Math.PI / 2
  zona(opi, 0.36, 0.1, 0.18, 0.08, 0.05, -0.02)
  const cadeira = (x: number, z: number, giro: number) => {
    const g = alvo(grupo(raiz, x, 0, z), 'cadeira'); g.rotation.y = giro
    const est2 = mat('#223a5c', 0.85)
    caixa(g, 0.45, 0.07, 0.44, est2, 0, 0.47, 0, 0.03); const enc = caixa(g, 0.42, 0.42, 0.05, est2, 0, 0.82, 0.22, 0.024); enc.rotation.x = 0.12
    caixa(g, 0.05, 0.3, 0.02, preto, 0, 0.6, 0.235); cilindro(g, 0.022, 0.028, 0.36, preto, 0, 0.27, 0, 16)
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, b = caixa(g, 0.27, 0.022, 0.035, preto, Math.cos(a) * 0.14, 0.085, Math.sin(a) * 0.14, 0.006); b.rotation.y = -a; malha(g, new T.SphereGeometry(0.027, 12, 8), preto, Math.cos(a) * 0.265, 0.027, Math.sin(a) * 0.265) }
    contato(g, 0.85, 0.85, 0, 0, 0)
  }
  cadeira(-0.62, -1.42, -0.9); cadeira(0.25, 1.55, 0.15); cadeira(1.75, 0.75, 1.5)

  // ---------- Porta: interruptor ----------
  const esp = alvo(grupo(raiz, -W + 0.006, 1.16, -0.36), 'interruptor'); esp.rotation.y = Math.PI / 2
  caixa(esp, 0.08, 0.12, 0.012, mat('#f3f3f0', 0.4)); const interruptor = caixa(esp, 0.032, 0.056, 0.014, mat('#ffffff', 0.35, 0, { emissive: '#ffb000', emissiveIntensity: 0.6 }), 0, 0, 0.008)

  zona(esp, 0.13, 0.17, 0.02)

  // ---------- Pisca-pisca ----------
  const N = 120, pisca = new T.InstancedMesh(new T.SphereGeometry(0.0145, 10, 8), new T.MeshBasicMaterial({ toneMapped: true }), N)
  const volta = new T.CatmullRomCurve3(Array.from({ length: 97 }, (_, i) => {
    const s = (i / 96) * 4 * (W + D), L = 2 * W, B = 2 * D, y = H - 0.13 - 0.07 * Math.abs(Math.sin((i * Math.PI) / 6)), f = 0.03
    if (s < L) return new T.Vector3(-W + s, y, -D + f)
    if (s < L + B) return new T.Vector3(W - f, y, -D + s - L)
    if (s < 2 * L + B) return new T.Vector3(W - (s - L - B), y, D - f)
    return new T.Vector3(-W + f, y, D - (s - 2 * L - B))
  }))
  malha(raiz, new T.TubeGeometry(volta, 300, 0.003, 5), mat('#173a26', 0.8)).castShadow = false
  for (let i = 0; i < N; i++) { volta.getPoint((i + 0.5) / N, o.position); o.position.y -= 0.018; o.rotation.set(0, 0, 0); o.scale.set(1, 1.35, 1); o.updateMatrix(); pisca.setMatrixAt(i, o.matrix); pisca.setColorAt(i, cor.set('#fff')) }
  raiz.add(pisca)

  return { raiz, monitor: { textura, tela: cv.getContext('2d')!, malha: pc.t }, gaveta, lupa, etiqueta: { malha: etq, borrada, nitida }, tampaDaCaixa, carretelNaCaixa, bola, paineis, interruptor, pisca, neve }
}

function ponto() {
  return X.tela(32, 32, c => { const g = c.createRadialGradient(16, 16, 1, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32) })
}
