// Seções "Sua avaliação" e "Onde trabalhamos" do link do paciente, no mesmo estilo da análise postural.
import { paraLista } from '../components/ui/Campo.jsx'
import Icone from '../components/ui/Icone.jsx'
import MapaColuna from '../components/coluna/MapaColuna.jsx'
import { nomeSegmento, REGIOES } from '../components/coluna/segmentos.js'

// ---------------------------------------------------------------- avaliação

const ICONE_CAMPO = [
  [/lado/, 'coluna'],
  [/tempo|quando|desde/, 'relogio'],
  [/come[cç]/, 'grafico'],
  [/epis/, 'calendario'],
  [/impacto|rotina|trabalho/, 'usuario'],
  [/atividade|esporte|exerc/, 'haltere'],
  [/irradia/, 'seta'],
  [/sono|dorm/, 'olho']
]
const iconeDe = (chave) => (ICONE_CAMPO.find(([re]) => re.test(chave)) || [null, 'documento'])[1]

function textoSimNao(i) {
  const v = i.valor
  if (i.tipo === 'sim_nao') return v === 'sim' ? 'Sim' : 'Não'
  if (i.tipo === 'sim_nao_texto') return v.resposta === 'sim' ? 'Sim' : 'Não'
  return String(v)
}

function MedidorDor({ valor }) {
  const v = Math.max(0, Math.min(10, Number(valor) || 0))
  const ang = Math.PI * (1 - v / 10)
  const x = 60 + 46 * Math.cos(ang), y = 60 - 46 * Math.sin(ang)
  const cor = v <= 3 ? '#3DDC97' : v <= 6 ? '#FFCD53' : '#FF9F43'
  return (
    <svg viewBox="0 0 120 70" className="w-full max-w-[150px]" role="img" aria-label={`Dor ${v} de 10`}>
      <defs>
        <linearGradient id="dor-faixa" x1="0" x2="1">
          <stop offset="0" stopColor="#3DDC97" /><stop offset="0.5" stopColor="#FFCD53" /><stop offset="1" stopColor="#FF5A5F" />
        </linearGradient>
      </defs>
      <path d="M14 60 A46 46 0 0 1 106 60" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="9" strokeLinecap="round" />
      <path d="M14 60 A46 46 0 0 1 106 60" fill="none" stroke="url(#dor-faixa)" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(v / 10) * 144.5} 200`} />
      <circle cx={x} cy={y} r="6.5" fill={cor} stroke="#06272a" strokeWidth="2.5" />
      <text x="60" y="56" textAnchor="middle" fontSize="26" fontWeight="800" fill="#fff">{v}</text>
      <text x="60" y="68" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="rgba(255,255,255,0.55)">DE 10</text>
    </svg>
  )
}

function Chips({ lista, tom = 'claro' }) {
  const cls = {
    claro: 'bg-petroleo-claro text-petroleo-escuro',
    escuro: 'bg-white/12 text-white border border-white/15',
    piora: 'bg-[#FFF1E6] text-[#9A4A10]',
    melhora: 'bg-[#E6F7EF] text-[#11603D]'
  }[tom]
  return (
    <div className="flex flex-wrap gap-1.5">
      {lista.map((t) => <span key={t} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${cls}`}>{t}</span>)}
    </div>
  )
}

export function AvaliacaoVisual({ itens, data }) {
  const escala = itens.find((i) => i.tipo === 'escala')
  const queixa = itens.find((i) => i.tipo === 'multipla' && /queixa/.test(i.chave))
  const piora = itens.find((i) => /piora/.test(i.chave))
  const melhora = itens.find((i) => /melhora/.test(i.chave))
  const usados = new Set([escala, queixa, piora, melhora].filter(Boolean).map((i) => i.chave))
  const resto = itens.filter((i) => !usados.has(i.chave))
  const curtos = resto.filter((i) => ['lista', 'sim_nao', 'sim_nao_texto'].includes(i.tipo))
  const longos = resto.filter((i) => !curtos.includes(i))

  return (
    <div className="space-y-3">
      {/* Destaque: dor e queixa */}
      {(escala || queixa) && (
        <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#062A2C] via-[#0A383A] to-[#006B68] p-5 text-white shadow-[0_18px_40px_-22px_rgba(10, 56, 58,0.9)]">
          <div className="pointer-events-none absolute -left-16 -bottom-20 h-56 w-56 rounded-full bg-[#7FE7DC] opacity-[0.07] blur-2xl" />
          <div className="relative flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-[#7FE7DC]">Ficha de avaliação</span>
            <span className="text-[11px] font-bold text-white/55">{data}</span>
          </div>
          <div className={`relative mt-3 grid items-center gap-4 ${escala && queixa ? 'grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]' : ''}`}>
            {escala && (
              <div className="flex flex-col items-center">
                <MedidorDor valor={escala.valor} />
                <span className="mt-1 text-center text-[11px] font-bold leading-tight text-white/65">Dor no dia</span>
              </div>
            )}
            {queixa && (
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/50">{queixa.rotulo}</div>
                <div className="mt-2"><Chips lista={paraLista(queixa.valor)} tom="escuro" /></div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Informações rápidas */}
      {curtos.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5">
          {curtos.map((i) => {
            const extras = i.tipo === 'sim_nao_texto' && i.valor.resposta === 'sim' ? [...paraLista(i.valor.opcoes), ...(i.valor.detalhe ? [i.valor.detalhe] : [])] : []
            return (
              <div key={i.chave} className={`rounded-3xl bg-white p-4 shadow-[0_1px_0_rgba(0,0,0,0.04)] ${extras.length ? 'col-span-2' : ''}`}>
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-petroleo-claro text-petroleo">
                    <Icone nome={iconeDe(i.chave)} tamanho={16} espessura={2} />
                  </span>
                  <span className="min-w-0 text-[10px] font-extrabold uppercase leading-tight tracking-[0.1em] text-cinza-600">{i.rotulo}</span>
                </div>
                <div className="mt-2.5 text-[17px] font-bold leading-snug text-tinta">{textoSimNao(i)}</div>
                {extras.length > 0 && <div className="mt-2"><Chips lista={extras} /></div>}
              </div>
            )
          })}
        </div>
      )}

      {/* Piora × melhora */}
      {(piora || melhora) && (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {[[piora, 'piora', '▲', 'text-[#C2571A]'], [melhora, 'melhora', '▼', 'text-[#178A55]']].filter(([i]) => i).map(([i, tom, seta, cor]) => (
            <div key={i.chave} className="rounded-3xl bg-white p-4 shadow-[0_1px_0_rgba(0,0,0,0.04)]">
              <div className={`flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.12em] ${cor}`}>
                <span className="text-sm">{seta}</span> {i.rotulo}
              </div>
              <div className="mt-2.5"><Chips lista={paraLista(i.valor)} tom={tom} /></div>
            </div>
          ))}
        </div>
      )}

      {longos.map((i) => (
        <div key={i.chave} className="rounded-3xl bg-white p-4 shadow-[0_1px_0_rgba(0,0,0,0.04)]">
          <div className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-cinza-600">{i.rotulo}</div>
          <div className="mt-2">{i.tipo === 'multipla' ? <Chips lista={paraLista(i.valor)} /> : <p className="text-[15px] font-semibold leading-relaxed text-tinta">{String(i.valor)}</p>}</div>
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- coluna

export function ColunaVisual({ segmentos, sessoes, sessaoSel }) {
  const grupos = REGIOES.map((r) => ({ nome: r.nome, lista: r.codigos.filter((c) => segmentos.includes(c)) })).filter((g) => g.lista.length)
  const s = sessaoSel != null ? sessoes[sessaoSel] : null
  return (
    <div className="relative overflow-hidden rounded-[28px] bg-[#04191b] p-4 text-white shadow-[0_18px_40px_-22px_rgba(4,25,27,0.9)]">
      <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.16]" aria-hidden="true">
        <defs>
          <pattern id="col-grade" width="22" height="22" patternUnits="userSpaceOnUse">
            <path d="M22 0H0V22" fill="none" stroke="#7FE7DC" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#col-grade)" />
      </svg>
      <div className="pointer-events-none absolute left-1/2 top-1/3 h-64 w-64 -translate-x-1/2 rounded-full bg-[#006B68] opacity-50 blur-3xl" />
      <div className="relative">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-[#7FE7DC]">Mapa da coluna</span>
          <span className="text-[11px] font-bold text-white/55">{s ? `sessão de ${s.data.split('-').reverse().slice(0, 2).join('/')}` : 'todas as sessões'}</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2.5">
            <div className="text-2xl font-extrabold leading-none text-[#FFCD53]">{segmentos.length}</div>
            <div className="mt-1 text-[10.5px] font-bold uppercase tracking-wide text-white/55">{segmentos.length === 1 ? 'segmento tratado' : 'segmentos tratados'}</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2.5">
            <div className="text-2xl font-extrabold leading-none">{s ? 1 : sessoes.length}</div>
            <div className="mt-1 text-[10.5px] font-bold uppercase tracking-wide text-white/55">{(s ? 1 : sessoes.length) === 1 ? 'sessão' : 'sessões'}</div>
          </div>
        </div>
        <MapaColuna selecionados={segmentos} animar escuro className="mx-auto mt-3 w-full max-w-[300px] drop-shadow-[0_0_18px_rgba(127,231,220,0.15)]" />
        <div className="mt-2 flex items-center justify-center gap-5 text-[11px] font-semibold text-white/65">
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-[#FFCD53] shadow-[0_0_8px_rgba(255, 205, 83,0.8)]" /> Segmento tratado</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm border border-[#7FE7DC]/60 bg-[#7FE7DC]/10" /> Não tratado</span>
        </div>
        {grupos.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-white/10 pt-3">
            {grupos.map((g) => (
              <div key={g.nome} className="flex items-start gap-3">
                <span className="w-[68px] shrink-0 pt-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[#7FE7DC]">{g.nome}</span>
                <div className="flex min-w-0 flex-wrap gap-1">
                  {g.lista.map((c) => (
                    <span key={c} className="rounded-lg bg-[#FFCD53]/15 px-2 py-1 text-[11.5px] font-bold text-[#FFE08A]">{nomeSegmento(c)}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
