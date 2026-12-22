import { useState } from 'react'
import { pacienteDiario } from '../../lib/api.js'
import { corDor } from '../../components/GraficoEvolucao.jsx'
import Icone from '../../components/ui/Icone.jsx'
import { cartao, isoLocal, Sobre, toque } from './comum.jsx'

const ROSTOS = [
  [1, 'Difícil', 'M8.5 16.200c1-1.5 2.1-2.2 3.5-2.200s2.5.7 3.5 2.2'],
  [2, 'Meio pra baixo', 'M8.8 15.600c1-.8 2-1.2 3.2-1.200s2.2.4 3.2 1.2'],
  [3, 'Normal', 'M8.8 15h6.4'],
  [4, 'Bem', 'M8.6 14.200c1 1 2.1 1.5 3.4 1.500s2.4-.5 3.4-1.5'],
  [5, 'Muito bem', 'M8.2 13.600c.8 2 2.1 3 3.8 3s3-1 3.8-3Z']
]
export function Rosto({ n, tamanho = 40, ativo }) {
  const cores = { 1: '#E58A3A', 2: '#F0B45A', 3: '#FFCD53', 4: '#7CCBB4', 5: '#3BAA94' }
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill={ativo === false ? '#ECEEEE' : cores[n]} />
      <circle cx="8.7" cy="10" r="1.25" fill="#0A383A" /><circle cx="15.3" cy="10" r="1.25" fill="#0A383A" />
      <path d={ROSTOS[n - 1][2]} fill={n === 5 ? '#0A383A' : 'none'} stroke="#0A383A" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
const SONO = [[1, 'Dormi mal'], [3, 'Mais ou menos'], [5, 'Dormi bem']]

// Resposta curta ao diário. Regras simples e fixas, sem IA: segurança primeiro, depois o que mudou.
export function respostaDiario(hoje, anteriores = []) {
  const ant = [...anteriores].reverse().find((d) => d.dor != null)
  const v = new Date().getDate() % 2
  if (hoje.dor >= 7) return { tipo: 'forte', titulo: 'Dia difícil. Vamos com calma.', texto: 'Hoje não é dia de forçar. Fique com os movimentos leves da rotina de crise. Se a dor não baixar, me peça um retorno.' }
  if (ant && hoje.dor - ant.dor >= 2) return { tipo: 'subiu', titulo: 'A dor subiu um pouco.', texto: 'Acontece, e não quer dizer que você voltou para trás. Faça a rotina mais devagar e com menos repetições hoje.' }
  if (hoje.animo <= 2) return { titulo: 'Obrigado por me contar.', texto: 'Tem dia que pesa mesmo. Faça só o primeiro exercício. Se for o que der para hoje, já valeu.' }
  if (hoje.sono === 1) return { titulo: 'Noite ruim deixa o corpo mais sensível.', texto: 'Pegue leve de manhã e tente dormir mais cedo hoje. O corpo costuma agradecer.' }
  if (ant && ant.dor - hoje.dor >= 2) return { titulo: 'A dor está mais baixa que da última vez.', texto: 'Que notícia boa. Repare no que você fez de diferente e continue no mesmo ritmo.' }
  if (hoje.dor === 0) return { titulo: 'Sem dor hoje.', texto: v ? 'Aproveite o dia. A rotina curta ajuda a manter o corpo em movimento.' : 'Bom demais. Use esse dia para fazer a rotina sem pressa.' }
  return { titulo: v ? 'Anotado.' : 'Obrigado, já anotei.', texto: v ? 'Seguimos juntos. Sua rotina está logo aqui embaixo.' : 'Vejo daqui como você está. Quando puder, faça a sua rotina.' }
}

export default function Diario({ acesso, extras, aoSalvar, aoCrise, aoPedirRetorno, temCrise }) {
  const hojeISO = extras?.hoje || isoLocal()
  const salvo = extras?.diario?.find((d) => d.dia === hojeISO && d.animo != null)
  const [r, setR] = useState({ animo: null, dor: null, sono: null })
  const [editando, setEditando] = useState(false)
  const [estado, setEstado] = useState('')
  const pronto = salvo && !editando

  async function escolher(k, v) {
    toque()
    const novo = { ...r, [k]: v }
    setR(novo)
    if (novo.animo == null || novo.dor == null || novo.sono == null) return
    setEstado('salvando')
    try {
      const x = await pacienteDiario(acesso.token, acesso.chave, novo)
      if (!x?.ok) throw new Error()
      aoSalvar(x.dia)
      setEditando(false)
      setEstado('')
    } catch {
      setEstado('erro')
    }
  }

  if (pronto) {
    const m = respostaDiario(salvo, extras.diario.filter((d) => d.dia < hojeISO))
    return (
      <section data-tour="diario" className={`tela-entra p-5 ${cartao}`}>
        <div className="flex gap-3.5">
          <Rosto n={salvo.animo} tamanho={46} />
          <div className="min-w-0 flex-1">
            <h2 className="text-[18px] font-extrabold leading-snug text-petroleo-escuro">{m.titulo}</h2>
            <p className="mt-1 text-[15px] leading-relaxed text-cinza-600">{m.texto}</p>
          </div>
        </div>
        {m.tipo && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            {temCrise && <button type="button" onClick={aoCrise} className="h-12 rounded-2xl bg-petroleo-claro px-3 text-sm font-extrabold text-petroleo-escuro">Rotina de crise</button>}
            <button type="button" onClick={aoPedirRetorno} className={`h-12 rounded-2xl bg-petroleo-escuro px-3 text-sm font-extrabold text-white ${temCrise ? '' : 'col-span-2'}`}>Pedir retorno</button>
          </div>
        )}
        <div className="mt-3.5 flex items-center justify-between border-t border-cinza-100 pt-3 text-[13px] font-semibold text-cinza-600">
          <span>Dor {salvo.dor}/10 · {SONO.find(([v]) => v === salvo.sono)?.[1] || 'sono anotado'}</span>
          <button type="button" onClick={() => { setR({ animo: salvo.animo, dor: null, sono: null }); setEditando(true) }} className="-my-2 py-2 font-extrabold text-petroleo">Mudou? Atualizar</button>
        </div>
      </section>
    )
  }

  return (
    <section data-tour="diario" className={`p-5 ${cartao}`}>
      <Sobre>Seu diário · 10 segundos</Sobre>
      <h2 className="mt-1.5 text-[22px] font-extrabold leading-tight tracking-tight text-petroleo-escuro">Como você está hoje?</h2>
      <div className="mt-4 grid grid-cols-5 gap-1" role="group" aria-label="Como você está hoje">
        {ROSTOS.map(([n, t]) => (
          <button key={n} type="button" onClick={() => escolher('animo', n)} aria-pressed={r.animo === n} className="flex flex-col items-center gap-1.5 rounded-2xl py-1.5 transition active:scale-95">
            <span className={`rounded-full transition duration-300 ${r.animo === n ? 'scale-115 ring-4 ring-petroleo-claro' : r.animo ? 'opacity-45' : ''}`}><Rosto n={n} tamanho={42} /></span>
            <span className={`text-center text-[11px] font-bold leading-tight ${r.animo === n ? 'text-petroleo-escuro' : 'text-cinza-600'}`}>{t}</span>
          </button>
        ))}
      </div>
      {r.animo != null && (
        <div className="abre-suave">
          <p className="mt-5 text-[15px] font-extrabold text-petroleo-escuro">E a dor, de 0 a 10?</p>
          <div className="mt-2 grid grid-cols-11 gap-1">
            {Array.from({ length: 11 }, (_, n) => (
              <button key={n} type="button" onClick={() => escolher('dor', n)} aria-pressed={r.dor === n} aria-label={`Dor ${n} de 10`}
                className={`h-12 rounded-xl text-[15px] font-extrabold transition ${r.dor === n ? `scale-110 shadow-lg ${n >= 4 && n <= 6 ? 'text-petroleo-escuro' : 'text-white'}` : 'bg-papel text-petroleo-escuro'}`}
                style={r.dor === n ? { background: corDor(n) } : undefined}>{n}</button>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[11px] font-semibold text-cinza-600"><span>Sem dor</span><span>A pior</span></div>
        </div>
      )}
      {r.dor != null && (
        <div className="abre-suave">
          <p className="mt-4 text-[15px] font-extrabold text-petroleo-escuro">Dormiu bem?</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {SONO.map(([v, t]) => (
              <button key={v} type="button" onClick={() => escolher('sono', v)} aria-pressed={r.sono === v} className={`h-12 rounded-2xl px-1 text-[13px] font-extrabold transition ${r.sono === v ? 'bg-petroleo-escuro text-white' : 'bg-papel text-petroleo-escuro'}`}>{t}</button>
            ))}
          </div>
        </div>
      )}
      {estado === 'salvando' && <p className="mt-3 text-sm font-semibold text-cinza-600" role="status">Anotando…</p>}
      {estado === 'erro' && (
        <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-alerta" role="alert">
          <Icone nome="alerta" tamanho={16} /> Não consegui anotar. Toque de novo em como dormiu.
        </p>
      )}
    </section>
  )
}
