import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import './index.css'

// Atualização em todos os aparelhos.
// 1) Service worker: quando uma versão nova assume, recarrega uma vez.
// 2) version.json (nunca fica em cache): se a versão no servidor for outra, limpa o cache e recarrega.
//    Isso resolve o aparelho que ficou preso numa versão antiga.
if ('serviceWorker' in navigator) {
  const jaTinhaVersao = Boolean(navigator.serviceWorker.controller)
  let recarregou = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!jaTinhaVersao || recarregou) return
    recarregou = true
    window.location.reload()
  })
}

async function checarVersao() {
  if (import.meta.env.DEV) return
  try {
    const r = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!r.ok) return
    const { versao } = await r.json()
    if (!versao || versao === __VERSAO__) {
      navigator.serviceWorker?.getRegistration().then((reg) => reg?.update()).catch(() => {})
      return
    }
    // Evita ficar recarregando sem parar se algo der errado.
    const marca = `atualizou-${versao}`
    if (sessionStorage.getItem(marca)) return
    sessionStorage.setItem(marca, '1')
    const regs = (await navigator.serviceWorker?.getRegistrations()) || []
    // Quem ligou o lembrete não pode perder a inscrição de avisos: nesse aparelho o app só se atualiza.
    await Promise.all(regs.map(async (reg) => ((await reg.pushManager?.getSubscription().catch(() => null)) ? reg.update().catch(() => {}) : reg.unregister())))
    if (window.caches) await Promise.all((await caches.keys()).map((k) => caches.delete(k)))
    window.location.reload()
  } catch {
    /* sem internet: tenta de novo depois */
  }
}
checarVersao()
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && checarVersao())
window.addEventListener('focus', checarVersao)
window.addEventListener('online', checarVersao)
setInterval(checarVersao, 10 * 60 * 1000)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
)
