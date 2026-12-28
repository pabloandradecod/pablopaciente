import { formatarData } from '../lib/datas.js'
import { urlFoto } from '../lib/api.js'
import { TEXTOS } from '../lib/textos.js'
import { formatarTelefone, WHATSAPP_CONSULTORIO } from '../lib/whatsapp.js'
import MapaColuna from '../components/coluna/MapaColuna.jsx'
import { nomeSegmento, TODOS_CODIGOS } from '../components/coluna/segmentos.js'
import { paraLista } from '../components/ui/Campo.jsx'
import FotoAnotada, { ListaMedidas } from '../components/postura/FotoAnotada.jsx'
import { MiniCorpo, SilhuetaAchados } from '../components/postura/MapaAchados.jsx'
import { LegendaTracado } from '../painel/AnalisePostural.jsx'
import { nomeVista } from '../lib/postura.js'
import { tituloSimples } from '../lib/linguagem.js'
import { formatarDia, minutosDoProtocolo, situacaoProtocolo } from '../lib/protocolo.js'

// Versão para impressão / PDF do resumo do paciente.
// parte: 'completo' (para o médico) ou 'exercicios' (para o educador físico).

const PET = '#006B68'
const ESC = '#0A383A'
const OURO = '#FFCD53'
const COR_INT = { Leve: '#E0A800', Moderada: '#F07F1A', Acentuada: '#E5484D' }
const COR_INT_MAPA = { Leve: '#FFCD53', Moderada: '#FF9F43', Acentuada: '#FF5A5F' }

function valorTexto(item) {
  const v = item.valor
  if (v == null || v === '') return null
  if (item.tipo === 'escala') return `${v} de 10`
  if (item.tipo === 'multipla') return paraLista(v).join(', ')
  if (item.tipo === 'sim_nao') return v === 'sim' ? 'Sim' : 'Não'
  if (item.tipo === 'sim_nao_texto') {
    const extras = [...paraLista(v.opcoes), ...(v.detalhe ? [v.detalhe] : [])]
    return v.resposta === 'sim' ? `Sim${extras.length ? `: ${extras.join(', ')}` : ''}` : 'Não'
  }
  return String(v)
}

function capa(video) {
  return video?.startsWith('galeria/') || video?.startsWith('videos-exercicios/') ? `/${video.replace(/\.mp4$/, '.webp')}` : null
}
// Foto do exercício para o PDF: a do meio da sequência (posição do movimento).
function fotoPdf(fotos) {
  const f = fotos?.length ? fotos[fotos.length > 2 ? 1 : fotos.length - 1] : null
  return f ? urlFoto(f) : null
}
const imagemExercicio = (e) => (e.video_path?.startsWith('videos-exercicios/') ? capa(e.video_path) : fotoPdf(e.fotos) || capa(e.video_path))

// ------------------------------------------------------------ peças

function Secao({ numero, titulo, sub, novaPagina = false, primeiro = null, children }) {
  // "primeiro": o bloco que fica preso ao título (o título nunca sobra sozinho no pé da página).
  const cabeca = (
    <>
      <div className="flex items-end gap-3">
        <span
          className="flex h-[11mm] w-[11mm] shrink-0 items-center justify-center rounded-[3.2mm] text-[13pt] font-black"
          style={{ background: ESC, color: OURO }}
        >
          {numero}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[17pt] font-black leading-none tracking-tight" style={{ color: ESC }}>
            {titulo}
          </h2>
          {sub && <p className="mt-[1.2mm] text-[8.8pt] font-medium text-[#6B8284]">{sub}</p>}
        </div>
      </div>
      <div className="mb-[4.5mm] mt-[3mm] h-[0.6mm] rounded-full" style={{ background: `linear-gradient(90deg, ${OURO} 0 14%, #E3EEEF 14% 100%)` }} />
    </>
  )
  return (
    <section className={`mt-[9mm] ${novaPagina ? 'pdf-nova-pagina' : ''}`}>
      {primeiro ? (
        <div className="pdf-bloco">
          {cabeca}
          {primeiro}
        </div>
      ) : (
        <div className="pdf-cabeca">{cabeca}</div>
      )}
      {children}
    </section>
  )
}

function Rotulo({ children, className = '' }) {
  return <div className={`text-[7.2pt] font-extrabold uppercase tracking-[0.16em] text-[#6B8284] ${className}`}>{children}</div>
}

function Escala({ valor }) {
  const n = Math.max(0, Math.min(10, Number(valor) || 0))
  const cor = n >= 7 ? '#E5484D' : n >= 4 ? '#F07F1A' : '#1BA672'
  return (
    <div className="mt-[1.6mm] flex items-center gap-[2mm]">
      <div className="flex flex-1 gap-[0.7mm]">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className="h-[2.2mm] flex-1 rounded-[0.6mm]" style={{ background: i < n ? cor : '#E3EEEF' }} />
        ))}
      </div>
      <span className="text-[12pt] font-black leading-none" style={{ color: cor }}>
        {n}
        <span className="text-[7.5pt] text-[#8AA0A2]">/10</span>
      </span>
    </div>
  )
}

// Gráfico de barras da dor antes e depois de cada sessão.
function GraficoDor({ sessoes }) {
  const lista = sessoes.filter((s) => s.dor_antes != null || s.dor_depois != null).slice(-12)
  if (!lista.length) return null
  const L = 520
  const A = 150
  const base = 122
  const passo = L / lista.length
  const larg = Math.min(16, passo / 3.2)
  const y = (v) => base - (Number(v) || 0) * 10.4
  return (
    <svg viewBox={`0 0 ${L + 34} ${A}`} className="block h-auto w-full">
      {[0, 5, 10].map((v) => (
        <g key={v}>
          <line x1="28" x2={L + 30} y1={y(v)} y2={y(v)} stroke="#E3EEEF" strokeWidth="1" strokeDasharray={v ? '3 4' : '0'} />
          <text x="20" y={y(v) + 3.5} fontSize="9" fontWeight="700" fill="#8AA0A2" textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      {lista.map((s, i) => {
        const cx = 30 + passo * i + passo / 2
        return (
          <g key={i}>
            {s.dor_antes != null && <rect x={cx - larg - 1.5} y={y(s.dor_antes)} width={larg} height={base - y(s.dor_antes)} rx="3" fill="#F2B8A9" />}
            {s.dor_depois != null && <rect x={cx + 1.5} y={y(s.dor_depois)} width={larg} height={base - y(s.dor_depois)} rx="3" fill={PET} />}
            {s.dor_antes != null && (
              <text x={cx - larg / 2 - 1.5} y={y(s.dor_antes) - 3} fontSize="8.5" fontWeight="800" fill="#C2573E" textAnchor="middle">
                {s.dor_antes}
              </text>
            )}
            {s.dor_depois != null && (
              <text x={cx + larg / 2 + 1.5} y={y(s.dor_depois) - 3} fontSize="8.5" fontWeight="800" fill={ESC} textAnchor="middle">
                {s.dor_depois}
              </text>
            )}
            <text x={cx} y={base + 14} fontSize="8.5" fontWeight="700" fill="#6B8284" textAnchor="middle">
              {formatarData(s.data).slice(0, 5)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function Escadinha({ st, claro = false }) {
  const n = st.semanas.length
  return (
    <div className="flex items-end gap-[1.2mm]">
      {st.semanas.map((w, i) => {
        const pct = Math.min(100, (w.feitos / w.meta) * 100)
        return (
          <div key={w.numero} className="flex min-w-0 flex-1 flex-col items-center">
            <div
              className="relative w-full overflow-hidden rounded-t-[1.6mm] rounded-b-[0.8mm]"
              style={{ height: `${6 + ((i + 1) / n) * 14}mm`, background: claro ? '#E3EEEF' : 'rgba(255,255,255,0.1)' }}
            >
              <div className="absolute inset-x-0 bottom-0" style={{ height: `${pct}%`, background: `linear-gradient(0deg, ${OURO}, #FFE08A)` }} />
            </div>
            <span className={`mt-[0.8mm] text-[6.8pt] font-bold ${claro ? 'text-[#6B8284]' : 'text-white/55'}`}>S{w.numero}</span>
          </div>
        )
      })}
    </div>
  )
}

function CartaoProtocolo({ protocolo, exercicios }) {
  const st = situacaoProtocolo(protocolo)
  if (!st) return null
  const minutos = minutosDoProtocolo(protocolo, exercicios)
  const ao = protocolo.ao_final === 'contato' ? 'Contato do Dr. Pablo' : 'Reavaliação'
  return (
    <div
      className="pdf-bloco mb-[4mm] grid grid-cols-[1.15fr_1fr] gap-[5mm] rounded-[5mm] p-[5mm] text-white"
      style={{ background: `radial-gradient(120% 140% at 100% 0%, #127078 0%, ${ESC} 55%, #062A2C 100%)` }}
    >
      <div>
        <Rotulo className="!text-[#7FE7DC]">Protocolo de exercícios</Rotulo>
        <div className="mt-[1.5mm] text-[15pt] font-black leading-tight">
          {st.semanas.length} {st.semanas.length === 1 ? 'semana' : 'semanas'} · {st.porSemana}× por semana
        </div>
        <div className="mt-[3mm] grid grid-cols-3 gap-[2mm]">
          {[
            [`${minutos} min`, 'por dia, em média'],
            [`${formatarDia(st.inicio)}–${formatarDia(st.fim)}`, 'período'],
            [ao, 'no final'],
          ].map(([v, r]) => (
            <div key={r} className="rounded-[2.5mm] border border-white/10 bg-white/[0.06] px-[2.5mm] py-[2mm]">
              <div className="text-[9.5pt] font-black leading-tight" style={{ color: OURO }}>
                {v}
              </div>
              <div className="mt-[0.6mm] text-[7pt] font-semibold text-white/60">{r}</div>
            </div>
          ))}
        </div>
      </div>
      <div>
        <div className="flex items-baseline justify-between">
          <Rotulo className="!text-white/55">Escadinha</Rotulo>
          <span className="text-[10pt] font-black" style={{ color: OURO }}>
            {st.feitos}/{st.total} dias
          </span>
        </div>
        <div className="mt-[2.5mm]">
          <Escadinha st={st} />
        </div>
      </div>
    </div>
  )
}

function CartaoExercicio({ e, k }) {
  const img = imagemExercicio(e)
  return (
    <div className="pdf-bloco overflow-hidden rounded-[4mm] border border-[#E3EEEF] bg-white">
      <div className="relative flex h-[36mm] items-center justify-center bg-[#F3F8F8]">
        {img ? <img src={img} alt="" className="h-full w-full object-contain" /> : <span className="text-[26pt] font-black text-[#C9DADB]">{k + 1}</span>}
        <span
          className="absolute left-[2.5mm] top-[2.5mm] flex h-[7mm] w-[7mm] items-center justify-center rounded-[2mm] text-[10pt] font-black"
          style={{ background: OURO, color: ESC }}
        >
          {k + 1}
        </span>
      </div>
      <div className="p-[3.5mm]">
        <div className="text-[10.5pt] font-black leading-tight" style={{ color: ESC }}>
          {e.nome}
        </div>
        <div className="mt-[1.8mm] flex flex-wrap gap-[1.5mm]">
          <span className="rounded-full px-[2.5mm] py-[0.8mm] text-[8pt] font-extrabold text-white" style={{ background: PET }}>
            {e.series} {Number(e.series) === 1 ? 'série' : 'séries'}
          </span>
          <span className="rounded-full bg-[#EAF4F4] px-[2.5mm] py-[0.8mm] text-[8pt] font-extrabold" style={{ color: ESC }}>
            {e.reps}
          </span>
        </div>
        {e.objetivo && (
          <p className="mt-[2mm] text-[8.3pt] font-semibold leading-snug" style={{ color: PET }}>
            <b>Para que serve:</b> {e.objetivo}
          </p>
        )}
        {e.instrucoes && <p className="mt-[2mm] text-[8.6pt] leading-[1.45] text-[#3D5153]">{e.instrucoes}</p>}
        {e.observacao && (
          <p className="mt-[2mm] rounded-[2mm] border border-[#F4DB8A] bg-[#FFF6DC] px-[2.5mm] py-[1.5mm] text-[8pt] leading-snug text-[#5d4a0c]">
            <b>Atenção:</b> {e.observacao}
          </p>
        )}
      </div>
    </div>
  )
}

function CartaoTreino({ t, className = '' }) {
  return (
    <div className={`pdf-bloco overflow-hidden ${className} rounded-[4mm] border border-[#E3EEEF]`}>
      <div className="flex items-center gap-[3.5mm] px-[4mm] py-[2.8mm] text-white" style={{ background: `linear-gradient(90deg, ${ESC}, ${PET})` }}>
        <span className="flex h-[10mm] w-[10mm] items-center justify-center rounded-[2.8mm] text-[16pt] font-black" style={{ background: OURO, color: ESC }}>
          {t.letra}
        </span>
        <div className="flex-1">
          <div className="text-[11.5pt] font-black leading-tight">Treino {t.letra}</div>
          {t.foco && <div className="text-[8pt] font-semibold text-white/70">{t.foco}</div>}
        </div>
        <span className="text-[8pt] font-bold text-white/70">{t.itens.length} exercícios</span>
      </div>
      <div className="grid grid-cols-2">
        {t.itens.map((i, k) => (
          <div key={k} className="flex items-center gap-[3mm] border-b border-r border-[#EEF3F3] px-[3mm] py-[2mm]">
            <span className="w-[4mm] text-[8pt] font-black text-[#8AA0A2]">{k + 1}</span>
            {capa(i.video) ? (
              <img src={capa(i.video)} alt="" className="h-[12mm] w-[12mm] shrink-0 rounded-[1.5mm] bg-[#F3F8F8] object-contain" />
            ) : (
              <span className="h-[12mm] w-[12mm] shrink-0 rounded-[1.5mm] bg-[#F3F8F8]" />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-[8.8pt] font-bold leading-tight" style={{ color: ESC }}>
                {i.nome}
              </div>
              {i.observacao && <div className="mt-[0.5mm] text-[7.5pt] leading-snug text-[#6B8284]">{i.observacao}</div>}
            </div>
            <span className="shrink-0 rounded-full bg-[#EAF4F4] px-[2mm] py-[0.6mm] text-[8pt] font-extrabold" style={{ color: ESC }}>
              {i.series} × {i.reps}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function Capa({ completo, paciente, tiles, sumario, nota, achados }) {
  const hoje = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
  return (
    <div
      className="pdf-capa relative flex flex-col overflow-hidden rounded-[6mm] text-white"
      style={{ background: `radial-gradient(110% 70% at 90% 0%, #137882 0%, ${ESC} 52%, #052224 100%)` }}
    >
      {/* grade de fundo, como nas fotos posturais */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07]" aria-hidden="true">
        <defs>
          <pattern id="pdf-grade" width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M28 0H0V28" fill="none" stroke="#7FE7DC" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#pdf-grade)" />
      </svg>
      <div
        className="pointer-events-none absolute -right-[30mm] top-[40mm] h-[110mm] w-[110mm] rounded-full opacity-[0.10]"
        style={{ background: '#7FE7DC', filter: 'blur(30px)' }}
      />
      <SilhuetaAchados achados={achados} className="pointer-events-none absolute bottom-[30mm] right-[12mm] h-[112mm] w-auto" />
      <div className="relative flex-1 px-[13mm] pt-[13mm]">
        <div className="flex items-center justify-between">
          <img src="/marca/logo-completa-branca.webp" alt="Quiropraxia Dr. Pablo Andrade" style={{ height: '13mm' }} />
          <span className="rounded-full border border-white/15 px-[3.5mm] py-[1.4mm] text-[8pt] font-bold text-white/75">{hoje}</span>
        </div>
        <div className="mt-[24mm] text-[8.5pt] font-extrabold uppercase tracking-[0.24em] text-[#7FE7DC]">
          {completo ? 'Relatório de acompanhamento' : 'Plano de exercícios'}
        </div>
        <h1 className="mt-[3mm] text-[34pt] font-black leading-[1] tracking-[-0.02em]">{paciente.nome}</h1>
        <div className="mt-[4mm] h-[1.2mm] w-[22mm] rounded-full" style={{ background: OURO }} />
        {nota && <p className="mt-[5mm] max-w-[130mm] text-[10.5pt] leading-[1.55] text-white/80">{nota}</p>}

        {tiles.length > 0 && (
          <div className="mt-[10mm] grid gap-[3mm]" style={{ gridTemplateColumns: `repeat(${Math.min(tiles.length, 4)}, 1fr)` }}>
            {tiles.slice(0, 4).map(([v, r]) => (
              <div key={r} className="rounded-[4mm] border border-white/12 bg-white/[0.06] px-[4mm] py-[3.5mm]">
                <div className="text-[21pt] font-black leading-none" style={{ color: OURO }}>
                  {v}
                </div>
                <div className="mt-[1.8mm] text-[7.8pt] font-semibold leading-snug text-white/70">{r}</div>
              </div>
            ))}
          </div>
        )}

        {sumario.length > 0 && (
          <div className="mt-[12mm] max-w-[105mm]">
            <div className="text-[7.5pt] font-extrabold uppercase tracking-[0.2em] text-[#7FE7DC]">Neste documento</div>
            <ol className="mt-[2.5mm]">
              {sumario.map((s, i) => (
                <li key={s} className="flex items-center gap-[3mm] border-b border-white/10 py-[2.2mm] text-[10pt] font-semibold">
                  <span className="text-[8.5pt] font-black" style={{ color: OURO }}>
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  {s}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
      <div className="relative flex items-center justify-between px-[13mm] py-[6mm]" style={{ background: OURO, color: ESC }}>
        <div>
          <div className="text-[12pt] font-black">{TEXTOS.profissional}</div>
          <div className="text-[8.5pt] font-bold">
            {TEXTOS.especialidade} · {TEXTOS.cidade}
          </div>
        </div>
        <div className="text-right text-[8.5pt] font-bold">
          WhatsApp
          <div className="text-[11pt] font-black">{formatarTelefone(WHATSAPP_CONSULTORIO)}</div>
        </div>
      </div>
    </div>
  )
}

// ------------------------------------------------------------ documento

export default function Impressao({ dados, parte, postura }) {
  const { paciente, avaliacao, sessoes, exercicios, treino, protocolo } = dados
  const treinos = (treino?.treinos || []).filter((t) => t.itens?.length)
  const itens = (avaliacao?.itens || []).map((i) => ({ ...i, texto: valorTexto(i) })).filter((i) => i.texto)
  const todos = new Set(sessoes.flatMap((s) => s.segmentos))
  const segmentos = TODOS_CODIGOS.filter((c) => todos.has(c))
  const completo = parte === 'completo'
  const achados = postura?.postura?.achados || []
  const st = situacaoProtocolo(protocolo)

  // Primeira dor registrada e a mais recente, para a capa.
  const comDor = sessoes.filter((s) => s.dor_antes != null || s.dor_depois != null)
  const dorInicio = comDor[0]?.dor_antes ?? comDor[0]?.dor_depois
  const dorAgora = comDor.at(-1)?.dor_depois ?? comDor.at(-1)?.dor_antes

  const mostra = {
    avaliacao: completo && itens.length > 0,
    evolucao: completo && sessoes.length > 0,
    postura: completo && !!postura,
    atencao: !completo && achados.length > 0,
    exercicios: exercicios.length > 0 || !!st,
    treino: treinos.length > 0,
  }
  const nomes = {
    avaliacao: 'Avaliação',
    evolucao: 'Segmentos tratados e evolução da dor',
    postura: 'Avaliação postural por fotos',
    atencao: 'Pontos de atenção da postura',
    exercicios: 'Exercícios para casa',
    treino: 'Sugestão de treino na academia',
  }
  const ordem = Object.keys(mostra).filter((k) => mostra[k])
  const num = (k) => String(ordem.indexOf(k) + 1).padStart(2, '0')

  const tiles = completo
    ? [
        sessoes.length > 0 && [sessoes.length, sessoes.length === 1 ? 'sessão realizada' : 'sessões realizadas'],
        dorInicio != null && dorAgora != null && comDor.length > 1 && [`${dorInicio} → ${dorAgora}`, 'dor de 0 a 10: primeira e última sessão'],
        segmentos.length > 0 && [segmentos.length, segmentos.length === 1 ? 'segmento tratado' : 'segmentos tratados'],
        achados.length > 0 && [achados.length, 'pontos observados na postura'],
        exercicios.length > 0 && [exercicios.length, 'exercícios para casa'],
      ].filter(Boolean)
    : [
        exercicios.length > 0 && [exercicios.length, 'exercícios para casa'],
        st && [`${minutosDoProtocolo(protocolo, exercicios)} min`, 'por dia, em média'],
        st && [st.semanas.length, st.semanas.length === 1 ? 'semana de protocolo' : 'semanas de protocolo'],
        treinos.length > 0 && [treinos.length, treinos.length === 1 ? 'treino de academia' : 'treinos de academia (A, B, C)'],
      ].filter(Boolean)

  const nota = completo
    ? `Resumo da avaliação, das sessões e do plano de exercícios${postura ? ', com a análise postural por fotos' : ''}.`
    : 'Prezado(a) profissional, este documento resume os exercícios orientados a este paciente. Em caso de dúvida, fale com o Dr. Pablo pelo WhatsApp abaixo.'

  const longos = itens.filter((i) => i.texto.length > 70 && i.tipo !== 'escala')
  const curtos = itens.filter((i) => !longos.includes(i))

  return (
    <div className="so-impressao bg-white text-[9.5pt] leading-snug text-[#1B2526]">
      <Capa completo={completo} paciente={paciente} tiles={tiles} sumario={ordem.map((k) => nomes[k])} nota={nota} achados={achados} />

      {/* Avaliação */}
      {mostra.avaliacao && (
        <Secao numero={num('avaliacao')} titulo="Avaliação" sub={`Realizada em ${formatarData(avaliacao.data)}`}>
          <div className="grid grid-cols-3 gap-[2.5mm]">
            {curtos.map((i) => (
              <div key={i.chave} className="pdf-bloco rounded-[3mm] border border-[#E3EEEF] bg-[#FAFCFC] px-[3.5mm] py-[2.8mm]">
                <Rotulo>{i.rotulo}</Rotulo>
                {i.tipo === 'escala' ? (
                  <Escala valor={i.valor} />
                ) : (
                  <div className="mt-[1.2mm] text-[9.5pt] font-bold leading-snug" style={{ color: ESC }}>
                    {i.texto}
                  </div>
                )}
              </div>
            ))}
          </div>
          {longos.map((i) => (
            <div key={i.chave} className="pdf-bloco mt-[2.5mm] rounded-[3mm] border-l-[1.2mm] bg-[#F3F8F8] px-[4mm] py-[3mm]" style={{ borderColor: PET }}>
              <Rotulo>{i.rotulo}</Rotulo>
              <div className="mt-[1.2mm] text-[9.3pt] leading-[1.5]">{i.texto}</div>
            </div>
          ))}
        </Secao>
      )}

      {/* Evolução */}
      {mostra.evolucao && (
        <Secao
          numero={num('evolucao')}
          titulo="Segmentos tratados e evolução da dor"
          sub={`${sessoes.length} ${sessoes.length === 1 ? 'sessão' : 'sessões'} · última em ${formatarData(sessoes.at(-1).data)}`}
        >
          <div className="pdf-bloco grid grid-cols-[42mm_1fr] gap-[5mm]">
            <div className="rounded-[4mm] border border-[#E3EEEF] bg-[#FAFCFC] p-[3mm]">
              <MapaColuna selecionados={segmentos} className="w-full" />
              <div className="mt-[1.5mm] text-center text-[7pt] font-semibold leading-snug text-[#6B8284]">
                Em amarelo: segmentos tratados
                <br />
                (vista posterior)
              </div>
            </div>
            <div>
              {comDor.length > 0 && (
                <div className="rounded-[4mm] border border-[#E3EEEF] p-[3.5mm]">
                  <div className="flex items-center justify-between">
                    <Rotulo>Dor de 0 a 10 em cada sessão</Rotulo>
                    <div className="flex gap-[3mm] text-[7.5pt] font-bold text-[#6B8284]">
                      <span className="flex items-center gap-[1mm]">
                        <span className="h-[2.4mm] w-[2.4mm] rounded-[0.6mm] bg-[#F2B8A9]" />
                        antes
                      </span>
                      <span className="flex items-center gap-[1mm]">
                        <span className="h-[2.4mm] w-[2.4mm] rounded-[0.6mm]" style={{ background: PET }} />
                        depois
                      </span>
                    </div>
                  </div>
                  <div className="mt-[2mm]">
                    <GraficoDor sessoes={sessoes} />
                  </div>
                </div>
              )}
              <div className="mt-[3mm] space-y-[1.5mm]">
                {sessoes.map((s, k) => (
                  <div key={k} className="flex items-start gap-[3mm] border-b border-[#EEF3F3] pb-[1.5mm]">
                    <span className="w-[16mm] shrink-0 text-[8.5pt] font-black" style={{ color: ESC }}>
                      {formatarData(s.data).slice(0, 5)}
                    </span>
                    <div className="flex flex-1 flex-wrap gap-[1.2mm]">
                      {s.segmentos.length ? (
                        s.segmentos.map((c) => (
                          <span key={c} className="rounded-full bg-[#FFF3CC] px-[2mm] py-[0.4mm] text-[7.5pt] font-bold text-[#7A5B00]">
                            {nomeSegmento(c)}
                          </span>
                        ))
                      ) : (
                        <span className="text-[8pt] text-[#8AA0A2]">sem segmentos registrados</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Secao>
      )}

      {/* Postura (médico) */}
      {mostra.postura && (
        <Secao
          numero={num('postura')}
          titulo="Avaliação postural por fotos"
          sub={`Fotos de ${formatarData(postura.data.slice(0, 10))} · marcação dos pontos anatômicos e medidas`}
          novaPagina
        >
          <div className="grid grid-cols-3 gap-[3mm]">
            {postura.fotos.map((f, i) =>
              f.url ? (
                <div key={i} className="pdf-bloco overflow-hidden rounded-[3.5mm] border border-[#E3EEEF] bg-white">
                  <div className="relative bg-[#0A1F21]">
                    {postura.marcacoes[i] ? (
                      <FotoAnotada src={f.url} marcacao={postura.marcacoes[i]} mostrarRotulos={false} estatico />
                    ) : (
                      <img src={f.url} alt="" className="w-full" />
                    )}
                    <span
                      className="absolute left-[2mm] top-[2mm] flex h-[6mm] w-[6mm] items-center justify-center rounded-[1.6mm] text-[8.5pt] font-black"
                      style={{ background: OURO, color: ESC }}
                    >
                      {i + 1}
                    </span>
                  </div>
                  <div className="px-[2.5mm] py-[2mm]">
                    <div className="text-[8.5pt] font-black" style={{ color: ESC }}>
                      {nomeVista(postura.marcacoes[i], f.vista)}
                    </div>
                    {postura.marcacoes[i] && (
                      <div className="mt-[1mm] text-[7.5pt] [&_li]:!text-[7.5pt] [&_p]:!text-[7.5pt] [&_ul]:!text-[7.5pt]">
                        <ListaMedidas marcacao={postura.marcacoes[i]} />
                      </div>
                    )}
                  </div>
                </div>
              ) : null,
            )}
          </div>
          <div className="mt-[2mm]">
            <LegendaTracado impressao />
          </div>

          {postura.postura.resumo && (
            <div className="pdf-bloco mt-[4mm] rounded-[3.5mm] px-[4.5mm] py-[3.5mm] text-white" style={{ background: ESC }}>
              <Rotulo className="!text-[#7FE7DC]">Em resumo</Rotulo>
              <p className="mt-[1.4mm] text-[9.5pt] font-medium leading-[1.55]">{postura.postura.resumo}</p>
            </div>
          )}

          {postura.postura.pontos_fortes?.length > 0 && (
            <div className="pdf-bloco mt-[3mm] rounded-[3.5mm] border border-[#CFE8DA] bg-[#EEF7F2] px-[4.5mm] py-[3mm]">
              <Rotulo className="!text-[#127A4B]">Pontos fortes</Rotulo>
              <p className="mt-[1mm] text-[8.8pt] leading-[1.5] text-[#1f3b2c]">{postura.postura.pontos_fortes.join(' · ')}</p>
            </div>
          )}

          {postura.postura.cadeias?.length > 0 && (
            <div className="pdf-bloco mt-[3mm] rounded-[3.5mm] border border-[#E3EEEF] bg-white px-[4.5mm] py-[3mm]">
              <Rotulo>Raciocínio clínico: como os achados se ligam</Rotulo>
              <div className="mt-[1.5mm] space-y-[1.8mm]">
                {postura.postura.cadeias.map((c, i) => (
                  <div key={i} className="flex gap-[2.5mm]">
                    <span className="flex h-[5mm] w-[5mm] shrink-0 items-center justify-center rounded-full text-[7.5pt] font-black" style={{ background: OURO, color: ESC }}>
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1 text-[8.6pt] leading-[1.45]">
                      <b style={{ color: ESC }}>{c.titulo}.</b> <span className="text-[#3D5153]">{c.explicacao}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {achados.length > 0 && (
            <>
              <div className="mt-[5mm] flex items-baseline justify-between">
                <div className="text-[11pt] font-black" style={{ color: ESC }}>
                  Achados · {achados.length}
                </div>
                <div className="flex gap-[3mm] text-[7.5pt] font-bold text-[#6B8284]">
                  {Object.entries(COR_INT).map(([k, c]) => (
                    <span key={k} className="flex items-center gap-[1mm]">
                      <span className="h-[2.4mm] w-[2.4mm] rounded-full" style={{ background: c }} />
                      {k}
                    </span>
                  ))}
                </div>
              </div>
              <div className="mt-[2.5mm] grid grid-cols-2 gap-[2.5mm]">
                {achados.map((a, k) => {
                  const cor = COR_INT[a.intensidade] || COR_INT.Leve
                  return (
                    <div
                      key={k}
                      className="pdf-bloco flex gap-[3mm] rounded-[3.5mm] border border-[#E3EEEF] bg-white p-[3mm]"
                      style={{ borderLeft: `1.2mm solid ${cor}` }}
                    >
                      <div className="w-[9mm] shrink-0">
                        <MiniCorpo regiao={a.regiao} lado={a.lado} cor={COR_INT_MAPA[a.intensidade]} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-[2mm]">
                          <Rotulo>
                            {a.regiao}
                            {a.lado && a.lado !== 'Central' ? ` · ${a.lado}` : ''}
                          </Rotulo>
                          <span className="flex shrink-0 gap-[1mm]">
                            {a.prioridade === 'Alta' && (
                              <span className="rounded-full px-[2mm] py-[0.3mm] text-[7pt] font-extrabold text-white" style={{ background: PET }}>
                                Prioridade
                              </span>
                            )}
                            <span className="rounded-full px-[2mm] py-[0.3mm] text-[7pt] font-extrabold" style={{ background: `${cor}1f`, color: cor }}>
                              {a.intensidade}
                            </span>
                          </span>
                        </div>
                        <div className="mt-[1mm] text-[8.8pt] font-semibold leading-[1.4]" style={{ color: ESC }}>
                          {a.achado}
                        </div>
                        {a.mecanismo && (
                          <div className="mt-[1mm] text-[7.8pt] leading-snug text-[#3D5153]">
                            <b>Provável mecanismo:</b> {a.mecanismo}
                          </div>
                        )}
                        {a.teste && (
                          <div className="mt-[0.6mm] text-[7.8pt] leading-snug text-[#3D5153]">
                            <b>Para confirmar:</b> {a.teste}
                          </div>
                        )}
                        {a.relevancia && <div className="mt-[1mm] text-[7.8pt] leading-snug text-[#6B8284]">{a.relevancia}</div>}
                        {a.exercicios.length > 0 && (
                          <div className="mt-[1.5mm] flex flex-wrap gap-[1mm]">
                            {a.exercicios.map((e) => (
                              <span key={e} className="rounded-full bg-[#EAF4F4] px-[2mm] py-[0.4mm] text-[7pt] font-bold" style={{ color: PET }}>
                                {e}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          )}
          {postura.postura.plano?.length > 0 && (
            <div className="pdf-bloco mt-[4mm] rounded-[3.5mm] border border-[#E3EEEF] bg-[#F3F8F8] px-[4.5mm] py-[3mm]">
              <Rotulo>Plano de tratamento</Rotulo>
              <div className="mt-[1.5mm] grid gap-[2mm]" style={{ gridTemplateColumns: `repeat(${Math.min(postura.postura.plano.length, 4)}, minmax(0, 1fr))` }}>
                {postura.postura.plano.map((e, i) => (
                  <div key={i} className="rounded-[2.5mm] bg-white p-[2.5mm]">
                    <div className="flex items-center gap-[1.5mm]">
                      <span className="flex h-[5mm] w-[5mm] items-center justify-center rounded-full text-[7.5pt] font-black text-white" style={{ background: PET }}>
                        {i + 1}
                      </span>
                      <b className="text-[9pt]" style={{ color: ESC }}>{e.etapa}</b>
                    </div>
                    {e.objetivo && <p className="mt-[1mm] text-[7.8pt] leading-snug text-[#3D5153]">{e.objetivo}</p>}
                    <p className="mt-[1mm] text-[7.5pt] font-bold leading-snug" style={{ color: PET }}>{e.exercicios.join(' · ')}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {postura.postura.limitacoes && (
            <p className="mt-[3mm] text-[7.8pt] leading-snug text-[#6B8284]">
              <b className="text-[#4a5f61]">Limitações:</b> {postura.postura.limitacoes}
            </p>
          )}
          <p className="mt-[1.5mm] text-[7.5pt] italic text-[#8AA0A2]">
            Análise observacional por fotos, de apoio ao acompanhamento. Não substitui exames de imagem nem o exame físico.
          </p>
        </Secao>
      )}

      {/* Pontos de atenção (educador físico) */}
      {mostra.atencao && (
        <Secao numero={num('atencao')} titulo="Pontos de atenção da postura" sub="Observados nas fotos posturais. Úteis para adaptar o treino.">
          <div className="grid grid-cols-2 gap-[2.5mm]">
            {achados.map((a, k) => {
              const cor = COR_INT[a.intensidade] || COR_INT.Leve
              return (
                <div
                  key={k}
                  className="pdf-bloco flex items-center gap-[3mm] rounded-[3mm] border border-[#E3EEEF] px-[3mm] py-[2.2mm]"
                  style={{ borderLeft: `1.2mm solid ${cor}` }}
                >
                  <div className="min-w-0 flex-1">
                    <Rotulo>{a.regiao}</Rotulo>
                    <div className="mt-[0.6mm] text-[9pt] font-bold leading-snug" style={{ color: ESC }}>
                      {a.titulo_paciente || tituloSimples(a.achado)}
                    </div>
                    {a.mecanismo && <div className="mt-[0.6mm] text-[7.6pt] leading-snug text-[#6B8284]">{a.mecanismo}</div>}
                  </div>
                  <span className="shrink-0 rounded-full px-[2mm] py-[0.3mm] text-[7pt] font-extrabold" style={{ background: `${cor}1f`, color: cor }}>
                    {a.intensidade}
                  </span>
                </div>
              )
            })}
          </div>
        </Secao>
      )}

      {/* Exercícios */}
      {mostra.exercicios && (
        <Secao
          numero={num('exercicios')}
          titulo="Exercícios para casa"
          sub="Prescritos pelo Dr. Pablo para este paciente"
          primeiro={st && <CartaoProtocolo protocolo={protocolo} exercicios={exercicios} />}
        >
          <div className="grid grid-cols-3 gap-[3mm]">
            {exercicios.map((e, k) => (
              <CartaoExercicio key={k} e={e} k={k} />
            ))}
          </div>
        </Secao>
      )}

      {/* Academia */}
      {mostra.treino && (
        <Secao
          numero={num('treino')}
          titulo="Sugestão de treino na academia"
          sub="Referência do fisioterapeuta, não uma prescrição obrigatória"
          primeiro={<CartaoTreino t={treinos[0]} />}
        >
          {treinos.slice(1).map((t) => (
            <CartaoTreino key={t.letra} t={t} className="mt-[3.5mm]" />
          ))}
          {treino?.observacao && <p className="mt-[3mm] rounded-[3mm] bg-[#F3F8F8] px-[4mm] py-[2.5mm] text-[9pt] leading-[1.5]">{treino.observacao}</p>}
          <p className="mt-[2mm] text-[7.8pt] text-[#6B8284]">Não substitui o acompanhamento de um profissional de educação física.</p>
        </Secao>
      )}

      {/* Fechamento */}
      <div className="pdf-bloco mt-[9mm] flex items-center gap-[5mm] rounded-[4.5mm] px-[5mm] py-[4mm]" style={{ background: OURO, color: ESC }}>
        <img src="/marca/simbolo.webp" alt="" className="h-[12mm] w-auto" />
        <div className="flex-1">
          <div className="text-[11pt] font-black">Ficou com alguma dúvida?</div>
          <div className="text-[8.5pt] font-semibold">
            Fale com o {TEXTOS.profissional} pelo WhatsApp {formatarTelefone(WHATSAPP_CONSULTORIO)}.
          </div>
        </div>
      </div>
      <p className="mt-[3mm] text-[7.5pt] leading-snug text-[#8AA0A2]">
        {TEXTOS.profissional}, {TEXTOS.especialidade}{TEXTOS.registro ? ` · ${TEXTOS.registro}` : ''}. {TEXTOS.rodapeLegal} Documento gerado pelo paciente a partir do seu link de acompanhamento em {new Date().toLocaleDateString('pt-BR')}.
      </p>
    </div>
  )
}
