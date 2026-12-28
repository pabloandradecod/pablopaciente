import { useCallback, useEffect, useState } from 'react'
import Icone from '../../components/ui/Icone.jsx'
import { avisoBloqueado, conferirLembrete, desligarLembrete, diasEmTexto, guardarAgenda, horaBonita, HORARIOS, horaValida, lembreteSalvo, ligarLembrete, linkAgenda, modoLembrete } from '../../lib/lembrete.js'
import { RostoPablo } from './Pablo.jsx'
import { BotaoGrande, cartao, guardar, ler, toque, useTelaCheia } from './comum.jsx'

const TODOS = [0, 1, 2, 3, 4, 5, 6]
const SEMANA = [[1, 'S', 'Segunda'], [2, 'T', 'Terça'], [3, 'Q', 'Quarta'], [4, 'Q', 'Quinta'], [5, 'S', 'Sexta'], [6, 'S', 'Sábado'], [0, 'D', 'Domingo']]
const RECUSA = 'pp_lembrete_nao'
const ERROS = {
  negado: 'O seu celular bloqueou os avisos deste site. Sem problema: toque no horário de novo e eu ponho no calendário.',
  fechou: 'Para eu te avisar, toque no horário e depois em Permitir.',
  outro: 'Não deu certo agora. Confira a internet e tente de novo.'
}

export function useLembrete(acesso, fim) {
  const [atual, setAtual] = useState(lembreteSalvo)
  const [modo, setModo] = useState(modoLembrete)
  const [ocupado, setOcupado] = useState(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [aberto, setAberto] = useState(false)
  useEffect(() => { conferirLembrete(acesso).then(setAtual).catch(() => {}) }, [acesso])

  const ligar = async (hora, dias = TODOS) => {
    if (ocupado) return false
    toque(); setErro(''); setAviso(''); setOcupado(hora)
    try {
      setAtual(await ligarLembrete(acesso, { hora, dias }))
      setAviso(`Combinado! Te chamo ${diasEmTexto(dias)} às ${horaBonita(hora)}.`)
      return true
    } catch (e) {
      // Aparelho sem serviço de notificação: passa para o calendário.
      const semServico = ['AbortError', 'NotSupportedError', 'NotAllowedError'].includes(e.name) || e.message === 'sem_app'
      setModo(semServico ? 'agenda' : modoLembrete())
      setErro(semServico ? ERROS.negado : ERROS[e.message] || ERROS.outro)
      return false
    } finally { setOcupado(null) }
  }
  const agendar = (hora, dias = TODOS) => { toque(); setErro(''); setAtual(guardarAgenda(hora, dias)); setAviso('Agora é só tocar em Adicionar no calendário que abriu.') }
  const desligar = async () => {
    setErro(''); setAviso(''); setOcupado('desligar')
    try { await desligarLembrete(acesso); setAtual(null); return true } catch { setErro(ERROS.outro); return false } finally { setOcupado(null) }
  }
  return { atual, modo, ocupado, erro, aviso, ligar, agendar, desligar, fim, aberto, abrir: () => { setErro(''); setAviso(''); setAberto(true) }, fechar: useCallback(() => setAberto(false), []) }
}

// Botão que liga o aviso ou, no modo calendário, um link que abre o calendário do celular.
function Acao({ l, hora, dias, aoLigar, className, children, ...p }) {
  if (l.modo === 'agenda') {
    return <a href={linkAgenda({ hora, dias, fim: l.fim })} target="_blank" rel="noopener noreferrer" className={className} onClick={() => { l.agendar(hora, dias); aoLigar?.() }} {...p}>{children}</a>
  }
  return <button type="button" disabled={!!l.ocupado} onClick={async () => (await l.ligar(hora, dias)) && aoLigar?.()} className={className} {...p}>{children}</button>
}

export function CartaoLembrete({ l }) {
  const [recusou, setRecusou] = useState(() => Date.now() - ler(RECUSA, 0) < 30 * 86400000)
  if (l.atual) {
    return (
      <div className={`mt-4 flex items-center gap-3 py-2.5 pl-4 pr-2 ${cartao}`}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-petroleo-claro text-petroleo"><Icone nome="relogio" tamanho={20} /></span>
        <p className="min-w-0 flex-1 text-[15px] font-bold leading-snug text-petroleo-escuro" role="status">
          {l.aviso || (l.atual.tipo === 'push' ? `Te chamo ${diasEmTexto(l.atual.dias)} às ${horaBonita(l.atual.hora)}` : `No calendário, ${diasEmTexto(l.atual.dias)} às ${horaBonita(l.atual.hora)}`)}
        </p>
        <button type="button" onClick={l.abrir} aria-label="Mudar o lembrete" className="h-11 shrink-0 px-3 text-[15px] font-extrabold text-petroleo">Mudar</button>
      </div>
    )
  }
  if (recusou) return null
  return (
    <section data-tour="lembrete" aria-labelledby="lembrete-t" className={`mt-4 p-5 pb-2 ${cartao}`}>
      <div className="flex items-center gap-3.5">
        <RostoPablo tamanho={52} />
        <div className="min-w-0">
          <h2 id="lembrete-t" className="titulo text-[24px] text-petroleo-escuro max-[379px]:text-[22px]">Quer que eu te lembre?</h2>
          <p className="mt-1 text-[15px] leading-snug text-cinza-600">{l.modo === 'push' ? 'Escolha a hora e eu te aviso no celular. Já fez no dia? Aí eu fico quieto.' : 'Escolha a hora e eu ponho no calendário do seu celular.'}</p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {HORARIOS.map(([nome, hora]) => (
          <Acao key={hora} l={l} hora={hora} dias={TODOS} className={`flex h-[76px] flex-col items-center justify-center rounded-2xl bg-petroleo-claro text-petroleo-escuro transition active:scale-95 ${l.ocupado && l.ocupado !== hora ? 'opacity-40' : ''}`}>
            <span className="text-[14px] font-semibold">{l.ocupado === hora ? 'Um instante' : nome}</span>
            <span className="titulo mt-0.5 text-[26px] normal-case">{horaBonita(hora)}</span>
          </Acao>
        ))}
      </div>
      {l.erro && !l.aberto && <p className="mt-3 text-[15px] font-semibold leading-snug text-petroleo-escuro" role="alert">{l.erro}</p>}
      <div className="mt-1 flex justify-between">
        <button type="button" onClick={l.abrir} className="h-12 text-[15px] font-extrabold text-petroleo">Outro horário</button>
        <button type="button" onClick={() => { guardar(RECUSA, Date.now()); setRecusou(true) }} className="h-12 text-[15px] font-bold text-cinza-600">Agora não</button>
      </div>
    </section>
  )
}

export function FolhaLembrete({ l }) {
  const { fechar: fecharJa, atual } = l
  // Saída: a folha desce e o fundo some antes de fechar de verdade. Sem movimento, fecha na hora.
  const [saindo, setSaindo] = useState(false)
  const fechar = useCallback(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return fecharJa()
    setSaindo(true)
    setTimeout(fecharJa, 250)
  }, [fecharJa])
  const [hora, setHora] = useState(atual?.hora || '08:00')
  const [dias, setDias] = useState(atual?.dias || TODOS)
  useTelaCheia(fechar)
  const pode = horaValida(hora) && dias.length > 0
  const trocar = (d) => { toque(8); setDias((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d].sort())) }
  const principal = 'mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-destaque text-base font-extrabold text-petroleo-escuro transition active:scale-[0.98] disabled:opacity-40'
  return (
    <div className={`${saindo ? 'fundo-some' : 'fundo-surge'} fixed inset-0 z-[70] flex items-end justify-center bg-petroleo-escuro/60 backdrop-blur-sm sm:items-center`} role="dialog" aria-modal="true" aria-labelledby="folha-lembrete" onClick={(e) => e.target === e.currentTarget && fechar()}>
      <div className={`${saindo ? 'folha-desce' : 'folha-sobe'} max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-[30px] bg-white p-6 pb-[calc(20px+env(safe-area-inset-bottom))] sm:rounded-[20px]`}>
        <div className="flex items-start justify-between gap-3">
          <h2 id="folha-lembrete" className="titulo text-[27px] text-petroleo-escuro">A que horas eu te chamo?</h2>
          <button type="button" onClick={fechar} aria-label="Fechar" className="-mr-2 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-cinza-600"><Icone nome="x" tamanho={22} /></button>
        </div>
        <input type="time" value={hora} min="05:00" max="22:30" onChange={(e) => setHora(e.target.value)} aria-label="Horário" className="titulo mt-4 h-[72px] w-full rounded-2xl border-2 border-petroleo/15 bg-papel px-5 text-center text-[36px] text-petroleo-escuro outline-none focus:border-petroleo" />
        {hora && !horaValida(hora) && <p className="mt-2 text-[15px] font-semibold text-petroleo-escuro" role="alert">Escolha um horário entre 5h e 22h30.</p>}
        <p className="mt-5 text-[15px] font-bold text-cinza-600">Em quais dias? <span className="text-petroleo-escuro">{dias.length ? diasEmTexto(dias).replace(/^./, (x) => x.toUpperCase()) : 'Escolha pelo menos um'}</span></p>
        <div className="mt-2.5 grid grid-cols-7 gap-1.5">
          {SEMANA.map(([d, s, nome]) => (
            <button key={d} type="button" aria-pressed={dias.includes(d)} aria-label={nome} onClick={() => trocar(d)} className={`h-12 rounded-2xl text-base font-extrabold transition active:scale-95 ${dias.includes(d) ? 'bg-petroleo text-white' : 'bg-papel text-cinza-600'}`}>{s}</button>
          ))}
        </div>
        {l.erro && <p className="mt-4 text-[15px] font-semibold leading-snug text-petroleo-escuro" role="alert">{l.erro}</p>}
        {l.modo === 'agenda' && <p className="mt-4 text-[15px] leading-snug text-cinza-600">{avisoBloqueado() ? 'Os avisos deste site estão bloqueados no seu celular, então eu uso o calendário.' : 'O lembrete vai para o calendário do seu celular.'}{atual?.tipo === 'agenda' && ' O anterior continua lá: apague "Hora do seu exercício" para não tocar duas vezes.'}</p>}
        {pode
          ? <Acao l={l} hora={hora} dias={dias} aoLigar={fechar} className={principal}>{l.ocupado === hora ? 'Um instante…' : l.modo === 'agenda' ? 'Pôr no calendário' : atual ? 'Salvar' : 'Me lembra nesse horário'}</Acao>
          : <BotaoGrande disabled className="mt-6">Me lembra nesse horário</BotaoGrande>}
        {atual && <button type="button" disabled={!!l.ocupado} onClick={async () => (await l.desligar()) && fechar()} className="mt-1 h-12 w-full text-[15px] font-bold text-cinza-600">{atual.tipo === 'agenda' ? 'Já apaguei do calendário' : 'Desligar o lembrete'}</button>}
      </div>
    </div>
  )
}
