import { arquivo, CASA, Disco, pasta, type No } from './arquivos'
import { assinar, type Fechadura, type Motivo } from './fechadura'
import { gcodeDe, PECAS } from './pecas'
import { falha, Shell, type Comando, type Contexto, type Resultado } from './shell'

/** O que o terminal pode pedir ao resto do jogo. */
export interface Mundo {
  agora: () => number
  relogio: () => string
  chave: Uint8Array
  fechadura: Fechadura
  nonce: () => string
  imprimir: (peca: string) => { ok: boolean; texto: string }
  impressora: () => string
  ia: (pergunta: string) => string
  abriu: (ms: number) => void
  sair: () => void
}

const linhas = (t: string) => t === '' ? [] : t.replace(/\n$/, '').split('\n')
const junta = (l: string[]) => l.length ? l.join('\n') + '\n' : ''

const MANUAIS: Record<string, string> = {
  fechadura: `FECHADURA(1)                  Manual do LSD                  FECHADURA(1)

NOME
    fechadura - conversa com o Arduino da porta (protocolo V2)

USO
    fechadura estado      mostra a situação do Arduino e do trinco
    fechadura desafio     pede um desafio novo e imprime a linha C|...
    fechadura abrir       lê da ENTRADA PADRÃO um comando assinado Q|...
                          e envia para a porta

COMO FUNCIONA
    O Arduino nunca aceita um "abre aí" solto. Ele manda um desafio com
    número aleatório, e só obedece se receber de volta aquele mesmo
    desafio assinado com a chave secreta (HMAC-SHA256).

    Cada desafio vale 2 SEGUNDOS e só pode ser usado UMA VEZ. Copiar e
    colar não dá tempo. Os programas precisam conversar direto entre si.

VEJA TAMBÉM
    assinar(1), tubos(7)
`,
  assinar: `ASSINAR(1)                    Manual do LSD                    ASSINAR(1)

NOME
    assinar - assina um desafio da fechadura

DESCRIÇÃO
    Lê um desafio C|... da ENTRADA PADRÃO, confere se ele veio mesmo do
    Arduino e escreve o comando assinado Q|... na SAÍDA PADRÃO.
    Usa a chave em ~/.chaves/serial_v2.key.

VEJA TAMBÉM
    fechadura(1), tubos(7)
`,
  tubos: `TUBOS(7)                      Manual do LSD                      TUBOS(7)

    comando1 | comando2 | comando3

    A barra vertical liga a saída de um programa na entrada do próximo.
    Tudo roda junto, sem ninguém precisar copiar nada.

EXEMPLO
    cat lista.txt | sort | head -3
`,
  imprimir: `IMPRIMIR(1)                   Manual do LSD                   IMPRIMIR(1)

USO
    imprimir ARQUIVO.gcode

    Manda o arquivo para a impressora 3D da bancada. Os modelos ficam em
    ~/impressora. As medidas de cada peça estão nas primeiras linhas do
    arquivo, começando com ";". Precisa de filamento no suporte.

VEJA TAMBÉM
    head(1), grep(1)
`,
  grep: `GREP(1)                       Manual do LSD                       GREP(1)

USO
    grep [-i] [-l] [-n] [-v] [-c] [-r] PADRÃO [ARQUIVO...]

    Mostra as linhas que têm o PADRÃO.
      -l   só o nome dos arquivos que têm    -i   ignora maiúsculas
      -n   número da linha                   -v   só as que NÃO têm
      -c   conta as linhas                   -r   entra nas pastas

EXEMPLO
    grep "dentes=2" *.gcode
`,
}

const AJUDA = `Comandos que mais ajudam:
  ls             lista os arquivos
  cd PASTA       entra na pasta
  cat ARQ        mostra um arquivo
  head ARQ       só o começo
  grep X ARQ     procura X
  man CMD        manual do comando
  imprimir ARQ   imprime em 3D
  fechadura      fala com a porta
  ia PERGUNTA    pergunta pra LSD-IA
  sair           levanta da cadeira

Tab completa nomes. Setas voltam no histórico.
Também tem: pwd echo tail wc sort uniq find tree date whoami history clear
`

const POR_QUE: Record<Motivo, string> = {
  expirado: 'o desafio expirou. Vale só 2 segundos.',
  'sem-desafio': 'não há desafio pendente. Cada um só serve uma vez.',
  assinatura: 'a assinatura não bate com o desafio atual.',
  formato: 'isso não é um comando assinado Q|...',
  desligado: 'o Arduino está desabilitado: trinco ausente.',
}

export function montarShell(m: Mundo): Shell {
  const disco = new Disco(montarDisco(m))

  /** Lê os arquivos citados ou, sem nenhum, a entrada padrão. */
  const fontes = (nome: string, args: string[], c: Contexto) => {
    if (!args.length) return { itens: c.entrada === null ? [] : [{ nome: '-', texto: c.entrada }], erro: c.entrada === null ? `${nome}: faltou dizer o arquivo\n` : '' }
    let erro = ''
    const itens: { nome: string; texto: string }[] = []
    for (const a of args) {
      const no = disco.achar(disco.resolver(a, c.shell.aqui))
      if (!no) erro += `${nome}: ${a}: Arquivo ou diretório inexistente\n`
      else if (no.tipo === 'pasta') erro += `${nome}: ${a}: É um diretório\n`
      else itens.push({ nome: a, texto: no.ler() })
    }
    return { itens, erro }
  }
  const separa = (args: string[]) => ({ op: args.filter(a => /^-[a-zA-Z0-9]+$/.test(a)).join('').replace(/-/g, ''), resto: args.filter(a => !/^-[a-zA-Z0-9]+$/.test(a)) })
  const pontas = (nome: string, corta: (l: string[], n: number) => string[]): Comando => c => {
    const args = [...c.args]
    let n = 10
    const i = args.findIndex(a => /^-n?\d*$/.test(a))
    if (i >= 0) { const colado = /\d+/.exec(args[i])?.[0]; n = +(colado ?? args[i + 1]); args.splice(i, colado ? 1 : 2) }
    if (!Number.isInteger(n)) return falha(`${nome}: número de linhas inválido\n`)
    const { itens, erro } = fontes(nome, args, c)
    const saida = itens.map(f => (itens.length > 1 ? `==> ${f.nome} <==\n` : '') + junta(corta(linhas(f.texto), n))).join(itens.length > 1 ? '\n' : '')
    return { saida, erro, ok: !erro }
  }
  const andar = (no: No, caminho: string, visita: (c: string, n: No) => void) => {
    visita(caminho, no)
    if (no.tipo === 'pasta') for (const k of Object.keys(no.filhos).sort()) if (!k.startsWith('.')) andar(no.filhos[k], `${caminho.replace(/\/$/, '')}/${k}`, visita)
  }

  const comandos: Record<string, Comando> = {
    ajuda: () => AJUDA,
    help: () => AJUDA,
    true: () => '',
    pwd: c => c.shell.aqui + '\n',
    whoami: () => 'lsd\n',
    date: () => `qui 24 dez 2026 ${m.relogio()} -03\n`,
    echo: c => c.args.join(' ') + '\n',
    clear: () => '\f',
    history: c => junta(c.shell.historico.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`)),
    sair: () => { m.sair(); return '' },
    exit: () => { m.sair(); return '' },
    ls: c => {
      const { op, resto } = separa(c.args)
      const alvos = resto.length ? resto : ['.']
      const blocos: string[] = []
      let erro = ''
      const soltos: string[] = []
      const item = (n: string, no: No) => op.includes('l')
        ? `${no.tipo === 'pasta' ? 'drwxr-xr-x' : no.protegido ? '-r--------' : '-rw-r--r--'} lsd ${String(no.tipo === 'pasta' ? 4096 : no.ler().length).padStart(7)} ${n}` : n + (no.tipo === 'pasta' ? '/' : '')
      for (const a of alvos) {
        const no = disco.achar(disco.resolver(a, c.shell.aqui))
        if (!no) { erro += `ls: ${a}: Arquivo ou diretório inexistente\n`; continue }
        if (no.tipo === 'arquivo') { soltos.push(item(a, no)); continue }
        const nomes = Object.keys(no.filhos).filter(n => op.includes('a') || !n.startsWith('.')).sort()
        blocos.push((alvos.length > 1 ? `${a}:\n` : '') + junta(nomes.map(n => item(n, no.filhos[n]))))
      }
      return { saida: junta(soltos) + blocos.join('\n'), erro, ok: !erro }
    },
    cd: c => {
      const alvo = disco.resolver(c.args[0] ?? '~', c.shell.aqui), no = disco.achar(alvo)
      if (!no) return falha(`bash: cd: ${c.args[0]}: Arquivo ou diretório inexistente\n`)
      if (no.tipo !== 'pasta') return falha(`bash: cd: ${c.args[0]}: Não é um diretório\n`)
      c.shell.aqui = alvo
      return ''
    },
    cat: c => { const { itens, erro } = fontes('cat', c.args, c); return { saida: itens.map(i => i.texto.endsWith('\n') || !i.texto ? i.texto : i.texto + '\n').join(''), erro, ok: !erro } },
    head: pontas('head', (l, n) => l.slice(0, n)),
    tail: pontas('tail', (l, n) => n ? l.slice(-n) : []),
    wc: c => {
      const { op, resto } = separa(c.args), { itens, erro } = fontes('wc', resto, c)
      return { saida: junta(itens.map(i => (op.includes('l') ? `${linhas(i.texto).length}` : `${linhas(i.texto).length} ${i.texto.split(/\s+/).filter(Boolean).length} ${i.texto.length}`) + (i.nome === '-' ? '' : ` ${i.nome}`))), erro, ok: !erro }
    },
    sort: c => {
      const { op, resto } = separa(c.args), { itens, erro } = fontes('sort', resto, c)
      const l = itens.flatMap(i => linhas(i.texto)).sort((a, b) => op.includes('n') ? parseFloat(a) - parseFloat(b) : a.localeCompare(b, 'pt'))
      return { saida: junta(op.includes('r') ? l.reverse() : l), erro, ok: !erro }
    },
    uniq: c => { const { itens, erro } = fontes('uniq', c.args, c); return { saida: junta(itens.flatMap(i => linhas(i.texto)).filter((l, i, t) => l !== t[i - 1])), erro, ok: !erro } },
    grep: c => {
      const { op, resto } = separa(c.args), [padrao, ...alvos] = resto
      if (padrao === undefined) return falha('uso: grep [-ilnvcr] PADRÃO [ARQUIVO...]\n')
      let re: RegExp
      try { re = new RegExp(padrao, op.includes('i') ? 'i' : '') } catch { return falha(`grep: padrão inválido: ${padrao}\n`) }
      let nomes = alvos
      if (op.includes('r')) {
        nomes = []
        for (const a of alvos.length ? alvos : ['.']) {
          const no = disco.achar(disco.resolver(a, c.shell.aqui))
          if (no) andar(no, a, (cam, n) => { if (n.tipo === 'arquivo') nomes.push(cam) }); else nomes.push(a)
        }
      }
      const { itens, erro } = fontes('grep', nomes, c), saida: string[] = []
      for (const i of itens) {
        const rotulo = itens.length > 1 || op.includes('r') ? `${i.nome}:` : ''
        const achou = linhas(i.texto).map((l, n) => ({ l, n: n + 1 })).filter(x => re.test(x.l) !== op.includes('v'))
        if (op.includes('l')) { if (achou.length) saida.push(i.nome) }
        else if (op.includes('c')) saida.push(`${rotulo}${achou.length}`)
        else saida.push(...achou.map(x => rotulo + (op.includes('n') ? `${x.n}:` : '') + x.l))
      }
      return { saida: junta(saida), erro, ok: saida.length > 0 && !erro }
    },
    find: c => {
      const i = c.args.indexOf('-name'), onde = c.args[0] && !c.args[0].startsWith('-') ? c.args[0] : '.'
      const no = disco.achar(disco.resolver(onde, c.shell.aqui))
      if (!no) return falha(`find: ${onde}: Arquivo ou diretório inexistente\n`)
      const re = i >= 0 ? new RegExp('^' + (c.args[i + 1] ?? '').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$') : /./
      const saida: string[] = []
      andar(no, onde, cam => { if (re.test(cam.split('/').pop()!)) saida.push(cam) })
      return junta(saida)
    },
    tree: c => {
      const saida = [c.args[0] ?? '.'], no = disco.achar(disco.resolver(saida[0], c.shell.aqui))
      if (!no) return falha(`tree: ${saida[0]}: Arquivo ou diretório inexistente\n`)
      const desce = (n: No, pre: string) => {
        if (n.tipo !== 'pasta') return
        const nomes = Object.keys(n.filhos).filter(k => !k.startsWith('.')).sort()
        nomes.forEach((k, i) => { const fim = i === nomes.length - 1; saida.push(`${pre}${fim ? '└── ' : '├── '}${k}`); desce(n.filhos[k], pre + (fim ? '    ' : '│   ')) })
      }
      desce(no, '')
      return junta(saida)
    },
    man: c => {
      const p = c.args.find(a => !/^\d$/.test(a))
      if (!p) return falha('Qual página de manual você quer? Ex.: man fechadura\n')
      return MANUAIS[p] ?? falha(`Nenhuma entrada de manual para ${p}. Tem: ${Object.keys(MANUAIS).join(', ')}\n`)
    },
    ia: c => {
      const p = c.args.join(' ').trim() || linhas(c.entrada ?? '').join(' ')
      return p ? `LSD-IA: ${m.ia(p)}\n` : falha('uso: ia SUA PERGUNTA     Ex.: ia como saio daqui?\n')
    },
    imprimir: c => {
      const a = c.args[0]
      if (!a) return falha(`${m.impressora()}\nuso: imprimir ARQUIVO.gcode\n`)
      const alvo = disco.resolver(a, c.shell.aqui), no = disco.achar(alvo)
      if (!no) return falha(`imprimir: ${a}: Arquivo ou diretório inexistente\n`)
      const nome = no.tipo === 'arquivo' ? PECAS.find(p => no.ler().startsWith(`; ${p.nome}.gcode`))?.nome : undefined
      if (!nome) return falha(`imprimir: ${a}: isso não é G-code. A impressora não come qualquer coisa.\n`)
      const r = m.imprimir(nome)
      return r.ok ? r.texto + '\n' : falha(r.texto + '\n')
    },
    fechadura: (c): string | Resultado => {
      const sub = c.args[0]
      if (sub === 'estado') return m.fechadura.ligada
        ? 'arduino     conectado, firmware V2\ntrinco      no lugar\nporta       TRANCADA\nrosto       ninguém autorizado a esta hora\n'
        : 'arduino     ERR_DISABLED\ntrinco      AUSENTE: peça quebrada, confira na caixa da porta\nporta       TRANCADA\n'
      if (sub === 'desafio') {
        const r = m.fechadura.ola(m.nonce(), m.agora())
        return r.motivo ? falha(`fechadura: ${r.linha}: ${POR_QUE[r.motivo]}\n`) : r.linha + '\n'
      }
      if (sub === 'abrir') {
        const linha = (c.entrada ?? '').trim()
        if (!linha) return falha('fechadura: esperava um comando assinado na entrada padrão. Veja: man fechadura\n')
        const r = m.fechadura.comando(linha, m.agora())
        if (r.motivo) return falha(`fechadura: ${r.linha}: ${POR_QUE[r.motivo]}\n`)
        m.abriu(r.pulso!)
        return `${r.linha}\nPORTA LIBERADA\n`
      }
      return falha('uso: fechadura estado | desafio | abrir     (man fechadura explica)\n')
    },
    assinar: c => {
      const linha = c.args.join(' ') || (c.entrada ?? '').trim()
      if (!linha) return falha('assinar: esperava um desafio C|... na entrada padrão. Veja: man assinar\n')
      const q = assinar(linha, m.chave)
      return q ? q + '\n' : falha('assinar: isso não é um desafio válido deste Arduino\n')
    },
    sudo: c => c.args.join(' ') === 'abre a porta' ? falha('sudo: boa tentativa.\n') : falha('lsd não está no arquivo sudoers. O incidente será relatado à coordenação.\n'),
    rm: () => falha('rm: no computador do laboratório? Não.\n'),
    vim: () => falha('vim: você já está preso em um lugar hoje. Não vamos piorar.\n'),
    nano: () => falha('nano: use "echo texto > arquivo", é mais rápido.\n'),
    python3: () => falha('python3: o venv sumiu. De novo.\n'),
    git: c => c.args[0] === 'blame' ? 'todas as linhas: você, 3h da manhã\n' : c.args[0] === 'log' ? 'a7c31e0 asdasd\n91be004 agora vai\n5d20f1c agora vai 2\n0c4e8aa commit inicial\n' : falha('git: sem internet para dar push. Tente git log ou git blame.\n'),
    sl: () => '      ====        ________\n  _D _|  |_______/        \\__I_I_____===__|\n   |(_)---  |   H\\________/ |   |        =|\n   /     |  |   H  |  |     |   |         |\n  |      |  |   H  |__--------------------|\n  |_/ |  |\\_|___H__/  Maranguape Expresso |\n  \\_/   \\O=====O=====O=====O/      \\_/\nVocê quis dizer "ls".\n',
  }
  for (const [apelido, real] of Object.entries({ 'lsd-ia': 'ia', vi: 'vim', emacs: 'vim', python: 'python3', less: 'cat', more: 'cat', egrep: 'grep' })) comandos[apelido] = comandos[real]
  return new Shell(disco, comandos)
}

function montarDisco(m: Mundo) {
  const chave = () => 'chave de 256 bits (sorteada nesta partida)\n' + [...m.chave].map(b => b.toString(16).padStart(2, '0')).join('') + '\n'
  return pasta({
    home: pasta({
      lsd: pasta({
        'LEIAME.txt': arquivo(`BANCADA DO LSD
==============
~/impressora   modelos prontos para imprimir
~/fechadura    anotações sobre a porta
~/notas        ideias soltas

Quem sair por último: apaga a luz, desliga o ar e confere a porta.
Quem DORMIR aqui: boa sorte. Comece por ~/fechadura.
`),
        impressora: pasta({
          ...Object.fromEntries(PECAS.map(p => [`${p.nome}.gcode`, arquivo(() => gcodeDe(p.nome))])),
          'LEIAME.txt': arquivo(`Os quatro trincos são parecidos, mas só um cabe na porta.
Confira FURO e DENTES na peça quebrada antes de gastar filamento.

As medidas estão no começo de cada .gcode. Para ver várias de uma vez:
    head -4 trinco_*.gcode
    grep "furo_mm=" trinco_*.gcode
`),
        }),
        fechadura: pasta({
          'diario.txt': arquivo(`17/12  Trinco impresso quebrou. Terceira vez.
18/12  Troquei. Quebrou de novo. Alguém está PUXANDO a porta.
21/12  Sem o trinco o Arduino se desabilita sozinho. É de propósito.
22/12  O botão interno de saída foi para o conserto. Volta em janeiro.
23/12  Deixei os comandos "fechadura" e "assinar" prontos para teste.
       Quem copia e cola perde a corrida: são só 2 segundos.
       Está tudo explicado em: man fechadura
`),
          'protocolo.txt': arquivo(`host     ->  HELLO|<nonce>
arduino  ->  C|<boot>|<seq>|<nonce>|<porta>|<mac>       o desafio
host     ->  Q|<boot>|<seq>|<nonce>|PULSE|<ms>|<mac>    o comando
arduino  ->  A|<boot>|<seq>|<nonce>|PULSE|<ms>|OK|<mac> a resposta

mac = HMAC-SHA256 truncado a 128 bits
O nonce muda sempre. Gravar uma conversa antiga e repetir não abre nada.
`),
        }),
        notas: pasta({
          'ideias.txt': arquivo('- fechadura que reconhece o rosto        FEITO\n- lupa digital                           FEITO\n- IA que responde sobre o lab            FEITO\n- robô que se esconde dos visitantes     ele diz que está pronto\n- lista de quem dorme no lab             crescendo\n'),
          'robo.txt': arquivo('O mascote se esconde pela sala. São 5 esconderijos.\nEle só aparece quando acha que ninguém está olhando.\n'),
        }),
        '.chaves': pasta({ 'serial_v2.key': arquivo(chave, true) }),
      }),
    }),
    etc: pasta({ hostname: arquivo('bancada\n'), motd: arquivo('Inovando em todas as áreas.\n') }),
    dev: pasta({ ttyACM0: arquivo('', true), null: arquivo('') }),
    tmp: pasta(),
  })
}

export { CASA }
