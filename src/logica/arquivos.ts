export type No = Pasta | Arquivo
export interface Pasta { tipo: 'pasta'; filhos: Record<string, No> }
export interface Arquivo { tipo: 'arquivo'; ler: () => string; protegido?: boolean }

export const pasta = (filhos: Record<string, No> = {}): Pasta => ({ tipo: 'pasta', filhos })
export const arquivo = (texto: string | (() => string), protegido = false): Arquivo =>
  ({ tipo: 'arquivo', ler: typeof texto === 'string' ? () => texto : texto, protegido })

export const CASA = '/home/lsd'

export class Disco {
  constructor(readonly raiz: Pasta) {}

  resolver(caminho: string, aqui: string): string {
    const base = caminho.startsWith('~') ? CASA + caminho.slice(1) : caminho.startsWith('/') ? caminho : `${aqui}/${caminho}`
    const partes: string[] = []
    for (const p of base.split('/')) {
      if (p === '..') partes.pop()
      else if (p && p !== '.') partes.push(p)
    }
    return '/' + partes.join('/')
  }

  achar(absoluto: string): No | undefined {
    let no: No | undefined = this.raiz
    for (const p of absoluto.split('/').filter(Boolean)) {
      if (no?.tipo !== 'pasta' || !Object.hasOwn(no.filhos, p)) return undefined
      no = no.filhos[p]
    }
    return no
  }

  escrever(absoluto: string, texto: string): string | null {
    const corte = absoluto.lastIndexOf('/'), nome = absoluto.slice(corte + 1)
    const pai = this.achar(absoluto.slice(0, corte) || '/')
    if (pai?.tipo !== 'pasta' || !nome) return 'Arquivo ou diretório inexistente'
    if (!absoluto.startsWith(CASA + '/')) return 'Permissão negada'
    const velho = Object.hasOwn(pai.filhos, nome) ? pai.filhos[nome] : undefined
    if (velho?.tipo === 'pasta') return 'É um diretório'
    if (velho?.protegido) return 'Permissão negada'
    pai.filhos[nome] = arquivo(texto)
    return null
  }
}
