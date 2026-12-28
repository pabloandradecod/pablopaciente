import { useEffect, useState } from 'react'
import { pacienteEntrar, pacienteMetodo } from '../lib/api.js'
import { linkWhatsapp, WHATSAPP_CONSULTORIO } from '../lib/whatsapp.js'
import Botao from '../components/ui/Botao.jsx'
import Ceu, { Astro, CEU, periodo } from './v2/Ceu.jsx'
import Clima from './v2/Clima.jsx'
import { epocaAtual } from './v2/epoca.js'
import { PabloFala } from './v2/Pablo.jsx'
import { Apoio, Letras } from './v2/arte.jsx'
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
      <h1 className="titulo text-[30px] text-petroleo-escuro">Link não está ativo</h1>
      <p className="mt-1.5 text-[16px] leading-relaxed text-cinza-600">Este link foi substituído ou desativado. Peça um novo pelo WhatsApp do consultório.</p>
      <Botao
        href={linkWhatsapp(WHATSAPP_CONSULTORIO, 'Olá! Sou paciente do Dr. Pablo e preciso de um novo link de acompanhamento.')}
        target="_blank"
        rel="noopener noreferrer"
        variante="primario"
        tamanho="lg"
        bloco
        icone="whatsapp"
        className="mt-5 !rounded-2xl !font-extrabold"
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
      <div className="relative h-[370px] overflow-hidden ">
        <Ceu qual={qual} epoca={epoca} />
        {comBoneco && <Clima epoca={epoca} />}
        <div className="relative mx-auto max-w-md px-5 pt-9">
          <Logo claro={qual === 'noite'} altura={42} className="tela-entra" />
          {comBoneco && (
            <div className={`tela-entra mt-5 max-w-[50%] ${CEU[qual].texto}`} style={{ animationDelay: '.06s' }}>
              <p className={`apoio text-[17px] ${CEU[qual].sub}`}>{CEU[qual].ola}</p>
              <p className="titulo mt-1 [text-wrap:wrap] text-[40px] max-[379px]:text-[31px]"><Letras texto="Que bom ter você aqui" atraso={0.15} /></p>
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
        <div className="tela-entra relative rounded-[20px] bg-white p-6 text-tinta shadow-[0_24px_60px_-28px_rgba(10,56,58,0.45)]" style={{ animationDelay: '.12s' }}>
          {children}
        </div>
        <p className="tela-entra mt-5 text-balance text-center text-[13px] font-semibold text-cinza-600" style={{ animationDelay: '.2s' }}>
          <Icone nome="cadeado" tamanho={14} className="mr-1 inline-block align-[-2px]" /> Só você e o Dr. Pablo veem o que está aqui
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
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-petroleo-escuro px-8 text-center text-white">
      <div className="luz-janela" aria-hidden="true" />
      <div className="relative w-full max-w-xs">
        <Logo claro altura={58} className="tela-entra mx-auto" />
        <Apoio className="mt-7 text-[18px] text-white/90">abrindo seu acompanhamento</Apoio>
        <div className="mx-auto mt-7 h-[3px] w-28 overflow-hidden bg-white/15"><div className="abertura-barra h-full w-1/3 bg-destaque" /></div>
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
      .catch(() => setMetodo('erro'))
  }, [token])

  // Sem resposta do servidor não dá para saber se o acesso é por senha ou pela data de nascimento:
  // avisa e deixa tentar de novo, em vez de pedir uma senha que a pessoa talvez nem tenha.
  if (metodo === 'erro') {
    return (
      <Tela>
        <h1 className="titulo text-[27px] text-petroleo-escuro">Não foi possível abrir</h1>
        <p className="mt-2 text-[15px] text-cinza-600">Verifique a internet e tente de novo.</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-5 flex h-14 w-full items-center justify-center gap-2.5 rounded-2xl bg-destaque text-base font-extrabold text-petroleo-escuro shadow-acao transition active:scale-[0.98] motion-reduce:transition-none"><Icone nome="recarregar" tamanho={20} espessura={2.2} /> Tentar de novo</button>
        <p className="mt-3 text-center text-[14px] leading-snug text-cinza-600">Se continuar assim, feche e abra de novo pelo link do WhatsApp.</p>
      </Tela>
    )
  }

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
      <h1 className="titulo text-[30px] text-petroleo-escuro">{porSenha ? 'Digite sua senha' : 'Confirme que é você'}</h1>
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
            className={`h-16 w-full rounded-2xl border border-petroleo/25 bg-papel text-center text-petroleo-escuro placeholder:text-cinza-600/70 focus:border-petroleo focus:outline-none focus:ring-2 focus:ring-petroleo/15 ${porSenha ? 'px-12 text-xl font-semibold tracking-wide' : 'titulo px-4 text-[28px] tracking-[.05em]'}`}
          />
          {!porSenha && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-5 bottom-2 h-[2px] origin-left bg-fio transition-transform duration-300 motion-reduce:transition-none"
              style={{ transform: `scaleX(${valor.replace(/\D/g, '').length / 8})` }}
            />
          )}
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
        {erro && <p className="mt-2.5 text-[15px] font-semibold leading-snug text-alerta" role="alert">{erro}</p>}
        <Botao type="submit" variante="destaque" tamanho="lg" bloco className="mt-4 !rounded-2xl !font-extrabold" carregando={enviando}>Entrar</Botao>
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
