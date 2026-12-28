import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { TEXTOS } from '../lib/textos.js'
import { formatarTelefone, WHATSAPP_CONSULTORIO } from '../lib/whatsapp.js'
import Icone from './ui/Icone.jsx'
import { Simbolo } from './ui/Logo.jsx'

// Parecer do Dr. Pablo: a carta ao paciente (tela) e a carta ao médico (PDF).

const dataLonga = (d) => new Date(d || Date.now()).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })

function Assinatura({ claro = false }) {
  return (
    <div className="flex items-center gap-3">
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${claro ? 'bg-white/10' : 'bg-petroleo-claro'}`}>
        <Simbolo tamanho={30} className={claro ? 'invert' : ''} />
      </span>
      <div>
        <div className={`serifa text-[20px] font-semibold leading-tight ${claro ? 'text-white' : 'text-petroleo-escuro'}`}>Dr. Pablo Andrade</div>
        <div className={`mt-1 text-[14px] leading-snug ${claro ? 'text-white/75' : 'text-cinza-600'}`}>
          {TEXTOS.especialidade}
          {TEXTOS.registro && <span className="block whitespace-nowrap">{TEXTOS.registro}</span>}
        </div>
      </div>
    </div>
  )
}

// Carta ao paciente, como aparece no link (e na prévia do painel).
export function CartaPaciente({ parecer, data, aoImprimirMedico, aberta: abertaInicial = false }) {
  const [aberta, setAberta] = useState(abertaInicial)
  if (!parecer) return null
  const paragrafos = parecer.carta_paciente || []
  const visiveis = aberta ? paragrafos : paragrafos.slice(0, 1)
  return (
    <article className="overflow-hidden rounded-[20px] bg-white shadow-cartao">
      <header className="relative overflow-hidden bg-petroleo-escuro px-6 pb-6 pt-5 text-white">
        <img src="/marca/simbolo.webp" alt="" aria-hidden="true" className="pointer-events-none absolute -right-10 -top-6 h-48 opacity-[0.07] invert" />
        <div className="relative">
          <p className="apoio text-[16px] leading-snug text-destaque">
            Parecer do Dr. Pablo<span className="sr-only">, </span>
            <span className="block text-[15px] text-white/75">{dataLonga(data)}</span>
          </p>
          <h2 className="serifa mt-4 text-[28px] font-semibold leading-[1.24] text-balance">{parecer.titulo_paciente}</h2>
          {parecer.frase_destaque && (
            <p className="apoio mt-6 border-t border-fio pt-5 text-[19px] leading-[1.45] text-white/90 text-pretty">{parecer.frase_destaque}</p>
          )}
        </div>
      </header>

      <div className="px-6 pb-6 pt-6">
        <div className="serifa space-y-4 text-[18px] leading-[1.7] text-tinta">
          {visiveis.map((p, i) => (
            <p key={i} className={`text-pretty ${i === 0 ? 'first-letter:float-left first-letter:mr-2.5 first-letter:mt-[9px] first-letter:font-titulo first-letter:text-[50px] first-letter:leading-[44px] first-letter:text-petroleo' : ''}`}>{p}</p>
          ))}
        </div>
        {!aberta && paragrafos.length > 1 && (
          <button
            type="button"
            onClick={() => setAberta(true)}
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-petroleo-claro text-[15px] font-extrabold text-petroleo-escuro"
          >
            Ler a carta inteira <Icone nome="baixo" tamanho={18} />
          </button>
        )}

        {aberta && (
          <>
            {parecer.proximos_passos?.length > 0 && (
              <div className="mt-8 border-t border-fio pt-6">
                <div className="titulo text-[27px] text-petroleo-escuro">O que combinamos</div>
                <ol className="mt-2 divide-y divide-cinza-100">
                  {parecer.proximos_passos.map((x, i) => (
                    <li key={i} className="flex gap-3 py-4 last:pb-0">
                      <span className="titulo w-7 shrink-0 text-[30px] leading-none text-petroleo">{i + 1}</span>
                      <div className="min-w-0">
                        <div className="apoio text-[17px] leading-snug text-petroleo">{x.quando}</div>
                        <div className="mt-1 text-[16px] leading-normal text-tinta text-pretty">{x.o_que}</div>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            <div className="mt-6 border-t border-cinza-100 pt-5">
              <Assinatura />
            </div>
            {aoImprimirMedico && parecer.carta_medico?.length > 0 && (
              <button
                type="button"
                onClick={aoImprimirMedico}
                className="mt-6 flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-petroleo-escuro px-5 py-2.5 text-[15px] font-bold leading-snug text-white"
              >
                <Icone nome="documento" tamanho={22} className="shrink-0" />
                <span className="text-left">Carta para levar ao seu <span className="whitespace-nowrap">médico (PDF)</span></span>
              </button>
            )}
          </>
        )}
      </div>
    </article>
  )
}

// ---------------------------------------------------------------- impressão (A4)

function Bloco({ titulo, children }) {
  return (
    <div className="pdf-bloco">
      <div className="text-[7.5pt] font-extrabold uppercase tracking-[0.16em] text-[#006B68]">{titulo}</div>
      <div className="mt-[1mm] text-[9.5pt] leading-[1.5] text-[#1B2526]">{children}</div>
    </div>
  )
}
const Lista = ({ itens }) => (
  <ul className="space-y-[0.6mm]">
    {itens.map((t, i) => (
      <li key={i} className="flex gap-[2mm]">
        <span className="mt-[2mm] h-[1.2mm] w-[1.2mm] shrink-0 rounded-full bg-[#006B68]" />
        <span>{t}</span>
      </li>
    ))}
  </ul>
)

function Cabecalho({ data }) {
  return (
    <div className="flex items-start justify-between border-b-[0.6mm] border-[#FFCD53] pb-[4mm]">
      <img src="/marca/logo-completa.webp" alt="Quiropraxia Dr. Pablo Andrade" style={{ height: '13mm' }} />
      <div className="text-right text-[8.5pt] leading-snug text-[#5B6B6D]">
        <div className="font-bold text-[#0A383A]">{TEXTOS.cidade.replace(', MG', ' (MG)')}</div>
        <div>{dataLonga(data)}</div>
      </div>
    </div>
  )
}

function Rodape() {
  return (
    <div className="mt-[8mm] flex items-end justify-between gap-[6mm] border-t border-[#E3E8E8] pt-[4mm]">
      <div>
        <div className="text-[12pt] font-black text-[#0A383A]">Dr. Pablo Andrade</div>
        <div className="text-[8.5pt] text-[#5B6B6D]">
          {TEXTOS.especialidade}
          {TEXTOS.registro ? ` · ${TEXTOS.registro}` : ''}
        </div>
        <div className="text-[8.5pt] text-[#5B6B6D]">WhatsApp {formatarTelefone(WHATSAPP_CONSULTORIO)} · {TEXTOS.cidade}</div>
      </div>
      <p className="max-w-[80mm] text-right text-[7pt] leading-snug text-[#8AA0A2]">
        Elaborado a partir da avaliação presencial e do acompanhamento. Medidas posturais por foto são estimativas e servem para acompanhar a evolução.
      </p>
    </div>
  )
}

function CartaMedicoImpressa({ parecer, paciente, data, comPaciente }) {
  const f = parecer.ficha_medico || {}
  return (
    <div className="carta-parecer so-impressao bg-white text-[#1B2526]">
      {comPaciente && (
        <section style={{ breakAfter: 'page' }}>
          <Cabecalho data={data} />
          <div className="mt-[8mm] text-[8pt] font-extrabold uppercase tracking-[0.2em] text-[#006B68]">Parecer do Dr. Pablo</div>
          <h1 className="mt-[2mm] text-[20pt] font-black leading-tight text-[#0A383A]">{parecer.titulo_paciente}</h1>
          {parecer.frase_destaque && <p className="mt-[4mm] border-l-[1mm] border-[#FFCD53] pl-[4mm] text-[11.5pt] font-semibold leading-snug text-[#0A383A]">{parecer.frase_destaque}</p>}
          <div className="mt-[6mm] space-y-[3mm] text-[10.5pt] leading-[1.6]">
            {parecer.carta_paciente.map((p, i) => <p key={i}>{p}</p>)}
          </div>
          {parecer.proximos_passos?.length > 0 && (
            <div className="pdf-bloco mt-[6mm] rounded-[3mm] bg-[#F6F7F3] p-[5mm]">
              <div className="text-[7.5pt] font-extrabold uppercase tracking-[0.16em] text-[#006B68]">O que combinamos</div>
              <ol className="mt-[2mm] space-y-[1.5mm] text-[9.5pt]">
                {parecer.proximos_passos.map((x, i) => (
                  <li key={i}><strong>{x.quando}:</strong> {x.o_que}</li>
                ))}
              </ol>
            </div>
          )}
          <Rodape />
        </section>
      )}

      <section>
        <Cabecalho data={data} />
        <div className="mt-[8mm] text-[8pt] font-extrabold uppercase tracking-[0.2em] text-[#006B68]">Parecer fisioterapêutico</div>
        <h1 className="mt-[1.5mm] text-[18pt] font-black leading-tight text-[#0A383A]">Ao(à) médico(a) responsável</h1>
        <p className="mt-[1.5mm] text-[10pt] text-[#5B6B6D]">
          Paciente: <strong className="text-[#1B2526]">{paciente.nome}</strong>
          {paciente.idade != null ? `, ${paciente.idade} anos` : ''}
        </p>

        <div className="mt-[6mm] space-y-[3mm] text-[10.5pt] leading-[1.6]">
          {parecer.carta_medico.map((p, i) => <p key={i}>{p}</p>)}
        </div>

        <div className="mt-[7mm] rounded-[3mm] border border-[#DCE6E6] p-[5mm]">
          <div className="text-[8.5pt] font-black text-[#0A383A]">Resumo para consulta rápida</div>
          <div className="mt-[3mm] grid grid-cols-2 gap-x-[7mm] gap-y-[3.5mm]">
            {f.queixa && <Bloco titulo="Queixa">{f.queixa}</Bloco>}
            {f.hipotese && <Bloco titulo="Hipótese cinético-funcional">{f.hipotese}</Bloco>}
            {f.exame_fisico?.length > 0 && <Bloco titulo="Exame físico"><Lista itens={f.exame_fisico} /></Bloco>}
            {f.avaliacao_postural?.length > 0 && <Bloco titulo="Avaliação postural por fotos (observação)"><Lista itens={f.avaliacao_postural} /></Bloco>}
            {f.conduta?.length > 0 && <Bloco titulo="Conduta"><Lista itens={f.conduta} /></Bloco>}
            {f.evolucao && <Bloco titulo="Evolução até aqui">{f.evolucao}</Bloco>}
            {f.sinais_alerta && <Bloco titulo="Sinais de alerta">{f.sinais_alerta}</Bloco>}
            {f.sugestao_ao_colega && <Bloco titulo="Sugestão ao colega">{f.sugestao_ao_colega}</Bloco>}
          </div>
        </div>
        <Rodape />
      </section>
    </div>
  )
}

// Abre o "Imprimir / Salvar como PDF" só com a(s) carta(s), escondendo o resto da página.
export function useImprimirParecer() {
  const [pedido, setPedido] = useState(null)
  useEffect(() => {
    if (!pedido) return
    const titulo = document.title
    document.title = `Parecer ${pedido.paciente.nome.split(/\s+/).slice(0, 2).join(' ')} - Dr Pablo Andrade`
    document.body.classList.add('imprimindo-parecer')
    const imgs = [...document.querySelectorAll('.carta-parecer img')]
    Promise.all(imgs.map((img) => (img.complete ? null : new Promise((ok) => ((img.onload = ok), (img.onerror = ok)))))).then(() =>
      setTimeout(() => {
        window.print()
        document.body.classList.remove('imprimindo-parecer')
        document.title = titulo
        setPedido(null)
      }, 150)
    )
  }, [pedido])
  const portal = pedido ? createPortal(<CartaMedicoImpressa {...pedido} />, document.body) : null
  return [portal, (p) => setPedido(p)]
}
