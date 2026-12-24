import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { sombraMacia } from './texturas'

export const SALA = { x: 3.4, z: 2.7, h: 2.8 }

export const mat = (color: T.ColorRepresentation, roughness = 0.6, metalness = 0, extra: T.MeshStandardMaterialParameters = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...extra })

type Pai = T.Object3D
export function malha(pai: Pai, g: T.BufferGeometry, m: T.Material | T.Material[], x = 0, y = 0, z = 0): T.Mesh {
  const o = new T.Mesh(g, m)
  o.position.set(x, y, z); o.castShadow = o.receiveShadow = true
  pai.add(o)
  return o
}
/** Caixa com quinas arredondadas; x, y, z é o centro. */
export function caixa(pai: Pai, w: number, h: number, d: number, m: T.Material, x = 0, y = 0, z = 0, r = 0.006) {
  const raio = Math.min(r, w / 2.1, h / 2.1, d / 2.1)
  return malha(pai, raio > 0.0005 ? new RoundedBoxGeometry(w, h, d, 2, raio) : new T.BoxGeometry(w, h, d), m, x, y, z)
}
export const cilindro = (pai: Pai, r1: number, r2: number, h: number, m: T.Material, x = 0, y = 0, z = 0, lados = 28) =>
  malha(pai, new T.CylinderGeometry(r1, r2, h, lados), m, x, y, z)

export function placa(pai: Pai, w: number, h: number, map: T.Texture, x: number, y: number, z: number, extra: T.MeshStandardMaterialParameters = {}) {
  const o = malha(pai, new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map, roughness: 0.75, ...extra }), x, y, z)
  o.castShadow = false
  return o
}

export function tubo(pai: Pai, pontos: number[][], r: number, m: T.Material, passos = 40) {
  return malha(pai, new T.TubeGeometry(new T.CatmullRomCurve3(pontos.map(p => new T.Vector3(...(p as [number, number, number])))), passos, r, 8), m)
}

let manchas: T.MeshBasicMaterial | undefined
/** Sombra de contato barata: uma mancha macia no chão. */
export function contato(pai: Pai, w: number, d: number, x: number, y: number, z: number) {
  manchas ??= new T.MeshBasicMaterial({ map: sombraMacia(), transparent: true, depthWrite: false })
  const o = new T.Mesh(new T.PlaneGeometry(w, d), manchas)
  o.rotation.x = -Math.PI / 2; o.position.set(x, y + 0.003, z); o.renderOrder = 1
  o.userData.passa = true
  pai.add(o)
  return o
}

const invisivel = new T.MeshBasicMaterial({ visible: false })
/** Área de clique invisível, para objetos vazados ou miúdos. */
export function zona(pai: Pai, w: number, h: number, d: number, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(new T.BoxGeometry(w, h, d), invisivel); o.position.set(x, y, z); pai.add(o)
  return o
}

/** Marca um objeto como clicável. */
export function alvo<O extends T.Object3D>(o: O, id: string): O { o.userData.alvo = id; return o }
export function grupo(pai: Pai, x = 0, y = 0, z = 0) { const g = new T.Group(); g.position.set(x, y, z); pai.add(g); return g }

/** Animação por tempo, com suavização. Devolve uma promessa. */
const ativas = new Set<(dt: number) => void>()
export const movimento = { reduzido: false }
export function anima(s: number, f: (t: number) => void): Promise<void> {
  if (movimento.reduzido) s = Math.min(s, 0.01)
  return new Promise(ok => {
    let t = 0
    const passo = (dt: number) => {
      t = Math.min(1, t + dt / s); f(t * t * (3 - 2 * t))
      if (t >= 1) { ativas.delete(passo); ok() }
    }
    ativas.add(passo)
  })
}
export const passoDasAnimacoes = (dt: number) => { for (const a of [...ativas]) a(dt) }
