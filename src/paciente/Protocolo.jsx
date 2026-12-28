import { useState } from 'react'
import { pacienteMarcarDia, pacientePedirReavaliacao } from '../lib/api.js'
import { formatarDia, minutosDoProtocolo, situacaoProtocolo } from '../lib/protocolo.js'
import { linkWhatsapp, WHATSAPP_CONSULTORIO } from '../lib/whatsapp.js'
import Icone from '../components/ui/Icone.jsx'

// "Seu protocolo": quanto tempo por dia, por quantas semanas e a escadinha de dias feitos.
// No fim, o paciente pede a reavaliação (ou é avisado de que o Dr. Pablo vai chamar).
export default function CartaoProtocolo({ protocolo, exercicios = [], acesso, nome, aoMudar }) {
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const st = situacaoProtocolo(protocolo)
  if (!st) return null
  const minutos = minutosDoProtocolo(protocolo, exercicios)
  const reavaliar = protocolo.ao_final !== 'contato'
  const pedida = protocolo.reavaliacao_pedida_em
  const diaAtual = Math.min(st.feitos + (st.hojeFeito ? 0 : 1), st.total)

  async function marcar(feito) {
    setEnviando(true)
    setErro('')
    try {
      const r = await pacienteMarcarDia(acesso.token, acesso.chave, feito)
      if (!r?.ok) throw new Error()
      const dia = r.dia
      const dias = feito ? [...new Set([...(protocolo.dias || []), dia])] : (protocolo.dias || []).filter((d) => d !== dia)
      aoMudar({ ...protocolo, dias, hoje: dia })
    } catch {
      setErro('Não foi possível salvar agora. Tente de novo em instantes.')
    }
    setEnviando(false)
  }

  async function pedirReavaliacao() {
    setEnviando(true)
    try {
      await pacientePedirReavaliacao(acesso.token, acesso.chave)
      aoMudar({ ...protocolo, reavaliacao_pedida_em: new Date().toISOString() })
    } catch {
      /* o WhatsApp abaixo resolve do mesmo jeito */
    }
    setEnviando(false)
    const msg = `Oi, Dr. Pablo! Aqui é ${nome}. Terminei o protocolo de exercícios (${st.feitos} de ${st.total} dias) e quero marcar minha reavaliação.`
    window.open(linkWhatsapp(WHATSAPP_CONSULTORIO, msg), '_blank', 'noopener,noreferrer')
  }

  const n = st.semanas.length
  return (
    <div className="relative overflow-hidden rounded-[20px] bg-petroleo-escuro p-6 text-white shadow-palco max-[350px]:p-5">
      <div className="relative">
        <div className="flex items-baseline justify-between gap-3">
          <span className="apoio text-[16px] leading-snug text-destaque">Seu protocolo</span>
          <span className="text-[13px] font-semibold text-white/80">
            {st.terminou ? 'concluído' : st.comecou ? `semana ${st.semanaAtual} de ${n}` : `começa em ${formatarDia(st.inicio)}`}
          </span>
        </div>
        <h3 className="titulo mt-2 text-[29px]">
          {n} {n === 1 ? 'semana' : 'semanas'} de exercícios
        </h3>

        {/* Tempo */}
        <div className="mt-5 grid grid-cols-3 divide-x divide-white/15 border-y border-white/15 py-4">
          {[
            [`${minutos} min`, 'por dia, em média'],
            [`${st.porSemana}x`, 'por semana'],
            [`${st.total}`, 'dias no total']
          ].map(([v, r]) => (
            <div key={r} className="px-3 first:pl-0 last:pr-0">
              <div className="titulo whitespace-nowrap text-[26px] max-[350px]:text-[22px]">{v}</div>
              <div className="mt-1 text-[13px] font-medium leading-tight text-white/75">{r}</div>
            </div>
          ))}
        </div>

        {/* Escadinha */}
        <div className="mt-5">
          <div className="flex items-baseline justify-between">
            <span className="apoio text-[16px] leading-snug text-white/85">Sua escadinha</span>
            <span className="apoio text-[16px] text-white/85"><span className="titulo mr-1.5 text-[30px] not-italic text-destaque">{st.feitos}</span>de {st.total} dias</span>
          </div>
          <div className="mt-3 flex items-end gap-1.5" role="img" aria-label={`${st.feitos} de ${st.total} dias feitos`}>
            {st.semanas.map((w, i) => {
              const atual = st.comecou && !st.terminou && w.numero === st.semanaAtual
              const pct = Math.min(100, (w.feitos / w.meta) * 100)
              const altura = 26 + ((i + 1) / n) * 70
              return (
                <div key={w.numero} className="relative flex min-w-0 flex-1 flex-col items-center">
                  {atual && (
                    <span className="mb-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-destaque text-petroleo-escuro">
                      <Icone nome="usuario" tamanho={14} espessura={2.4} />
                    </span>
                  )}
                  <div
                    className={`relative w-full overflow-hidden rounded-t-[10px] rounded-b-[3px] ${atual ? 'border border-destaque' : ''} bg-white/10`}
                    style={{ height: altura }}
                  >
                    <div className="absolute inset-x-0 bottom-0 bg-destaque transition-all duration-700 motion-reduce:transition-none" style={{ height: `${pct}%` }} />
                    {pct >= 100 && <Icone nome="check" tamanho={14} espessura={3} className="absolute left-1/2 top-1.5 -translate-x-1/2 text-petroleo-escuro" />}
                  </div>
                  <span className={`mt-1.5 text-[13px] font-semibold leading-4 ${atual ? 'text-destaque' : 'text-white/75'}`}>{n > 8 ? '' : 'S'}{w.numero}</span>
                </div>
              )
            })}
            <div className="flex shrink-0 flex-col items-center pl-0.5">
              <span className={`flex h-9 w-9 items-center justify-center rounded-[10px] ${st.terminou ? 'bg-destaque text-petroleo-escuro' : 'bg-white/10 text-white/80'}`}>
                <Icone nome={reavaliar ? 'estrela' : 'telefone'} tamanho={18} />
              </span>
              <span className="mt-1.5 text-[13px] font-semibold leading-4 text-white/75">{reavaliar ? 'Reavaliar' : 'Contato'}</span>
            </div>
          </div>
        </div>

        {/* Ação do dia ou fim */}
        {!st.terminou && st.comecou && (
          <div className="mt-5">
            {st.hojeFeito ? (
              <div className="flex items-center gap-3 rounded-2xl bg-white/10 p-3">
                <span className="confirma-feito flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-destaque text-petroleo-escuro">
                  <Icone nome="check" tamanho={22} espessura={3} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold">Dia de hoje feito!</div>
                  <div className="text-xs text-white/65">Mais um degrau. Amanhã tem o próximo.</div>
                </div>
                <button type="button" disabled={enviando} onClick={() => marcar(false)} className="shrink-0 text-xs font-bold text-white/55 underline">desfazer</button>
              </div>
            ) : (
              <button
                type="button"
                disabled={enviando}
                onClick={() => marcar(true)}
                className="flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-destaque px-3 py-2.5 text-[15px] font-bold leading-snug text-petroleo-escuro transition active:scale-[0.98] motion-reduce:transition-none disabled:opacity-60"
              >
                <Icone nome="check" tamanho={20} espessura={2.6} className="shrink-0" />
                <span className="text-left">Fiz os exercícios de hoje <span className="whitespace-nowrap">(dia {diaAtual})</span></span>
              </button>
            )}
            <p className="mt-3 text-center text-[13.5px] leading-relaxed text-white/75 text-balance">
              {st.diasRestantes === 1 ? 'Falta' : 'Faltam'} {st.diasRestantes} {st.diasRestantes === 1 ? 'dia' : 'dias'} até {formatarDia(st.fim)}. No fim, {reavaliar ? 'você pede a sua reavaliação por aqui' : 'o Dr. Pablo entra em contato com você'}.
            </p>
          </div>
        )}
        {!st.comecou && <p className="mt-5 rounded-2xl bg-white/10 p-3 text-sm">Seu protocolo começa em {formatarDia(st.inicio)}. Até lá, conheça os exercícios abaixo.</p>}

        {st.terminou && (
          <div className="mt-5 rounded-2xl bg-white p-4 text-tinta">
            <div className="flex items-center gap-2 text-lg font-extrabold text-petroleo-escuro">
              <Icone nome="estrela" tamanho={22} className="text-destaque" /> Protocolo concluído
            </div>
            <p className="mt-1 text-sm leading-relaxed text-cinza-600">
              Você fez {st.feitos} de {st.total} dias. {reavaliar ? 'Agora é hora da reavaliação para ver como você está e combinar os próximos passos.' : 'O Dr. Pablo vai entrar em contato com você para combinar os próximos passos.'}
            </p>
            {reavaliar && !pedida && (
              <button
                type="button"
                disabled={enviando}
                onClick={pedirReavaliacao}
                className="mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-petroleo-escuro text-[15px] font-extrabold text-white disabled:opacity-60"
              >
                <Icone nome="whatsapp" tamanho={20} /> Pedir reavaliação
              </button>
            )}
            {pedida && (
              <p className="mt-3 rounded-xl bg-petroleo-claro p-3 text-sm font-semibold text-petroleo-escuro">
                Reavaliação pedida em {formatarDia(new Date(pedida))}. O Dr. Pablo vai te chamar para marcar.
              </p>
            )}
          </div>
        )}
        {erro && <p className="mt-2 text-xs font-semibold text-[#FFB4A9]" role="alert">{erro}</p>}
      </div>
    </div>
  )
}
