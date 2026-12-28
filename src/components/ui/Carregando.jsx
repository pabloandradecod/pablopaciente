// Espera de qualquer tela. Só aparece se passar de um instante (não pisca em carga rápida) e avisa o leitor de tela.
// `lista`: no lugar do círculo, o esqueleto de uma lista de cartões, para a tela não pular quando os dados chegam.
export default function Carregando({ texto = 'Carregando...', lista = false }) {
  const espera = { animationDelay: '.2s', animationDuration: '.3s' }
  if (lista) {
    return (
      <div role="status" className="tela-entra space-y-2" style={espera}>
        <span className="sr-only">{texto}</span>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} aria-hidden="true" className="flex items-center gap-3 rounded-2xl border border-cinza-100 bg-white p-4">
            <span className="h-11 w-11 shrink-0 rounded-full bg-cinza-100 motion-safe:animate-pulse" />
            <span className="min-w-0 flex-1 space-y-2">
              <span className="block h-3.5 w-2/5 rounded-full bg-cinza-100 motion-safe:animate-pulse" />
              <span className="block h-3 w-3/5 rounded-full bg-cinza-100 motion-safe:animate-pulse" />
            </span>
          </div>
        ))}
      </div>
    )
  }
  return (
    <div role="status" className="tela-entra flex min-h-[40vh] flex-col items-center justify-center gap-3 text-cinza-600" style={espera}>
      <span aria-hidden="true" className="h-7 w-7 animate-spin rounded-full border-[3px] border-petroleo border-t-transparent" />
      <span className="text-sm font-medium">{texto}</span>
    </div>
  )
}
