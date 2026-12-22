import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { novidadesCuidado } from '../lib/api.js'
import { mapaEmTexto } from '../lib/corpo.js'
import { linkWhatsapp } from '../lib/whatsapp.js'
import Icone from '../components/ui/Icone.jsx'

const DIA = 86400000
const primeiro = (n) => n.trim().split(/\s+/)[0].toLowerCase().replace(/^\p{L}/u, (x) => x.toUpperCase())
const ha = (d) => { const n = Math.floor((Date.now() - new Date(d)) / DIA); return n <= 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias` }

// Aniversários de hoje e dos próximos 7 dias (29/02 vira 28/02 fora de ano bissexto).
export function aniversariantes(pacientes, hoje = new Date()) {
  const base = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())
  return pacientes.filter((p) => p.data_nascimento).map((p) => {
    const [, m, d] = p.data_nascimento.split('-').map(Number)
    let prox
    for (const a of [base.getFullYear(), base.getFullYear() + 1]) { prox = new Date(a, m - 1, Math.min(d, new Date(a, m, 0).getDate())); if (prox >= base) break }
    return { p, em: Math.round((prox - base) / DIA), dia: prox }
  }).filter((x) => x.em <= 7).sort((a, b) => a.em - b.em)
}

export default function NovidadesCuidado() {
  const [d, setD] = useState(null)
  useEffect(() => { novidadesCuidado().then(setD).catch(() => {}) }, [])
  if (!d) return null
  const por = Object.fromEntries(d.pacientes.map((p) => [p.id, p]))
  const itens = [
    ...d.checkups.map((c) => ({ q: c.criado_em, p: por[c.paciente_id], icone: 'corpo', t: 'fez um check-up', s: mapaEmTexto(c.mapa) || 'sem dor marcada' })),
    ...d.mensagens.map((m) => ({ q: m.coracao_em, p: por[m.paciente_id], icone: 'coracao', t: 'mandou carinho pela sua mensagem' })),
    ...d.diario.filter((x) => x.dor >= 7).map((x) => ({ q: `${x.dia}T12:00:00`, p: por[x.paciente_id], icone: 'alerta', t: `anotou dor ${x.dor}`, s: x.animo <= 2 ? 'e disse que o dia está difícil' : '', forte: true })),
    ...d.diario.filter((x) => x.sensacao === 'pesado').map((x) => ({ q: `${x.dia}T12:00:00`, p: por[x.paciente_id], icone: 'haltere', t: 'achou os exercícios pesados' }))
  ].filter((x) => x.p).sort((a, b) => new Date(b.q) - new Date(a.q)).slice(0, 8)
  const niver = aniversariantes(d.pacientes)
  const ativos = new Set(d.diario.map((x) => x.paciente_id)).size
  if (!itens.length && !niver.length) return null
  return (
    <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className="rounded-[26px] bg-white p-5 sm:p-6">
        <h2 className="text-[22px] font-extrabold tracking-tight text-petroleo-escuro">Novidades dos pacientes</h2>
        <p className="text-sm text-cinza-600">{ativos ? `${ativos} ${ativos === 1 ? 'pessoa usou' : 'pessoas usaram'} o diário nos últimos 14 dias.` : 'O que chegou pelo link nos últimos 14 dias.'}</p>
        {itens.length === 0 ? <p className="mt-4 text-sm text-cinza-600">Nada novo por enquanto.</p> : (
          <ul className="mt-3 divide-y divide-cinza-100">
            {itens.map((x, i) => (
              <li key={i}><Link to={`/painel/pacientes/${x.p.id}?aba=cuidado`} className="flex items-center gap-3 py-3">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${x.forte ? 'bg-destaque text-petroleo-escuro' : 'bg-petroleo-claro text-petroleo'}`}><Icone nome={x.icone} tamanho={19} /></span>
                <span className="min-w-0 flex-1 text-[15px]"><strong className="text-petroleo-escuro">{x.p.nome.split(/\s+/).slice(0, 2).join(' ')}</strong> {x.t}{x.s && <span className="block truncate text-xs text-cinza-600">{x.s}</span>}</span>
                <span className="shrink-0 text-xs font-semibold text-cinza-600">{ha(x.q)}</span>
              </Link></li>
            ))}
          </ul>
        )}
      </section>
      <section className="rounded-[26px] bg-destaque-claro p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-[19px] font-extrabold tracking-tight text-petroleo-escuro"><Icone nome="presente" tamanho={22} /> Aniversariantes</h2>
        {niver.length === 0 ? <p className="mt-2 text-sm text-tinta/75">Ninguém faz aniversário nos próximos 7 dias.</p> : (
          <ul className="mt-3 space-y-2">
            {niver.map(({ p, em, dia }) => (
              <li key={p.id} className="flex items-center gap-2 rounded-2xl bg-white p-3">
                <Link to={`/painel/pacientes/${p.id}?aba=cuidado`} className="min-w-0 flex-1"><span className="block truncate font-bold text-petroleo-escuro">{p.nome}</span><span className={`text-xs font-bold ${em === 0 ? 'text-petroleo' : 'text-cinza-600'}`}>{em === 0 ? 'É hoje!' : em === 1 ? 'Amanhã' : dia.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })}</span></Link>
                <a href={linkWhatsapp(p.whatsapp, `${primeiro(p.nome)}, feliz aniversário! Que seja um ano com saúde e muito movimento. Um abraço, Pablo.`)} target="_blank" rel="noopener noreferrer" aria-label={`Dar parabéns a ${p.nome}`} className="flex h-11 w-11 items-center justify-center rounded-full bg-petroleo-claro text-petroleo"><Icone nome="whatsapp" tamanho={20} /></a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
