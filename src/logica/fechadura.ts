import { hmac } from '@noble/hashes/hmac.js'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js'

/**
 * Simulação do firmware arduino/fechadura_v2 do repositório LabSisData/fechadura-digital.
 * Mesmas mensagens, mesmas regras: HMAC-SHA256 truncado a 128 bits, desafio de uso
 * único que expira em 2 s e pulso limitado a 500–2000 ms.
 *
 *   host    → HELLO|<nonce>
 *   arduino → C|<boot>|<seq>|<nonce>|<porta>|<mac>
 *   host    → Q|<boot>|<seq>|<nonce>|PULSE|<ms>|<mac>
 *   arduino → A|<boot>|<seq>|<nonce>|PULSE|<ms>|OK|<mac>
 *
 * A chave é sorteada por partida e só existe dentro do jogo.
 */
export const VALIDADE_MS = 2000

export function etiqueta(texto: string, chave: Uint8Array): string {
  return bytesToHex(hmac(sha256, chave, utf8ToBytes(texto)).slice(0, 16))
}

export type Motivo = 'expirado' | 'sem-desafio' | 'assinatura' | 'formato' | 'desligado'
export interface Resposta { linha: string; motivo?: Motivo; pulso?: number }

export class Fechadura {
  /** Sem o trinco no lugar, o Arduino responde ERR_DISABLED. */
  ligada = false
  private seq = 0
  private contexto = ''
  private emitido = -Infinity
  private pendente = false

  constructor(private readonly chave: Uint8Array, private readonly boot = 67) {}

  ola(nonce: string, agora: number): Resposta {
    if (!this.ligada) return { linha: 'ERR_DISABLED', motivo: 'desligado' }
    this.pendente = false
    if (!/^[0-9a-f]{32}$/.test(nonce)) return { linha: 'ERR', motivo: 'formato' }
    this.contexto = `${this.boot}|${++this.seq}|${nonce}`
    this.emitido = agora
    this.pendente = true
    return { linha: this.assinada(`C|${this.contexto}|CLOSED`) }
  }

  comando(linha: string, agora: number): Resposta {
    if (!this.ligada) return { linha: 'ERR_DISABLED', motivo: 'desligado' }
    if (!this.pendente) return { linha: 'ERR', motivo: 'sem-desafio' }
    // O desafio é consumido até por um comando inválido, como no firmware.
    this.pendente = false
    if (agora - this.emitido >= VALIDADE_MS) return { linha: 'ERR', motivo: 'expirado' }
    const corte = linha.lastIndexOf('|')
    const texto = linha.slice(0, corte), mac = linha.slice(corte + 1)
    const prefixo = `Q|${this.contexto}|`
    if (corte < 0 || !texto.startsWith('Q|')) return { linha: 'ERR', motivo: 'formato' }
    if (!texto.startsWith(prefixo) || etiqueta(texto, this.chave) !== mac) return { linha: 'ERR', motivo: 'assinatura' }
    const ms = /^PULSE\|([1-9]\d{2,3})$/.exec(texto.slice(prefixo.length))?.[1]
    if (!ms || +ms < 500 || +ms > 2000) return { linha: 'ERR', motivo: 'formato' }
    return { linha: this.assinada(`A|${this.contexto}|PULSE|${ms}|OK`), pulso: +ms }
  }

  private assinada(texto: string) { return `${texto}|${etiqueta(texto, this.chave)}` }
}

/** Lado do host: confere o desafio e monta o comando assinado. */
export function assinar(desafio: string, chave: Uint8Array, ms = 700): string | null {
  const m = /^(C\|(\d+\|\d+\|[0-9a-f]{32})\|(?:OPEN|CLOSED|UNKNOWN))\|([0-9a-f]{32})$/.exec(desafio.trim())
  if (!m || etiqueta(m[1], chave) !== m[3]) return null
  const texto = `Q|${m[2]}|PULSE|${ms}`
  return `${texto}|${etiqueta(texto, chave)}`
}
