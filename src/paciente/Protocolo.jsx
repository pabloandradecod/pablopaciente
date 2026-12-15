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
    <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#062A2C] via-[#0A383A] to-[#006B68] p-5 text-white shadow-[0_18px_40px_-20px_rgba(10, 56, 58,0.9)]">
      <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#7FE7DC] opacity-[0.08] blur-2xl" />
      <div className="relative">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-[#7FE7DC]">Seu protocolo</span>
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/80">
            {st.terminou ? 'concluído' : st.comecou ? `semana ${st.semanaAtual} de ${n}` : `começa em ${formatarDia(st.inicio)}`}
          </span>
        </div>
        <h3 className="mt-2 text-[24px] font-extrabold leading-tight">
          {n} {n === 1 ? 'semana' : 'semanas'} de exercícios
        </h3>

        {/* Tempo */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            ['relogio', `${minutos} min`, 'por dia, em média'],
            ['calendario', `${st.porSemana}×`, 'por semana'],
            ['check', `${st.total}`, 'dias no total']
          ].map(([ic, v, r]) => (
            <div key={r} className="rounded-2xl border border-white/10 bg-white/[0.06] px-2.5 py-2.5">
              <Icone nome={ic} tamanho={16} className="text-[#FFCD53]" />
              <div className="mt-1 text-xl font-extrabold leading-none">{v}</div>
              <div className="mt-1 text-[10.5px] font-semibold leading-tight text-white/60">{r}</div>
            </div>
          ))}
        </div>

        {/* Escadinha */}
        <div className="mt-5">
          <div className="flex items-baseline justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-white/55">Sua escadinha</span>
            <span className="text-sm font-extrabold tabular-nums text-[#FFCD53]">{st.feitos}/{st.total} dias</span>
          </div>
          <div className="mt-3 flex items-end gap-1.5" role="img" aria-label={`${st.feitos} de ${st.total} dias feitos`}>
            {st.semanas.map((w, i) => {
              const atual = st.comecou && !st.terminou && w.numero === st.semanaAtual
              const pct = Math.min(100, (w.feitos / w.meta) * 100)
              const altura = 26 + ((i + 1) / n) * 70
              return (
                <div key={w.numero} className="relative flex min-w-0 flex-1 flex-col items-center">
                  {atual && (
                    <span className="mb-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#FFCD53] text-[#0A383A] shadow-[0_0_14px_rgba(255, 205, 83,0.8)]">
                      <Icone nome="usuario" tamanho={14} espessura={2.4} />
                    </span>
                  )}
                  <div
                    className={`relative w-full overflow-hidden rounded-t-xl rounded-b-md border ${atual ? 'border-[#FFCD53]/70' : 'border-white/10'} bg-white/[0.07]`}
                    style={{ height: altura }}
                  >
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#FFCD53] to-[#FFE08A] transition-all duration-700" style={{ height: `${pct}%` }} />
                    {pct >= 100 && <Icone nome="check" tamanho={14} espessura={3} className="absolute left-1/2 top-1.5 -translate-x-1/2 text-[#0A383A]" />}
                  </div>
                  <span className={`mt-1 text-[10px] font-bold ${atual ? 'text-[#FFCD53]' : 'text-white/50'}`}>S{w.numero}</span>
                </div>
              )
            })}
            <div className="flex shrink-0 flex-col items-center pl-0.5">
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${st.terminou ? 'bg-[#FFCD53] text-[#0A383A]' : 'bg-white/10 text-white/70'}`}>
                <Icone nome={reavaliar ? 'estrela' : 'telefone'} tamanho={18} />
              </span>
              <span className="mt-1 text-[9.5px] font-bold leading-tight text-white/60">{reavaliar ? 'Reavaliar' : 'Contato'}</span>
            </div>
          </div>
        </div>

        {/* Ação do dia ou fim */}
        {!st.terminou && st.comecou && (
          <div className="mt-5">
            {st.hojeFeito ? (
              <div className="flex items-center gap-3 rounded-2xl bg-white/10 p-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#3DDC97] text-[#06272a]">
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
                className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#FFCD53] text-[15px] font-extrabold text-[#0A383A] shadow-[0_8px_22px_-8px_rgba(255, 205, 83,0.9)] transition active:scale-[0.98] disabled:opacity-60"
              >
                <Icone nome="check" tamanho={20} espessura={2.6} /> Fiz os exercícios de hoje (dia {diaAtual})
              </button>
            )}
            <p className="mt-2 text-center text-[11.5px] text-white/55">
              Faltam {st.diasRestantes} {st.diasRestantes === 1 ? 'dia' : 'dias'} até {formatarDia(st.fim)}. No fim, {reavaliar ? 'você pede a sua reavaliação por aqui' : 'o Dr. Pablo entra em contato com você'}.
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
        {erro && <p className="mt-2 text-xs font-semibold text-[#FFB4A9]">{erro}</p>}
      </div>
    </div>
  )
}
