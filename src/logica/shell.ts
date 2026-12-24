import { CASA, Disco, type No } from './arquivos'

export interface Resultado { saida: string; erro: string; ok: boolean }
export interface Contexto { args: string[]; entrada: string | null; shell: Shell }
export type Comando = (c: Contexto) => string | Resultado
export type Palavra = { texto: string; literal: boolean }

export const falha = (erro: string, saida = ''): Resultado => ({ saida, erro, ok: false })

type Ficha = Palavra | { op: '|' | '&&' | '||' | ';' | '>' | '>>' }

/** Quebra a linha respeitando aspas, escape e operadores colados. */
export function fichas(linha: string): Ficha[] {
  const saida: Ficha[] = []
  let atual = '', aberta = false, literal = false, aspas = ''
  const fecha = () => { if (aberta) saida.push({ texto: atual, literal }); atual = ''; aberta = literal = false }
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i]
    if (aspas) { if (c === aspas) aspas = ''; else atual += c; continue }
    if (c === '"' || c === "'") { aspas = c; aberta = literal = true; continue }
    if (c === '\\' && i + 1 < linha.length) { atual += linha[++i]; aberta = literal = true; continue }
    if (/\s/.test(c)) { fecha(); continue }
    const op = ['&&', '||', '>>', '|', ';', '>'].find(o => linha.startsWith(o, i))
    if (op) { fecha(); saida.push({ op } as Ficha); i += op.length - 1; continue }
    if (c === '#' && !aberta) break
    atual += c; aberta = true
  }
  if (aspas) throw new Error('aspas não fechadas')
  fecha()
  return saida
}

const regexDeGlob = (g: string) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$')

export class Shell {
  aqui = CASA
  historico: string[] = []
  constructor(readonly disco: Disco, readonly comandos: Record<string, Comando>) {}

  get prompt() { return `lsd@bancada:${this.aqui.replace(CASA, '~')}$ ` }

  executar(linha: string): Resultado {
    if (linha.trim()) this.historico.push(linha.trim())
    let lista: Ficha[]
    try { lista = fichas(linha) } catch (e) { return falha(`bash: ${(e as Error).message}\n`) }
    const total: Resultado = { saida: '', erro: '', ok: true }
    let grupo: Ficha[] = [], pular = false
    const roda = () => {
      if (pular || !grupo.length) { grupo = []; return }
      const r = this.tubo(grupo)
      // Saída e erro aparecem na ordem em que cada grupo terminou.
      total.saida += r.erro + r.saida; total.ok = r.ok; grupo = []
    }
    for (const f of lista) {
      if ('op' in f && (f.op === '&&' || f.op === '||' || f.op === ';')) {
        if (!grupo.length && !pular) return falha(`bash: erro de sintaxe próximo a '${f.op}'\n`)
        roda()
        pular = f.op === '&&' ? !total.ok : f.op === '||' ? total.ok : false
      } else grupo.push(f)
    }
    roda()
    return total
  }

  private tubo(grupo: Ficha[]): Resultado {
    const etapas: Ficha[][] = [[]]
    for (const f of grupo) 'op' in f && f.op === '|' ? etapas.push([]) : etapas[etapas.length - 1].push(f)
    if (etapas.some(e => !e.length)) return falha("bash: erro de sintaxe próximo a '|'\n")
    let entrada: string | null = null, erro = '', ok = true
    for (const etapa of etapas) {
      const args: string[] = []
      let destino: string | null = null, anexar = false
      for (let i = 0; i < etapa.length; i++) {
        const f = etapa[i]
        if ('op' in f) {
          const alvo = etapa[++i]
          if (!alvo || 'op' in alvo) return falha("bash: erro de sintaxe próximo a 'nova linha'\n")
          destino = alvo.texto; anexar = f.op === '>>'
        } else args.push(...this.expandir(f))
      }
      const nome = args.shift() ?? 'true'
      const cmd = Object.hasOwn(this.comandos, nome) ? this.comandos[nome] : null
      const bruto = cmd ? cmd({ args, entrada, shell: this }) : falha(`bash: ${nome}: comando não encontrado (tente: ajuda)\n`)
      const r: Resultado = typeof bruto === 'string' ? { saida: bruto, erro: '', ok: true } : bruto
      entrada = r.saida; erro += r.erro; ok = r.ok
      if (destino !== null) {
        const alvo = this.disco.resolver(destino, this.aqui), velho = this.disco.achar(alvo)
        const antes = anexar && velho?.tipo === 'arquivo' ? velho.ler() : ''
        const motivo = this.disco.escrever(alvo, antes + r.saida)
        if (motivo) { erro += `bash: ${destino}: ${motivo}\n`; ok = false }
        entrada = ''
      }
    }
    return { saida: entrada ?? '', erro, ok }
  }

  private expandir(p: Palavra): string[] {
    if (p.literal) return [p.texto]
    const t = p.texto.replace(/\$HOME\b/g, CASA).replace(/\$USER\b/g, 'lsd')
    if (!/[*?]/.test(t)) return [t.startsWith('~') ? CASA + t.slice(1) : t]
    const corte = t.lastIndexOf('/'), dir = corte < 0 ? '' : t.slice(0, corte + 1), padrao = t.slice(corte + 1)
    const no = this.disco.achar(this.disco.resolver(dir || '.', this.aqui))
    if (no?.tipo !== 'pasta') return [t]
    const re = regexDeGlob(padrao)
    const achados = Object.keys(no.filhos).filter(n => re.test(n) && (padrao.startsWith('.') || !n.startsWith('.'))).sort()
    return achados.length ? achados.map(n => dir + n) : [t]
  }

  /** Completa comando ou caminho, como o Tab do bash. */
  completar(linha: string): { linha: string; opcoes: string[] } {
    const ini = Math.max(linha.lastIndexOf(' '), linha.lastIndexOf('|')) + 1
    const antes = linha.slice(0, ini), palavra = linha.slice(ini)
    let opcoes: string[], base = ''
    if (/(^|[|;&])\s*$/.test(antes)) opcoes = Object.keys(this.comandos).filter(c => c.startsWith(palavra))
    else {
      const corte = palavra.lastIndexOf('/')
      base = palavra.slice(0, corte + 1)
      const resto = palavra.slice(corte + 1), no = this.disco.achar(this.disco.resolver(base || '.', this.aqui))
      const filhos: Record<string, No> = no?.tipo === 'pasta' ? no.filhos : {}
      opcoes = Object.keys(filhos).filter(n => n.startsWith(resto) && (resto.startsWith('.') || !n.startsWith('.')))
        .map(n => n + (filhos[n].tipo === 'pasta' ? '/' : ''))
    }
    opcoes.sort()
    if (!opcoes.length) return { linha, opcoes }
    let comum = opcoes[0]
    for (const o of opcoes) while (!o.startsWith(comum)) comum = comum.slice(0, -1)
    const fim = opcoes.length === 1 && !comum.endsWith('/') ? ' ' : ''
    return { linha: antes + base + comum + fim, opcoes: opcoes.length > 1 ? opcoes : [] }
  }
}
