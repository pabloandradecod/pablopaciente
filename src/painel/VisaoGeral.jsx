import NovidadesCuidado from './NovidadesCuidado.jsx'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { dadosRetornos, lerRecadoSemana, listarSOS, registrarContato, salvarRecadoSemana } from '../lib/api.js'
import { recadoAutomatico, recadoDaSemana } from '../lib/recados.js'
import { CATEGORIAS, montarRetornos, mensagemRetorno } from '../lib/retornos.js'
import { formatarDia, situacaoProtocolo } from '../lib/protocolo.js'
import { primeiroNome } from '../lib/datas.js'
import { linkWhatsapp } from '../lib/whatsapp.js'
import { corDor } from '../components/GraficoEvolucao.jsx'
import Icone from '../components/ui/Icone.jsx'
import Carregando from '../components/ui/Carregando.jsx'

// Página inicial do painel (só do Dr. Pablo): o que pede atenção hoje, num lugar só.
const COR = {
  alerta: 'bg-alerta-claro text-alerta',
  destaque: 'bg-destaque-claro text-[#7A5A00]',
  petroleo: 'bg-petroleo-claro text-petroleo',
  cinza: 'bg-cinza-100 text-cinza-600'
}
const MOTIVO_CURTO = {
  piorou: 'Dor subiu',
  parou: 'Parou os exercícios',
  sumiu: 'Sem retorno',
  manutencao: 'Plano concluído',
  reavaliacao: 'Pediu reavaliação',
  protocolo_fim: 'Fim do protocolo',
  protocolo_parado: 'Protocolo parado',
  checkin: 'Saber como está'
}
// Prioridade de contato: critérios do consultório, revisados pelo Dr. Pablo.
export const PRIORIDADES = [
  { id: 'alta', rotulo: 'Alta', descricao: 'Pedido de retorno ou dor que subiu', ponto: '#D9483B' },
  { id: 'atencao', rotulo: 'Atenção', descricao: 'Dificuldade com os exercícios', ponto: '#E58A3A' },
  { id: 'acompanhar', rotulo: 'Acompanhar', descricao: 'Protocolo parado ou sem retorno', ponto: '#E9B10E' },
  { id: 'retorno', rotulo: 'Retorno', descricao: 'Reavaliação pedida ou próxima', ponto: '#2F7FD1' },
  { id: 'regular', rotulo: 'Regular', descricao: 'Saber como está depois da sessão', ponto: '#2E9E6B' }
]
const PRIORIDADE_DA_CATEGORIA = {
  piorou: 'alta',
  parou: 'atencao',
  protocolo_parado: 'acompanhar',
  sumiu: 'acompanhar',
  reavaliacao: 'retorno',
  protocolo_fim: 'retorno',
  manutencao: 'retorno',
  checkin: 'regular'
}
const ordemPrioridade = (id) => PRIORIDADES.findIndex((p) => p.id === id)
const DIA = 86400000
const cartao = 'rounded-[24px] border border-black/[0.04] bg-white shadow-[0_1px_0_rgba(0,0,0,0.03)]'

function saudacao() {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}
const iniciais = (nome = '') => nome.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
function quando(iso) {
  const d = new Date(iso)
  const hoje = new Date()
  const dias = Math.round((new Date(hoje.toDateString()) - new Date(d.toDateString())) / DIA)
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  if (dias === 0) return `Hoje, ${hora}`
  if (dias === 1) return 'Ontem'
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')
}

export default function VisaoGeral() {
  const [dados, setDados] = useState(null)
  const [sos, setSos] = useState([])
  const [erro, setErro] = useState('')
  const [feitos, setFeitos] = useState({})
  const [filtro, setFiltro] = useState(null)

  useEffect(() => {
    dadosRetornos().then(setDados).catch((e) => setErro(e.message))
    listarSOS().then(setSos).catch(() => setSos([]))
  }, [])

  const painel = useMemo(() => {
    if (!dados) return null
    const grupos = montarRetornos(dados)
    const sosNovos = sos.filter((p) => p.status === 'novo' && p.pacientes)
    const comSOS = new Set(sosNovos.map((p) => p.pacientes.id))
    const fila = [
      ...sosNovos.map((p) => ({
        chave: `sos-${p.id}`,
        paciente: p.pacientes,
        motivo: 'Pediu retorno',
        cor: 'alerta',
        detalhe: 'Pedido pelo link, triagem de sinais de alerta negativa.',
        quando: quando(p.criado_em),
        mensagem: `Olá, ${primeiroNome(p.pacientes.nome)}! Aqui é o Dr. Pablo. Recebi seu pedido de retorno. Tenho estes horários: `,
        prioridade: 'alta',
        sos: true
      })),
      ...grupos.flatMap((g) =>
        g.itens
          .filter((i) => !comSOS.has(i.paciente.id))
          .map((i) => ({
            chave: `${g.categoria}-${i.paciente.id}`,
            paciente: i.paciente,
            motivo: MOTIVO_CURTO[g.categoria] || CATEGORIAS[g.categoria]?.titulo,
            cor: CATEGORIAS[g.categoria]?.cor || 'cinza',
            detalhe: i.detalhe,
            dor: i.checkin?.dor,
            mensagem: mensagemRetorno(i),
            item: i,
            prioridade: PRIORIDADE_DA_CATEGORIA[g.categoria] || 'regular',
            categoria: g.categoria
          }))
      )
    ]

    const semana = Date.now() - 7 * DIA
    const checkins = dados.checkins.filter((c) => new Date(c.criado_em) >= semana)
    const nomes = Object.fromEntries(dados.pacientes.map((p) => [p.id, p]))
    const respostas = checkins
      .sort((a, b) => new Date(b.criado_em) - new Date(a.criado_em))
      .map((c) => ({ ...c, paciente: nomes[c.paciente_id] }))
      .filter((c) => c.paciente)

    const porPac = {}
    for (const d of dados.protocoloDias || []) (porPac[d.paciente_id] ||= []).push(d.dia)
    const terminando = dados.pacientes
      .filter((p) => p.protocolo_semanas && p.protocolo_inicio)
      .map((p) => ({ p, s: situacaoProtocolo({ semanas: p.protocolo_semanas, dias_semana: p.protocolo_dias_semana, inicio: p.protocolo_inicio, dias: porPac[p.id] || [] }) }))
      .filter(({ s }) => s && !s.terminou && s.fim - Date.now() <= 10 * DIA)
      .sort((a, b) => a.s.fim - b.s.fim)

    const exercitando = new Set([...(dados.protocoloDias || []), ...(dados.diasExercicio || [])].filter((d) => new Date(`${d.dia}T12:00:00`) >= semana).map((d) => d.paciente_id)).size
    const sessoesSemana = dados.sessoes.filter((s) => new Date(`${s.data}T12:00:00`) >= semana).length
    fila.sort((a, b) => ordemPrioridade(a.prioridade) - ordemPrioridade(b.prioridade))
    return { fila, sosNovos, respostas, terminando, sessoesSemana, exercitando }
  }, [dados, sos])

  async function contatar(f, abrir) {
    if (abrir) window.open(linkWhatsapp(f.paciente.whatsapp, f.mensagem), '_blank', 'noopener,noreferrer')
    if (f.sos) return // o pedido SOS muda de status na Fila SOS
    setFeitos((x) => ({ ...x, [f.chave]: true }))
    try {
      await registrarContato(f.paciente.id, f.categoria)
    } catch (e) {
      setErro(e.message)
    }
  }

  if (erro && !dados) return <p className="text-sm text-alerta">{erro}</p>
  if (!painel) return <Carregando />

  const pendentes = painel.fila.filter((f) => !feitos[f.chave])
  const fila = filtro ? pendentes.filter((f) => f.prioridade === filtro) : pendentes
  const hoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-petroleo/70">Consultório · Visão geral</p>
          <h1 className="mt-1 text-[32px] font-extrabold leading-tight tracking-tight text-petroleo-escuro">{saudacao()}, Pablo.</h1>
          <p className="mt-0.5 text-[15px] text-cinza-600 first-letter:uppercase">{hoje}</p>
        </div>
        <div className="flex gap-2">
          <Link to="/painel/assistente" className="flex h-11 items-center gap-2 rounded-2xl border border-cinza-200 bg-white px-4 text-sm font-bold text-petroleo-escuro">
            <Icone nome="conversa" tamanho={18} /> Assistente
          </Link>
          <Link to="/painel/pacientes/novo" className="flex h-11 items-center gap-2 rounded-2xl bg-destaque px-4 text-sm font-extrabold text-petroleo-escuro">
            <Icone nome="mais" tamanho={18} espessura={2.4} /> Novo paciente
          </Link>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador para="/painel/sos" titulo="Pedidos de retorno" valor={painel.sosNovos.length} sub={painel.sosNovos.length ? 'novos na Fila SOS' : 'nenhum novo'} icone="sirene" escuro={painel.sosNovos.length > 0} />
        <Indicador para="/painel/retornos" titulo="Para chamar" valor={pendentes.length} sub={`${pendentes.filter((f) => f.prioridade === "alta").length} com prioridade alta`} icone="telefone" />
        <Indicador para="/painel/retornos" titulo="Exercícios em casa" valor={painel.exercitando} sub={`${painel.exercitando === 1 ? 'paciente marcou' : 'pacientes marcaram'} em 7 dias`} icone="check" />
        <Indicador para="/painel/retornos" titulo="Protocolos acabando" valor={painel.terminando.length} sub="nos próximos 10 dias" icone="calendario" />
      </div>

      {erro && <p className="mt-3 text-sm text-alerta">{erro}</p>}

      <NovidadesCuidado />

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Quem chamar hoje */}
        <section className={`p-5 sm:p-6 ${cartao}`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[22px] font-extrabold tracking-tight text-petroleo-escuro">Quem chamar hoje</h2>
              <p className="text-sm text-cinza-600">Em ordem de prioridade. Confira o motivo antes de entrar em contato; a mensagem já vai pronta.</p>
            </div>
          </div>
          <div className="sem-barra -mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1">
            <button type="button" onClick={() => setFiltro(null)} className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold ${!filtro ? 'bg-petroleo-escuro text-white' : 'bg-cinza-100 text-cinza-600'}`}>
              Todos · {pendentes.length}
            </button>
            {PRIORIDADES.map((pr) => {
              const n = pendentes.filter((f) => f.prioridade === pr.id).length
              return (
                <button
                  key={pr.id}
                  type="button"
                  disabled={!n}
                  onClick={() => setFiltro(filtro === pr.id ? null : pr.id)}
                  title={pr.descricao}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold disabled:opacity-40 ${filtro === pr.id ? 'bg-petroleo-escuro text-white' : 'bg-cinza-100 text-tinta'}`}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: pr.ponto }} /> {pr.rotulo} · {n}
                </button>
              )
            })}
          </div>
          {fila.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-cinza-200 p-8 text-center">
              <Icone nome="check" tamanho={28} className="mx-auto text-ok" />
              <p className="mt-2 font-bold text-petroleo-escuro">Ninguém para chamar agora</p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-cinza-100">
              {fila.slice(0, filtro ? 30 : 8).map((f) => (
                <li key={f.chave} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3.5">
                  <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-petroleo-claro text-sm font-extrabold text-petroleo">
                    {iniciais(f.paciente.nome)}
                    <span
                      className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full ring-2 ring-white"
                      style={{ background: PRIORIDADES[ordemPrioridade(f.prioridade)]?.ponto }}
                      title={`Prioridade ${PRIORIDADES[ordemPrioridade(f.prioridade)]?.rotulo}`}
                    />
                  </span>
                  <div className="min-w-0 flex-1 basis-40">
                    <Link to={`/painel/pacientes/${f.paciente.id}`} className="block truncate font-bold text-tinta hover:text-petroleo">{f.paciente.nome}</Link>
                    <p className="line-clamp-1 text-xs text-cinza-600" title={f.detalhe}>{f.detalhe}</p>
                  </div>
                  <div className="flex w-full min-w-0 items-center gap-2 pl-8 sm:w-auto sm:gap-3 sm:pl-0">
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${COR[f.cor]}`}>{f.motivo}</span>
                  {f.dor != null && (
                    <span className="shrink-0 rounded-lg px-2 py-0.5 text-sm font-extrabold text-white" style={{ background: corDor(f.dor) }} title="Dor no check-in">{f.dor}</span>
                  )}
                  {f.quando && <span className="hidden w-20 shrink-0 text-xs text-cinza-600 sm:block">{f.quando}</span>}
                  <div className="ml-auto flex shrink-0 gap-1.5 sm:ml-0">
                    <button type="button" onClick={() => contatar(f, true)} className="flex h-9 items-center gap-1.5 rounded-xl bg-petroleo px-3 text-xs font-bold text-white" title="Abrir o WhatsApp com a mensagem pronta">
                      <Icone nome="whatsapp" tamanho={16} /> Chamar
                    </button>
                    {!f.sos && (
                      <button type="button" onClick={() => contatar(f, false)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-cinza-200 text-cinza-600" title="Já falei: sai da lista por 7 dias" aria-label="Já falei">
                        <Icone nome="check" tamanho={16} />
                      </button>
                    )}
                  </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-bold text-petroleo">
            <Link to="/painel/retornos" className="flex items-center gap-1">Abrir fila de retornos{pendentes.length > 8 ? ` (${pendentes.length})` : ''} <Icone nome="seta" tamanho={16} /></Link>
            {painel.sosNovos.length > 0 && <Link to="/painel/sos" className="flex items-center gap-1">Fila SOS <Icone nome="seta" tamanho={16} /></Link>}
          </div>
        </section>

        <div className="space-y-5">
          <RecadoSemana />

          {/* Respostas da semana */}
          {painel.respostas.length > 0 && <section className={`p-5 ${cartao}`}>
            <h2 className="text-lg font-extrabold tracking-tight text-petroleo-escuro">Respostas da semana</h2>
            <p className="text-xs text-cinza-600">Check-ins feitos pelos pacientes no link.</p>
              <ul className="mt-3 space-y-2">
                {painel.respostas.slice(0, 6).map((c, i) => (
                  <li key={i} className="flex items-center gap-3 rounded-2xl bg-papel p-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-white" style={{ background: corDor(c.dor) }}>{c.dor}</span>
                    <span className="min-w-0 flex-1">
                      <Link to={`/painel/pacientes/${c.paciente_id}`} className="block truncate text-sm font-bold text-tinta hover:text-petroleo">{c.paciente.nome}</Link>
                      <span className="block text-[11px] text-cinza-600">
                        {{ todos: 'Exercícios todos os dias', alguns: 'Exercícios alguns dias', nenhum: 'Não fez os exercícios' }[c.exercicios] || 'Respondeu no link'} · {quando(c.criado_em)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
          </section>}

          {/* Protocolos acabando */}
          {painel.terminando.length > 0 && (
            <section className={`p-5 ${cartao}`}>
              <h2 className="text-lg font-extrabold tracking-tight text-petroleo-escuro">Reavaliações à vista</h2>
              <p className="text-xs text-cinza-600">Protocolos de exercícios que terminam nos próximos 10 dias.</p>
              <ul className="mt-3 divide-y divide-cinza-100">
                {painel.terminando.map(({ p, s }) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <Link to={`/painel/pacientes/${p.id}`} className="min-w-0 truncate font-semibold hover:text-petroleo">{p.nome}</Link>
                    <span className="shrink-0 text-xs font-bold text-petroleo">{s.feitos}/{s.total} dias · até {formatarDia(s.fim)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="rounded-[24px] bg-gradient-to-br from-petroleo to-petroleo-escuro p-5 text-white">
            <div className="text-xs font-extrabold uppercase tracking-[0.18em] text-white/70">Últimos 7 dias</div>
            <div className="mt-1 text-3xl font-extrabold">{painel.sessoesSemana}</div>
            <div className="text-sm text-white/75">{painel.sessoesSemana === 1 ? 'consulta registrada' : 'consultas registradas'}</div>
          </section>
        </div>
      </div>
    </div>
  )
}

// Recado que aparece no início do link de todos os pacientes nesta semana.
function RecadoSemana() {
  const [manual, setManual] = useState(null)
  const [editando, setEditando] = useState(false)
  const [texto, setTexto] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  useEffect(() => {
    lerRecadoSemana().then(setManual).catch(() => {})
  }, [])
  const atual = recadoDaSemana(manual)
  const ehManual = atual !== recadoAutomatico()

  async function salvar(valor) {
    setSalvando(true)
    setErro('')
    try {
      await salvarRecadoSemana(valor)
      setManual(valor ? { texto: valor.trim(), atualizado_em: new Date().toISOString() } : null)
      setEditando(false)
    } catch (e) {
      setErro(e.message)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className={`p-5 ${cartao}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-petroleo-escuro">Recado da semana</h2>
          <p className="text-xs text-cinza-600">{ehManual ? 'Escrito por você. Volta ao automático na segunda.' : 'Automático: troca sozinho toda segunda.'}</p>
        </div>
        {!editando && (
          <button type="button" onClick={() => { setTexto(ehManual ? atual : ''); setEditando(true) }} className="shrink-0 text-sm font-bold text-petroleo">
            Escrever
          </button>
        )}
      </div>
      {editando ? (
        <>
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value.slice(0, 220))}
            rows={3}
            placeholder={recadoAutomatico()}
            className="mt-3 w-full rounded-xl border border-cinza-200 p-3 text-[15px] focus:border-petroleo focus:outline-none"
          />
          <div className="mt-1 text-right text-[11px] text-cinza-400">{texto.length}/220</div>
          {erro && <p className="mt-1 text-sm text-alerta">{erro}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" disabled={salvando || !texto.trim()} onClick={() => salvar(texto)} className="h-10 rounded-xl bg-petroleo px-4 text-sm font-bold text-white disabled:opacity-40">
              Publicar para todos
            </button>
            {ehManual && (
              <button type="button" disabled={salvando} onClick={() => salvar(null)} className="h-10 rounded-xl px-3 text-sm font-bold text-petroleo">
                Voltar ao automático
              </button>
            )}
            <button type="button" onClick={() => setEditando(false)} className="h-10 rounded-xl px-3 text-sm font-bold text-cinza-600">Cancelar</button>
          </div>
        </>
      ) : (
        <p className="mt-3 rounded-xl bg-papel p-3 text-[15px] font-semibold leading-snug text-petroleo-escuro">“{atual}”</p>
      )}
    </section>
  )
}

function Indicador({ para, titulo, valor, sub, icone, escuro }) {
  return (
    <Link
      to={para}
      className={`flex flex-col rounded-[24px] p-5 transition hover:-translate-y-0.5 ${
        escuro ? 'bg-gradient-to-br from-petroleo to-petroleo-escuro text-white shadow-[0_14px_30px_-18px_rgba(10,56,58,0.9)]' : `${cartao} text-petroleo-escuro`
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-bold leading-tight">{titulo}</span>
        <Icone nome={icone} tamanho={20} className={escuro ? 'text-destaque' : 'text-petroleo'} />
      </div>
      <span className="mt-3 text-[38px] font-extrabold leading-none tracking-tight">{valor}</span>
      <span className={`mt-1.5 text-xs font-semibold ${escuro ? 'text-white/70' : 'text-cinza-600'}`}>{sub}</span>
    </Link>
  )
}
