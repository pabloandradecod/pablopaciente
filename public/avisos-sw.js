/* Avisos do lembrete de exercício. Este arquivo é carregado pelo service worker do app. */
const LEMBRETES = 'https://bjvyjdeqxmxpwnmrcenf.supabase.co/functions/v1/lembretes'

self.addEventListener('push', (e) => {
  let d = {}
  try { d = e.data?.json() || {} } catch { /* aviso sem conteúdo */ }
  e.waitUntil(self.registration.showNotification(d.t || 'Hora do seu exercício', {
    body: d.c || 'São poucos minutos. Eu te guio por aqui.',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
    lang: 'pt-BR',
    tag: 'exercicio',
    renotify: true,
    vibrate: [80, 60, 80],
    actions: d.adiar ? [{ action: 'fazer', title: 'Fazer agora' }, { action: 'depois', title: 'Daqui a 1 hora' }] : []
  }))
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  if (e.action === 'depois') {
    e.waitUntil(self.registration.pushManager.getSubscription().then((s) => s && fetch(LEMBRETES, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'adiar', endpoint: s.endpoint })
    })))
    return
  }
  // Volta para o link do paciente se já estiver aberto (nunca para o painel).
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => {
    const c = l.find((x) => new URL(x.url).pathname === '/p')
    return c ? c.focus() : self.clients.openWindow('/p')
  }))
})
