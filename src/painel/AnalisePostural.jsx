import { useEffect, useState } from 'react'
import { urlsFotosPosturais } from '../lib/api.js'
import Icone from '../components/ui/Icone.jsx'
import FotoAnotada, { ListaMedidas } from '../components/postura/FotoAnotada.jsx'
import MapaAchados from '../components/postura/MapaAchados.jsx'
import AntesDepois from '../components/postura/AntesDepois.jsx'
import { AchadosDetalhados, AlinhamentoAmpliado, CabecalhoRelatorio, CadeiasPosturais, Indicadores, PlanoTratamento, PontosFortes } from '../components/postura/RelatorioPostural.jsx'
import { nomeVista } from '../lib/postura.js'
import { cuidadoso, simplificar } from '../lib/linguagem.js'

// Endereço de cada foto: prévia local, link já pronto (link do paciente) ou link temporário do painel.
function useUrls(fotos) {
  const [urls, setUrls] = useState({})
  const chave = fotos.map((f) => f.caminho || '').join('|')
  useEffect(() => {
    const caminhos = fotos.filter((f) => !f.previa && !f.url && f.caminho).map((f) => f.caminho)
    if (caminhos.length) urlsFotosPosturais(caminhos).then(setUrls)
  }, [chave]) // eslint-disable-line react-hooks/exhaustive-deps
  return (f) => f.previa || f.url || urls[f.caminho]
}

// Fotos com a avaliação biomecânica desenhada (grade, prumo, pontos, ângulos) e as medidas.
// Com `aoMudarMarcacao`, a foto ampliada deixa arrastar os pontos para corrigir.
export function FotosPosturais({ fotos, marcacoes = [], aoMudarMarcacao, carrossel = false, escanear = false }) {
  const src = useUrls(fotos)
  const [aberta, setAberta] = useState(null)
  if (!fotos.length) return null
  const m = aberta != null ? marcacoes[aberta] : null
  return (
    <>
      <div className={carrossel ? 'sem-barra -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1' : 'grid grid-cols-2 gap-3 sm:grid-cols-3'}>
        {fotos.map((f, i) => (
          <div key={i} className={`quebra-evitar overflow-hidden rounded-2xl border border-cinza-100 bg-white ${carrossel ? 'w-[62%] shrink-0 snap-start sm:w-[34%]' : ''}`}>
            <button type="button" onClick={() => setAberta(i)} className="block w-full text-left" aria-label={`Ampliar foto ${i + 1}`}>
              {src(f) ? (
                marcacoes[i] ? <FotoAnotada src={src(f)} marcacao={marcacoes[i]} mostrarRotulos={false} escanear={escanear} /> : <img src={src(f)} alt={f.vista} className="w-full" />
              ) : (
                <div className="aspect-[3/4] w-full animate-pulse bg-cinza-100" />
              )}
            </button>
            <div className="p-2">
              <div className="flex items-baseline justify-between gap-1">
                <span className="text-xs font-extrabold text-petroleo-escuro">{nomeVista(marcacoes[i], f.vista)}</span>
                <span className="text-[10px] font-bold text-cinza-400">{i + 1}</span>
              </div>
              {marcacoes[i] && <div className="mt-1"><ListaMedidas marcacao={marcacoes[i]} /></div>}
            </div>
          </div>
        ))}
      </div>

      {aberta != null && (
        <div className="nao-imprimir fixed inset-0 z-50 overflow-y-auto bg-[#020f11]/90 p-3 backdrop-blur-sm" onClick={() => setAberta(null)}>
          <div className="mx-auto max-w-lg rounded-3xl border border-[#7FE7DC]/15 bg-[#06272a] p-3 text-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="font-bold">
                <span className="text-[#7FE7DC]">Foto {aberta + 1}</span> · {nomeVista(m, fotos[aberta].vista)}
              </span>
              <div className="flex gap-1">
                <button type="button" disabled={aberta === 0} onClick={() => setAberta(aberta - 1)} className="rounded-lg p-2 text-[#7FE7DC] disabled:opacity-30" aria-label="Foto anterior"><Icone nome="voltar" tamanho={18} /></button>
                <button type="button" disabled={aberta === fotos.length - 1} onClick={() => setAberta(aberta + 1)} className="rounded-lg p-2 text-[#7FE7DC] disabled:opacity-30" aria-label="Próxima foto"><Icone nome="seta" tamanho={18} /></button>
                <button type="button" onClick={() => setAberta(null)} className="rounded-lg p-2 text-white/70" aria-label="Fechar"><Icone nome="x" tamanho={18} /></button>
              </div>
            </div>
            {src(fotos[aberta]) && (
              m ? (
                <FotoAnotada
                  key={aberta}
                  src={src(fotos[aberta])}
                  marcacao={m}
                  aoMudar={aoMudarMarcacao ? (nova) => aoMudarMarcacao(aberta, nova) : undefined}
                  className="[&>div:first-child]:rounded-2xl"
                  controles
                />
              ) : (
                <img src={src(fotos[aberta])} alt="" className="w-full rounded-2xl" />
              )
            )}
            {aoMudarMarcacao && m && <p className="mt-2 text-xs text-white/60">Pontos estimados pela IA. Arraste um ponto para corrigir; as medidas mudam na hora.</p>}
            {m && <div className="mt-3 rounded-2xl bg-white/[0.05] p-3"><ListaMedidas marcacao={m} escuro /></div>}
            {m?.achados?.length > 0 && m.tipo !== 'adams' && (
              <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-white/85">
                {m.achados.map((a, k) => <li key={k}>{a.achado}</li>)}
              </ul>
            )}
            {m?.observacao && <p className="mt-2 text-xs italic text-white/50">{m.observacao}</p>}
          </div>
        </div>
      )}
    </>
  )
}

// Legenda dos traçados (as cores seguem o tamanho da diferença medida).
export function LegendaTracado({ paciente = false, impressao = false }) {
  const item = (cor, texto, tracejado = false) => (
    <span className="flex items-center gap-1.5">
      <span className="inline-block h-0 w-4 border-t-2" style={{ borderColor: cor, borderStyle: tracejado ? 'dashed' : 'solid' }} />
      {texto}
    </span>
  )
  return (
    <div className={`flex flex-wrap gap-x-3 gap-y-1 leading-relaxed ${impressao ? 'text-[8pt] text-[#5C6668]' : 'text-[11px] text-cinza-600'}`}>
      {item('#FFCD53', 'linha de prumo', true)}
      {item('#7FE7DC', 'eixo do corpo')}
      <span className="flex items-center gap-1">
        diferença:
        {['#3DDC97', '#FFCD53', '#FF9F43', '#FF5A5F'].map((c) => <span key={c} className="inline-block h-2 w-2 rounded-full" style={{ background: c }} />)}
        <span>(menor → maior)</span>
      </span>
      <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full border border-dashed border-cinza-400" /> posição ideal</span>
      {!paciente && !impressao && <span>Toque numa foto para ampliar.</span>}
    </div>
  )
}

// Versão do paciente em 5 partes que abrem e fecham. A primeira já vem aberta.
const SECOES = [
  { id: 'resumo', titulo: 'Resumo da avaliação', sub: 'O essencial em poucas linhas', icone: 'documento' },
  { id: 'corpo', titulo: 'Meu corpo', sub: 'Onde estão os pontos observados', icone: 'usuario' },
  { id: 'fotos', titulo: 'Minhas fotos', sub: 'As fotos com as linhas de referência', icone: 'camera' },
  { id: 'plano', titulo: 'O que vamos trabalhar', sub: 'Os exercícios ligados a cada ponto', icone: 'alvo' },
  { id: 'detalhe', titulo: 'Análise detalhada', sub: 'Cada ponto e cada medida, para quem gosta de detalhe', icone: 'grafico' }
]

function VersaoPaciente({ cabecalho, resumo, fortes, corpo, fotos, plano, detalhe, temFotos, temPlano }) {
  const [aberta, setAberta] = useState('resumo')
  const conteudo = {
    resumo: (
      <>
        {cabecalho}
        {resumo}
        {fortes}
      </>
    ),
    corpo,
    fotos,
    plano,
    detalhe
  }
  const visiveis = SECOES.filter((s) => (s.id !== 'fotos' || temFotos) && (s.id !== 'plano' || temPlano))
  return (
    <div className="space-y-2.5">
      <div className="rounded-2xl border border-petroleo/15 bg-white p-3.5 text-[13.5px] leading-relaxed text-cinza-600">
        <strong className="text-petroleo-escuro">Como ler esta análise.</strong> As fotos mostram como o corpo estava naquele momento. Elas
        não mostram a causa da dor. O que aparece aqui como possível ligação é uma hipótese, que o Dr. Pablo confirma no exame do consultório.
      </div>
      {visiveis.map((s, k) => {
        const aberto = aberta === s.id
        return (
          <section key={s.id} className="overflow-hidden rounded-[22px] bg-white shadow-[0_1px_0_rgba(0,0,0,0.04)]">
            <button
              type="button"
              onClick={() => setAberta(aberto ? null : s.id)}
              aria-expanded={aberto}
              className="flex w-full items-center gap-3 p-4 text-left"
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${aberto ? 'bg-petroleo text-white' : 'bg-petroleo-claro text-petroleo'}`}>
                <Icone nome={s.icone} tamanho={19} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-extrabold uppercase tracking-[0.16em] text-petroleo/70">Parte {k + 1}</span>
                <span className="block text-[17px] font-extrabold leading-tight text-petroleo-escuro">{s.titulo}</span>
                <span className="block text-[13px] text-cinza-600">{s.sub}</span>
              </span>
              <Icone nome={aberto ? 'cima' : 'baixo'} tamanho={20} className="shrink-0 text-petroleo" />
            </button>
            {aberto && <div className="space-y-3 px-2.5 pb-4 sm:px-4">{conteudo[s.id]}</div>}
          </section>
        )
      })}
    </div>
  )
}

// Análise postural completa: cabeçalho com os números, fotos marcadas, alinhamento ampliado,
// indicadores com faixas de cor, mapa do corpo, resumo e achados detalhados por região.
// `aoRemover(i)` (opcional) deixa o Dr. Pablo tirar um achado antes de salvar.
// `paciente`: versão do link (sem botões de edição). `anterior`: { data, marcacoes } da avaliação postural anterior.
export default function AnalisePostural({ postura, fotos = [], marcacoes = [], aoRemover, aoMudarMarcacao, paciente = false, data, anterior = null, exercicios = [] }) {
  if (!postura) return null
  const temMarcacao = marcacoes.some(Boolean)
  const n = postura.achados.length
  const resumo = postura.resumo && (
    <div className="quebra-evitar rounded-3xl border border-petroleo/15 bg-petroleo-claro/60 p-4">
      <div className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-petroleo">{paciente ? 'Em poucas palavras' : 'Resumo'}</div>
      <p className={`mt-1.5 leading-relaxed text-tinta ${paciente ? 'text-[15px] font-semibold' : 'text-sm'}`}>{paciente ? cuidadoso(postura.resumo_paciente || simplificar(postura.resumo)) : postura.resumo}</p>
    </div>
  )
  const tituloAchados = n > 0 && (
    <div className="flex items-baseline justify-between px-1 pt-1">
      <h3 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-petroleo">{paciente ? 'O que encontramos' : 'Achados, da cabeça aos pés'}</h3>
      <span className="text-[11px] font-bold text-cinza-400">{n} {paciente ? (n === 1 ? 'ponto' : 'pontos') : ''}</span>
    </div>
  )
  const fortes = <PontosFortes itens={postura.pontos_fortes || []} paciente={paciente} />
  const cadeias = <CadeiasPosturais cadeias={postura.cadeias || []} achados={postura.achados} paciente={paciente} />
  const plano = <PlanoTratamento plano={postura.plano || []} exercicios={exercicios} paciente={paciente} />
  const achados = <AchadosDetalhados achados={postura.achados} marcacoes={marcacoes} aoRemover={aoRemover} paciente={paciente} exercicios={exercicios} />
  const medidasTecnicas = temMarcacao && (
    <>
      {paciente && (
        <div className="px-1 pt-3">
          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-petroleo">Todas as medidas</h3>
          <p className="mt-0.5 text-[12.5px] text-cinza-600">Para quem gosta de detalhe: cada número que tiramos das suas fotos.</p>
        </div>
      )}
      <AlinhamentoAmpliado marcacoes={marcacoes} paciente={paciente} />
      <Indicadores marcacoes={marcacoes} anterior={anterior} />
    </>
  )
  return (
    <div className="space-y-3">
      {!paciente && (
        <>
          <CabecalhoRelatorio postura={postura} marcacoes={marcacoes} fotos={fotos} data={data} />
          <FotosPosturais fotos={fotos} marcacoes={marcacoes} aoMudarMarcacao={aoMudarMarcacao} />
          {temMarcacao && <LegendaTracado />}
        </>
      )}
      {paciente ? (
        <VersaoPaciente
          cabecalho={<CabecalhoRelatorio postura={postura} marcacoes={marcacoes} fotos={fotos} data={data} paciente />}
          resumo={resumo}
          fortes={fortes}
          corpo={<><MapaAchados achados={postura.achados} />{cadeias}</>}
          fotos={
            <>
              <FotosPosturais fotos={fotos} marcacoes={marcacoes} carrossel escanear />
              {fotos.length > 1 && <p className="text-[11px] text-cinza-400">Deslize para ver as {fotos.length} fotos. Toque numa foto para ampliar.</p>}
              {temMarcacao && <LegendaTracado paciente />}
              {anterior?.fotos?.length > 0 && <AntesDepois atual={{ fotos, marcacoes, data }} anterior={anterior} />}
            </>
          }
          plano={plano}
          detalhe={<>{tituloAchados}{achados}{medidasTecnicas}</>}
          temFotos={fotos.length > 0}
          temPlano={(postura.plano || []).length > 0}
        />
      ) : (
        <>
          {medidasTecnicas}
          <MapaAchados achados={postura.achados} />
          {resumo}
          {fortes}
          {cadeias}
          {n === 0 && <p className="text-sm text-cinza-600">Nenhum achado postural registrado.</p>}
          {tituloAchados}
          {achados}
          {plano}
        </>
      )}
      {postura.limitacoes && (
        <p className="rounded-xl bg-cinza-50 p-2.5 text-xs leading-relaxed text-cinza-600">
          <strong>{paciente ? 'Sobre as fotos:' : 'Limitações das fotos:'}</strong> {paciente ? simplificar(postura.limitacoes) : postura.limitacoes}
        </p>
      )}
      <p className="px-1 text-[10.5px] leading-relaxed text-cinza-400">
        Medidas estimadas a partir de pontos marcados nas fotos: são observações para acompanhar a evolução, não um diagnóstico.
      </p>
    </div>
  )
}
