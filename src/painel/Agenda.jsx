import { useCallback, useEffect, useMemo, useState } from 'react'
import { criarAgendamentos, excluirAgendamento, listarAgenda, listarPacientes, salvarAgendamento } from '../lib/api.js'
import { linkWhatsapp } from '../lib/whatsapp.js'
import Botao from '../components/ui/Botao.jsx'
import Icone from '../components/ui/Icone.jsx'
import Modal from '../components/ui/Modal.jsx'
import Carregando from '../components/ui/Carregando.jsx'

// Agenda do ano inteiro, só no painel. Horários das 07:00 às 22:00, todos os dias.

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const SEMANA_LONGA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']
const HORAS = Array.from({ length: 16 }, (_, i) => `${String(7 + i).padStart(2, '0')}:00`) // 07:00 a 22:00
const HORARIOS = Array.from({ length: 31 }, (_, i) => `${String(7 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`) // de meia em meia hora

export const TIPOS = {
  consulta: { rotulo: 'Consulta', cor: 'bg-petroleo-claro text-petroleo-escuro border-petroleo/25' },
  avaliacao: { rotulo: 'Avaliação', cor: 'bg-destaque-claro text-petroleo-escuro border-destaque' },
  retorno: { rotulo: 'Retorno', cor: 'bg-[#E8F0FB] text-[#1D4E89] border-[#9DB9E0]' },
  reavaliacao: { rotulo: 'Reavaliação', cor: 'bg-[#F3EAFB] text-[#5B2A86] border-[#C9A9E6]' },
  bloqueio: { rotulo: 'Bloqueado', cor: 'bg-cinza-100 text-cinza-600 border-cinza-200' }
}
export const STATUS = {
  marcado: { rotulo: 'Marcado', cor: 'bg-white text-petroleo-escuro ring-1 ring-cinza-200', ponto: 'bg-cinza-400' },
  confirmado: { rotulo: 'Confirmado', cor: 'bg-petroleo text-white', ponto: 'bg-petroleo' },
  concluido: { rotulo: 'Atendido', cor: 'bg-ok text-white', ponto: 'bg-ok' },
  faltou: { rotulo: 'Faltou', cor: 'bg-alerta text-white', ponto: 'bg-alerta' },
  cancelado: { rotulo: 'Cancelado', cor: 'bg-cinza-200 text-cinza-600', ponto: 'bg-cinza-200' }
}

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const deIso = (s) => {
  const [a, m, d] = s.split('-').map(Number)
  return new Date(a, m - 1, d, 12)
}
const somar = (d, dias) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias, 12)
const inicioSemana = (d) => somar(d, -d.getDay())
const ddmm = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
const nomeDe = (a) => a.pacientes?.nome || a.nome || (a.tipo === 'bloqueio' ? 'Horário bloqueado' : 'Sem nome')
const primeiro = (n = '') => n.trim().split(/\s+/)[0] || ''
const ativo = (a) => a.status !== 'cancelado'
const horaDoSlot = (h) => `${h.slice(0, 2)}:00`

export default function Agenda() {
  const hoje = useMemo(() => new Date(new Date().setHours(12, 0, 0, 0)), [])
  const [visao, setVisao] = useState(() => {
    try {
      return localStorage.getItem('pp_agenda_visao') || 'dia'
    } catch {
      return 'dia'
    }
  })
  const [ref, setRef] = useState(hoje)
  const [itens, setItens] = useState(null)
  const [anoCarregado, setAnoCarregado] = useState(null)
  const [erro, setErro] = useState('')
  const [editando, setEditando] = useState(null) // agendamento (novo ou existente)
  const [busca, setBusca] = useState('')
  const [pacientes, setPacientes] = useState([])
  const ano = ref.getFullYear()

  const carregar = useCallback(async (a) => {
    try {
      setErro('')
      // Com folga de uma semana para cada lado: a semana da virada do ano mostra os dois anos.
      setItens(await listarAgenda(`${a - 1}-12-25`, `${a + 1}-01-07`))
      setAnoCarregado(a)
    } catch (e) {
      setErro(e.message)
    }
  }, [])

  useEffect(() => {
    if (anoCarregado !== ano) carregar(ano)
  }, [ano, anoCarregado, carregar])
  useEffect(() => {
    listarPacientes().then(setPacientes).catch(() => {})
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem('pp_agenda_visao', visao)
    } catch { /* sem armazenamento */ }
  }, [visao])

  const porDia = useMemo(() => {
    const m = new Map()
    for (const a of itens || []) {
      if (!m.has(a.data)) m.set(a.data, [])
      m.get(a.data).push(a)
    }
    return m
  }, [itens])

  function navegar(dir) {
    if (visao === 'ano') setRef(new Date(ano + dir, ref.getMonth(), 1, 12))
    else if (visao === 'mes') setRef(new Date(ref.getFullYear(), ref.getMonth() + dir, 1, 12))
    else if (visao === 'semana') setRef(somar(ref, 7 * dir))
    else setRef(somar(ref, dir))
  }
  const abrirDia = (d) => {
    setRef(d)
    setVisao('dia')
  }
  const novo = (data, hora = '08:00') => setEditando({ data: iso(data), hora, tipo: 'consulta', status: 'marcado', nome: '', telefone: '', observacao: '', paciente_id: null })

  async function aoSalvar() {
    setEditando(null)
    await carregar(ano)
  }

  const titulo =
    visao === 'ano'
      ? String(ano)
      : visao === 'mes'
        ? `${MESES[ref.getMonth()]} ${ano}`
        : visao === 'semana'
          ? (() => {
              const i = inicioSemana(ref)
              const f = somar(i, 6)
              return `${ddmm(i)} a ${ddmm(f)}${f.getFullYear() !== hoje.getFullYear() ? ` de ${f.getFullYear()}` : ''}`
            })()
          : `${SEMANA_LONGA[ref.getDay()]}, ${ref.getDate()} de ${MESES[ref.getMonth()].toLowerCase()}`

  const resultadosBusca = useMemo(() => {
    const t = busca.trim().toLowerCase()
    if (t.length < 2 || !itens) return []
    const hojeIso = iso(hoje)
    return itens.filter((a) => nomeDe(a).toLowerCase().includes(t)).sort((a, b) => (a.data >= hojeIso) - (b.data >= hojeIso) || (a.data < hojeIso ? b.data.localeCompare(a.data) : a.data.localeCompare(b.data))).reverse().slice(0, 30)
  }, [busca, itens, hoje])

  return (
    <div>
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-petroleo">Agenda · só você vê</p>
          <h1 className="text-[22px] font-extrabold leading-tight tracking-tight text-petroleo-escuro first-letter:uppercase sm:text-3xl">{titulo}</h1>
        </div>
        <Botao icone="mais" onClick={() => novo(visao === 'dia' ? ref : hoje)}>Agendar</Botao>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => navegar(-1)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-cinza-200 bg-white text-petroleo" aria-label="Anterior">
            <Icone nome="voltar" tamanho={18} />
          </button>
          <button type="button" onClick={() => setRef(hoje)} className="h-10 rounded-xl border border-cinza-200 bg-white px-3 text-sm font-bold text-petroleo">
            Hoje
          </button>
          <button type="button" onClick={() => navegar(1)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-cinza-200 bg-white text-petroleo" aria-label="Próximo">
            <Icone nome="seta" tamanho={18} />
          </button>
        </div>
        <div className="ml-auto grid grid-cols-4 gap-1 rounded-xl bg-cinza-100 p-1" role="tablist">
          {[['ano', 'Ano'], ['mes', 'Mês'], ['semana', 'Semana'], ['dia', 'Dia']].map(([id, r]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={visao === id}
              onClick={() => setVisao(id)}
              className={`h-8 rounded-lg px-3 text-sm font-bold ${visao === id ? 'bg-white text-petroleo shadow-sm' : 'text-cinza-600'}`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="relative mt-3">
        <Icone nome="busca" tamanho={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-cinza-400" />
        <input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder={`Procurar paciente na agenda de ${ano}`}
          className="h-11 w-full rounded-xl border border-cinza-200 bg-white pl-10 pr-3 text-[15px] focus:border-petroleo focus:outline-none"
        />
      </div>
      {busca.trim().length >= 2 && (
        <div className="mt-2 rounded-2xl border border-cinza-100 bg-white p-2">
          {resultadosBusca.length === 0 && <p className="p-2 text-sm text-cinza-600">Nada encontrado em {ano}.</p>}
          {resultadosBusca.map((a) => (
            <button key={a.id} type="button" onClick={() => { setBusca(''); abrirDia(deIso(a.data)) }} className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-cinza-50">
              <span className="w-24 shrink-0 text-sm font-bold text-petroleo-escuro">{ddmm(deIso(a.data))} {a.hora}</span>
              <span className="min-w-0 flex-1 truncate text-sm">{nomeDe(a)}</span>
              <ChipStatus status={a.status} />
            </button>
          ))}
        </div>
      )}

      {erro && <p className="mt-3 rounded-xl bg-alerta-claro p-3 text-sm font-medium text-alerta">{erro}</p>}
      {!itens && !erro && <Carregando />}

      {itens && (
        <div className="mt-4">
          {visao === 'ano' && <VisaoAno ano={ano} porDia={porDia} hoje={hoje} aoDia={abrirDia} aoMes={(m) => { setRef(new Date(ano, m, 1, 12)); setVisao('mes') }} />}
          {visao === 'mes' && <VisaoMes ref_={ref} porDia={porDia} hoje={hoje} aoDia={abrirDia} />}
          {visao === 'semana' && <VisaoSemana ref_={ref} porDia={porDia} hoje={hoje} aoNovo={novo} aoAbrir={setEditando} aoDia={abrirDia} />}
          {visao === 'dia' && <VisaoDia dia={ref} porDia={porDia} hoje={hoje} aoNovo={novo} aoAbrir={setEditando} aoDia={setRef} />}
        </div>
      )}

      {editando && (
        <FormAgendamento
          inicial={editando}
          pacientes={pacientes}
          porDia={porDia}
          aoFechar={() => setEditando(null)}
          aoSalvar={aoSalvar}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------- peças

function ChipStatus({ status }) {
  const s = STATUS[status] || STATUS.marcado
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${s.cor}`}>{s.rotulo}</span>
}

function Resumo({ lista, livres }) {
  const n = (st) => lista.filter((a) => a.status === st && a.tipo !== 'bloqueio').length
  const total = lista.filter((a) => ativo(a) && a.tipo !== 'bloqueio').length
  const itens = [
    ['Agendados', total, 'text-petroleo-escuro'],
    ['Confirmados', n('confirmado'), 'text-petroleo'],
    ['Atendidos', n('concluido'), 'text-ok'],
    ['Faltas', n('faltou'), 'text-alerta'],
    ...(livres != null ? [['Horários livres', livres, 'text-cinza-600']] : [])
  ]
  return (
    <div className={`grid gap-2 ${livres != null ? 'grid-cols-3 sm:grid-cols-5' : 'grid-cols-2 sm:grid-cols-4'}`}>
      {itens.map(([r, v, c]) => (
        <div key={r} className="rounded-2xl border border-cinza-100 bg-white px-3 py-2.5">
          <div className={`text-2xl font-extrabold leading-none ${c}`}>{v}</div>
          <div className="mt-1 text-[12px] font-semibold text-cinza-600">{r}</div>
        </div>
      ))}
    </div>
  )
}

// Intensidade do dia no mapa do ano.
function corDoDia(n) {
  if (!n) return 'bg-white text-cinza-600'
  if (n <= 3) return 'bg-petroleo-claro text-petroleo-escuro'
  if (n <= 7) return 'bg-[#8FCFC2] text-petroleo-escuro'
  return 'bg-petroleo text-white'
}

function VisaoAno({ ano, porDia, hoje, aoDia, aoMes }) {
  const lista = useMemo(() => [...porDia].filter(([d]) => d.startsWith(`${ano}-`)).flatMap(([, l]) => l), [porDia, ano])
  return (
    <>
      <Resumo lista={lista} />
      <div className="mt-3 flex flex-wrap items-center gap-3 text-[12px] font-semibold text-cinza-600">
        <span>Atendimentos por dia:</span>
        {[[0, 'nenhum'], [2, '1 a 3'], [5, '4 a 7'], [9, '8 ou mais']].map(([n, r]) => (
          <span key={r} className="flex items-center gap-1.5">
            <span className={`h-3.5 w-3.5 rounded border border-cinza-200 ${corDoDia(n)}`} /> {r}
          </span>
        ))}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {MESES.map((nome, m) => {
          const primeiro = new Date(ano, m, 1, 12)
          const dias = new Date(ano, m + 1, 0).getDate()
          const vazios = primeiro.getDay()
          let totalMes = 0
          for (let d = 1; d <= dias; d++) totalMes += (porDia.get(iso(new Date(ano, m, d, 12))) || []).filter((a) => ativo(a) && a.tipo !== 'bloqueio').length
          return (
            <div key={m} className="rounded-2xl border border-cinza-100 bg-white p-3">
              <button type="button" onClick={() => aoMes(m)} className="flex w-full items-baseline justify-between gap-2 text-left">
                <span className="font-extrabold text-petroleo-escuro">{nome}</span>
                <span className="text-[12px] font-bold text-cinza-600">{totalMes ? `${totalMes} agend.` : 'livre'}</span>
              </button>
              <div className="mt-2 grid grid-cols-7 gap-[3px] text-center text-[10px] font-bold text-cinza-400">
                {SEMANA.map((s) => <span key={s}>{s[0]}</span>)}
                {Array.from({ length: vazios }, (_, k) => <span key={`v${k}`} />)}
                {Array.from({ length: dias }, (_, k) => {
                  const d = new Date(ano, m, k + 1, 12)
                  const n = (porDia.get(iso(d)) || []).filter((a) => ativo(a) && a.tipo !== 'bloqueio').length
                  const eHoje = iso(d) === iso(hoje)
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => aoDia(d)}
                      title={`${ddmm(d)}: ${n} agendamento${n === 1 ? '' : 's'}`}
                      className={`flex aspect-square items-center justify-center rounded-md text-[11px] font-bold ${corDoDia(n)} ${eHoje ? 'ring-2 ring-destaque' : ''}`}
                    >
                      {k + 1}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}

function VisaoMes({ ref_, porDia, hoje, aoDia }) {
  const ano = ref_.getFullYear()
  const m = ref_.getMonth()
  const dias = new Date(ano, m + 1, 0).getDate()
  const vazios = new Date(ano, m, 1).getDay()
  const lista = []
  for (let d = 1; d <= dias; d++) lista.push(...(porDia.get(iso(new Date(ano, m, d, 12))) || []))
  return (
    <>
      <Resumo lista={lista} />
      <div className="mt-3 grid grid-cols-7 gap-1 sm:gap-1.5">
        {SEMANA.map((s) => (
          <div key={s} className="pb-1 text-center text-[11px] font-extrabold uppercase tracking-wide text-cinza-400">{s}</div>
        ))}
        {Array.from({ length: vazios }, (_, k) => <div key={`v${k}`} />)}
        {Array.from({ length: dias }, (_, k) => {
          const d = new Date(ano, m, k + 1, 12)
          const doDia = (porDia.get(iso(d)) || []).filter(ativo)
          const n = doDia.filter((a) => a.tipo !== 'bloqueio').length
          const eHoje = iso(d) === iso(hoje)
          const passado = iso(d) < iso(hoje)
          return (
            <button
              key={k}
              type="button"
              onClick={() => aoDia(d)}
              className={`flex min-h-[64px] flex-col rounded-xl border p-1.5 text-left transition hover:border-petroleo sm:min-h-[112px] sm:p-2 ${
                eHoje ? 'border-destaque bg-destaque-claro/40' : 'border-cinza-100 bg-white'
              } ${passado ? 'opacity-70' : ''}`}
            >
              <span className="flex items-center justify-between gap-1">
                <span className={`text-sm font-extrabold ${eHoje ? 'text-petroleo-escuro' : 'text-tinta'}`}>{k + 1}</span>
                {n > 0 && <span className="rounded-full bg-petroleo px-1.5 text-[10px] font-extrabold text-white">{n}</span>}
              </span>
              <span className="mt-1 hidden space-y-0.5 sm:block">
                {doDia.slice(0, 4).map((a) => (
                  <span key={a.id} className={`block truncate rounded-md border px-1 text-[11px] font-semibold ${TIPOS[a.tipo]?.cor}`}>
                    {a.hora} {primeiro(nomeDe(a))}
                  </span>
                ))}
                {doDia.length > 4 && <span className="block text-[11px] font-bold text-cinza-600">+{doDia.length - 4}</span>}
              </span>
              <span className="mt-auto flex flex-wrap gap-0.5 sm:hidden">
                {doDia.slice(0, 6).map((a) => <span key={a.id} className={`h-1.5 w-1.5 rounded-full ${STATUS[a.status]?.ponto}`} />)}
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}

function CartaoAgendamento({ a, aoAbrir, compacto = false }) {
  const tipo = TIPOS[a.tipo] || TIPOS.consulta
  return (
    <button
      type="button"
      onClick={() => aoAbrir(a)}
      className={`w-full rounded-xl border-l-4 text-left transition hover:brightness-95 ${tipo.cor} ${a.status === 'cancelado' ? 'opacity-55' : ''} ${compacto ? 'px-1.5 py-1' : 'px-3 py-2'}`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className={`min-w-0 truncate font-extrabold ${compacto ? 'text-[11px]' : 'text-[15px]'} ${a.status === 'cancelado' ? 'line-through' : ''}`}>
          {compacto ? `${a.hora.endsWith(':30') ? `${a.hora} ` : ''}${primeiro(nomeDe(a))}` : nomeDe(a)}
        </span>
        {!compacto && <ChipStatus status={a.status} />}
      </span>
      {!compacto && (
        <span className="mt-0.5 block text-[13px] font-semibold opacity-80">
          {a.hora} · {tipo.rotulo}
          {a.observacao ? ` · ${a.observacao}` : ''}
        </span>
      )}
    </button>
  )
}

function VisaoSemana({ ref_, porDia, hoje, aoNovo, aoAbrir, aoDia }) {
  const ini = inicioSemana(ref_)
  const dias = Array.from({ length: 7 }, (_, k) => somar(ini, k))
  const lista = dias.flatMap((d) => porDia.get(iso(d)) || [])
  return (
    <>
      <Resumo lista={lista} />
      <div className="mt-3 overflow-x-auto rounded-2xl border border-cinza-100 bg-white">
        <div className="grid min-w-[760px] grid-cols-[56px_repeat(7,minmax(0,1fr))]">
          <div className="sticky left-0 z-10 bg-white" />
          {dias.map((d) => {
            const eHoje = iso(d) === iso(hoje)
            return (
              <button key={iso(d)} type="button" onClick={() => aoDia(d)} className={`border-b border-l border-cinza-100 py-2 text-center ${eHoje ? 'bg-destaque-claro' : ''}`}>
                <div className="text-[11px] font-extrabold uppercase text-cinza-400">{SEMANA[d.getDay()]}</div>
                <div className="text-lg font-extrabold text-petroleo-escuro">{d.getDate()}</div>
              </button>
            )
          })}
          {HORAS.map((h) => (
            <Linha key={h}>
              <div className="sticky left-0 z-10 border-b border-cinza-100 bg-white pr-2 pt-1.5 text-right text-[12px] font-bold text-cinza-400">{h}</div>
              {dias.map((d) => {
                const doSlot = (porDia.get(iso(d)) || []).filter((a) => horaDoSlot(a.hora) === h)
                return (
                  <div key={iso(d) + h} className="group min-h-[48px] space-y-1 border-b border-l border-cinza-100 p-1">
                    {doSlot.map((a) => <CartaoAgendamento key={a.id} a={a} aoAbrir={aoAbrir} compacto />)}
                    <button
                      type="button"
                      onClick={() => aoNovo(d, h)}
                      className={`flex w-full items-center justify-center rounded-lg text-cinza-400 opacity-0 transition hover:bg-petroleo-claro hover:text-petroleo group-hover:opacity-100 focus:opacity-100 ${doSlot.length ? 'h-5' : 'h-9'}`}
                      aria-label={`Agendar ${ddmm(d)} às ${h}`}
                    >
                      <Icone nome="mais" tamanho={15} />
                    </button>
                  </div>
                )
              })}
            </Linha>
          ))}
        </div>
      </div>
    </>
  )
}
const Linha = ({ children }) => <>{children}</>

function VisaoDia({ dia, porDia, hoje, aoNovo, aoAbrir, aoDia }) {
  const doDia = porDia.get(iso(dia)) || []
  const ocupados = new Set(doDia.filter(ativo).map((a) => horaDoSlot(a.hora)))
  const livres = HORAS.filter((h) => !ocupados.has(h)).length
  const ini = inicioSemana(dia)
  const agora = new Date()
  const horaAgora = iso(dia) === iso(hoje) ? `${String(agora.getHours()).padStart(2, '0')}:00` : null
  return (
    <>
      {/* Faixa da semana para trocar de dia rápido */}
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: 7 }, (_, k) => somar(ini, k)).map((d) => {
          const sel = iso(d) === iso(dia)
          const n = (porDia.get(iso(d)) || []).filter((a) => ativo(a) && a.tipo !== 'bloqueio').length
          const eHoje = iso(d) === iso(hoje)
          return (
            <button
              key={iso(d)}
              type="button"
              onClick={() => aoDia(d)}
              className={`rounded-xl py-2 text-center transition ${sel ? 'bg-petroleo-escuro text-white' : eHoje ? 'bg-destaque-claro text-petroleo-escuro' : 'bg-white text-tinta'} border border-cinza-100`}
            >
              <div className={`text-[11px] font-extrabold uppercase ${sel ? 'text-white/70' : 'text-cinza-400'}`}>{SEMANA[d.getDay()]}</div>
              <div className="text-lg font-extrabold leading-tight">{d.getDate()}</div>
              <div className={`text-[11px] font-bold ${sel ? 'text-destaque' : 'text-petroleo'}`}>{n || '·'}</div>
            </button>
          )
        })}
      </div>

      <div className="mt-3">
        <Resumo lista={doDia} livres={livres} />
      </div>

      <ol className="mt-3 overflow-hidden rounded-2xl border border-cinza-100 bg-white">
        {HORAS.map((h) => {
          const doSlot = doDia.filter((a) => horaDoSlot(a.hora) === h)
          const eAgora = h === horaAgora
          return (
            <li key={h} className={`flex gap-3 border-b border-cinza-100 px-3 py-2 last:border-b-0 ${eAgora ? 'bg-destaque-claro/50' : ''}`}>
              <div className="w-14 shrink-0 pt-1.5">
                <div className={`text-[15px] font-extrabold ${doSlot.some(ativo) ? 'text-petroleo-escuro' : 'text-cinza-400'}`}>{h}</div>
                {eAgora && <div className="text-[10px] font-extrabold uppercase text-petroleo">agora</div>}
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                {doSlot.map((a) => <CartaoAgendamento key={a.id} a={a} aoAbrir={aoAbrir} />)}
                <button
                  type="button"
                  onClick={() => aoNovo(dia, h)}
                  className={`flex w-full items-center gap-2 rounded-xl border border-dashed text-left text-sm font-bold transition hover:border-petroleo hover:bg-petroleo-claro hover:text-petroleo ${
                    doSlot.length ? 'h-8 border-transparent px-2 text-cinza-400' : 'h-10 border-cinza-200 px-3 text-cinza-400'
                  }`}
                >
                  <Icone nome="mais" tamanho={16} /> {doSlot.length ? 'Mais um neste horário' : 'Livre · agendar'}
                </button>
              </div>
            </li>
          )
        })}
      </ol>
    </>
  )
}

// ---------------------------------------------------------------- formulário

function FormAgendamento({ inicial, pacientes, porDia, aoFechar, aoSalvar }) {
  const [a, setA] = useState(() => ({ ...inicial, nome: inicial.pacientes?.nome || inicial.nome || '', telefone: inicial.telefone || inicial.pacientes?.whatsapp || '' }))
  const [busca, setBusca] = useState(a.nome)
  const [abrirLista, setAbrirLista] = useState(false)
  const [repetir, setRepetir] = useState(0) // 0 = não, 7 = toda semana, 14 = a cada 15 dias
  const [vezes, setVezes] = useState(4)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [confirmarExcluir, setConfirmarExcluir] = useState(false)
  const existente = Boolean(inicial.id)
  const mudar = (campo, v) => setA((x) => ({ ...x, [campo]: v }))

  const sugestoes = useMemo(() => {
    const t = busca.trim().toLowerCase()
    if (!t || a.paciente_id) return []
    return pacientes.filter((p) => p.nome.toLowerCase().includes(t)).slice(0, 6)
  }, [busca, pacientes, a.paciente_id])

  const conflitos = useMemo(
    () => (porDia.get(a.data) || []).filter((x) => x.id !== a.id && ativo(x) && horaDoSlot(x.hora) === horaDoSlot(a.hora)),
    [porDia, a.data, a.hora, a.id]
  )

  function escolher(p) {
    setA((x) => ({ ...x, paciente_id: p.id, nome: p.nome, telefone: p.whatsapp || x.telefone }))
    setBusca(p.nome)
    setAbrirLista(false)
  }
  function soltarPaciente() {
    setA((x) => ({ ...x, paciente_id: null }))
  }

  async function salvar() {
    setErro('')
    if (a.tipo !== 'bloqueio' && !a.paciente_id && !busca.trim()) {
      setErro('Escolha um paciente ou escreva o nome.')
      return
    }
    setSalvando(true)
    try {
      const base = {
        data: a.data,
        hora: a.hora,
        paciente_id: a.paciente_id || null,
        nome: a.paciente_id ? null : busca.trim() || null,
        telefone: a.telefone?.trim() || null,
        tipo: a.tipo,
        status: a.status,
        observacao: a.observacao?.trim() || null
      }
      if (existente) await salvarAgendamento({ id: a.id, ...base })
      else if (repetir) {
        const lista = Array.from({ length: vezes }, (_, k) => ({ ...base, data: iso(somar(deIso(a.data), k * repetir)) }))
        await criarAgendamentos(lista)
      } else await salvarAgendamento(base)
      await aoSalvar()
    } catch (e) {
      setErro(e.message)
      setSalvando(false)
    }
  }

  async function excluir() {
    setSalvando(true)
    try {
      await excluirAgendamento(a.id)
      await aoSalvar()
    } catch (e) {
      setErro(e.message)
      setSalvando(false)
    }
  }

  const dataD = deIso(a.data)
  const tel = a.telefone?.replace(/\D/g, '')
  const msgConfirmar = `Oi, ${primeiro(a.nome || busca)}! Passando para confirmar seu horário com o Dr. Pablo: ${SEMANA_LONGA[dataD.getDay()]}, ${ddmm(dataD)}, às ${a.hora}. Posso confirmar?`
  const campo = 'h-11 w-full rounded-xl border border-cinza-200 bg-white px-3 text-[15px] focus:border-petroleo focus:outline-none'

  return (
    <Modal aberto aoFechar={aoFechar} titulo={existente ? 'Agendamento' : 'Novo agendamento'}>
      <div className="space-y-4">
        {/* Paciente */}
        {a.tipo !== 'bloqueio' && (
          <div className="relative">
            <label htmlFor="ag-paciente" className="text-sm font-bold text-tinta">Paciente</label>
            <div className="relative mt-1">
              <input
                id="ag-paciente"
                className={`${campo} ${a.paciente_id ? 'pr-24 font-bold text-petroleo-escuro' : ''}`}
                value={busca}
                autoComplete="off"
                placeholder="Digite o nome (cadastrado ou não)"
                onFocus={() => setAbrirLista(true)}
                onChange={(e) => {
                  setBusca(e.target.value)
                  if (a.paciente_id) soltarPaciente()
                  setAbrirLista(true)
                }}
              />
              {a.paciente_id && (
                <span className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-petroleo-claro px-2 py-0.5 text-[11px] font-extrabold text-petroleo">cadastrado</span>
              )}
            </div>
            {abrirLista && sugestoes.length > 0 && (
              <ul className="absolute inset-x-0 z-10 mt-1 overflow-hidden rounded-xl border border-cinza-100 bg-white shadow-lg">
                {sugestoes.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => escolher(p)} className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[15px] hover:bg-petroleo-claro">
                      <Icone nome="usuario" tamanho={16} className="text-petroleo" /> {p.nome}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!a.paciente_id && busca.trim() && sugestoes.length === 0 && (
              <p className="mt-1 text-xs text-cinza-600">Sem cadastro: fica salvo só com o nome. Dá para cadastrar depois.</p>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ag-data" className="text-sm font-bold text-tinta">Data</label>
            <input id="ag-data" type="date" className={`${campo} mt-1`} value={a.data} onChange={(e) => e.target.value && mudar('data', e.target.value)} />
          </div>
          <div>
            <label htmlFor="ag-hora" className="text-sm font-bold text-tinta">Horário</label>
            <select id="ag-hora" className={`${campo} mt-1`} value={a.hora} onChange={(e) => mudar('hora', e.target.value)}>
              {HORARIOS.map((h) => <option key={h} value={h}>{h}</option>)}
            </select>
          </div>
        </div>
        <p className="-mt-2 text-xs font-semibold text-cinza-600 first-letter:uppercase">{SEMANA_LONGA[dataD.getDay()]}, {dataD.getDate()} de {MESES[dataD.getMonth()].toLowerCase()} de {dataD.getFullYear()}</p>

        {conflitos.length > 0 && (
          <p className="rounded-xl bg-destaque-claro p-2.5 text-sm font-semibold text-petroleo-escuro">
            Já tem neste horário: {conflitos.map(nomeDe).join(', ')}. Dá para salvar mesmo assim.
          </p>
        )}

        <div>
          <span className="text-sm font-bold text-tinta">Tipo</span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {Object.entries(TIPOS).map(([id, t]) => (
              <button key={id} type="button" onClick={() => mudar('tipo', id)} className={`rounded-full border px-3 py-1.5 text-sm font-bold ${a.tipo === id ? t.cor + ' ring-2 ring-petroleo/40' : 'border-cinza-200 bg-white text-cinza-600'}`}>
                {t.rotulo}
              </button>
            ))}
          </div>
        </div>

        {a.tipo !== 'bloqueio' && (
          <div>
            <span className="text-sm font-bold text-tinta">Situação</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {Object.entries(STATUS).map(([id, s]) => (
                <button key={id} type="button" onClick={() => mudar('status', id)} className={`rounded-full px-3 py-1.5 text-sm font-bold ${a.status === id ? s.cor : 'bg-cinza-50 text-cinza-600 ring-1 ring-cinza-200'}`}>
                  {s.rotulo}
                </button>
              ))}
            </div>
          </div>
        )}

        {a.tipo !== 'bloqueio' && (
          <div>
            <label htmlFor="ag-tel" className="text-sm font-bold text-tinta">WhatsApp <span className="font-normal text-cinza-400">(opcional)</span></label>
            <input id="ag-tel" inputMode="tel" className={`${campo} mt-1`} value={a.telefone || ''} placeholder="(35) 9...." onChange={(e) => mudar('telefone', e.target.value)} />
          </div>
        )}

        <div>
          <label htmlFor="ag-obs" className="text-sm font-bold text-tinta">{a.tipo === 'bloqueio' ? 'Motivo' : 'Observação'} <span className="font-normal text-cinza-400">(opcional)</span></label>
          <input
            id="ag-obs"
            className={`${campo} mt-1`}
            value={a.observacao || ''}
            placeholder={a.tipo === 'bloqueio' ? 'Ex.: almoço, curso, folga' : 'Ex.: primeira vez, trazer exames'}
            onChange={(e) => mudar('observacao', e.target.value)}
          />
          {a.tipo === 'bloqueio' && (
            <input className={`${campo} mt-2`} value={busca} placeholder="Título no calendário (opcional)" onChange={(e) => setBusca(e.target.value)} />
          )}
        </div>

        {!existente && (
          <div className="rounded-2xl bg-cinza-50 p-3">
            <span className="text-sm font-bold text-tinta">Repetir</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {[[0, 'Não repetir'], [7, 'Toda semana'], [14, 'A cada 15 dias']].map(([v, r]) => (
                <button key={v} type="button" onClick={() => setRepetir(v)} className={`rounded-full px-3 py-1.5 text-sm font-bold ${repetir === v ? 'bg-petroleo text-white' : 'bg-white text-cinza-600 ring-1 ring-cinza-200'}`}>
                  {r}
                </button>
              ))}
            </div>
            {repetir > 0 && (
              <div className="mt-2 flex items-center gap-2 text-sm">
                <span>Quantas vezes:</span>
                <select value={vezes} onChange={(e) => setVezes(Number(e.target.value))} className="h-9 rounded-lg border border-cinza-200 bg-white px-2 font-bold">
                  {Array.from({ length: 23 }, (_, k) => k + 2).map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
                <span className="text-cinza-600">até {ddmm(somar(dataD, (vezes - 1) * repetir))}</span>
              </div>
            )}
          </div>
        )}

        {erro && <p className="text-sm font-medium text-alerta">{erro}</p>}

        <div className="grid gap-2">
          <Botao tamanho="lg" icone="check" onClick={salvar} carregando={salvando}>
            {existente ? 'Salvar alterações' : repetir ? `Agendar ${vezes} vezes` : 'Agendar'}
          </Botao>
          {tel && tel.length >= 10 && a.tipo !== 'bloqueio' && (
            <Botao variante="secundario" icone="whatsapp" href={linkWhatsapp(a.telefone, msgConfirmar)} target="_blank" rel="noopener noreferrer">
              Pedir confirmação no WhatsApp
            </Botao>
          )}
          {existente &&
            (confirmarExcluir ? (
              <div className="flex gap-2">
                <Botao variante="perigo" bloco onClick={excluir} carregando={salvando}>Excluir de vez</Botao>
                <Botao variante="secundario" bloco onClick={() => setConfirmarExcluir(false)}>Manter</Botao>
              </div>
            ) : (
              <Botao variante="fantasma" icone="lixo" onClick={() => setConfirmarExcluir(true)}>Excluir agendamento</Botao>
            ))}
        </div>
      </div>
    </Modal>
  )
}
