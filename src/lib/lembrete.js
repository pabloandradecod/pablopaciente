// Lembrete do exercício. Dois caminhos, escolhidos sozinhos pelo aparelho:
// - "push": notificação do site (Android e computador; iPhone só com o site na tela de início).
// - "agenda": evento repetido no calendário do celular, para quem não tem notificação ou bloqueou.
import { supabase } from './supabase.js'
import { guardar, ler } from '../paciente/v2/comum.jsx'

const CHAVE = 'pp_lembrete'
const TODOS = [0, 1, 2, 3, 4, 5, 6]
const SIGLA = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
export const HORARIOS = [['Manhã', '08:00'], ['Tarde', '14:00'], ['Noite', '20:00']]
export const lembreteSalvo = () => ler(CHAVE, null)
export const horaBonita = (h = '') => h.replace(/^0/, '').replace(':00', 'h').replace(':', 'h')
export const horaValida = (h) => /^\d\d:\d\d$/.test(h) && h >= '05:00' && h <= '22:30'
export function diasEmTexto(dias = TODOS) {
  const d = [...dias].sort().join('')
  if (d === '0123456') return 'todo dia'
  if (d === '12345') return 'de segunda a sexta'
  const n = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
  const l = [...dias].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((x) => n[x])
  return l.length === 1 ? `só ${l[0]}` : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`
}

export function modoLembrete() {
  const tem = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  return tem && Notification.permission !== 'denied' ? 'push' : 'agenda'
}
export const avisoBloqueado = () => 'Notification' in window && 'PushManager' in window && Notification.permission === 'denied'

async function rpc(acesso, dados) {
  const { data, error } = await supabase.rpc('paciente_lembrete', { p_token: acesso.token, p_chave: acesso.chave, p_dados: dados })
  if (error || !data?.ok) throw new Error(data?.erro || 'falhou')
  return data
}
const registro = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, n) => setTimeout(() => n(new Error('sem_app')), 10000))])
const bytes = (b64) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const igual = (a, b) => a?.byteLength === b.length && new Uint8Array(a).every((x, i) => x === b[i])

async function inscrever(reg, publica) {
  if (!publica) throw new Error('sem_chave')
  const chave = bytes(publica)
  let sub = await reg.pushManager.getSubscription()
  if (sub && !igual(sub.options?.applicationServerKey, chave)) { await sub.unsubscribe(); sub = null }
  return sub || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave })
}
const salvarNoBanco = (acesso, sub, { hora, dias }) => {
  const { endpoint, keys } = sub.toJSON()
  return rpc(acesso, { acao: 'salvar', endpoint, p256dh: keys.p256dh, auth: keys.auth, hora, dias })
}

// Pede a permissão (tem que ser a primeira coisa depois do toque), liga e manda um aviso de confirmação.
export async function ligarLembrete(acesso, { hora, dias = TODOS }) {
  const permissao = await Notification.requestPermission()
  if (permissao !== 'granted') throw new Error(permissao === 'denied' ? 'negado' : 'fechou')
  const reg = await registro()
  const { chave_publica: publica } = await rpc(acesso, {})
  const sub = await inscrever(reg, publica)
  await salvarNoBanco(acesso, sub, { hora, dias })
  const l = { tipo: 'push', hora, dias }
  guardar(CHAVE, l)
  supabase.functions.invoke('lembretes', { body: { acao: 'confirmar', endpoint: sub.endpoint } }).catch(() => {})
  return l
}

export async function desligarLembrete(acesso) {
  if (lembreteSalvo()?.tipo === 'push') {
    const sub = await (await registro()).pushManager.getSubscription()
    if (sub) { await rpc(acesso, { acao: 'desligar', endpoint: sub.endpoint }); await sub.unsubscribe() }
  }
  guardar(CHAVE, null)
}

// A cada abertura: tira o aviso da tela e, se a inscrição do aparelho se perdeu, refaz sozinho.
export async function conferirLembrete(acesso) {
  const l = lembreteSalvo()
  if (l?.tipo !== 'push') return l
  if (modoLembrete() !== 'push' || Notification.permission !== 'granted') { guardar(CHAVE, null); return null }
  try {
    const reg = await registro()
    reg.getNotifications({ tag: 'exercicio' }).then((ns) => ns.forEach((n) => n.close())).catch(() => {})
    const antes = await reg.pushManager.getSubscription()
    const r = await rpc(acesso, { endpoint: antes?.endpoint || '' })
    if (antes && r.lembrete) return l
    await salvarNoBanco(acesso, await inscrever(reg, r.chave_publica), l)
  } catch { /* sem internet: confere na próxima vez */ }
  return l
}

// ---------------- calendário
export const guardarAgenda = (hora, dias) => { const l = { tipo: 'agenda', hora, dias }; guardar(CHAVE, l); return l }
const compacta = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
export function linkAgenda({ hora, dias = TODOS, fim }) {
  const ate = compacta(fim && fim > new Date() ? fim : new Date(Date.now() + 60 * 86400000))
  if (!/android/i.test(navigator.userAgent)) {
    return `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/lembretes?hora=${hora}&dias=${[...dias].sort().join('')}&ate=${ate}`
  }
  const d = new Date()
  do d.setDate(d.getDate() + 1); while (!dias.includes(d.getDay()))
  const [h, m] = hora.split(':').map(Number)
  const f = new Date(2000, 0, 1, h, m + 15)
  const hm = (a, b) => `T${String(a).padStart(2, '0')}${String(b).padStart(2, '0')}00`
  const q = new URLSearchParams({
    action: 'TEMPLATE', text: 'Hora do seu exercício', details: `Sua rotina está aqui: ${window.location.origin}/p`, ctz: 'America/Sao_Paulo',
    dates: `${compacta(d)}${hm(h, m)}/${compacta(d)}${hm(f.getHours(), f.getMinutes())}`,
    recur: `RRULE:FREQ=WEEKLY;BYDAY=${dias.map((x) => SIGLA[x]).join(',')};UNTIL=${ate}`
  })
  return `https://calendar.google.com/calendar/render?${q}`
}
