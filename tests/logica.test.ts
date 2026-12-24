import { describe, expect, it } from 'vitest'
import { createHmac } from 'node:crypto'
import { assinar, etiqueta, Fechadura } from '../src/logica/fechadura'
import { interpretar } from '../src/logica/fatiador'
import { gcodeDe, PECA_CERTA, PECAS } from '../src/logica/pecas'
import { bytesDaPartida, senhaDaPartida } from '../src/logica/sorteio'
import { montarShell, type Mundo } from '../src/logica/comandos'
import { fichas } from '../src/logica/shell'
import { dicasDaEtapa, estadoInicial, relogio } from '../src/jogo/estado'

const chave = bytesDaPartida(7, 32), nonce = 'ab'.repeat(16)

describe('fechadura (protocolo V2)', () => {
  const nova = () => { const f = new Fechadura(chave); f.ligada = true; return f }
  it('usa HMAC-SHA256 truncado a 128 bits, igual ao node:crypto', () => {
    expect(etiqueta('C|67|1', chave)).toBe(createHmac('sha256', chave).update('C|67|1').digest('hex').slice(0, 32))
  })
  it('abre com o desafio assinado a tempo', () => {
    const f = nova(), q = assinar(f.ola(nonce, 0).linha, chave)!
    const r = f.comando(q, 1999)
    expect(r.pulso).toBe(700)
    expect(r.linha).toMatch(/^A\|67\|1\|(ab){16}\|PULSE\|700\|OK\|[0-9a-f]{32}$/)
  })
  it('recusa depois de 2 s', () => { const f = nova(), q = assinar(f.ola(nonce, 0).linha, chave)!; expect(f.comando(q, 2000).motivo).toBe('expirado') })
  it('recusa repetição do mesmo comando', () => {
    const f = nova(), q = assinar(f.ola(nonce, 0).linha, chave)!
    f.comando(q, 10)
    expect(f.comando(q, 20).motivo).toBe('sem-desafio')
    f.ola(nonce, 30)
    expect(f.comando(q, 40).motivo).toBe('assinatura')
  })
  it('consome o desafio mesmo com comando inválido', () => {
    const f = nova(), q = assinar(f.ola(nonce, 0).linha, chave)!
    expect(f.comando('abre aí', 5).motivo).toBe('formato')
    expect(f.comando(q, 6).motivo).toBe('sem-desafio')
  })
  it('recusa outra chave e pulso fora de 500–2000 ms', () => {
    const f = nova(), outra = bytesDaPartida(8, 32), c = f.ola(nonce, 0).linha
    expect(assinar(c, outra)).toBeNull()
    expect(f.comando(assinar(c, chave, 9000)!, 1).motivo).toBe('formato')
  })
  it('fica desabilitada sem o trinco', () => expect(new Fechadura(chave).ola(nonce, 0).linha).toBe('ERR_DISABLED'))
})

describe('fatiador', () => {
  it.each(PECAS.map(p => p.nome))('%s vira G-code que cabe na mesa e tem todas as camadas', nome => {
    const p = PECAS.find(x => x.nome === nome)!, r = interpretar(gcodeDe(nome))
    expect(r.camadas).toBe(Math.round(p.altura / p.camada))
    const ext = r.trechos.filter(t => t.extruda)
    expect(ext.length).toBeGreaterThan(200)
    expect(ext.length).toBeLessThan(9000)
    for (const t of ext) { expect(Math.hypot(t.ate[0], t.ate[1])).toBeLessThan(p.raio + 2); expect(p.forma(t.ate[0], t.ate[1], t.ate[2] - p.camada / 2)).toBeLessThan(0.35) }
  })
  it('deixa o furo do trinco vazio', () => {
    for (const t of interpretar(gcodeDe(PECA_CERTA)).trechos) if (t.extruda) expect(Math.hypot(t.ate[0], t.ate[1])).toBeGreaterThan(2.5)
  })
  it('só um trinco tem furo 5 e 3 dentes', () => {
    expect(PECAS.filter(p => p.notas.furo_mm === 5 && p.notas.dentes === 3).map(p => p.nome)).toEqual([PECA_CERTA])
  })
})

function sessao() {
  const f = new Fechadura(chave), log = { impresso: '', pulso: 0, saiu: 0, t: 0 }
  const m: Mundo = {
    agora: () => log.t, relogio: () => '23:47:00', chave, fechadura: f, nonce: () => nonce,
    imprimir: p => { log.impresso = p; return { ok: true, texto: 'imprimindo' } }, impressora: () => 'pronta',
    ia: p => p, abriu: ms => { log.pulso = ms }, sair: () => { log.saiu++ },
  }
  return { s: montarShell(m), f, log }
}

describe('terminal', () => {
  it('separa aspas e operadores colados', () => {
    expect(fichas(`a "b c"|d>>e&&f`).map(x => 'op' in x ? x.op : x.texto)).toEqual(['a', 'b c', '|', 'd', '>>', 'e', '&&', 'f'])
  })
  it('liga comandos com pipe', () => {
    const { s } = sessao()
    expect(s.executar('ls impressora | grep trinco | wc -l').saida).toBe('4\n')
    expect(s.executar('cat ~/fechadura/diario.txt | grep -c Quebrou').saida).toBe('1\n')
  })
  it('expande *, redireciona e encadeia', () => {
    const { s } = sessao()
    expect(s.executar('cd impressora && grep -l "furo_mm=5" trinco_*.gcode').saida).toBe('trinco_b.gcode\ntrinco_c.gcode\n')
    expect(s.executar('echo oi > ~/notas/a.txt; echo tchau >> ~/notas/a.txt; cat ~/notas/a.txt').saida).toBe('oi\ntchau\n')
    expect(s.executar('cat nada && echo x || echo y').saida).toBe('cat: nada: Arquivo ou diretório inexistente\ny\n')
  })
  it('não deixa sobrescrever a chave nem escrever fora de casa', () => {
    const { s } = sessao()
    expect(s.executar('echo x > ~/.chaves/serial_v2.key').ok).toBe(false)
    expect(s.executar('echo x > /etc/hostname').ok).toBe(false)
  })
  it('sobrevive a nomes do protótipo e a lixo', () => {
    const { s } = sessao()
    for (const l of ['constructor', 'cat __proto__', 'cd toString', '| |', '&&', 'ls |', '> ', '"', 'grep [ LEIAME.txt', 'head -n', '']) expect(() => s.executar(l)).not.toThrow()
    expect(s.executar('constructor').saida).toContain('não encontrado')
  })
  it('completa com Tab', () => {
    const { s } = sessao()
    expect(s.completar('fecha').linha).toBe('fechadura ')
    expect(s.completar('cat impressora/tri').linha).toBe('cat impressora/trinco_')
    expect(s.completar('cd imp').linha).toBe('cd impressora/')
  })
  it('imprime só G-code', () => {
    const { s, log } = sessao()
    expect(s.executar('imprimir LEIAME.txt').ok).toBe(false)
    s.executar('imprimir impressora/trinco_c.gcode')
    expect(log.impresso).toBe('trinco_c')
  })
  it('abre a porta com o tubo, mas não copiando devagar', () => {
    const { s, f, log } = sessao()
    f.ligada = true
    const c = s.executar('fechadura desafio').saida.trim()
    log.t += 5000
    expect(s.executar(`echo "${c}" | assinar | fechadura abrir`).saida).toContain('expirou')
    expect(log.pulso).toBe(0)
    expect(s.executar('fechadura desafio | assinar | fechadura abrir').saida).toContain('PORTA LIBERADA')
    expect(log.pulso).toBe(700)
  })
})

describe('partida', () => {
  it('sorteia senhas estáveis e diferentes', () => {
    expect(senhaDaPartida(1)).toBe(senhaDaPartida(1))
    expect(new Set(Array.from({ length: 50 }, (_, i) => senhaDaPartida(i))).size).toBeGreaterThan(40)
  })
  it('vira o dia certo', () => { expect(relogio(0)).toBe('23:47:00'); expect(relogio(13 * 60)).toBe('00:00:00') })
  it('tem dica em toda etapa', () => {
    const e = estadoInicial(1), passo = (m: Partial<typeof e>) => { Object.assign(e, m); expect(dicasDaEtapa(e, 'x').every(Boolean)).toBe(true) }
    for (const m of [{}, { luz: true }, { livro: true }, { lupa: true }, { logado: true }, { trincoVisto: true }, { carretel: 'mao' as const }, { carretel: 'impressora' as const }, { naMesa: 'trinco_c' }, { naMesa: null, naMao: 'trinco_c' }, { trinco: true }, { porta: true }]) passo(m)
  })
})
