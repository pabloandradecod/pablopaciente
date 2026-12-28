import { useEffect, useRef } from 'react'
import Icone from './Icone.jsx'

// portal: a mesma folha do link do paciente (título em Anton, X de 44px). O painel usa sem ela.
// rotulo: nome lido pelo leitor de tela quando a folha não tem título visível.
export default function Modal({ aberto, aoFechar, titulo, rotulo, children, largura = 'max-w-lg', portal = false }) {
  const caixa = useRef(null)
  useEffect(() => {
    if (!aberto) return
    const esc = (e) => e.key === 'Escape' && aoFechar?.()
    document.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', esc)
      document.body.style.overflow = ''
    }
  }, [aberto, aoFechar])

  // Leva o foco para dentro ao abrir e devolve a quem abriu ao fechar.
  // Depende só de "aberto", para não tirar o foco de um campo a cada renderização.
  useEffect(() => {
    if (!aberto) return
    const antes = document.activeElement
    if (caixa.current && !caixa.current.contains(antes)) caixa.current.focus({ preventScroll: true })
    return () => antes?.focus?.({ preventScroll: true })
  }, [aberto])

  if (!aberto) return null
  return (
    <div className={`fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4 ${portal ? 'fundo-surge bg-petroleo-escuro/60 backdrop-blur-sm' : 'bg-petroleo-escuro/50'}`} onClick={aoFechar}>
      <div
        ref={caixa}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={rotulo || titulo || undefined}
        style={{ outline: 'none' }}
        className={`max-h-[92vh] w-full ${largura} overflow-y-auto bg-white ${portal ? 'folha-sobe rounded-t-[30px] p-6 pb-[calc(20px+env(safe-area-inset-bottom))] sm:rounded-[20px]' : 'rounded-t-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-3xl'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h3 className={portal ? 'titulo text-[27px] text-petroleo-escuro' : 'text-lg font-bold text-petroleo-escuro'}>{titulo}</h3>
          {aoFechar && (
            <button onClick={aoFechar} className={portal ? '-mr-2 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-cinza-600' : '-m-1 rounded-lg p-1 text-cinza-600 hover:bg-cinza-100'} aria-label="Fechar">
              <Icone nome="x" tamanho={portal ? 22 : undefined} />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  )
}
