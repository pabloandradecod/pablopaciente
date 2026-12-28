import { formatarDataCurta } from '../lib/datas.js'

// Cor da barra conforme a intensidade da dor (0–10).
export function corDor(v) {
  if (v <= 3) return '#006B68'
  if (v <= 6) return '#FFCD53'
  return '#E58A3A'
}

/**
 * Gráfico de barras para o paciente: uma barra por sessão = dor ao chegar.
 * Mais simples de ler do que duas linhas sobrepostas.
 */
export default function GraficoEvolucao({ sessoes, animar = true }) {
  const pts = sessoes.filter((s) => s.dor_antes != null)
  if (pts.length === 0) return null

  return (
    <div className="sem-barra -mx-1 overflow-x-auto px-1">
      <div className="flex h-48 min-w-full items-end gap-1" style={{ width: pts.length > 8 ? pts.length * 44 : undefined }}>
        {pts.map((s, i) => {
          const alt = Math.max(4, (s.dor_antes / 10) * 100)
          return (
            <div key={i} className="flex h-full min-w-9 flex-1 flex-col items-center justify-end">
              <div className="flex w-full max-w-12 flex-1 flex-col items-center justify-end px-0.5 pt-7">
                <span className="titulo mb-1 shrink-0 text-[17px] text-petroleo-escuro">{s.dor_antes}</span>
                <div
                  className={`w-full shrink-0 rounded-t-lg ${animar ? 'barra-crescer' : ''}`}
                  style={{ height: `${alt}%`, background: corDor(s.dor_antes), animationDelay: `${i * 0.08}s` }}
                />
              </div>
              <span className={`mt-2 whitespace-nowrap font-medium tabular-nums tracking-tight text-cinza-600 ${pts.length > 6 ? 'text-[11px]' : 'text-[13px] max-[350px]:text-[11px]'}`}>{formatarDataCurta(s.data)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
