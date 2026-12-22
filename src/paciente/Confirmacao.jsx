import { useEffect, useState } from 'react'
import { pacienteEntrar, pacienteMetodo } from '../lib/api.js'
import { linkWhatsapp, WHATSAPP_CONSULTORIO } from '../lib/whatsapp.js'
import Botao from '../components/ui/Botao.jsx'
import Ceu, { Astro, CEU, periodo } from './v2/Ceu.jsx'
import Clima from './v2/Clima.jsx'
import { epocaAtual } from './v2/epoca.js'
import { PabloFala } from './v2/Pablo.jsx'
import Logo from '../components/ui/Logo.jsx'
import Icone from '../components/ui/Icone.jsx'

function mascarar(v) {
  const d = v.replace(/\D/g, '').slice(0, 8)
  if (d.length <= 2) return d
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`
}

function paraISO(v) {
  const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (!m) return null
  const [, d, mes, a] = m
  const dt = new Date(`${a}-${mes}-${d}T12:00:00`)
  if (isNaN(dt) || dt.getDate() !== +d || dt.getFullYear() < 1900 || dt > new Date()) return null
  return `${a}-${mes}-${d}`
}

export function LinkInativo() {
  return (
    <Tela>
      <h1 className="text-xl font-bold text-petroleo-escuro">Link não está ativo</h1>
      <p className="mt-2 text-[15px] text-cinza-600">Este link foi substituído ou desativado. Peça um novo pelo WhatsApp do consultório.</p>
      <Botao
        href={linkWhatsapp(WHATSAPP_CONSULTORIO, 'Olá! Sou paciente do Dr. Pablo e preciso de um novo link de acompanhamento.')}
        target="_blank"
        rel="noopener noreferrer"
        variante="primario"
        tamanho="lg"
        bloco
        icone="whatsapp"
        className="mt-6"
      >
        Pedir novo link
      </Botao>
    </Tela>
  )
}

// Mesmo céu da tela Hoje: a pessoa já entra no ambiente que vai encontrar lá dentro.
const FALAS = ['Oi! Pode entrar, estou te esperando.', 'É rapidinho: confirma que é você e já abre.', 'Aqui dentro só você e eu vemos o que tem.']

export function Tela({ children, comBoneco }) {
  const qual = periodo()
  const epoca = epocaAtual()
  return (
    <div className="relative min-h-screen overflow-hidden bg-papel pb-10">
      <div className="relative h-[370px] overflow-hidden rounded-b-[36px]">
        <Ceu qual={qual} epoca={epoca} />
        {comBoneco && <Clima epoca={epoca} />}
        <div className="relative mx-auto max-w-md px-5 pt-11">
          <Logo claro={qual === 'noite'} altura={42} className="tela-entra" />
          {comBoneco && (
            <div className={`tela-entra mt-7 max-w-[50%] ${CEU[qual].texto}`} style={{ animationDelay: '.06s' }}>
              <p className={`text-sm font-bold ${CEU[qual].sub}`}>{CEU[qual].ola}</p>
              <p className="mt-1 text-[31px] max-[379px]:text-[27px] font-extrabold leading-[1.02] tracking-tight">Que bom ter você aqui.</p>
            </div>
          )}
        </div>
      </div>
      <div className="relative mx-auto -mt-20 max-w-md px-5">
        {comBoneco && (
          <>
            <Astro qual={qual} className="-top-[218px] right-7 h-32 w-32" />
            <PabloFala pose={epoca} falas={FALAS} className="bottom-full right-2 -mb-6 h-[262px] max-[379px]:h-[232px]" />
          </>
        )}
        <div className="tela-entra relative rounded-[28px] bg-white p-6 text-tinta shadow-[0_24px_60px_-28px_rgba(10,56,58,0.45)]" style={{ animationDelay: '.12s' }}>
          {children}
        </div>
        <p className="tela-entra mt-5 flex items-center justify-center gap-1.5 text-[13px] font-semibold text-cinza-600" style={{ animationDelay: '.2s' }}>
          <Icone nome="cadeado" tamanho={14} /> Só você e o Dr. Pablo veem o que está aqui
        </p>
      </div>
    </div>
  )
}

// Fundo escuro da marca: degradê, grade de avaliação postural e linha de prumo.
export function FundoMarca() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <div className="absolute inset-0 bg-[radial-gradient(120%_70%_at_85%_0%,#137882_0%,#0A383A_50%,#041b1d_100%)]" />
      <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#7FE7DC_1px,transparent_1px),linear-gradient(90deg,#7FE7DC_1px,transparent_1px)] [background-size:32px_32px]" />
      <div className="absolute left-1/2 top-0 h-full border-l-2 border-dashed border-[#FFCD53]/15" />
      <div className="absolute -right-24 top-24 h-72 w-72 rounded-full bg-[#7FE7DC] opacity-[0.08] blur-3xl" />
    </div>
  )
}

// Tela de abertura enquanto os dados do paciente carregam.
export function Abertura() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#041b1d] px-6 text-white">
      <FundoMarca />
      <div className="relative flex flex-col items-center">
        <div className="relative flex h-28 w-28 items-center justify-center">
          <span className="abertura-anel absolute inset-0 rounded-full border-2 border-[#7FE7DC]/40" />
          <span className="abertura-anel absolute inset-0 rounded-full border-2 border-[#7FE7DC]/40" style={{ animationDelay: '.8s' }} />
          <span className="absolute inset-3 rounded-full bg-white/[0.06] backdrop-blur" />
          <img src="/marca/simbolo.webp" alt="" className="relative h-14 w-auto brightness-0 invert" />
        </div>
        <Logo claro altura={40} className="mt-8" />
        <p className="mt-6 text-sm font-semibold text-white/70">Abrindo seu acompanhamento…</p>
        <div className="mt-3 h-1 w-40 overflow-hidden rounded-full bg-white/10">
          <div className="abertura-barra h-full w-1/3 rounded-full bg-gradient-to-r from-[#7FE7DC] to-[#FFCD53]" />
        </div>
      </div>
    </div>
  )
}

export default function Confirmacao({ token, aoConfirmar }) {
  const [metodo, setMetodo] = useState(null) // 'senha' | 'nascimento'
  const [valor, setValor] = useState('')
  const [ver, setVer] = useState(false)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [inativo, setInativo] = useState(false)

  useEffect(() => {
    pacienteMetodo(token)
      .then((m) => (m === 'invalido' ? setInativo(true) : setMetodo(m)))
      .catch(() => setMetodo('senha'))
  }, [token])

  async function enviar(e) {
    e.preventDefault()
    let segredo = valor.trim()
    if (metodo === 'nascimento') {
      segredo = paraISO(valor)
      if (!segredo) return setErro('Digite a data completa, no formato dia/mês/ano.')
    } else if (segredo.length < 4) {
      return setErro('Digite a senha que o Dr. Pablo passou para você.')
    }
    setErro('')
    setEnviando(true)
    try {
      const r = await pacienteEntrar(token, segredo)
      if (r.ok) return aoConfirmar(r.chave)
      if (r.erro === 'link_invalido') setInativo(true)
      else if (r.erro === 'bloqueado') setErro('Muitas tentativas. Por segurança, tente de novo em 15 minutos.')
      else setErro(metodo === 'senha' ? 'Senha incorreta. Confira e tente de novo.' : 'A data não confere. Confira e tente de novo.')
    } catch {
      setErro('Sem conexão. Verifique a internet e tente de novo.')
    }
    setEnviando(false)
  }

  if (inativo) return <LinkInativo />
  if (!metodo) {
    return (
      <Abertura />
    )
  }

  const porSenha = metodo === 'senha'
  return (
    <Tela comBoneco>
      <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-petroleo-escuro">{porSenha ? 'Digite sua senha' : 'Confirme que é você'}</h1>
      <p className="mt-1.5 text-[15px] text-cinza-600">
        {porSenha
          ? 'Use a senha que o Dr. Pablo combinou com você. Ela só é pedida na primeira vez neste celular.'
          : 'Por segurança, digite sua data de nascimento. Isso só é pedido na primeira vez neste celular.'}
      </p>
      <form onSubmit={enviar} className="mt-5">
        <label htmlFor="nasc" className="mb-1.5 block text-sm font-semibold">{porSenha ? 'Senha' : 'Data de nascimento'}</label>
        <div className="relative">
          <input
            id="nasc"
            type={porSenha && !ver ? 'password' : 'text'}
            inputMode={porSenha ? 'text' : 'numeric'}
            autoComplete={porSenha ? 'current-password' : 'bday'}
            autoCapitalize="off"
            autoCorrect="off"
            placeholder={porSenha ? 'Sua senha' : 'dd/mm/aaaa'}
            value={valor}
            onChange={(e) => setValor(porSenha ? e.target.value : mascarar(e.target.value))}
            className="h-14 w-full rounded-xl border border-cinza-200 px-4 text-center text-xl font-semibold tracking-widest focus:border-petroleo focus:outline-none focus:ring-2 focus:ring-petroleo/15"
          />
          {porSenha && (
            <button
              type="button"
              onClick={() => setVer((v) => !v)}
              aria-label={ver ? 'Esconder senha' : 'Mostrar senha'}
              className="absolute right-1 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-lg text-cinza-600"
            >
              <Icone nome="olho" tamanho={20} />
            </button>
          )}
        </div>
        {erro && <p className="mt-2 text-sm font-medium text-alerta" role="alert">{erro}</p>}
        <Botao type="submit" tamanho="lg" bloco className="mt-4" carregando={enviando}>Entrar</Botao>
      </form>
      {porSenha && (
        <a
          href={linkWhatsapp(WHATSAPP_CONSULTORIO, 'Olá! Sou paciente do Dr. Pablo e esqueci a senha do meu link de acompanhamento.')}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 flex h-11 items-center justify-center text-center text-sm font-semibold text-petroleo"
        >
          Esqueci a senha
        </a>
      )}
    </Tela>
  )
}
