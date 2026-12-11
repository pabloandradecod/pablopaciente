// Refaz de uma vez as análises posturais já salvas com a versão nova (leitura de cada foto,
// raciocínio clínico e ligação de cada exercício aos achados). Pula as que já estão na versão nova,
// então dá para parar e continuar depois.
import { useEffect, useRef, useState } from 'react'
import { listarAnalisesPosturais, listarCampos, ultimaAvaliacao } from '../lib/api.js'
import { custoRefazer, refazerAnalise } from '../lib/analisePostural.js'
import Card, { TituloSecao } from '../components/ui/Card.jsx'
import Botao from '../components/ui/Botao.jsx'

const SIMULTANEAS = 2
const real = (v) => `US$ ${v.toFixed(2).replace('.', ',')}`
const nova = (r) => Number(r.resposta?.postura?.versao) >= 2

export default function RefazerTodas() {
  const [lista, setLista] = useState(null)
  const [rodando, setRodando] = useState(false)
  const [andamento, setAndamento] = useState({}) // id -> texto da etapa
  const [feitas, setFeitas] = useState(0)
  const [total, setTotal] = useState(0)
  const [parando, setParando] = useState(false)
  const [falhas, setFalhas] = useState([])
  const [custo, setCusto] = useState(0)
  const [msg, setMsg] = useState('')
  const parar = useRef(false)

  const carregar = () => listarAnalisesPosturais().then(setLista).catch((e) => setMsg(e.message))
  useEffect(() => {
    carregar()
  }, [])

  if (!lista) return null
  const pendentes = lista.filter((r) => !nova(r))
  const fotos = pendentes.reduce((n, r) => n + r.fotos.length, 0)
  const estimativa = pendentes.reduce((n, r) => n + custoRefazer(r.fotos.length), 0)

  async function comecar() {
    if (!confirm(`Refazer ${pendentes.length} análises posturais (${fotos} fotos) com a versão nova? Os exercícios prescritos continuam os mesmos e ganham o "para que serve". Custo aproximado: ${real(estimativa)}. Leva alguns minutos por paciente: deixe esta tela aberta.`)) return
    parar.current = false
    setParando(false)
    setTotal(pendentes.length)
    setRodando(true)
    setFeitas(0)
    setFalhas([])
    setCusto(0)
    setMsg('')
    let trava = null
    try {
      trava = await navigator.wakeLock?.request('screen')
    } catch {
      /* sem trava de tela */
    }
    const campos = await listarCampos().catch(() => [])
    const fila = [...pendentes]
    const trabalhador = async () => {
      while (fila.length && !parar.current) {
        const r = fila.shift()
        const nome = r.pacientes?.nome?.trim().split(/\s+/)[0] || 'Paciente'
        const etapa = (t) => setAndamento((a) => ({ ...a, [r.id]: `${nome}: ${t}` }))
        try {
          etapa('preparando...')
          const av = await ultimaAvaliacao(r.paciente_id).catch(() => null)
          const novo = await refazerAnalise({
            relatorio: r, paciente: r.pacientes, campos, respostas: av?.respostas || {}, aoProgresso: etapa
          })
          setCusto((c) => c + novo.custo)
          setFeitas((n) => n + 1)
        } catch (e) {
          setFalhas((f) => [...f, `${r.pacientes?.nome || 'Paciente'}: ${e.message}`])
        }
        setAndamento((a) => {
          const { [r.id]: _, ...resto } = a
          return resto
        })
      }
    }
    await Promise.all(Array.from({ length: Math.min(SIMULTANEAS, fila.length) }, trabalhador))
    trava?.release?.().catch?.(() => {})
    setRodando(false)
    setMsg(parar.current ? 'Parado. Clique de novo para continuar de onde parou.' : 'Pronto: as análises foram refeitas.')
    carregar()
  }

  return (
    <Card>
      <TituloSecao sub="Leitura de cada foto, raciocínio clínico (cadeias, mecanismo provável, teste e prioridade) e cada exercício ligado aos achados, com o “para que serve”.">
        Análises posturais na versão nova
      </TituloSecao>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          ['Análises', lista.length],
          ['Já na nova', lista.length - pendentes.length],
          ['A refazer', pendentes.length]
        ].map(([r, v]) => (
          <div key={r} className="rounded-2xl bg-cinza-50 p-2.5">
            <div className="text-xl font-extrabold text-petroleo-escuro">{v}</div>
            <div className="text-[11px] font-semibold text-cinza-600">{r}</div>
          </div>
        ))}
      </div>

      {rodando ? (
        <div className="mt-3 space-y-2">
          <p className="text-sm font-semibold text-petroleo">
            {feitas} de {total} prontas{custo > 0 && ` · custo até agora: ${real(custo)}`}
          </p>
          {Object.entries(andamento).map(([id, t]) => (
            <p key={id} className="flex items-center gap-2 text-sm text-cinza-600">
              <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-petroleo border-t-transparent" />
              {t}
            </p>
          ))}
          <p className="text-xs text-cinza-600">Deixe esta tela aberta (de preferência no computador). Cada paciente leva de 3 a 6 minutos.</p>
          <Botao variante="secundario" disabled={parando} onClick={() => { parar.current = true; setParando(true) }}>
            {parando ? 'Parando depois das que estão rodando...' : 'Parar depois das que estão rodando'}
          </Botao>
        </div>
      ) : pendentes.length > 0 ? (
        <Botao className="mt-3" icone="estrela" onClick={comecar}>
          Refazer {pendentes.length} {pendentes.length === 1 ? 'análise' : 'análises'} (cerca de {real(estimativa)})
        </Botao>
      ) : (
        <p className="mt-3 text-sm font-medium text-ok">Todas as análises já estão na versão nova.</p>
      )}

      {msg && <p className="mt-2 text-sm font-medium text-ok">{msg}{custo > 0 && !rodando && ` Custo: ${real(custo)}.`}</p>}
      {falhas.length > 0 && (
        <div className="mt-2 rounded-2xl bg-alerta-claro p-3 text-sm text-alerta">
          <p className="font-bold">Não deu certo em {falhas.length} (clique de novo para tentar só essas):</p>
          <ul className="mt-1 list-disc pl-5">
            {falhas.map((f, i) => <li key={i}>{f}</li>)}
          </ul>
        </div>
      )}
    </Card>
  )
}
