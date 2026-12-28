import { useCallback, useEffect, useMemo, useState } from 'react'
import { lerRecadoSemana, pacienteDados, pacienteDiario, pacienteExtras, pacienteFotos, pacienteMarcarDia } from '../lib/api.js'
import { recadoDaSemana } from '../lib/recados.js'
import { formatarDia, minutosDoProtocolo } from '../lib/protocolo.js'
import { situacaoProtocolo } from '../lib/protocolo.js'
import { idExercicio } from '../lib/linguagem.js'
import { supabaseConfigurado } from '../lib/supabase.js'
import { formatarData, formatarDataCurta } from '../lib/datas.js'
import { TEXTOS } from '../lib/textos.js'
import { linkWhatsapp, WHATSAPP_CONSULTORIO } from '../lib/whatsapp.js'
import { horaBonita } from '../lib/lembrete.js'
import { gravarAcesso, limparChave, tokenDoLink } from './acesso.js'
import Confirmacao, { Abertura, Tela } from './Confirmacao.jsx'
import { Triagem } from './BotaoSOS.jsx'
import RotinaGuiada, { gravarFeitos, lerFeitos, MidiaDoExercicio, paraQueServe } from './RotinaGuiada.jsx'
import CartaoProtocolo from './Protocolo.jsx'
import TreinoAcademia from './TreinoAcademia.jsx'
import LinhaDoTempo from './LinhaDoTempo.jsx'
import Tour, { tourJaVisto } from './Tour.jsx'
import { CartaPaciente, useImprimirParecer } from '../components/Parecer.jsx'
import { AvaliacaoVisual, ColunaVisual } from './Visuais.jsx'
import { BoasFestas } from './Natal.jsx'
import Clima from './v2/Clima.jsx'
import { epocaAtual } from './v2/epoca.js'
import { Pablo, PabloFala, RostoPablo } from './v2/Pablo.jsx'
import { CheckinsAnteriores, RotinaCrise } from './Retorno.jsx'
import Logo, { Simbolo } from '../components/ui/Logo.jsx'
import Icone from '../components/ui/Icone.jsx'
import { nomeSegmento, TODOS_CODIGOS } from '../components/coluna/segmentos.js'
import GraficoEvolucao from '../components/GraficoEvolucao.jsx'
import Impressao from './Impressao.jsx'
import CompartilharStory from './CardStory.jsx'
import AnalisePostural from '../painel/AnalisePostural.jsx'
import { normalizarPostura } from '../lib/assistente.js'
import { animacao3d } from '../components/MidiaExercicio.jsx'
import Ceu, { Astro, CEU, periodo } from './v2/Ceu.jsx'
import VozDoPablo from './v2/VozDoPablo.jsx'
import Licoes from './v2/Licoes.jsx'
import { CartaoLembrete, FolhaLembrete, useLembrete } from './v2/Lembrete.jsx'
import Retrospectiva, { BannerRetrospectiva, resumoRetrospectiva } from './v2/Retrospectiva.jsx'
import { Abas, Apoio, Capa, FioDaLeitura, Letras, partesNome, Quadro, Tira } from './v2/arte.jsx'
import { cartao, comemorar, guardar, isoLocal, ler, toque } from './v2/comum.jsx'


export default function PaginaPaciente() {
  const [acesso, setAcesso] = useState(() => tokenDoLink())
  const [dados, setDados] = useState(null)
  const [estado, setEstado] = useState('carregando') // carregando | confirmar | ok | erro | sem-link

  useEffect(() => {
    if (!supabaseConfigurado) return setEstado('erro')
    if (!acesso.token) return setEstado('sem-link')
    if (!acesso.chave) return setEstado('confirmar')
    let ativo = true
    setEstado('carregando')
    // Sinal fraco: sem resposta em 20 s, mostra o "Tentar de novo" em vez de ficar na abertura sem fim.
    // Se a resposta chegar depois, a página abre normalmente.
    setTimeout(() => ativo && setEstado((e) => (e === 'carregando' ? 'erro' : e)), 20000)
    Promise.all([pacienteDados(acesso.token, acesso.chave), pacienteExtras(acesso.token, acesso.chave)])
      .then(([r, extras]) => {
        if (!ativo) return
        if (r.ok) {
          setDados({ ...r, extras })
          setEstado('ok')
          document.title = `${r.paciente.primeiro_nome} | Dr. Pablo Andrade`
        } else {
          // Chave do aparelho não vale mais (link recriado ou revogado): pede a data de novo.
          limparChave()
          setAcesso((a) => ({ token: a.token }))
        }
      })
      .catch(() => ativo && setEstado('erro'))
    return () => {
      ativo = false
    }
  }, [acesso])

  if (estado === 'carregando') return <Abertura />
  if (estado === 'sem-link') {
    return (
      <Tela>
        <h1 className="titulo text-[27px] text-petroleo-escuro">Abra pelo link do WhatsApp</h1>
        <p className="mt-2 text-[15px] text-cinza-600">Para ver seu acompanhamento, toque no link que o Dr. Pablo enviou para você pelo WhatsApp.</p>
      </Tela>
    )
  }
  if (estado === 'erro') {
    return (
      <Tela>
        <h1 className="titulo text-[27px] text-petroleo-escuro">Não foi possível abrir</h1>
        <p className="mt-2 text-[15px] text-cinza-600">Verifique a internet e tente de novo.</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-5 flex h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-destaque text-base font-extrabold text-petroleo-escuro shadow-acao transition active:scale-[0.98] motion-reduce:transition-none"><Icone nome="recarregar" tamanho={20} espessura={2.2} /> Tentar de novo</button>
        <p className="mt-3 text-center text-[14px] leading-snug text-cinza-600">Se continuar assim, feche e abra de novo pelo link do WhatsApp.</p>
      </Tela>
    )
  }
  if (estado === 'confirmar') {
    return (
      <Confirmacao
        token={acesso.token}
        aoConfirmar={(chave) => {
          const novo = { token: acesso.token, chave }
          gravarAcesso(novo)
          setAcesso(novo)
        }}
      />
    )
  }
  return <Conteudo dados={dados} acesso={acesso} />
}

// ---------------------------------------------------------------- utilitários

// Nota que sobe por trás da máscara, como os títulos. O valor certo está na tela desde o início.
function Contador({ valor }) {
  return <Letras texto={String(valor)} atraso={0.2} passo={0.06} />
}

function usePostura(bruto, acesso, anteriorBruto) {
  const [urls, setUrls] = useState(null)
  useEffect(() => {
    if (!bruto?.postura) return
    // Os links das fotos são temporários e vêm de uma função à parte: se a busca falhar (sinal fraco),
    // tenta mais algumas vezes em vez de deixar o quadro cinza para sempre.
    let ativo = true
    let espera
    const buscar = (tentativa = 1) =>
      pacienteFotos(acesso.token, acesso.chave).then((lista) => {
        if (!ativo) return
        if (lista.length || tentativa >= 4) return setUrls(lista)
        espera = setTimeout(() => buscar(tentativa + 1), tentativa * 4000)
      })
    buscar()
    return () => {
      ativo = false
      clearTimeout(espera)
    }
  }, [bruto, acesso.token, acesso.chave])
  return useMemo(() => {
    const postura = normalizarPostura(bruto?.postura)
    if (!postura) return null
    const vistas = bruto.vistas || []
    // As fotos chegam numa lista só: primeiro as da análise atual, depois as da anterior.
    const ant = anteriorBruto?.postura ? anteriorBruto : null
    return {
      data: String(bruto.data || ''),
      postura,
      marcacoes: bruto.marcacoes || [],
      fotos: vistas.map((v, i) => ({ vista: v, url: urls?.[i] || null })),
      anterior: ant && {
        data: new Date(ant.data).toLocaleDateString('pt-BR'),
        marcacoes: ant.marcacoes || [],
        fotos: (ant.vistas || []).map((v, i) => ({ vista: v, url: urls?.[vistas.length + i] || null }))
      }
    }
  }, [bruto, anteriorBruto, urls])
}


const nomeProprio = (n = '') => n.toLocaleLowerCase('pt-BR').replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('pt-BR'))

// ---------------------------------------------------------------- página

const ABAS = [
  { id: 'hoje', rotulo: 'Hoje', icone: 'casa' },
  { id: 'plano', rotulo: 'Meu plano', icone: 'prancheta' },
  { id: 'evolucao', rotulo: 'Evolução', icone: 'evolucao' },
  { id: 'ajuda', rotulo: 'Ajuda', icone: 'ajuda' }
]
const abaDoEndereco = () => {
  const h = window.location.hash.replace('#', '')
  return ABAS.some((a) => a.id === h) ? h : 'hoje'
}

function Atalhos({ lista }) {
  const l = lista.filter(Boolean)
  if (l.length < 3) return null
  return <Abas itens={l} aoEscolher={(id) => { toque(8); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} />
}

function Subtitulo({ children, acao }) {
  return (
    <div className="mb-3 mt-12 flex items-end justify-between gap-3">
      <h2 className="titulo text-[31px] text-petroleo-escuro">{children}</h2>
      {acao}
    </div>
  )
}

function Conteudo({ dados, acesso }) {
  const { avaliacao, sessoes, exercicios, treino } = dados
  // Nome sempre em caixa normal ("Luisa"), mesmo se foi cadastrado em maiúsculas.
  const paciente = useMemo(() => ({ ...dados.paciente, primeiro_nome: nomeProprio(dados.paciente.primeiro_nome) }), [dados.paciente])
  const treinos = (treino?.treinos || []).filter((t) => t.itens?.length)
  const postura = usePostura(dados.postura, acesso, dados.postura_anterior)
  const epoca = useMemo(() => epocaAtual(), [])
  const [protocolo, setProtocolo] = useState(dados.protocolo || null)
  const protoSit = useMemo(() => situacaoProtocolo(protocolo), [protocolo])
  const [feitos, setFeitos] = useState(lerFeitos)
  const [rotina, setRotina] = useState(false) // false | true | número do exercício
  const [triagem, setTriagem] = useState(false)
  const [aba, setAba] = useState(abaDoEndereco)
  const [parteImpressao, setParteImpressao] = useState('completo')
  const [imprimir, setImprimir] = useState(0)
  const [portalParecer, imprimirParecer] = useImprimirParecer()
  // Abre toda vez que o paciente entra, menos para quem já tocou em "Avaliar no Google" neste aparelho.
  const [tour, setTour] = useState(() => !tourJaVisto())
  const [pedidoGoogle, setPedidoGoogle] = useState(() => {
    try {
      return localStorage.getItem('pp_avaliou_google') !== '1'
    } catch {
      return true
    }
  })
  const parecer = dados.parecer?.parecer?.carta_paciente?.length ? dados.parecer : null
  const imprimirCartaMedico = () => imprimirParecer({ parecer: parecer.parecer, data: parecer.data, paciente: { nome: paciente.nome } })

  // Novidades do 2.0. Se o banco não responder a parte nova, "extras" fica nulo e o resto do link segue normal.
  const [extras, setExtras] = useState(dados.extras || null)
  const [retro, setRetro] = useState(false)
  const [parteEvolucao, setParteEvolucao] = useState(null)
  const retrospectiva = useMemo(() => resumoRetrospectiva({ sessoes, exercicios, protocolo, extras }), [sessoes, exercicios, protocolo, extras])
  const aoDiario = useCallback((dia) => setExtras((x) => x && ({ ...x, diario: [...x.diario.filter((d) => d.dia !== dia.dia), dia] })), [])
  const anotar = (campos) => {
    if (!extras) return
    pacienteDiario(acesso.token, acesso.chave, campos).then((r) => r?.ok && aoDiario(r.dia)).catch(() => {})
  }
  const lembrete = useLembrete(acesso, protoSit?.fim)
  const temLembrete = !!extras && exercicios.length > 0 && !protoSit?.terminou
  const fecharRetro = useCallback(() => setRetro(false), [])

  const mudarFeitos = (lista) => {
    setFeitos(lista)
    gravarFeitos(lista)
    anotar({ feitos: exercicios.filter((e) => lista.includes(e.nome)).length, total: exercicios.length })
  }
  const marcarDiaAuto = async () => {
    if (!protoSit || protoSit.hojeFeito || protoSit.terminou || !protoSit.comecou) return
    try {
      const r = await pacienteMarcarDia(acesso.token, acesso.chave, true)
      if (r?.ok) setProtocolo((p) => ({ ...p, hoje: r.dia, dias: [...new Set([...(p.dias || []), r.dia])] }))
    } catch {
      // Sem internet ao concluir: marca sozinho quando a conexão voltar, se ainda for o mesmo dia.
      // O botão do cartão do protocolo continua disponível.
      const dia = new Date().toDateString()
      if (!navigator.onLine) window.addEventListener('online', () => new Date().toDateString() === dia && marcarDiaAuto(), { once: true })
    }
  }

  function irPara(id, parte) {
    toque(8)
    setParteEvolucao(typeof parte === 'string' ? parte : null)
    setAba(id)
    try {
      window.history.replaceState(null, '', `#${id}`)
    } catch { /* sem histórico: só troca a aba */ }
    window.scrollTo({ top: 0 })
  }
  useEffect(() => {
    const aoMudarHash = () => setAba(abaDoEndereco())
    window.addEventListener('hashchange', aoMudarHash)
    return () => window.removeEventListener('hashchange', aoMudarHash)
  }, [])
  // Link que ficou aberto de um dia para o outro (app na tela de início): ao voltar, recarrega.
  // Sem isso o "feito hoje" continuava sendo o de ontem e o dia novo não era marcado.
  // Só recarrega se a página ficou mais de 30 min escondida (não interrompe treino na virada da noite) e há internet.
  useEffect(() => {
    const aberto = isoLocal()
    let saiu = 0
    const aoMudar = () => {
      if (document.visibilityState !== 'visible') {
        saiu = Date.now()
        return
      }
      if (saiu && isoLocal() !== aberto && Date.now() - saiu > 30 * 60000 && navigator.onLine !== false) window.location.reload()
    }
    document.addEventListener('visibilitychange', aoMudar)
    window.addEventListener('pageshow', aoMudar)
    return () => {
      document.removeEventListener('visibilitychange', aoMudar)
      window.removeEventListener('pageshow', aoMudar)
    }
  }, [])

  function exportar(parte) {
    setParteImpressao(parte)
    setImprimir((n) => n + 1)
  }

  // Espera as imagens da versão de impressão carregarem e abre o "Imprimir / Salvar como PDF".
  useEffect(() => {
    if (!imprimir) return
    const tituloOriginal = document.title
    const nome = paciente.nome.trim().split(/\s+/).slice(0, 2).join(' ')
    document.title = parteImpressao === 'completo' ? `Resumo ${nome} - Dr Pablo Andrade` : `Exercicios ${nome} - Dr Pablo Andrade`
    const imgs = [...document.querySelectorAll('.so-impressao img')]
    Promise.all(
      imgs.map((img) => {
        img.loading = 'eager'
        return img.complete ? null : new Promise((ok) => ((img.onload = ok), (img.onerror = ok)))
      })
    ).then(() => {
      setTimeout(() => {
        window.print()
        document.title = tituloOriginal
      }, 150)
    })
  }, [imprimir]) // eslint-disable-line react-hooks/exhaustive-deps

  const comDor = sessoes.filter((s) => s.dor_antes != null)
  const itens = (avaliacao?.itens || []).filter((i) => temValor(i))
  const minutos = minutosDoProtocolo(protocolo, exercicios)
  const comum = { dados, acesso, paciente, sessoes, exercicios, protocolo, protoSit, feitos, irPara }

  return (
    <>
    <div className="portal nao-imprimir min-h-screen overflow-x-clip bg-papel pb-[calc(104px+env(safe-area-inset-bottom))]">
      <FioDaLeitura />
      <main key={aba} className="aba-entra mx-auto max-w-2xl px-5 pt-6">
        {aba === 'hoje' && (
          <AbaHoje
            {...comum}
            epoca={epoca}
            minutos={minutos}
            aoComecar={(k) => setRotina(Number.isInteger(k) ? k : true)}
            aoPedirRetorno={() => setTriagem(true)}
            extras={extras}
            setExtras={setExtras}
            retrospectiva={retrospectiva}
            aoRetro={() => setRetro(true)}
            lembrete={temLembrete ? lembrete : null}
          />
        )}

        {aba === 'plano' && (
          <>
            <Capa titulo="Meu plano" sub="tudo o que combinamos" />
            <Atalhos lista={[exercicios.length > 0 && ['pl-exercicios', 'Exercícios'], itens.length > 0 && ['pl-avaliacao', 'Avaliação'], treinos.length > 0 && ['pl-academia', 'Academia'], ['pl-pdf', 'PDF']]} />
            {parecer && (
              <div id="parecer" data-tour="carta" className="mb-4">
                <CartaPaciente parecer={parecer.parecer} data={parecer.data} aoImprimirMedico={imprimirCartaMedico} />
              </div>
            )}
            {dados.plano && <ObjetivoCard plano={dados.plano} feitas={sessoes.length} nome={paciente.primeiro_nome} />}
            {protocolo && (
              <div className="mt-4">
                <CartaoProtocolo protocolo={protocolo} exercicios={exercicios} acesso={acesso} nome={paciente.primeiro_nome} aoMudar={setProtocolo} />
              </div>
            )}

            {exercicios.length > 0 && (
              <div data-tour="exercicios" id="pl-exercicios" className="scroll-mt-4">
                <Subtitulo
                  acao={
                    <button type="button" onClick={() => setRotina(true)} className="-mb-1 flex h-11 shrink-0 items-center gap-1 text-[15px] font-extrabold text-petroleo">
                      Fazer agora <Icone nome="seta" tamanho={16} />
                    </button>
                  }
                >
                  Exercícios em casa
                </Subtitulo>
                <ListaExercicios exercicios={exercicios} feitos={feitos} postura={postura?.postura} />
              </div>
            )}
            {exercicios.length > 0 && (
              <>
                {dados.crise?.length > 0 && (
                  <details className={`group mt-3 p-5 ${cartao}`}>
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                      <span>
                        <span className="titulo block text-[24px] text-petroleo-escuro">Se travar<span className="sr-only">:</span></span>
                        <span className="apoio block text-[16px] leading-snug text-cinza-600">rotina para dias de crise</span>
                        <span className="mt-1.5 block text-[14px] leading-snug text-cinza-600">Movimentos suaves para os dias em que a dor apertar.</span>
                      </span>
                      <Icone nome="seta" tamanho={20} className="shrink-0 text-petroleo transition group-open:rotate-90" />
                    </summary>
                    <div className="mt-4"><RotinaCrise crise={dados.crise} /></div>
                  </details>
                )}
              </>
            )}

            {itens.length > 0 && (
              <>
                <div id="pl-avaliacao" className="scroll-mt-4" /><Subtitulo>Resumo da avaliação</Subtitulo>
                <p className="-mt-2 mb-3 text-[15px] text-cinza-600">O que conversamos no dia {formatarData(avaliacao.data)}.</p>
                <AvaliacaoVisual itens={itens} data={formatarData(avaliacao.data)} />
              </>
            )}

            {/* Academia fica separada dos exercícios de casa. */}
            {treinos.length > 0 && (
              <div data-tour="academia" id="pl-academia" className="scroll-mt-4">
                <Subtitulo>Treino na academia</Subtitulo>
                <p className="-mt-2 mb-3 text-[15px] text-cinza-600">Sugestão complementar{treinos.length > 1 ? ` em ${treinos.map((t) => t.letra).join(', ').replace(/, ([^,]*)$/, ' e $1')}` : ''}. Não substitui os exercícios de casa.</p>
                <TreinoAcademia treinos={treinos} orientacoes={treino?.observacao} token={acesso.token} chave={acesso.chave} nome={paciente.primeiro_nome} />
              </div>
            )}

            <div id="pl-pdf" className="scroll-mt-4" /><Subtitulo>Levar para outro profissional</Subtitulo>
            <div data-tour="pdf" className={`p-5 ${cartao}`}>
              <p className="text-[15px] leading-relaxed text-cinza-600">
                Gere um PDF para mostrar ao seu médico ou ao seu educador físico. No celular, escolha "Salvar como PDF" ou "Compartilhar".
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <button onClick={() => exportar('completo')} className="flex min-h-[68px] items-center gap-3.5 rounded-2xl bg-petroleo-escuro px-4 py-2.5 text-left text-white transition active:scale-[0.98]">
                  <Icone nome="documento" tamanho={24} className="shrink-0 text-destaque" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-bold leading-tight">PDF completo</span>
                    <span className="apoio block text-[15px] leading-snug text-white/80">para o médico</span>
                  </span>
                  <Icone nome="download" tamanho={18} className="shrink-0 text-white/70" />
                </button>
                <button onClick={() => exportar('exercicios')} className="flex min-h-[68px] items-center gap-3.5 rounded-2xl border border-petroleo/25 px-4 py-2.5 text-left text-petroleo-escuro transition active:scale-[0.98]">
                  <Icone nome="haltere" tamanho={24} className="shrink-0 text-petroleo" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-bold leading-tight">Exercícios e treino</span>
                    <span className="apoio block text-[15px] leading-snug text-cinza-600">para o educador físico</span>
                  </span>
                  <Icone nome="download" tamanho={18} className="shrink-0 text-petroleo" />
                </button>
              </div>
            </div>
          </>
        )}

        {aba === 'evolucao' && <AbaEvolucao key={parteEvolucao || 'e'} inicial={parteEvolucao} retrospectiva={retrospectiva} aoRetro={() => setRetro(true)} dados={dados} protocolo={protocolo} irPara={irPara} sessoes={sessoes} comDor={comDor} checkins={dados.checkins} postura={postura} exercicios={exercicios} />}

        {aba === 'ajuda' && (
          <AbaAjuda paciente={paciente} protocolo={protocolo} exercicios={exercicios} crise={dados.crise} aoPedirRetorno={() => setTriagem(true)} aoVerTour={() => setTour(true)} lembrete={temLembrete ? lembrete : null} />
        )}

        <footer className="mt-14 flex flex-col items-center gap-3 pb-4 text-center">
          <Simbolo tamanho={32} className="opacity-80" />
          <p className="apoio text-[16px] text-petroleo-escuro">{TEXTOS.profissional} · {TEXTOS.cidade}</p>
          <p className="max-w-xs text-balance text-[14px] leading-relaxed text-cinza-600">{TEXTOS.rodapeLegal}</p>
        </footer>
      </main>

      {/* Menu flutuante, com o marcador que desliza até a aba */}
      <nav data-tour="menu" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(12px,env(safe-area-inset-bottom))]" aria-label="Menu">
        <div className="pointer-events-auto relative mx-auto grid max-w-md grid-cols-4 rounded-[20px] bg-petroleo-escuro px-1.5 shadow-[0_18px_44px_-14px_rgba(4,27,29,0.7)]">
          <span aria-hidden="true" className="absolute left-1.5 top-0 flex w-[calc((100%-12px)/4)] justify-center transition-transform duration-[450ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none" style={{ transform: `translateX(${ABAS.findIndex((a) => a.id === aba) * 100}%)` }}><span className="h-[3px] w-10 bg-destaque" /></span>
          {ABAS.map((a) => {
            const sel = aba === a.id
            return (
              <button key={a.id} type="button" onClick={() => irPara(a.id)} aria-current={sel ? 'page' : undefined} className={`relative flex h-16 flex-col items-center justify-center gap-1 rounded-[16px] text-[12px] max-[350px]:text-[11px] font-bold transition-colors duration-300 ${sel ? 'text-white' : 'text-white/70'}`}>
                <span className={sel ? 'aba-icone text-destaque' : ''}><Icone nome={a.icone} tamanho={22} espessura={sel ? 2.2 : 1.8} /></span>
                {a.rotulo}
              </button>
            )
          })}
        </div>
      </nav>
    </div>

    {rotina !== false && (
      <RotinaGuiada
        inicio={rotina === true ? null : rotina}
        exercicios={exercicios}
        postura={postura?.postura}
        nome={paciente.primeiro_nome}
        feitos={feitos}
        aoMudarFeitos={mudarFeitos}
        aoConcluir={marcarDiaAuto}
        aoFechar={() => setRotina(false)}
        aoSentir={extras ? (s) => anotar({ sensacao: s }) : null}
      />
    )}
    {retro && retrospectiva && <Retrospectiva r={retrospectiva} nome={paciente.primeiro_nome} aoFechar={fecharRetro} />}
    {triagem && <Triagem token={acesso.token} chave={acesso.chave} nome={paciente.nome} crise={dados.crise} aoFechar={() => setTriagem(false)} />}
    {lembrete.aberto && <FolhaLembrete l={lembrete} />}
    <Impressao dados={dados} parte={parteImpressao} postura={postura} />
    {portalParecer}
    {pedidoGoogle && <PedidoAvaliacaoGoogle nome={paciente.primeiro_nome} aoFechar={() => setPedidoGoogle(false)} />}
    {/* O tour da primeira entrada começa depois do cartão do Google. */}
    {tour && !pedidoGoogle && rotina === false && <Tour nome={paciente.primeiro_nome} irPara={irPara} aoFechar={() => setTour(false)} />}
    </>
  )
}

// ---------------------------------------------------------------- aba Hoje

const DIAS_SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

// Recado da semana: o mesmo para todos; troca sozinho ou pelo que o Dr. Pablo escreveu no painel.
// O que o Pablo fala quando a pessoa toca nele.
const FALAS = {
  dia: ['Oi! Bom te ver por aqui.', 'Devagar e com capricho. É assim que o corpo aprende.', 'Já tomou água hoje?', 'Está há muito tempo sentado? Levanta um pouquinho.', 'Se a dor aumentar, para e me chama.'],
  feito: ['Boa! Hoje você fez a sua parte.', 'Agora descansa. Amanhã tem mais.', 'É esse capricho que faz diferença.'],
  aniversario: ['Parabéns! Hoje o dia é todo seu.', 'Aproveita. E pode comer bolo, viu?']
}

function RecadoDoDr() {
  const [manual, setManual] = useState(null)
  useEffect(() => {
    lerRecadoSemana().then(setManual).catch(() => {})
  }, [])
  const texto = recadoDaSemana(manual)
  return (
    <figure data-tour="recado" className="mt-10 pb-1 pt-2 text-center">
      <RostoPablo tamanho={84} foto className="mx-auto ring-1 ring-fio ring-offset-4 ring-offset-papel" />
      <blockquote className="serifa mx-auto mt-6 max-w-sm text-balance text-[23px] font-semibold leading-[1.36] text-petroleo-escuro">“{texto}”</blockquote>
      <figcaption><Apoio className="mt-4 text-[16px] text-cinza-600">recado do Dr. Pablo</Apoio></figcaption>
    </figure>
  )
}

function AbaHoje({ dados, acesso, paciente, sessoes, exercicios, protocolo, protoSit, feitos, irPara, epoca, minutos, aoComecar, aoPedirRetorno, extras, setExtras, retrospectiva, aoRetro, lembrete }) {
  const hoje = new Date()
  const dataHoje = hoje.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
  const qtd = exercicios.filter((e) => feitos.includes(e.nome)).length
  const tudoFeito = exercicios.length > 0 && qtd === exercicios.length

  const qual = useMemo(() => periodo(), [])
  const c = CEU[qual]
  const aniversario = !!extras?.aniversario
  const mensagem = extras?.mensagens?.[0]
  const mostrarMensagem = mensagem && (!mensagem.vista || (Date.now() - new Date(mensagem.data)) / 86400000 < 21)
  // Na época de festas a retrospectiva sobe para o topo até a pessoa abrir.
  const [viuRetro, setViuRetro] = useState(() => ler('pp_retro', 0))
  const temporada = retrospectiva?.ano && viuRetro !== retrospectiva.ano
  const proximo = exercicios.find((e) => !feitos.includes(e.nome)) || exercicios[0]
  // Capa do cartão: só as animações 3D (os vídeos guiados começam com letreiro e não servem de capa).
  const capa = [proximo, ...exercicios].find((e) => e && !e.video_path && animacao3d(e.fotos))
  const animacao = capa ? animacao3d(capa.fotos) : null
  useEffect(() => {
    if (aniversario && ler('pp_parabens', 0) !== hoje.getFullYear()) { guardar('pp_parabens', hoje.getFullYear()); setTimeout(() => comemorar(true), 700) }
  }, [aniversario]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <header className="relative -mx-5 -mt-6 h-[350px] overflow-clip sm:mx-[calc(50%-50vw)]">
        <Ceu qual={qual} epoca={epoca} />
        <Clima epoca={epoca} />
        <Astro qual={qual} className="right-8 top-[92px] h-32 w-32 sm:right-[calc(50%-272px)]" />
        <PabloFala pose={aniversario ? 'aniversario' : tudoFeito ? 'comemora' : epoca} falas={aniversario ? FALAS.aniversario : tudoFeito ? FALAS.feito : FALAS.dia} className={`bottom-6 sm:right-[calc(50%-296px)] ${tudoFeito && !aniversario ? '-right-3 h-[232px]' : '-right-1.5 h-[252px] max-[379px]:h-[222px]'}`} />
        <div className={`pointer-events-none relative mx-auto max-w-2xl px-5 ${epoca === 'natal' ? 'pt-14' : 'pt-9'} ${c.texto}`}>
          <Logo altura={36} claro={!c.claro} className="tela-entra" />
          <p className={`tela-entra apoio mt-5 max-w-[46%] text-[17px] leading-snug ${c.sub}`} style={{ animationDelay: '.08s' }}>{aniversario ? 'Hoje o dia é seu' : <span className="inline-block first-letter:uppercase">{dataHoje.split(', ')[0]}, <br className="sm:hidden" /><span className="whitespace-nowrap">{dataHoje.split(', ')[1]}</span></span>}</p>
          <h1 className={`tela-entra mt-1.5 max-w-[54%] titulo ${aniversario || paciente.primeiro_nome.length > 9 ? 'text-[34px] max-[350px]:text-[31px]' : 'text-[45px] max-[379px]:text-[37px] max-[350px]:text-[33px]'} sm:text-[54px]`}>
            <Letras texto={aniversario ? 'Feliz aniversário,' : `${c.ola},`} atraso={0.15} /><br />
            <Letras texto={paciente.primeiro_nome} atraso={0.4} />
          </h1>
        </div>
      </header>

      {aniversario && (
        <div className={`relative -mt-12 mb-16 flex gap-3.5 p-5 ${cartao}`}>
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-destaque text-petroleo-escuro"><Icone nome="presente" tamanho={24} /></span>
          <p className="text-[17px] font-semibold leading-snug text-petroleo-escuro">{paciente.primeiro_nome}, que seja um ano com mais movimento e menos dor. É uma alegria cuidar de você. Um abraço, Pablo.</p>
        </div>
      )}

      <div className="relative -mt-12 space-y-4">
        {mostrarMensagem && <VozDoPablo key={mensagem.id} mensagem={mensagem} acesso={acesso} nome={paciente.primeiro_nome} aoMudar={(m) => setExtras((x) => ({ ...x, mensagens: x.mensagens.map((y) => (y.id === m.id ? m : y)) }))} />}
      </div>

      {/* Rotina de hoje */}
      {exercicios.length > 0 && (
        <div data-tour="rotina" className="relative mt-4 overflow-hidden rounded-[20px] bg-petroleo-escuro text-white shadow-palco">
          {animacao ? (
            <div className="relative h-60 overflow-hidden sm:h-80" aria-hidden="true">
              <video key={animacao} src={animacao} poster={`/${capa.fotos[0]}`} autoPlay muted loop playsInline preload="metadata" disablePictureInPicture className="absolute inset-x-0 top-0 h-[calc(100%-2px)] w-full object-cover object-[50%_60%]" />
              <div className="absolute inset-x-0 -bottom-px h-[72px] bg-[linear-gradient(to_top,#0A383A_3%,rgba(10,56,58,0.84)_26%,rgba(10,56,58,0.46)_52%,rgba(10,56,58,0.14)_78%,rgba(10,56,58,0)_100%)]" />
            </div>
          ) : (
            <img src="/marca/simbolo.webp" alt="" aria-hidden="true" className="pointer-events-none absolute -right-12 -top-8 h-56 opacity-[0.07] invert" />
          )}
          <div className={`relative px-6 pb-6 ${animacao ? 'pt-1' : 'pt-6'}`}>
            <h2 className="titulo text-center text-[44px] max-[379px]:text-[38px]">{tudoFeito ? 'Rotina feita' : protoSit && !protoSit.comecou ? 'Conheça os exercícios' : 'Rotina de hoje'}</h2>
            <Apoio className="mt-1 text-balance text-[17px] text-white/90 max-[350px]:text-[15.5px]">
              {tudoFeito ? 'bom trabalho' : `${exercicios.length} ${exercicios.length === 1 ? 'exercício' : 'exercícios'}, ${minutos} minutos`}
              {qtd > 0 && !tudoFeito && <span className="block text-destaque">{qtd} {qtd === 1 ? 'já feito' : 'já feitos'}</span>}
            </Apoio>
            <div className="mt-5"><Tira exercicios={exercicios} feitos={feitos} aoAbrir={aoComecar} /></div>
            {protoSit && !protoSit.comecou && <p className="mt-3 text-sm text-white/75">Seu plano de exercícios começa em {formatarDia(protoSit.inicio)}.</p>}
            <button
              type="button"
              onClick={() => aoComecar()}
              className={`mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-base font-extrabold transition active:scale-[0.98] ${
                tudoFeito ? 'border-2 border-white/25 text-white' : 'bg-destaque text-petroleo-escuro shadow-acao'
              }`}
            >
              {tudoFeito ? 'Rever os exercícios' : qtd > 0 ? 'Continuar de onde parei' : 'Começar rotina'}
              <Icone nome="seta" tamanho={20} espessura={2.4} />
            </button>
          </div>
        </div>
      )}

      {lembrete && <CartaoLembrete l={lembrete} />}

      {temporada && <BannerRetrospectiva r={retrospectiva} aoAbrir={() => { setViuRetro(retrospectiva.ano); guardar('pp_retro', retrospectiva.ano); aoRetro() }} />}

      {dados.parecer?.parecer?.titulo_paciente && <AvisoParecer parecer={dados.parecer} aoAbrir={() => irPara('plano')} />}

      <SeuProgresso extras={extras} dados={dados} sessoes={sessoes} protocolo={protocolo} protoSit={protoSit} irPara={irPara} />

      <Licoes itens={dados.avaliacao?.itens || []} />

      <RecadoDoDr />

      {/* Travou: atalho direto para a triagem (sinais de alerta antes do pedido) */}
      <button type="button" data-tour="travou" onClick={aoPedirRetorno} className={`mt-9 flex w-full items-center gap-3 p-4 text-left text-balance transition active:scale-[0.99] ${cartao}`}>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-destaque-claro text-petroleo-escuro">
          <Icone nome="sirene" tamanho={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-extrabold text-petroleo-escuro">Travou de novo?</span>
          <span className="block text-[15px] text-cinza-600">A dor voltou? Peça seu retorno por aqui.</span>
        </span>
        <Icone nome="seta" tamanho={18} className="shrink-0 text-cinza-400" />
      </button>

      {(epoca === 'natal' || epoca === 'anonovo') && <BoasFestas nome={paciente.primeiro_nome} epoca={epoca} />}
    </>
  )
}

// Aviso na aba Hoje: há uma carta nova do Dr. Pablo (some depois de 45 dias).
function AvisoParecer({ parecer, aoAbrir }) {
  const dias = (Date.now() - new Date(parecer.data).getTime()) / 86400000
  if (dias > 45) return null
  return (
    <button type="button" data-tour="carta-aviso" onClick={aoAbrir} className={`mt-4 flex w-full items-center gap-3 p-4 text-left ring-1 ring-fio ${cartao}`}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-petroleo-escuro text-destaque">
        <Icone nome="estrela" tamanho={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="apoio text-[15px] leading-snug block text-petroleo">Carta do Dr. Pablo</span>
        <span className="serifa mt-0.5 block text-[17px] font-semibold leading-snug text-petroleo-escuro">{parecer.parecer.titulo_paciente}</span>
      </span>
      <Icone nome="seta" tamanho={18} className="shrink-0 text-cinza-400" />
    </button>
  )
}

// "Seu progresso": a semana, o plano de exercícios e as consultas num cartão só, em largura total.
function SeuProgresso({ extras, dados, sessoes, protocolo, protoSit, irPara }) {
  const plano = dados.plano
  const ultima = sessoes.at(-1)
  const ativo = protoSit && protoSit.comecou && !protoSit.terminou
  if (!ativo && !plano && !ultima && !extras) return null

  const hoje = new Date()
  const domingo = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - hoje.getDay())
  const dias = Array.from({ length: 7 }, (_, k) => new Date(domingo.getFullYear(), domingo.getMonth(), domingo.getDate() + k))
  const diario = extras?.diario || []
  // Dia com exercício feito conta mesmo para quem não tem protocolo com prazo.
  const feitosSet = new Set([...(protocolo?.dias || []).map((d) => String(d).slice(0, 10)), ...diario.filter((d) => d.feitos > 0).map((d) => d.dia)])
  const naSemana = dias.filter((d) => feitosSet.has(isoLocal(d))).length

  const consultasFeitas = plano ? Math.min(sessoes.length, plano.sessoes) : 0
  const proxima = (() => {
    if (protoSit?.terminou) return protocolo?.ao_final === 'contato' ? 'O Dr. Pablo vai entrar em contato' : 'Pedir a reavaliação'
    if (plano && sessoes.length < plano.sessoes) return `Consulta ${sessoes.length + 1}\u00a0de\u00a0${plano.sessoes}`
    if (protoSit) return `Reavaliação ao fim do plano, ${formatarDia(protoSit.fim)}`
    return plano ? 'Reavaliação' : ''
  })()

  return (
    <div data-tour="progresso" className={`mt-4 p-5 ${cartao}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="titulo whitespace-nowrap text-[31px] text-petroleo-escuro">Seu progresso</h2>
        {!ativo && naSemana > 0 && <span className="apoio whitespace-nowrap text-[16px] text-petroleo">{naSemana} {naSemana === 1 ? 'dia' : 'dias'} de cuidado</span>}
        {ativo && <span className="apoio whitespace-nowrap text-[16px] text-petroleo">Semana {protoSit.semanaAtual} de {protoSit.semanas.length}</span>}
      </div>

      {(ativo || extras) && (
        <>
          <div className="mt-4 grid grid-cols-7 gap-1.5 text-center">
            {dias.map((d, k) => {
              const feito = feitosSet.has(isoLocal(d))
              const ehHoje = k === hoje.getDay()
              return (
                <div key={k} className="flex flex-col items-center gap-1.5">
                  <span className="text-[11px] font-bold text-cinza-600">{DIAS_SEMANA[k]}</span>
                  <span
                    className={`flex aspect-square w-full max-w-10 items-center justify-center rounded-full text-sm font-bold max-[350px]:text-[13px] ${
                      feito ? 'bg-petroleo-claro text-petroleo' : ehHoje ? 'bg-petroleo-escuro text-white ring-[3px] ring-destaque' : 'bg-papel text-cinza-600'
                    }`}
                    aria-label={`${d.getDate()}${feito ? ', feito' : ''}${ehHoje ? ', hoje' : ''}`}
                  >
                    {feito ? <Icone nome="check" tamanho={18} espessura={2.6} /> : d.getDate()}
                  </span>
                </div>
              )
            })}
          </div>
          {!ativo && <p className="mt-2 text-[14px] font-semibold text-cinza-600">{naSemana ? 'Cada dia marcado é um dia que você fez exercício.' : 'Fez exercício, o dia ganha um check.'}</p>}
          {ativo && <><p className="mt-2 text-[15px] font-semibold text-petroleo-escuro">
            {Math.min(naSemana, protoSit.porSemana)} de {protoSit.porSemana} dias nesta semana
          </p>
          <div className="mt-4">
            <div className="flex items-baseline justify-between gap-3 text-[15px] text-cinza-600">
              <span>Dias de exercício</span>
              <span className="apoio text-[16px]"><span className="titulo mr-1.5 text-[32px] not-italic text-petroleo-escuro">{protoSit.feitos}</span>de {protoSit.total}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-clip bg-cinza-100">
              <div className="barra-enche h-full bg-petroleo transition-[width] duration-700" style={{ width: `${protoSit.pct}%` }} />
            </div>
          </div></>}
        </>
      )}

      {plano && (
        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-3 text-[15px] text-cinza-600">
            <span>Consultas do plano</span>
            <span className="apoio text-[16px]"><span className="titulo mr-1.5 text-[32px] not-italic text-petroleo-escuro">{consultasFeitas}</span>de {plano.sessoes}</span>
          </div>
          <div className="mt-1.5 flex gap-1">
            {Array.from({ length: plano.sessoes }, (_, i) => (
              <span key={i} className={`h-1.5 flex-1 ${i < consultasFeitas ? 'bg-destaque' : 'bg-cinza-100'}`} />
            ))}
          </div>
        </div>
      )}

      {(ultima || proxima) && (
        <div className="mt-5 grid grid-cols-2 divide-x divide-cinza-100 border-t border-cinza-100 pt-4">
          <button type="button" onClick={() => irPara('evolucao')} className="flex flex-col items-start justify-start pr-2 text-left">
            <span className="apoio flex items-center gap-1 text-[15px] text-cinza-600">Última consulta <Icone nome="seta" tamanho={13} className="shrink-0 text-petroleo max-[359px]:hidden" /></span>
            <span className="mt-0.5 block text-[15px] font-extrabold leading-snug text-petroleo-escuro">
              {ultima ? `${formatarDataCurta(ultima.data)}${ultima.dor_antes != null ? ` · dor\u00a0${ultima.dor_antes}/10` : ''}` : 'Ainda não houve'}
            </span>
          </button>
          <button type="button" onClick={() => irPara('plano')} className="flex flex-col items-start justify-start pl-4 text-left">
            <span className="apoio flex items-center gap-1 text-[15px] text-cinza-600">Próxima etapa <Icone nome="seta" tamanho={13} className="shrink-0 text-petroleo max-[359px]:hidden" /></span>
            <span className="mt-0.5 block text-[15px] font-extrabold leading-snug text-petroleo-escuro">{proxima || 'Ver meu plano'}</span>
          </button>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- aba Meu plano

function ObjetivoCard({ plano, feitas, nome }) {
  const total = plano.sessoes
  const atual = Math.min(feitas, total)
  const concluido = feitas >= total
  const mensagem = `Sou ${nome}, paciente do Dr. Pablo. Concluí meu plano de tratamento e quero marcar uma reavaliação.`
  return (
    <section className="px-1 py-9">
      <Apoio className="text-[17px] text-cinza-600">{plano.objetivo ? 'meu objetivo' : 'plano de tratamento'}</Apoio>
      <h2 className={`text-center text-petroleo-escuro ${plano.objetivo ? 'serifa mx-auto mt-4 max-w-md text-[26px] font-semibold leading-[1.32] text-balance' : 'titulo mt-3 text-[38px]'}`}>
        {plano.objetivo || (concluido ? 'Plano concluído' : `Consulta ${atual} de ${total}`)}
      </h2>
      <div className="mt-7">
        <div className="flex items-baseline justify-between gap-3 text-[15px] text-cinza-600">
          <span>{concluido ? 'Plano concluído' : 'Consultas do plano'}</span>
          <span className="apoio text-[16px]"><span className="titulo mr-1.5 text-[32px] not-italic text-petroleo-escuro">{atual}</span>de {total}</span>
        </div>
        <div className="mt-1.5 flex gap-1" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={`h-1.5 flex-1 ${i < atual ? 'bg-destaque' : 'bg-cinza-200'}`} />
          ))}
        </div>
        <p className="mt-4 text-[15px] leading-relaxed text-cinza-600">
          {concluido
            ? 'Continue com os exercícios. Quando quiser, marque uma reavaliação para comparar sua evolução.'
            : `Próxima etapa: consulta ${atual + 1}${plano.frequencia ? `, ${plano.frequencia}` : ''}. Entre as consultas, os exercícios de casa fazem parte do plano.`}
        </p>
        {concluido && (
          <a
            href={linkWhatsapp(WHATSAPP_CONSULTORIO, mensagem)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-destaque text-[15px] font-extrabold text-petroleo-escuro"
          >
            <Icone nome="whatsapp" tamanho={20} /> Marcar reavaliação
          </a>
        )}
      </div>
    </section>
  )
}

function ListaExercicios({ exercicios, feitos, postura }) {
  const [aberto, setAberto] = useState(null)
  return (
    <ol className={`divide-y divide-cinza-100 overflow-hidden ${cartao}`}>
      {exercicios.map((e, i) => {
        const feito = feitos.includes(e.nome)
        const abertoAqui = aberto === i
        const servir = paraQueServe(e, postura)
        const [nome, detalhe] = partesNome(e.nome)
        return (
          <li key={i} id={idExercicio(e.nome)} className="scroll-mt-6">
            <button type="button" onClick={() => setAberto(abertoAqui ? null : i)} aria-expanded={abertoAqui} className="flex w-full items-center gap-4 p-3.5 text-left max-[350px]:gap-3">
              <Quadro e={e} n={i + 1} feito={feito} className="h-[78px] w-[104px] max-[350px]:h-[63px] max-[350px]:w-[84px]" />
              <span className="min-w-0 flex-1">
                <span className="titulo block text-[20px] text-petroleo-escuro max-[350px]:text-[18px]">{nome}</span>
                {detalhe && <span className="apoio mt-0.5 block text-[15px] leading-snug text-cinza-600">{detalhe}</span>}
                <span className="mt-1 block text-[14px] font-semibold leading-snug text-petroleo">
                  {e.series} {String(e.series) === '1' ? 'série' : 'séries'} de {e.reps}
                  {feito && ' · feito hoje'}
                </span>
              </span>
              <Icone nome="seta" tamanho={18} className={`shrink-0 text-petroleo transition motion-reduce:transition-none ${abertoAqui ? 'rotate-90' : ''}`} />
            </button>
            {abertoAqui && (
              <div className="px-4 pb-4">
                <MidiaDoExercicio e={e} className="overflow-hidden rounded-2xl bg-white" />
                {servir && (
                  <div className="mt-5 border-l-2 border-fio pl-4">
                    <div className="apoio text-[17px] leading-snug text-petroleo">Para que serve?</div>
                    <p className="mt-1 text-[15px] leading-normal text-cinza-600 text-pretty">{servir}</p>
                  </div>
                )}
                {e.instrucoes && <p className="mt-5 text-[16px] leading-relaxed text-tinta text-pretty">{e.instrucoes}</p>}
                {e.observacao && (
                  <p className="mt-5 rounded-2xl bg-petroleo-claro p-4 text-[15px] font-medium leading-normal text-petroleo-escuro">
                    <span className="apoio mb-1 block text-[16px] leading-snug text-petroleo">Lembrete do Dr. Pablo</span>
                    {e.observacao}
                  </p>
                )}
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

// ---------------------------------------------------------------- aba Evolução

function AbaEvolucao({ inicial, retrospectiva, aoRetro, dados, protocolo, irPara, sessoes, comDor, checkins, postura, exercicios }) {
  const opcoes = [
    sessoes.length > 0 || postura || protocolo ? ['linha', 'Linha do tempo'] : null,
    comDor.length > 0 || checkins?.length > 0 ? ['resumo', 'Dor'] : null,
    postura ? ['postura', 'Postura'] : null,
    sessoes.length > 0 ? ['consultas', 'Consultas'] : null
  ].filter(Boolean)
  const [parte, setParte] = useState(opcoes.some((o) => o[0] === inicial) ? inicial : opcoes[0]?.[0])
  const [sessaoSel, setSessaoSel] = useState(null)
  const segmentos = useMemo(() => {
    if (sessaoSel != null) return sessoes[sessaoSel]?.segmentos || []
    const todos = new Set(sessoes.flatMap((s) => s.segmentos))
    return TODOS_CODIGOS.filter((c) => todos.has(c))
  }, [sessoes, sessaoSel])

  return (
    <>
      <Capa titulo="Minha evolução" sub="o seu caminho até aqui" />
      {opcoes.length === 0 && (
        <div className={`flex flex-col items-center px-6 py-9 text-center ${cartao}`}>
          <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-2xl bg-petroleo-claro text-petroleo"><Icone nome="evolucao" tamanho={26} /></span>
          <h2 className="titulo mt-4 text-[25px] text-petroleo-escuro">Em breve, sua evolução</h2>
          <span aria-hidden="true" className="fio mx-auto mt-3 block w-10" style={{ '--lado': '50% 50%' }} />
          <p className="apoio mt-3 text-[17px] leading-snug text-petroleo">depois das primeiras consultas</p>
          <p className="mt-2 max-w-[30ch] text-[15px] leading-relaxed text-cinza-600">Cada consulta fica registrada aqui para você acompanhar.</p>
        </div>
      )}
      {opcoes.length > 1 && (
        <Abas data-tour="evolucao" itens={opcoes} atual={parte} aoEscolher={setParte} />
      )}

      {parte === 'linha' && (
        <LinhaDoTempo
          sessoes={sessoes}
          protocolo={protocolo}
          postura={dados.postura}
          posturaAnterior={dados.postura_anterior}
          checkins={checkins}
          parecer={dados.parecer?.parecer ? dados.parecer : null}
          plano={dados.plano}
          aoAbrir={(alvo) => (alvo === 'postura' && postura ? setParte('postura') : irPara('plano'))}
        />
      )}

      {parte === 'linha' && retrospectiva && <BannerRetrospectiva r={retrospectiva} aoAbrir={aoRetro} />}

      {parte === 'resumo' && <Evolucao sessoes={comDor} checkins={checkins} />}

      {parte === 'postura' && postura && (
        <div className="arte-postura">
          <AnalisePostural postura={postura.postura} fotos={postura.fotos} marcacoes={postura.marcacoes} data={formatarData(postura.data.slice(0, 10))} exercicios={exercicios} anterior={postura.anterior} paciente />
        </div>
      )}

      {parte === 'consultas' && (
        <>
          <p className="text-[15px] leading-relaxed text-cinza-600">Em amarelo, onde ajustamos. Toque numa data para ver só aquele dia.</p>
          <div className="sem-barra -mx-5 mt-3 flex snap-x scroll-px-5 gap-2.5 overflow-x-auto px-5 pb-5">
            <BotaoSessao ativo={sessaoSel == null} onClick={() => setSessaoSel(null)} titulo="Todas" sub={`${sessoes.length} ${sessoes.length === 1 ? 'consulta' : 'consultas'}`} />
            {[...sessoes].reverse().map((s) => {
              const idx = sessoes.indexOf(s)
              return (
                <BotaoSessao
                  key={idx}
                  ativo={sessaoSel === idx}
                  onClick={() => setSessaoSel(sessaoSel === idx ? null : idx)}
                  titulo={formatarData(s.data)}
                  sub={s.segmentos.map(nomeSegmento).join(', ') || 'Sem registro'}
                />
              )
            })}
          </div>
          <ColunaVisual segmentos={segmentos} sessoes={sessoes} sessaoSel={sessaoSel} />
        </>
      )}
    </>
  )
}

// ---------------------------------------------------------------- aba Ajuda

function AbaAjuda({ paciente, protocolo, exercicios, crise, aoPedirRetorno, aoVerTour, lembrete }) {
  const msgDuvida = `Oi, Dr. Pablo! Aqui é ${paciente.primeiro_nome}. Tenho uma dúvida sobre um exercício.`
  const msgConversa = `Oi, Dr. Pablo! Aqui é ${paciente.primeiro_nome}.`
  return (
    <>
      <Capa titulo="Precisa de ajuda?" sub="é só me chamar" />

      <div className="relative mt-10 flex min-h-[128px] items-center rounded-[20px] bg-petroleo-claro py-5 pl-5 pr-[136px] text-petroleo-escuro">
        <div className="min-w-0">
          <div className="titulo text-[25px] max-[350px]:text-[22px]">{TEXTOS.profissional}</div>
          <span aria-hidden="true" className="fio mb-2 mt-2.5 block w-10" />
          <div className="text-[15px] leading-snug text-petroleo-escuro/80">Fisioterapia e quiropraxia</div>
          <div className="text-[15px] leading-snug text-petroleo-escuro/80">{TEXTOS.cidade}</div>
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute bottom-0 right-1 h-[156px] w-[136px] overflow-hidden rounded-br-[20px]">
          <Pablo pose="acena" className="absolute -bottom-6 right-0 h-[176px] w-auto max-w-none" />
        </div>
      </div>

      <div data-tour="ajuda" className={`mt-4 divide-y divide-cinza-100 ${cartao}`}>
        {exercicios.length > 0 && (
          <ItemAjuda icone="conversa" titulo="Dúvida sobre um exercício" texto="Conte em qual movimento você precisou parar." href={linkWhatsapp(WHATSAPP_CONSULTORIO, msgDuvida)} />
        )}
        {lembrete && <ItemAjuda icone="relogio" titulo="Lembrete do exercício" texto={lembrete.atual ? `Ligado para as ${horaBonita(lembrete.atual.hora)}. Toque para mudar.` : 'Escolha a hora e eu te chamo.'} onClick={lembrete.abrir} />}
        <ItemAjuda icone="calendario" titulo="Pedir retorno" texto="Travou ou a dor voltou? Antes, 3 perguntas rápidas." onClick={aoPedirRetorno} />
        <ItemAjuda icone="whatsapp" titulo="Falar pelo WhatsApp" texto="Para outros assuntos com o consultório." href={linkWhatsapp(WHATSAPP_CONSULTORIO, msgConversa)} />
        {aoVerTour && <ItemAjuda icone="ajuda" titulo="Ver o tour de novo" texto="Um passeio rápido por tudo o que tem aqui." onClick={aoVerTour} />}
      </div>

      <div className="mt-4 rounded-[20px] bg-destaque-claro p-5">
        <div className="flex items-start gap-2.5 text-petroleo-escuro">
          <Icone nome="alerta" tamanho={22} className="mt-[3px] shrink-0" />
          <span className="titulo text-[23px]">Atendimento de urgência</span>
        </div>
        <p className="mt-2 text-[15px] leading-relaxed text-tinta [text-wrap:pretty]">
          Este canal não atende emergências. Em caso de urgência, procure atendimento imediato. No Brasil, ligue 192 para o SAMU.
        </p>
        <a href="tel:192" className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-alerta px-6 text-[16px] font-bold text-white transition active:scale-[0.98] sm:inline-flex sm:w-auto">
          <Icone nome="telefone" tamanho={20} /> Ligar 192
        </a>
      </div>

      {crise?.length > 0 && (
        <details className={`group mt-4 p-5 ${cartao}`}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
            <span>
              <span className="titulo block text-[23px] text-petroleo-escuro">Rotina para dias de crise</span>
              <span className="mt-1 block text-[15px] leading-snug text-cinza-600">Movimentos suaves enquanto espera o retorno.</span>
            </span>
            <Icone nome="seta" tamanho={20} className="shrink-0 text-petroleo transition group-open:rotate-90" />
          </summary>
          <div className="mt-5"><RotinaCrise crise={crise} /></div>
        </details>
      )}

      <div className="mt-10 space-y-4">
        <Indicacao nome={paciente.primeiro_nome} protocolo={protocolo} />
        <AvaliacaoGoogle />
      </div>
    </>
  )
}

function ItemAjuda({ icone, titulo, texto, href, onClick }) {
  const conteudo = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-petroleo-claro text-petroleo">
        <Icone nome={icone} tamanho={21} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-extrabold text-petroleo-escuro">{titulo}</span>
        <span className="block text-pretty text-[15px] leading-snug text-cinza-600">{texto}</span>
      </span>
      <Icone nome="seta" tamanho={18} className="shrink-0 text-cinza-400" />
    </>
  )
  const cls = 'flex w-full items-center gap-3 p-4 text-left'
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{conteudo}</a>
  ) : (
    <button type="button" onClick={onClick} className={cls}>{conteudo}</button>
  )
}

function BotaoSessao({ ativo, onClick, titulo, sub }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={ativo}
      className={`w-40 shrink-0 snap-start rounded-[18px] p-3.5 text-left transition ${ativo ? 'bg-petroleo-escuro text-white shadow-palco' : 'bg-white text-tinta shadow-cartao'}`}
    >
      <div className="text-sm font-extrabold">{titulo}</div>
      <div className={`mt-1 line-clamp-2 text-xs ${ativo ? 'text-white/75' : 'text-cinza-600'}`}>{sub}</div>
    </button>
  )
}

// ---------------------------------------------------------------- avaliação

function temValor(i) {
  const v = i.valor
  if (v == null || v === '') return false
  if (Array.isArray(v)) return v.length > 0
  if (i.tipo === 'sim_nao_texto') return v.resposta === 'sim' || v.resposta === 'nao'
  return true
}

// ---------------------------------------------------------------- evolução

function Evolucao({ sessoes, checkins }) {
  const primeira = sessoes[0]
  const ultima = sessoes.at(-1)
  const ultimoCheckin = checkins?.at?.(-1)

  return (
    <>
      {sessoes.length === 1 && (
        <div className={`p-6 ${cartao}`}>
          <h2 className="titulo text-[23px] text-petroleo-escuro">Dor na consulta</h2>
          <p className="mt-1 text-[15px] text-cinza-600">Na sua consulta de {formatarData(primeira.data)}:</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <BlocoDor rotulo="Ao chegar" valor={primeira.dor_antes} />
            <BlocoDor rotulo="Ao sair" valor={primeira.dor_depois} />
          </div>
          <p className="mt-4 text-xs text-cinza-600">O gráfico aparece a partir da segunda consulta.</p>
        </div>
      )}
      {sessoes.length > 1 && (
        <div className={`p-5 ${cartao}`}>
          <h2 className="titulo text-[23px] text-petroleo-escuro">Dor na chegada</h2>
          <p className="apoio mt-0.5 text-[16px] leading-snug text-petroleo">em {sessoes.length} consultas</p>
          <div className="mt-2 flex items-end justify-between gap-3">
            <div className="flex items-baseline gap-2 text-petroleo-escuro">
              <span className="titulo text-[59px]"><Contador valor={primeira.dor_antes} /></span>
              <span className="self-center text-[26px] font-semibold leading-none text-fio">→</span>
              <span className="titulo text-[59px] text-petroleo"><Contador valor={ultima.dor_antes} /></span>
              <span className="text-[17px] font-semibold text-cinza-600">/10</span>
            </div>
            <div className="pb-3 text-right text-[13px] font-medium leading-snug text-cinza-600">
              Última consulta<br /><span className="text-[14px] font-bold text-petroleo-escuro">{formatarData(ultima.data)}</span>
            </div>
          </div>
          <div className="mt-3">
            <GraficoEvolucao sessoes={sessoes} />
          </div>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-cinza-600">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-petroleo" /> 0 a 3</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-destaque" /> 4 a 6</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-laranja" /> 7 a 10</span>
          </div>
          {ultima.dor_depois != null && (
            <div className="mt-5 flex items-center justify-between gap-3 border-t border-cinza-100 pt-4 text-[15px] max-[350px]:text-[14px]">
              <span className="text-cinza-600">Na saída da última consulta</span>
              <span className="font-extrabold text-petroleo-escuro">{ultima.dor_depois}/10</span>
            </div>
          )}
        </div>
      )}
      {ultimoCheckin && (
        <div className={`mt-4 p-5 ${cartao}`}>
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-petroleo-claro text-petroleo">
              <Icone nome="casa" tamanho={21} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-balance font-extrabold leading-snug text-petroleo-escuro">Último <span className="whitespace-nowrap">check-in</span> em casa</span>
              <span className="mt-0.5 block text-sm text-cinza-600">{formatarData(String(ultimoCheckin.data).slice(0, 10))}</span>
            </span>
            <span className="titulo shrink-0 text-[27px] text-petroleo">{ultimoCheckin.dor}<span className="font-sans text-[15px] font-semibold text-cinza-600">/10</span></span>
          </div>
          {checkins.length > 1 && <CheckinsAnteriores checkins={checkins} />}
        </div>
      )}
    </>
  )
}

function BlocoDor({ rotulo, valor }) {
  if (valor == null) return <div />
  return (
    <div className="rounded-2xl bg-papel p-4">
      <div className="text-[11px] font-bold text-cinza-600">{rotulo}</div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="titulo text-[41px] text-petroleo-escuro"><Contador valor={valor} /></span>
        <span className="text-sm font-semibold text-cinza-600">/10</span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- indicação

function Indicacao({ nome, protocolo }) {
  const [story, setStory] = useState(false)
  const telefone = '(35) 99873-2804'
  const mensagem =
    `Oi! Faço acompanhamento de quiropraxia com o Dr. Pablo Andrade, fisioterapeuta em Três Pontas. ` +
    `Se você sente dor nas costas, vale conversar com ele. WhatsApp: ${telefone} https://wa.me/${WHATSAPP_CONSULTORIO}`
  return (
    <div className="relative overflow-hidden rounded-[20px] bg-petroleo-escuro p-7 text-white">
      <img src="/marca/simbolo.webp" alt="" aria-hidden="true" className="pointer-events-none absolute -right-10 -top-6 h-56 opacity-[0.08] invert" />
      <p className="apoio text-[15px] leading-snug text-destaque">Indique</p>
      <h2 className="titulo mt-3 text-[34px]">
        Conhece alguém que vive com dor nas costas?
      </h2>
      <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-white/75">
        {nome}, envie o contato do Dr. Pablo para quem precisa. A mensagem já vai pronta.
      </p>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(mensagem)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-6 flex h-14 w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-2xl bg-destaque px-5 text-base font-extrabold text-petroleo-escuro shadow-acao transition active:scale-[0.98] motion-reduce:transition-none max-[350px]:gap-2 max-[350px]:px-2 max-[350px]:text-[14.5px] sm:mr-3 sm:inline-flex sm:w-auto sm:align-top"
      >
        <Icone nome="whatsapp" tamanho={22} />
        Indicar pelo WhatsApp
      </a>
      <button
        type="button"
        onClick={() => setStory(true)}
        className="mt-3 flex h-14 w-full items-center justify-center gap-2.5 whitespace-nowrap rounded-2xl border-2 border-white/20 px-5 text-base font-bold text-white max-[350px]:text-[14.5px] sm:mt-6 sm:inline-flex sm:w-auto sm:align-top"
      >
        <Icone nome="compartilhar" tamanho={20} />
        Postar no story
      </button>
      {story && <CompartilharStory protocolo={protocolo} aoFechar={() => setStory(false)} />}
    </div>
  )
}

// ---------------------------------------------------------------- avaliação no Google

function Estrelas() {
  return (
    <div className="flex gap-0.5" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} width="18" height="18" viewBox="0 0 24 24" fill="#FFCD53">
          <path d="m12 2.8 2.8 5.7 6.3.9-4.6 4.4 1.1 6.2L12 17l-5.6 3 1.1-6.2L2.9 9.4l6.3-.9z" />
        </svg>
      ))}
    </div>
  )
}

// Cartão que abre por cima de tudo sempre que o paciente entra no link.
function PedidoAvaliacaoGoogle({ nome, aoFechar }) {
  useEffect(() => {
    const tecla = (e) => e.key === 'Escape' && aoFechar()
    window.addEventListener('keydown', tecla)
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', tecla)
      document.body.style.overflow = antes
    }
  }, [aoFechar])
  const avaliar = () => {
    try {
      localStorage.setItem('pp_avaliou_google', '1')
    } catch { /* sem armazenamento */ }
    setTimeout(aoFechar, 300)
  }
  return (
    <div className="nao-imprimir fixed inset-0 z-[60] flex items-end justify-center bg-petroleo-escuro/70 p-4 pb-[calc(16px+env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-labelledby="titulo-google">
      <div className="tela-entra relative w-full max-w-md overflow-hidden rounded-[20px] bg-white shadow-2xl">
        <button type="button" onClick={aoFechar} aria-label="Fechar" className="absolute right-2.5 top-2.5 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white">
          <Icone nome="x" tamanho={20} />
        </button>
        <div className="relative overflow-hidden bg-petroleo-escuro px-6 pb-6 pt-7 text-white">
          <img src="/marca/simbolo.webp" alt="" aria-hidden="true" className="pointer-events-none absolute -right-10 -top-6 h-44 opacity-[0.08] invert" />
          <Pablo pose="carinho" className="absolute -bottom-9 right-10 h-[176px] w-auto max-[379px]:right-3" />
          <div className="relative min-h-[118px]">
            <Estrelas />
            <h2 id="titulo-google" className="titulo mt-3 max-w-[56%] text-[27px] max-[379px]:text-[23px]">
              {nome ? `${nome}, me ajuda com 1\u00a0minutinho?` : 'Me ajuda com 1\u00a0minutinho?'}
            </h2>
          </div>
        </div>
        <div className="px-6 pb-6 pt-5">
          <p className="text-[16px] leading-relaxed text-cinza-600">
            Sua avaliação no Google ajuda outras pessoas com dor a encontrar o consultório. Para mim faz uma diferença enorme.
          </p>
          <a
            href={TEXTOS.linkAvaliacaoGoogle}
            target="_blank"
            rel="noopener noreferrer"
            onClick={avaliar}
            className="mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-destaque text-base font-extrabold text-petroleo-escuro shadow-acao"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="m12 2.8 2.8 5.7 6.3.9-4.6 4.4 1.1 6.2L12 17l-5.6 3 1.1-6.2L2.9 9.4l6.3-.9z" />
            </svg>
            Avaliar no Google
          </a>
          <button type="button" onClick={aoFechar} className="mt-2 flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl text-[15px] font-bold text-petroleo">
            Agora não, entrar no site <Icone nome="seta" tamanho={17} />
          </button>
        </div>
      </div>
    </div>
  )
}

// Primeira coisa do link: pedido de avaliação no Google (o mesmo para todos os pacientes).
// Fica sempre visível: tocar no botão não garante que a pessoa terminou a avaliação.
function AvaliacaoGoogle() {
  const CHAVE = 'pp_avaliou_google'
  const [avaliou, setAvaliou] = useState(() => {
    try {
      return localStorage.getItem(CHAVE) === '1'
    } catch {
      return false
    }
  })
  const marcar = () => {
    setAvaliou(true)
    try {
      localStorage.setItem(CHAVE, '1')
    } catch {
      /* sem armazenamento */
    }
  }

  return (
    <div className="rounded-[20px] border border-destaque/40 bg-white p-5 text-petroleo-escuro">
      <Estrelas />
      <h2 className="titulo mt-3 text-[25px]">Faça uma avaliação e me ajude no Google</h2>
      <p className="mt-1.5 text-[15px] leading-relaxed text-cinza-600">
        Leva menos de um minuto e ajuda outras pessoas com dor nas costas a encontrar atendimento.
      </p>
      <a
        href={TEXTOS.linkAvaliacaoGoogle}
        target="_blank"
        rel="noopener noreferrer"
        onClick={marcar}
        className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-destaque text-base font-extrabold text-petroleo-escuro shadow-acao"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="m12 2.8 2.8 5.7 6.3.9-4.6 4.4 1.1 6.2L12 17l-5.6 3 1.1-6.2L2.9 9.4l6.3-.9z" />
        </svg>
        Avaliar no Google
      </a>
      {avaliou && <p className="mt-3 text-center text-sm font-semibold text-petroleo">Obrigado pela avaliação! Ela ajuda muito.</p>}
    </div>
  )
}
