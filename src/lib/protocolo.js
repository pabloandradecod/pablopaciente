// Protocolo de exercícios: quanto tempo por dia, por quantas semanas e a "escadinha" de dias feitos.
const DIA = 86400000
const data = (s) => new Date(`${String(s).slice(0, 10)}T12:00:00`)
const iso = (d) => d.toISOString().slice(0, 10)

// Segundos de uma série a partir do texto de repetições ("12", "10 cada lado", "30 s", "1 min").
function segundosSerie(reps) {
  const t = String(reps ?? '').toLowerCase()
  const n = parseFloat(t.replace(',', '.')) || 10
  if (/^\s*[\d.,]+\s*(s|seg|segundos?)\b/.test(t)) return n
  if (/^\s*[\d.,]+\s*(min|minutos?)\b/.test(t)) return n * 60
  const lados = /cada (lado|perna|braço|braco)/.test(t) ? 2 : 1
  return n * 4 * lados // ~4 s por repetição
}

// Minutos estimados para fazer todos os exercícios uma vez (com descanso entre as séries).
export function minutosEstimados(exercicios = []) {
  if (!exercicios.length) return 0
  const seg = exercicios.reduce((total, e) => {
    const series = Math.max(1, parseInt(e.series, 10) || 1)
    return total + series * segundosSerie(e.reps) + (series - 1) * 30 + 20
  }, 0)
  return Math.max(5, Math.ceil(seg / 60))
}

export function minutosDoProtocolo(protocolo, exercicios) {
  return protocolo?.minutos || minutosEstimados(exercicios)
}

// Situação do protocolo num dia: semanas com os dias feitos, total, fim e se terminou.
export function situacaoProtocolo(protocolo, hoje = new Date()) {
  if (!protocolo?.semanas || !protocolo?.inicio) return null
  const inicio = data(protocolo.inicio)
  const hojeD = protocolo.hoje ? data(protocolo.hoje) : data(iso(hoje))
  const porSemana = protocolo.dias_semana || 7
  const total = protocolo.semanas * porSemana
  const fim = new Date(inicio.getTime() + (protocolo.semanas * 7 - 1) * DIA)
  const dias = [...new Set(protocolo.dias || [])].map(String).filter((d) => data(d) >= inicio)
  const semanas = Array.from({ length: protocolo.semanas }, (_, i) => ({ numero: i + 1, feitos: 0, meta: porSemana }))
  for (const d of dias) {
    const i = Math.floor((data(d) - inicio) / (7 * DIA))
    if (semanas[i]) semanas[i].feitos++
  }
  const feitos = semanas.reduce((n, s) => n + Math.min(s.feitos, s.meta), 0)
  const semanaAtual = Math.min(protocolo.semanas, Math.max(1, Math.floor((hojeD - inicio) / (7 * DIA)) + 1))
  const hojeFeito = dias.includes(iso(hojeD))
  const comecou = hojeD >= inicio
  const terminou = feitos >= total || hojeD > fim
  const diasRestantes = Math.max(0, Math.round((fim - hojeD) / DIA))
  return { semanas, feitos, total, fim, semanaAtual, hojeFeito, comecou, terminou, diasRestantes, porSemana, inicio, pct: Math.round((feitos / total) * 100) }
}

export const formatarDia = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
