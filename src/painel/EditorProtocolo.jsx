import { useEffect, useState } from 'react'
import { lerProtocolo, salvarProtocolo } from '../lib/api.js'
import { formatarDia, minutosEstimados, situacaoProtocolo } from '../lib/protocolo.js'
import Botao from '../components/ui/Botao.jsx'
import Icone from '../components/ui/Icone.jsx'

const hojeISO = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Protocolo de exercícios: por quantas semanas, quantos dias por semana e o que acontece no fim.
// O paciente vê a "escadinha" no link, marca os dias feitos e, no fim, pede a reavaliação.
export default function EditorProtocolo({ pacienteId, exercicios = [] }) {
  const [p, setP] = useState(null)
  const [form, setForm] = useState(null)
  const [salvando, setSalvando] = useState(false)
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState(false)

  useEffect(() => {
    lerProtocolo(pacienteId)
      .then((r) => {
        setP(r)
        setForm({
          semanas: r.protocolo_semanas || 4,
          dias: r.protocolo_dias_semana || 5,
          inicio: r.protocolo_inicio || hojeISO(),
          final: r.protocolo_ao_final || 'reavaliacao',
          minutos: r.protocolo_minutos || ''
        })
      })
      .catch((e) => setMsg(e.message))
  }, [pacienteId])

  if (!form) return msg ? <p className="text-sm text-alerta">{msg}</p> : null

  const ativo = Boolean(p?.protocolo_semanas)
  const estimado = minutosEstimados(exercicios.map((e) => ({ series: e.series, reps: e.reps })))
  const st = ativo && situacaoProtocolo({ semanas: p.protocolo_semanas, dias_semana: p.protocolo_dias_semana, inicio: p.protocolo_inicio, dias: p.dias })
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function salvar(campos, aviso) {
    setSalvando(true)
    setMsg('')
    try {
      const r = await salvarProtocolo(pacienteId, campos)
      setP((x) => ({ ...x, ...r }))
      setMsg(aviso)
      setOk(true)
    } catch (e) {
      setMsg(e.message)
      setOk(false)
    }
    setSalvando(false)
  }

  const campo = 'mt-1 h-10 w-full rounded-lg border border-cinza-200 bg-white px-2 text-sm text-tinta'
  return (
    <div className="rounded-2xl border border-petroleo/15 bg-petroleo-claro/50 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 font-bold text-petroleo-escuro"><Icone nome="calendario" tamanho={18} /> Protocolo de exercícios</h3>
          <p className="mt-0.5 text-xs text-cinza-600">O paciente vê quanto tempo faz por dia, por quantas semanas, e marca os dias feitos. No fim, pede a reavaliação.</p>
        </div>
        {ativo && <span className="shrink-0 rounded-full bg-petroleo px-2.5 py-1 text-[11px] font-bold text-white">ativo</span>}
      </div>

      {st && (
        <div className="mt-3 rounded-xl bg-white p-3">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-bold text-tinta">{st.feitos} de {st.total} dias feitos</span>
            <span className="text-xs text-cinza-600">{st.terminou ? `terminou em ${formatarDia(st.fim)}` : `semana ${st.semanaAtual} de ${st.semanas.length} · até ${formatarDia(st.fim)}`}</span>
          </div>
          <div className="mt-2 flex items-end gap-1">
            {st.semanas.map((w, i) => (
              <div key={w.numero} className="flex flex-1 flex-col items-center gap-1">
                <div className="relative w-full overflow-hidden rounded-md bg-cinza-100" style={{ height: 10 + (i + 1) * (30 / st.semanas.length) }}>
                  <div className="absolute inset-x-0 bottom-0 bg-petroleo" style={{ height: `${Math.min(100, (w.feitos / w.meta) * 100)}%` }} />
                </div>
                <span className="text-[10px] font-bold text-cinza-600">S{w.numero}</span>
              </div>
            ))}
          </div>
          {p.protocolo_reavaliacao_em && (
            <p className="mt-2 rounded-lg bg-alerta-claro px-2.5 py-1.5 text-xs font-bold text-alerta">
              Pediu reavaliação em {formatarDia(new Date(p.protocolo_reavaliacao_em))}. Aparece em Retornos.
            </p>
          )}
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <label className="text-xs font-semibold text-cinza-600">
          Semanas
          <select value={form.semanas} onChange={set('semanas')} className={campo}>
            {Array.from({ length: 16 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} {n === 1 ? 'semana' : 'semanas'}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-cinza-600">
          Dias por semana
          <select value={form.dias} onChange={set('dias')} className={campo}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}× por semana</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-cinza-600">
          Começa em
          <input type="date" value={form.inicio} onChange={set('inicio')} className={campo} />
        </label>
        <label className="text-xs font-semibold text-cinza-600">
          Minutos por dia
          <input type="number" min="1" max="180" placeholder={`~${estimado || 10} (estimado)`} value={form.minutos} onChange={set('minutos')} className={campo} />
        </label>
      </div>
      <fieldset className="mt-3">
        <legend className="text-xs font-semibold text-cinza-600">No fim do protocolo</legend>
        <div className="mt-1 grid gap-2 sm:grid-cols-2">
          {[['reavaliacao', 'Paciente pede a reavaliação', 'Aparece um botão "Pedir reavaliação" no link.'], ['contato', 'Eu entro em contato', 'O link avisa que você vai chamar.']].map(([v, t, d]) => (
            <label key={v} className={`flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 text-sm ${form.final === v ? 'border-petroleo bg-white' : 'border-cinza-200 bg-white/60'}`}>
              <input type="radio" name={`final-${pacienteId}`} value={v} checked={form.final === v} onChange={set('final')} className="mt-0.5 accent-[#0E5C62]" />
              <span><strong className="block text-tinta">{t}</strong><span className="text-xs text-cinza-600">{d}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="mt-2 text-xs text-cinza-600">
        Total: {form.semanas * form.dias} dias de exercício, cerca de {form.minutos || estimado || '?'} min por dia
        {!form.minutos && exercicios.length > 0 && ' (estimado pelas séries e repetições)'}.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Botao
          tamanho="sm"
          icone="check"
          carregando={salvando}
          onClick={() =>
            salvar(
              {
                protocolo_semanas: Number(form.semanas),
                protocolo_dias_semana: Number(form.dias),
                protocolo_inicio: form.inicio || hojeISO(),
                protocolo_ao_final: form.final,
                protocolo_minutos: form.minutos ? Number(form.minutos) : null,
                // novo começo: limpa o pedido de reavaliação anterior
                ...(form.inicio !== p?.protocolo_inicio ? { protocolo_reavaliacao_em: null } : {})
              },
              ativo ? 'Protocolo atualizado.' : 'Protocolo ativado. O paciente já vê no link.'
            )
          }
        >
          {ativo ? 'Salvar protocolo' : 'Ativar protocolo'}
        </Botao>
        {ativo && (
          <Botao
            tamanho="sm"
            variante="fantasma"
            onClick={() => salvar({ protocolo_semanas: null, protocolo_dias_semana: null, protocolo_inicio: null, protocolo_ao_final: null, protocolo_minutos: null, protocolo_reavaliacao_em: null }, 'Protocolo encerrado. Some do link do paciente.')}
          >
            Encerrar protocolo
          </Botao>
        )}
      </div>
      {msg && <p className={`mt-2 text-xs font-semibold ${ok ? 'text-ok' : 'text-alerta'}`}>{msg}</p>}
    </div>
  )
}
