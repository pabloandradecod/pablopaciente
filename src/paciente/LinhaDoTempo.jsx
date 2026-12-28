import { useMemo } from 'react'
import { situacaoProtocolo, formatarDia } from '../lib/protocolo.js'
import { nomeSegmento } from '../components/coluna/segmentos.js'
import Icone from '../components/ui/Icone.jsx'

// Linha do tempo do tratamento: tudo o que já aconteceu, mês a mês, e o próximo passo.
// Monta só com o que o link do paciente já recebe (sessões, postura, plano de casa, check-ins, parecer).

const cartao = 'rounded-[18px] bg-white shadow-cartao'
const dia10 = (d) => String(d || '').slice(0, 10)
const comoData = (iso) => new Date(`${iso}T12:00:00`)
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const TONS = {
  consulta: 'bg-petroleo text-white',
  postura: 'bg-destaque text-petroleo-escuro',
  casa: 'bg-petroleo-claro text-petroleo',
  parecer: 'bg-petroleo-escuro text-destaque',
  futuro: 'border-2 border-dashed border-cinza-200 bg-white text-cinza-400'
}

function montarEventos({ sessoes, protocolo, postura, posturaAnterior, checkins, parecer, plano }) {
  const ev = []
  sessoes.forEach((s, i) => {
    const segs = (s.segmentos || []).map(nomeSegmento)
    ev.push({
      data: dia10(s.data),
      tipo: 'consulta',
      icone: 'coluna',
      titulo: i === 0 ? 'Primeira consulta' : `Consulta ${i + 1}`,
      dor: s.dor_antes != null ? [s.dor_antes, s.dor_depois] : null,
      texto: segs.length ? `Segmentos tratados: ${segs.join(', ')}` : ''
    })
  })
  if (posturaAnterior) ev.push({ data: dia10(posturaAnterior.data), tipo: 'postura', icone: 'camera', titulo: 'Fotos da postura', texto: 'Primeira análise postural, a base para comparar.', alvo: 'postura' })
  if (postura) {
    ev.push({
      data: dia10(postura.data),
      tipo: 'postura',
      icone: 'camera',
      titulo: posturaAnterior ? 'Reavaliação da postura' : 'Análise postural',
      texto: posturaAnterior ? 'Fotos novas, lado a lado com as primeiras.' : 'As fotos de frente, costas e lado, com o que observamos.',
      alvo: 'postura'
    })
  }
  const sit = situacaoProtocolo(protocolo)
  if (sit) {
    ev.push({
      data: isoLocal(sit.inicio),
      tipo: 'casa',
      icone: 'casa',
      titulo: 'Começou o plano de casa',
      texto: `${protocolo.semanas} ${protocolo.semanas === 1 ? 'semana' : 'semanas'}, ${sit.porSemana} dias por semana.`
    })
    if (sit.comecou && sit.feitos > 0) {
      ev.push({
        data: sit.terminou ? isoLocal(sit.fim) : protocolo.hoje || isoLocal(new Date()),
        tipo: 'casa',
        icone: 'check',
        titulo: sit.terminou ? 'Plano de casa concluído' : 'Plano de casa em andamento',
        texto: `${sit.feitos} de ${sit.total} dias feitos (${sit.pct}%).`,
        progresso: sit.pct
      })
    }
  }
  ;(checkins || []).forEach((c) => {
    ev.push({ data: dia10(c.data), tipo: 'casa', icone: 'conversa', titulo: 'Check-in em casa', texto: `Você contou como estava: dor ${c.dor}/10.` })
  })
  if (parecer) ev.push({ data: dia10(parecer.data), tipo: 'parecer', icone: 'estrela', titulo: 'Parecer do Dr. Pablo', texto: parecer.parecer?.titulo_paciente || 'Uma carta sobre o seu caso.', alvo: 'plano' })

  ev.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0))

  // Próximo passo (sem data marcada): vem do plano de consultas ou do plano de casa.
  let futuro = null
  if (sit && !sit.terminou) futuro = { titulo: 'Reavaliação', texto: `Ao fim do plano de casa, por volta de ${formatarDia(sit.fim)}.` }
  else if (plano && sessoes.length < plano.sessoes) futuro = { titulo: `Consulta ${sessoes.length + 1} de ${plano.sessoes}`, texto: plano.frequencia ? `Ritmo combinado: ${plano.frequencia}.` : 'A próxima do seu plano.' }
  else if (sit?.terminou) futuro = { titulo: 'Reavaliação', texto: 'Seu plano de casa terminou. Hora de ver como você está.' }
  return { eventos: ev, futuro }
}

export default function LinhaDoTempo({ sessoes, protocolo, postura, posturaAnterior, checkins, parecer, plano, aoAbrir }) {
  const { eventos, futuro } = useMemo(
    () => montarEventos({ sessoes, protocolo, postura, posturaAnterior, checkins, parecer, plano }),
    [sessoes, protocolo, postura, posturaAnterior, checkins, parecer, plano]
  )

  const meses = useMemo(() => {
    const g = []
    for (const e of eventos) {
      const chave = e.data.slice(0, 7)
      if (g.at(-1)?.chave !== chave) g.push({ chave, itens: [] })
      g.at(-1).itens.push(e)
    }
    return g
  }, [eventos])

  if (!eventos.length) return null

  const inicio = eventos[0].data
  const dias = Math.max(1, Math.round((Date.now() - comoData(inicio).getTime()) / 86400000))
  const tempo = dias < 14 ? `${dias} ${dias === 1 ? 'dia' : 'dias'}` : dias < 60 ? `${Math.round(dias / 7)} semanas` : `${Math.round(dias / 30)} meses`
  const comDor = sessoes.filter((s) => s.dor_antes != null)
  const dorIni = comDor[0]?.dor_antes
  const dorAgora = checkins?.length && comDor.length && dia10(checkins.at(-1).data) > dia10(comDor.at(-1).data) ? checkins.at(-1).dor : comDor.at(-1)?.dor_antes

  return (
    <div>
      <div className={`grid grid-cols-3 divide-x divide-cinza-100 p-4 ${cartao}`}>
        <Numero valor={tempo} rotulo="de cuidado" />
        <Numero valor={sessoes.length} rotulo={sessoes.length === 1 ? 'consulta' : 'consultas'} />
        <Numero valor={dorIni != null && dorAgora != null && comDor.length > 1 ? `${dorIni} → ${dorAgora}` : dorIni != null ? `${dorIni}/10` : '-'} rotulo={comDor.length > 1 ? 'dor (0 a 10)' : 'dor no início'} />
      </div>

      <ol className="relative mb-7 mt-4">
        {meses.map((m, mi) => {
          const [ano, mes] = m.chave.split('-')
          return (
            <li key={m.chave}>
              <div className="sticky top-0 z-10 -mx-1 flex min-h-12 items-center bg-papel pl-[58px] pr-1">
                {mi > 0 && <span aria-hidden="true" className="absolute inset-y-0 left-[23px] w-0.5 bg-fio/60" />}
                <span className="apoio text-[18px] leading-snug text-petroleo">
                  {MESES[Number(mes) - 1]} {ano !== String(new Date().getFullYear()) ? ano : ''}
                </span>
              </div>
              <ol>
                {m.itens.map((e, i) => (
                  <Evento key={`${e.data}-${e.titulo}-${i}`} e={e} aoAbrir={aoAbrir} />
                ))}
              </ol>
            </li>
          )
        })}
        <li className="flex gap-3.5">
          <div className="flex w-10 shrink-0 flex-col items-center">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destaque text-[13px] font-bold tracking-tight text-petroleo-escuro">Hoje</span>
            {futuro && <span className="w-0 flex-1 border-l-2 border-dashed border-cinza-200" />}
          </div>
          <div className="pb-7 pt-2 text-[15px] font-semibold leading-6 text-cinza-600">{new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}</div>
        </li>
        {futuro && (
          <li className="flex gap-3.5">
            <div className="flex w-10 shrink-0 justify-center">
              <span className={`flex h-10 w-10 items-center justify-center rounded-full ${TONS.futuro}`}>
                <Icone nome="calendario" tamanho={18} />
              </span>
            </div>
            <div className="min-w-0 flex-1 pt-1">
              <div className="apoio text-[16px] leading-snug text-petroleo">Próximo passo</div>
              <div className="mt-0.5 text-[17px] font-bold leading-snug text-petroleo-escuro">{futuro.titulo}</div>
              <div className="mt-0.5 text-pretty text-[15px] leading-snug text-cinza-600">{futuro.texto}</div>
            </div>
          </li>
        )}
      </ol>
    </div>
  )
}

function Numero({ valor, rotulo }) {
  return (
    <div className="px-0.5 text-center">
      <div className="titulo whitespace-nowrap text-[25px] max-[350px]:text-[21px] text-petroleo-escuro">
        {String(valor).split(' → ').map((v, i) => (
          <span key={i}>
            {i > 0 && <span className="mx-1.5 inline-block -translate-y-[0.12em] font-sans text-[0.72em] font-semibold text-fio">→</span>}
            {v}
          </span>
        ))}
      </div>
      <div className="mt-1 whitespace-nowrap text-[13px] font-medium leading-tight tracking-tight text-cinza-600">{rotulo}</div>
    </div>
  )
}

function Evento({ e, aoAbrir }) {
  const clicavel = e.alvo && aoAbrir
  const Corpo = clicavel ? 'button' : 'div'
  return (
    <li className="flex gap-3.5">
      <div className="flex w-10 shrink-0 flex-col items-center">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${TONS[e.tipo]}`}>
          <Icone nome={e.icone} tamanho={20} />
        </span>
        <span className="w-0.5 flex-1 bg-fio/60" />
      </div>
      <Corpo
        {...(clicavel ? { type: 'button', onClick: () => aoAbrir(e.alvo) } : {})}
        className={`mb-3 min-w-0 flex-1 p-4 text-left ${cartao} ${e.tipo === 'parecer' ? 'ring-1 ring-fio' : ''}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[13px] font-semibold tabular-nums text-cinza-600">{formatarDia(comoData(e.data))}</div>
            <div className="mt-0.5 text-balance text-[17px] font-bold leading-snug text-petroleo-escuro">{e.titulo}</div>
          </div>
          {e.dor && (
            <span className="shrink-0 whitespace-nowrap rounded-full bg-papel px-2.5 py-1 text-[14px] font-bold text-petroleo-escuro">
              {e.dor[0]}
              {e.dor[1] != null && <span className="text-petroleo"> → {e.dor[1]}</span>}
              <span className="font-semibold text-cinza-600">/10</span>
            </span>
          )}
        </div>
        {e.texto && <p className="mt-1 text-pretty text-[15px] leading-snug text-cinza-600">{e.texto}</p>}
        {e.progresso != null && (
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-cinza-100">
            <div className="h-full rounded-full bg-petroleo" style={{ width: `${Math.min(100, e.progresso)}%` }} />
          </div>
        )}
        {clicavel && (
          <span className="mt-2 flex items-center gap-1 text-sm font-bold text-petroleo">
            {e.tipo === 'parecer' ? 'Ler a carta' : 'Ver as fotos'} <Icone nome="seta" tamanho={15} />
          </span>
        )}
      </Corpo>
    </li>
  )
}
