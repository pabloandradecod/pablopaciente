import { useState } from 'react'
import { pacientePedirSOS } from '../lib/api.js'
import { linkWhatsapp, WHATSAPP_CONSULTORIO } from '../lib/whatsapp.js'
import { preencher, TEXTOS } from '../lib/textos.js'
import Botao from '../components/ui/Botao.jsx'
import Icone from '../components/ui/Icone.jsx'
import ModalBase from '../components/ui/Modal.jsx'
import { RotinaCrise } from './Retorno.jsx'

const T = TEXTOS.sos
const Modal = (p) => <ModalBase portal largura="max-w-md" {...p} />

// Cartão no topo da página (sem barra fixa) + triagem de sinais de alerta (cauda equina).
export default function BotaoSOS({ token, chave, nome, crise = [], className = '' }) {
  const [aberto, setAberto] = useState(false)
  return (
    <>
      <div className={`flex items-center gap-3 rounded-2xl border border-destaque/50 bg-destaque-claro/70 p-2.5 pl-3 ${className}`}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destaque text-petroleo-escuro">
          <Icone nome="sirene" tamanho={20} />
        </span>
        <p className="min-w-0 flex-1 text-[13px] font-semibold leading-snug text-petroleo-escuro">
          Travou de novo?
          <span className="block text-[11.5px] font-medium text-cinza-600">A dor voltou? Peça por aqui.</span>
        </p>
        <Botao variante="destaque" tamanho="sm" onClick={() => setAberto(true)} className="shrink-0 shadow-acao">
          Pedir retorno
        </Botao>
      </div>
      {aberto && <Triagem token={token} chave={chave} nome={nome} crise={crise} aoFechar={() => setAberto(false)} />}
    </>
  )
}

export function Triagem({ token, chave, nome, crise, aoFechar }) {
  const [respostas, setRespostas] = useState({})
  const [etapa, setEtapa] = useState('perguntas') // perguntas | alerta | registrado | erro
  const [enviando, setEnviando] = useState(false)

  const completas = T.perguntas.every((p) => typeof respostas[p.chave] === 'boolean')
  const algumSim = T.perguntas.some((p) => respostas[p.chave] === true)
  const mensagem = preencher(T.mensagem, { nome })

  async function continuar() {
    if (algumSim) return setEtapa('alerta')
    setEnviando(true)
    try {
      const r = await pacientePedirSOS(token, chave, respostas)
      if (r.ok) setEtapa('registrado')
      else if (r.erro === 'sinal_alerta') setEtapa('alerta')
      else setEtapa('erro')
    } catch {
      setEtapa('erro')
    }
    setEnviando(false)
  }

  if (etapa === 'alerta') {
    return (
      <Modal aberto aoFechar={aoFechar} titulo="" rotulo={T.alertaTitulo}>
        <div className="-mt-6 text-center" role="alert">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-alerta-claro text-alerta">
            <Icone nome="alerta" tamanho={34} />
          </div>
          <h3 className="titulo mt-4 text-[27px] text-alerta">{T.alertaTitulo}</h3>
          <p className="mt-3 text-[15px] leading-relaxed text-tinta">{T.alertaTexto}</p>
          <Botao href="tel:192" variante="perigo" tamanho="lg" bloco icone="telefone" className="mt-6">
            {T.alertaAcao}
          </Botao>
          <p className="mt-3 text-sm text-cinza-600">Ou vá direto ao pronto-socorro mais próximo.</p>
        </div>
      </Modal>
    )
  }

  if (etapa === 'registrado' || etapa === 'erro') {
    return (
      <Modal aberto aoFechar={aoFechar} titulo={etapa === 'registrado' ? 'Pedido registrado' : 'Fale com o consultório'}>
        <div className="rounded-2xl bg-petroleo-claro p-4">
          <div className="flex items-center gap-2 font-semibold text-petroleo-escuro">
            <Icone nome="relogio" tamanho={20} />
            {T.expectativa}
          </div>
          <p className="mt-1 text-sm text-petroleo-escuro/80">Envie a mensagem abaixo para combinar o dia e o horário.</p>
        </div>
        {etapa === 'erro' && <p className="mt-3 text-sm text-cinza-600">Não conseguimos registrar o pedido agora, mas você pode avisar pelo WhatsApp.</p>}
        <div className="mt-4 rounded-2xl border border-cinza-100 bg-cinza-50 p-3 text-sm text-tinta">“{mensagem}”</div>
        <Botao
          href={linkWhatsapp(WHATSAPP_CONSULTORIO, mensagem)}
          target="_blank"
          rel="noopener noreferrer"
          variante="primario"
          tamanho="lg"
          bloco
          icone="whatsapp"
          className="mt-4"
        >
          {T.confirmar}
        </Botao>
        {crise?.length > 0 && (
          <div className="mt-6 border-t border-cinza-100 pt-5">
            <p className="text-lg font-extrabold text-petroleo-escuro">Enquanto espera o retorno</p>
            <p className="mb-3 mt-0.5 text-sm text-cinza-600">
              Movimentos suaves para os dias de crise. Faça só o que for confortável e pare se a dor aumentar.
            </p>
            <RotinaCrise crise={crise} />
          </div>
        )}
      </Modal>
    )
  }

  return (
    <Modal aberto aoFechar={aoFechar} titulo={T.titulo}>
      <p className="-mt-2 mb-5 text-pretty text-[15px] leading-snug text-cinza-600">{T.subtitulo}</p>
      <div className="space-y-5">
        {T.perguntas.map((p, i) => (
          <div key={p.chave}>
            <p className="mb-2.5 flex gap-2 text-[16px] font-semibold leading-snug text-petroleo-escuro">
              <span className="titulo w-5 shrink-0 text-[20px] leading-[1.1] text-petroleo">{i + 1}.</span>
              <span className="text-pretty">{p.texto}</span>
            </p>
            <div className="grid grid-cols-2 gap-2">
              {[
                [true, 'Sim'],
                [false, 'Não']
              ].map(([v, t]) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setRespostas((r) => ({ ...r, [p.chave]: v }))}
                  aria-pressed={respostas[p.chave] === v}
                  className={`h-12 rounded-2xl border text-base font-bold transition active:scale-[0.98] ${
                    respostas[p.chave] === v
                      ? v
                        ? 'border-alerta bg-alerta text-white'
                        : 'border-petroleo bg-petroleo text-white'
                      : 'border-petroleo/30 bg-white text-petroleo-escuro'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <Botao tamanho="lg" bloco className="mt-6 !rounded-2xl !font-extrabold disabled:bg-cinza-100 disabled:text-cinza-600 disabled:!opacity-100" disabled={!completas} carregando={enviando} onClick={continuar}>
        Continuar
      </Botao>
    </Modal>
  )
}
