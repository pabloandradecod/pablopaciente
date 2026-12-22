import { useEffect, useMemo, useState } from 'react'
import {
  assistenteDisponivel,
  chamarAssistenteProfundo,
  definirRelatorioVisivel,
  lerCuidado,
  lerProtocolo,
  listarCampos,
  listarCheckins,
  listarPrescricao,
  listarRegistrosAcademia,
  listarRelatorios,
  listarSessoes,
  salvarRelatorio,
  ultimaAvaliacao
} from '../lib/api.js'
import { ESQUEMA_PARECER, montarMensagemParecer, montarSistemaParecer, normalizarParecer, parecerEmTexto } from '../lib/parecer.js'
import { formatarDataHora } from '../lib/datas.js'
import { CartaPaciente, useImprimirParecer } from '../components/Parecer.jsx'
import Card from '../components/ui/Card.jsx'
import Botao from '../components/ui/Botao.jsx'
import Icone from '../components/ui/Icone.jsx'
import Carregando from '../components/ui/Carregando.jsx'
import { useDitado } from './useDitado.js'

function idade(nasc) {
  if (!nasc) return null
  const n = new Date(nasc + 'T12:00:00')
  const h = new Date()
  let a = h.getFullYear() - n.getFullYear()
  if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) a--
  return a
}
const chaveRascunho = (id) => `pp_parecer_rascunho_${id}`
const ETAPAS = ['Lendo a avaliação e as suas observações', 'Cruzando sessões, postura e exercícios', 'Olhando a adesão e os check-ins', 'Escrevendo a carta do paciente', 'Escrevendo a carta ao médico']

// Parecer do Dr. Pablo: observações da avaliação + tudo do paciente, cruzados pela IA,
// viram uma carta ao paciente e uma carta ao médico, na voz do Pablo.
export default function AbaParecer({ paciente }) {
  const [dados, setDados] = useState(null)
  const [obs, setObs] = useState(() => {
    try {
      return localStorage.getItem(chaveRascunho(paciente.id)) || ''
    } catch {
      return ''
    }
  })
  const [api, setApi] = useState(null)
  const [gerando, setGerando] = useState(false)
  const [etapa, setEtapa] = useState(0)
  const [erro, setErro] = useState('')
  const [novo, setNovo] = useState(null) // { parecer, custo }
  const [editando, setEditando] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [lista, setLista] = useState([])
  const [portalImpressao, imprimir] = useImprimirParecer()
  const ditado = useDitado((t) => setObs((o) => (o ? `${o.trimEnd()} ${t}` : t)))

  const carregarLista = () => listarRelatorios(paciente.id).then((rs) => setLista(rs.filter((r) => r.resposta?.parecer))).catch(() => {})

  useEffect(() => {
    assistenteDisponivel().then(setApi)
    carregarLista()
    Promise.all([
      listarCampos({ incluirInativos: true }),
      ultimaAvaliacao(paciente.id),
      listarSessoes(paciente.id),
      listarRelatorios(paciente.id),
      listarPrescricao(paciente.id),
      lerProtocolo(paciente.id).catch(() => null),
      listarCheckins(paciente.id).catch(() => []),
      listarRegistrosAcademia(paciente.id).catch(() => []),
      lerCuidado(paciente.id).catch(() => ({ checkups: [], diario: [] }))
    ])
      .then(([campos, avaliacao, sessoes, relatorios, prescricao, protocolo, checkins, academia, cuidado]) => {
        const posturais = relatorios.filter((r) => r.resposta?.postura).map((r) => ({ data: r.criado_em, postura: r.resposta.postura }))
        setDados({ campos, avaliacao, sessoes, postura: posturais[0] || null, posturaAnterior: posturais[1] || null, prescricao, protocolo, checkins, academia, checkups: cuidado.checkups, diario: cuidado.diario })
      })
      .catch((e) => setErro(e.message))
  }, [paciente.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    try {
      localStorage.setItem(chaveRascunho(paciente.id), obs)
    } catch { /* sem armazenamento */ }
  }, [obs, paciente.id])

  useEffect(() => {
    if (!gerando) return
    setEtapa(0)
    const t = setInterval(() => setEtapa((e) => Math.min(e + 1, ETAPAS.length - 1)), 9000)
    return () => clearInterval(t)
  }, [gerando])

  const fontes = useMemo(() => {
    if (!dados) return []
    const nAv = Object.keys(dados.avaliacao?.respostas || {}).length
    return [
      ['Ficha de avaliação', nAv ? `${nAv} respostas` : null],
      ['Sessões', dados.sessoes.length ? `${dados.sessoes.length}` : null],
      ['Análise postural', dados.postura ? (dados.posturaAnterior ? 'atual e anterior' : 'sim') : null],
      ['Exercícios de casa', dados.prescricao.length ? `${dados.prescricao.length}` : null],
      ['Protocolo', dados.protocolo?.protocolo_semanas ? `${dados.protocolo.dias.length} dias feitos` : null],
      ['Check-ups', dados.checkups.length ? `${dados.checkups.length}` : null],
      ['Check-ins', dados.checkins.length ? `${dados.checkins.length}` : null],
      ['Academia', dados.academia.length ? `${dados.academia.length} registros` : null]
    ]
  }, [dados])

  async function gerar() {
    setErro('')
    setGerando(true)
    setNovo(null)
    try {
      const r = await chamarAssistenteProfundo({
        sistema: montarSistemaParecer(),
        mensagem: montarMensagemParecer({ paciente, observacoes: obs, ...dados }),
        esquema: ESQUEMA_PARECER
      })
      const parecer = normalizarParecer(r.dados)
      if (!parecer?.carta_paciente?.length) throw new Error('A resposta veio vazia. Tente de novo.')
      setNovo({ parecer, custo: r.custo_usd })
      setEditando(false)
    } catch (e) {
      setErro(e.message)
    } finally {
      setGerando(false)
    }
  }

  async function salvar(mostrar) {
    setSalvando(true)
    setErro('')
    try {
      await salvarRelatorio({
        paciente_id: paciente.id,
        relatorio: parecerEmTexto(novo.parecer),
        resposta: { parecer: novo.parecer, observacoes: obs },
        origem: 'parecer',
        fotos: [],
        visivel_paciente: mostrar
      })
      setNovo(null)
      try {
        localStorage.removeItem(chaveRascunho(paciente.id))
      } catch { /* sem armazenamento */ }
      await carregarLista()
    } catch (e) {
      setErro(e.message)
    } finally {
      setSalvando(false)
    }
  }

  const imprimirCarta = (parecer, data, comPaciente = false) =>
    imprimir({ parecer, data, comPaciente, paciente: { nome: paciente.nome, idade: idade(paciente.data_nascimento) } })

  if (!dados && !erro) return <Carregando />

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-petroleo-escuro">
          <Icone nome="estrela" tamanho={20} /> Parecer do Dr. Pablo
        </h2>
        <p className="mt-1 text-sm text-cinza-600">
          Escreva ou dite o que você observou na avaliação. A IA cruza com a ficha, as sessões, a postura, os exercícios, a adesão e os check-ins e escreve
          duas cartas na sua voz: uma para o paciente e outra para o médico. Você revisa antes de publicar.
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {fontes.map(([rotulo, valor]) => (
            <span key={rotulo} className={`rounded-full px-2.5 py-1 text-xs font-bold ${valor ? 'bg-petroleo-claro text-petroleo-escuro' : 'bg-cinza-100 text-cinza-400 line-through'}`}>
              {rotulo}
              {valor ? ` · ${valor}` : ''}
            </span>
          ))}
        </div>

        <label htmlFor="obs-parecer" className="mt-4 block text-sm font-bold text-tinta">
          Suas observações da avaliação
        </label>
        <div className="relative mt-1.5">
          <textarea
            id="obs-parecer"
            rows={8}
            value={obs}
            onChange={(e) => setObs(e.target.value)}
            placeholder="Ex.: dor lombar à direita que piora sentada; Slump negativo; flexão limitada e dolorosa no fim do arco; teste de Thomas encurtado à direita; glúteo médio fraco à direita; melhora clara com mobilização em L4-L5; tem medo de abaixar para pegar o filho..."
            className="w-full rounded-2xl border border-cinza-200 p-3.5 pb-12 text-[15px] leading-relaxed focus:border-petroleo focus:outline-none"
          />
          {ditado.suportado && (
            <button
              type="button"
              onClick={ditado.ouvindo ? ditado.parar : ditado.iniciar}
              className={`absolute bottom-3 right-3 flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-extrabold ${ditado.ouvindo ? 'bg-alerta text-white' : 'bg-petroleo-claro text-petroleo'}`}
            >
              <Icone nome={ditado.ouvindo ? 'parar' : 'microfone'} tamanho={16} /> {ditado.ouvindo ? 'Parar' : 'Ditar'}
            </button>
          )}
        </div>
        {ditado.parcial && <p className="mt-1 text-xs italic text-cinza-400">{ditado.parcial}</p>}
        <p className="mt-1.5 text-xs text-cinza-600">Quanto mais concreto (testes, o que suas mãos sentiram, o que a pessoa contou), mais único fica o parecer. Vai para a IA só o primeiro nome e a idade.</p>

        {api === false && <p className="mt-3 text-sm text-alerta">A IA não está configurada no servidor.</p>}
        {erro && <p className="mt-3 text-sm font-medium text-alerta">{erro}</p>}
        <div className="mt-4">
          <Botao tamanho="lg" bloco icone="estrela" onClick={gerar} carregando={gerando} disabled={!obs.trim() || api === false || gerando}>
            {novo ? 'Gerar de novo' : 'Gerar parecer'}
          </Botao>
          {gerando && (
            <div className="mt-3 rounded-2xl bg-petroleo-claro p-3 text-sm font-semibold text-petroleo-escuro">
              {ETAPAS[etapa]}... <span className="font-normal text-cinza-600">(leva de 1 a 3 minutos)</span>
            </div>
          )}
        </div>
      </Card>

      {novo && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-extrabold text-petroleo-escuro">Prévia: como o paciente vai ver</h3>
            <button type="button" onClick={() => setEditando((e) => !e)} className="text-sm font-bold text-petroleo">
              {editando ? 'Ver prévia' : 'Editar texto'}
            </button>
          </div>
          {novo.custo != null && <p className="text-xs text-cinza-400">Custo: cerca de US$ {Number(novo.custo).toFixed(3).replace('.', ',')}</p>}
          <div className="mt-3">
            {editando ? (
              <EditorParecer parecer={novo.parecer} aoMudar={(parecer) => setNovo((n) => ({ ...n, parecer }))} />
            ) : (
              <div className="rounded-[30px] bg-papel p-2 sm:p-4">
                <CartaPaciente parecer={novo.parecer} aberta />
              </div>
            )}
          </div>

          {!editando && <CartaMedicoTela parecer={novo.parecer} />}

          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            <Botao icone="check" onClick={() => salvar(true)} carregando={salvando}>Publicar no link</Botao>
            <Botao variante="secundario" onClick={() => salvar(false)} carregando={salvando}>Salvar sem publicar</Botao>
            <Botao variante="secundario" icone="documento" onClick={() => imprimirCarta(novo.parecer, null, true)}>Imprimir as duas cartas</Botao>
          </div>
        </Card>
      )}

      {lista.length > 0 && (
        <Card>
          <h3 className="font-extrabold text-petroleo-escuro">Pareceres salvos</h3>
          <div className="mt-3 space-y-2">
            {lista.map((r) => (
              <ParecerSalvo
                key={r.id}
                r={r}
                aoImprimir={(comPaciente) => imprimirCarta(r.resposta.parecer, r.criado_em, comPaciente)}
                aoMudar={carregarLista}
              />
            ))}
          </div>
        </Card>
      )}
      {portalImpressao}
    </div>
  )
}

export function CartaMedicoTela({ parecer }) {
  const f = parecer.ficha_medico || {}
  return (
    <details className="mt-4 rounded-2xl border border-cinza-100 p-4">
      <summary className="cursor-pointer text-sm font-extrabold text-petroleo-escuro">Carta ao médico</summary>
      <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-tinta">
        {parecer.carta_medico.map((p, i) => <p key={i}>{p}</p>)}
      </div>
      <div className="mt-4 grid gap-3 rounded-xl bg-cinza-50 p-3 text-sm sm:grid-cols-2">
        {[
          ['Queixa', f.queixa],
          ['Hipótese', f.hipotese],
          ['Exame físico', f.exame_fisico?.join('; ')],
          ['Postura (fotos)', f.avaliacao_postural?.join('; ')],
          ['Conduta', f.conduta?.join('; ')],
          ['Evolução', f.evolucao],
          ['Sinais de alerta', f.sinais_alerta],
          ['Sugestão ao colega', f.sugestao_ao_colega]
        ]
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k}>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-petroleo">{k}</div>
              <div className="text-cinza-600">{v}</div>
            </div>
          ))}
      </div>
    </details>
  )
}

// Prévia do parecer com a opção de editar o texto (usada na aba Parecer e no Gerar da avaliação).
export function PreviaParecer({ parecer, aoMudar }) {
  const [editando, setEditando] = useState(false)
  return (
    <div>
      <div className="flex justify-end">
        <button type="button" onClick={() => setEditando((e) => !e)} className="text-sm font-bold text-petroleo">
          {editando ? 'Ver prévia' : 'Editar texto'}
        </button>
      </div>
      <div className="mt-2">
        {editando ? (
          <EditorParecer parecer={parecer} aoMudar={aoMudar} />
        ) : (
          <div className="rounded-[30px] bg-papel p-2 sm:p-4">
            <CartaPaciente parecer={parecer} aberta />
          </div>
        )}
      </div>
      {!editando && <CartaMedicoTela parecer={parecer} />}
    </div>
  )
}

// Edição simples: um campo por carta, parágrafos separados por linha em branco.
export function EditorParecer({ parecer, aoMudar }) {
  const campo = 'w-full rounded-xl border border-cinza-200 p-3 text-[15px] leading-relaxed focus:border-petroleo focus:outline-none'
  const paragrafos = (t) => t.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)
  return (
    <div className="space-y-3">
      <label className="block text-sm font-bold">Título</label>
      <input className={campo} value={parecer.titulo_paciente} onChange={(e) => aoMudar({ ...parecer, titulo_paciente: e.target.value })} />
      <label className="block text-sm font-bold">Frase em destaque</label>
      <textarea className={campo} rows={2} value={parecer.frase_destaque} onChange={(e) => aoMudar({ ...parecer, frase_destaque: e.target.value })} />
      <label className="block text-sm font-bold">Carta ao paciente <span className="font-normal text-cinza-400">(linha em branco separa parágrafos)</span></label>
      <textarea
        className={campo}
        rows={14}
        defaultValue={parecer.carta_paciente.join('\n\n')}
        onBlur={(e) => aoMudar({ ...parecer, carta_paciente: paragrafos(e.target.value) })}
      />
      <label className="block text-sm font-bold">Carta ao médico</label>
      <textarea
        className={campo}
        rows={10}
        defaultValue={parecer.carta_medico.join('\n\n')}
        onBlur={(e) => aoMudar({ ...parecer, carta_medico: paragrafos(e.target.value) })}
      />
    </div>
  )
}

function ParecerSalvo({ r, aoImprimir, aoMudar }) {
  const [visivel, setVisivel] = useState(r.visivel_paciente)
  const [ocupado, setOcupado] = useState(false)
  async function alternar() {
    setOcupado(true)
    try {
      await definirRelatorioVisivel(r.id, !visivel)
      setVisivel(!visivel)
      aoMudar?.()
    } finally {
      setOcupado(false)
    }
  }
  return (
    <details className="rounded-2xl border border-cinza-100 p-3">
      <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm font-semibold">
        {formatarDataHora(r.criado_em)}
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${visivel ? 'bg-ok/15 text-ok' : 'bg-cinza-100 text-cinza-600'}`}>
          {visivel ? 'No link do paciente' : 'Só você vê'}
        </span>
      </summary>
      <div className="mt-3 flex flex-wrap gap-2">
        <Botao tamanho="sm" variante="secundario" onClick={alternar} carregando={ocupado}>
          {visivel ? 'Tirar do link' : 'Publicar no link'}
        </Botao>
        <Botao tamanho="sm" variante="secundario" icone="documento" onClick={() => aoImprimir(false)}>Carta ao médico (PDF)</Botao>
        <Botao tamanho="sm" variante="secundario" icone="documento" onClick={() => aoImprimir(true)}>As duas cartas</Botao>
      </div>
      <div className="mt-3 rounded-[30px] bg-papel p-2">
        <CartaPaciente parecer={r.resposta.parecer} data={r.criado_em} aberta />
      </div>
      <CartaMedicoTela parecer={r.resposta.parecer} />
    </details>
  )
}
