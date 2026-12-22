import { useEffect, useState } from 'react'
import { enviarMensagem, excluirMensagem, lerCuidado, liberarTestes, urlAudioPainel } from '../lib/api.js'
import { diasEmTexto, horaBonita } from '../lib/lembrete.js'
import { mapaEmTexto } from '../lib/corpo.js'
import { linkWhatsapp } from '../lib/whatsapp.js'
import Card, { TituloSecao } from '../components/ui/Card.jsx'
import Botao from '../components/ui/Botao.jsx'
import Carregando from '../components/ui/Carregando.jsx'
import Icone from '../components/ui/Icone.jsx'
import { TocarAudio } from '../paciente/v2/VozDoPablo.jsx'
import { ResultadoCheckup } from '../paciente/v2/Checkup.jsx'
import GraficoDiario from '../paciente/v2/GraficoDiario.jsx'
import GravadorVoz from './GravadorVoz.jsx'

const quando = (d) => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const media = (l) => (l.length ? (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1).replace('.', ',') : '–')
const paraTela = (c) => ({ ...c, data: c.criado_em })

export default function AbaCuidado({ paciente }) {
  const [d, setD] = useState(null)
  const [erro, setErro] = useState('')
  const [texto, setTexto] = useState('')
  const [audio, setAudio] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [enviada, setEnviada] = useState(false)
  const [camera, setCamera] = useState(!!paciente.testes_camera)
  const [sel, setSel] = useState(0)
  const [apagar, setApagar] = useState(null)
  const nome = paciente.nome.trim().split(/\s+/)[0].toLowerCase().replace(/^\p{L}/u, (x) => x.toUpperCase())
  const recarregar = () => lerCuidado(paciente.id).then(setD).catch((e) => setErro(e.message))
  useEffect(() => { recarregar() }, [paciente.id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function enviar() {
    setEnviando(true)
    setErro('')
    try {
      await enviarMensagem(paciente.id, { texto, blob: audio?.blob, duracao: audio?.duracao })
      setTexto('')
      setAudio(null)
      setEnviada(true)
      await recarregar()
    } catch (e) {
      setErro(`Não enviou: ${e.message}`)
    }
    setEnviando(false)
  }
  async function mudarCamera() {
    const novo = !camera
    setCamera(novo)
    try {
      await liberarTestes(paciente.id, novo)
      paciente.testes_camera = novo
    } catch (e) {
      setCamera(!novo)
      setErro(e.message)
    }
  }
  if (!d) return erro ? <p className="text-sm text-alerta">{erro}</p> : <Carregando />
  const c30 = d.diario.filter((x) => new Date(`${x.dia}T12:00:00`) > Date.now() - 30 * 86400000)
  const dores = c30.filter((x) => x.dor != null)
  const atual = d.checkups[sel]
  const anterior = d.checkups[sel + 1]

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <div className="space-y-5">
        <Card>
          <TituloSecao sub={`Aparece no topo do link de ${nome}, só para ${nome}.`}>Mandar uma mensagem</TituloSecao>
          <GravadorVoz audio={audio} aoMudar={(a) => { setAudio(a); setEnviada(false) }} />
          <textarea value={texto} onChange={(e) => { setTexto(e.target.value); setEnviada(false) }} maxLength={1000} rows={3} aria-label="Mensagem escrita" placeholder="Ou escreva. Pode mandar os dois juntos." className="mt-3 w-full rounded-xl border border-cinza-200 p-3 text-base" />
          <Botao bloco className="mt-2" carregando={enviando} disabled={!audio && !texto.trim()} onClick={enviar}>Enviar para o link</Botao>
          {enviada && (
            <div className="mt-3 rounded-2xl bg-petroleo-claro p-3 text-sm text-petroleo-escuro" role="status">
              <strong>Enviada.</strong> O link não manda aviso sozinho. Se quiser, avise pelo WhatsApp:
              <a href={linkWhatsapp(paciente.whatsapp, `Oi, ${nome}! Aqui é o Pablo. Deixei uma mensagem para você no seu link de acompanhamento. Quando puder, dá uma olhada.`)} target="_blank" rel="noopener noreferrer" className="mt-2 flex h-11 items-center justify-center gap-2 rounded-xl bg-white font-extrabold text-petroleo"><Icone nome="whatsapp" tamanho={18} /> Avisar pelo WhatsApp</a>
            </div>
          )}
          {erro && <p className="mt-2 text-sm text-alerta" role="alert">{erro}</p>}
          {d.mensagens.length > 0 && (
            <ul className="mt-5 divide-y divide-cinza-100 border-t border-cinza-100">
              {d.mensagens.map((m) => (
                <li key={m.id} className="py-3.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-cinza-600">
                    <span>{quando(m.criado_em)}</span>
                    <span className="flex items-center gap-2">
                      {m.coracao_em ? <span className="flex items-center gap-1 text-[#C93A40]"><span className="[&_path]:fill-current"><Icone nome="coracao" tamanho={15} /></span> mandou carinho</span> : m.vista_em ? <span className="text-petroleo">{m.audio_path ? 'ouviu' : 'leu'} em {quando(m.vista_em)}</span> : 'ainda não viu'}
                      <button type="button" aria-label="Apagar mensagem" onClick={async () => { if (apagar !== m.id) return setApagar(m.id); try { await excluirMensagem(m); await recarregar() } catch (e) { setErro(e.message) } }} className={`flex h-9 items-center rounded-lg px-2 ${apagar === m.id ? 'bg-alerta text-white' : ''}`}>{apagar === m.id ? 'Apagar?' : <Icone nome="lixo" tamanho={16} />}</button>
                    </span>
                  </div>
                  {m.texto && <p className="mt-1 whitespace-pre-line text-[15px] text-tinta">{m.texto}</p>}
                  {m.audio_path && <div className="mt-2"><TocarAudio id={m.id} duracao={m.duracao} escuro={false} abrir={() => urlAudioPainel(m.audio_path)} /></div>}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <TituloSecao sub={`O que ${nome} anotou nos últimos 30 dias.`}>Diário</TituloSecao>
          {d.lembrete && <p className="mb-4 flex items-center gap-2 rounded-2xl bg-petroleo-claro px-3.5 py-3 text-sm font-bold text-petroleo-escuro"><Icone nome="relogio" tamanho={18} /> Lembrete do exercício ligado: {diasEmTexto(d.lembrete.dias)} às {horaBonita(d.lembrete.hora.slice(0, 5))}</p>}
          {c30.length === 0 ? <p className="text-sm text-cinza-600">Ainda não anotou nada. O diário aparece na tela Hoje do link.</p> : (
            <>
              <div className="mb-4 grid grid-cols-3 gap-2 text-center">
                {[[c30.length, c30.length === 1 ? 'dia anotado' : 'dias anotados'], [media(dores.map((x) => x.dor)), 'dor média'], [c30.filter((x) => x.exercicios_feitos > 0).length, 'dias com exercício']].map(([v, r]) => <div key={r} className="rounded-2xl bg-papel p-3"><div className="text-2xl font-extrabold text-petroleo-escuro">{v}</div><div className="text-xs font-semibold text-cinza-600">{r}</div></div>)}
              </div>
              {dores.length > 0 && <GraficoDiario diario={c30.map((x) => ({ ...x, feitos: x.exercicios_feitos }))} />}
              <p className="mt-2 text-xs text-cinza-600">Linha: dor de 0 a 10. Quadrado amarelo: dia com exercício.</p>
              <ul className="mt-3 divide-y divide-cinza-100 border-t border-cinza-100 text-sm">
                {[...c30].reverse().slice(0, 7).map((x) => (
                  <li key={x.dia} className="flex justify-between gap-3 py-2"><span className="font-bold">{x.dia.slice(8)}/{x.dia.slice(5, 7)}</span><span className="text-right text-cinza-600">{[x.dor != null && `dor ${x.dor}`, x.sono && { 1: 'dormiu mal', 3: 'sono médio', 5: 'dormiu bem' }[x.sono], x.animo && x.animo <= 2 && 'dia difícil', x.exercicios_feitos > 0 && `${x.exercicios_feitos}/${x.exercicios_total} exercícios`, x.sensacao === 'pesado' && 'achou pesado', x.sensacao === 'leve' && 'achou leve'].filter(Boolean).join(' · ')}</span></li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>

      <div className="space-y-5">
        <Card>
          <TituloSecao sub="Dor no corpo, atividades e movimento, comparados com o anterior.">Check-ups do Movimento</TituloSecao>
          <button type="button" role="switch" aria-checked={camera} onClick={mudarCamera} className="mb-4 flex w-full items-center gap-3 rounded-2xl bg-papel p-3 text-left">
            <span className={`relative h-8 w-14 shrink-0 rounded-full transition ${camera ? 'bg-petroleo' : 'bg-cinza-200'}`}><span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${camera ? 'left-7' : 'left-1'}`} /></span>
            <span><span className="block font-bold text-petroleo-escuro">Liberar os testes com a câmera</span><span className="block text-xs text-cinza-600">Abrir os braços, inclinar o tronco e sentar e levantar. Libere só para quem pode fazer em casa sem risco de queda.</span></span>
          </button>
          {!atual ? <p className="text-sm text-cinza-600">{nome} ainda não fez nenhum check-up. O convite já está na tela Hoje do link.</p> : (
            <>
              {d.checkups.length > 1 && (
                <div className="sem-barra mb-3 flex gap-2 overflow-x-auto">
                  {d.checkups.map((c, i) => <button key={c.id} type="button" aria-pressed={i === sel} onClick={() => setSel(i)} className={`h-10 shrink-0 rounded-full px-3.5 text-xs font-extrabold ${i === sel ? 'bg-petroleo-escuro text-white' : 'bg-cinza-100 text-tinta'}`}>{new Date(c.criado_em).toLocaleDateString('pt-BR')}</button>)}
                </div>
              )}
              {atual.mapa?.peito && <p className="mb-3 rounded-xl bg-destaque-claro p-3 text-sm font-bold text-petroleo-escuro">Marcou dor no peito. O link orientou sobre sinais de urgência; vale conferir com {nome}.</p>}
              <ResultadoCheckup key={atual.id} atual={paraTela(atual)} anterior={anterior && paraTela(anterior)} />
              <p className="sr-only">{mapaEmTexto(atual.mapa)}</p>
            </>
          )}
        </Card>
      </div>
    </div>
  )
}
