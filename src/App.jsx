import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Carregando from './components/ui/Carregando.jsx'
import PaginaPaciente from './paciente/PaginaPaciente.jsx'

// O painel é carregado sob demanda: o paciente baixa só o necessário para o link.
const Layout = lazy(() => import('./painel/Layout.jsx'))
const Pacientes = lazy(() => import('./painel/Pacientes.jsx'))
const Assistente = lazy(() => import('./painel/Assistente.jsx'))
const VisaoGeral = lazy(() => import('./painel/VisaoGeral.jsx'))
const PacienteForm = lazy(() => import('./painel/PacienteForm.jsx'))
const FichaPaciente = lazy(() => import('./painel/FichaPaciente.jsx'))
const SessaoForm = lazy(() => import('./painel/SessaoForm.jsx'))
const Biblioteca = lazy(() => import('./painel/Biblioteca.jsx'))
const FilaSOS = lazy(() => import('./painel/FilaSOS.jsx'))
const Agenda = lazy(() => import('./painel/Agenda.jsx'))
const Retornos = lazy(() => import('./painel/Retornos.jsx'))
const Configuracoes = lazy(() => import('./painel/Configuracoes.jsx'))
const PreviaColuna = lazy(() => import('./PreviaColuna.jsx'))

import { Component } from 'react'

// Rede de segurança: sem isto, qualquer erro de tela (ou um pedaço do painel que não baixou depois de uma atualização) deixa a página em branco.
class Protecao extends Component {
  state = { quebrou: false }
  static getDerivedStateFromError() {
    return { quebrou: true }
  }
  componentDidCatch(erro) {
    console.error(erro)
  }
  render() {
    if (!this.state.quebrou) return this.props.children
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-papel px-8 text-center">
        <h1 className="titulo text-[27px] text-petroleo-escuro">Não foi possível abrir</h1>
        <p className="mt-2 max-w-xs text-[15px] text-cinza-600">Verifique a internet e toque em tentar de novo.</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-4 flex h-12 items-center px-4 font-semibold text-petroleo">Tentar de novo</button>
      </div>
    )
  }
}

export default function App() {
  return (
    <Protecao>
      <Rotas />
    </Protecao>
  )
}

function Rotas() {
  return (
    <Suspense fallback={<Carregando />}>
      <Routes>
        <Route path="/p" element={<PaginaPaciente />} />
        <Route path="/painel" element={<Layout />}>
          <Route index element={<VisaoGeral />} />
          <Route path="assistente" element={<Assistente />} />
          <Route path="pacientes" element={<Pacientes />} />
          <Route path="pacientes/novo" element={<PacienteForm />} />
          <Route path="pacientes/:id" element={<FichaPaciente />} />
          <Route path="pacientes/:id/editar" element={<PacienteForm />} />
          <Route path="pacientes/:id/sessoes/nova" element={<SessaoForm />} />
          <Route path="pacientes/:id/sessoes/:sessaoId" element={<SessaoForm />} />
          <Route path="exercicios" element={<Biblioteca />} />
          <Route path="sos" element={<FilaSOS />} />
          <Route path="agenda" element={<Agenda />} />
          <Route path="retornos" element={<Retornos />} />
          <Route path="configuracoes" element={<Configuracoes />} />
        </Route>
        <Route path="/previa-coluna" element={<PreviaColuna />} />
        <Route path="*" element={<Navigate to="/painel" replace />} />
      </Routes>
    </Suspense>
  )
}
