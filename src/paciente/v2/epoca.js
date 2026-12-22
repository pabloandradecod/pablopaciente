// Épocas do ano: o céu, o clima da tela e a roupa do Pablo trocam sozinhos pela data.
// Para ver outra época: ?epoca=verao (natal, anonovo, verao, outono, inverno, primavera).
export const EPOCAS = {
  natal: { dia: '#A9E3DA 0%,#D3F1E7 45%,#FFF0C9 100%', serras: ['#A5D9CC', '#5FB0A6', '#1F7F7A'] },
  anonovo: { dia: '#8FD0EC 0%,#D3EFF4 48%,#FFEDB8 100%', serras: ['#A9DAD6', '#5DAFAC', '#1C7C7C'] },
  verao: { dia: '#79CFE8 0%,#C6EDF0 50%,#FFE7A3 100%', serras: ['#A3DEC4', '#52B593', '#1B8570'] },
  outono: { dia: '#FFD2A0 0%,#FFE6C6 48%,#F6EBD6 100%', serras: ['#DDBF95', '#A0A06C', '#4B7D62'] },
  inverno: { dia: '#B4D0E4 0%,#DCE8EF 50%,#F6EEDC 100%', serras: ['#B4CBD2', '#7DA6AD', '#3A777B'] },
  primavera: { dia: '#B6E0F0 0%,#E2F3EC 50%,#FFF0B4 100%', serras: ['#B3DDB6', '#6DB98C', '#2D8B6E'] }
}

// Lida uma vez, na abertura: a tela de entrada limpa o endereço logo depois.
const TESTE = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('epoca')

export function epocaAtual(hoje = new Date()) {
  if (Object.hasOwn(EPOCAS, TESTE)) return TESTE
  const d = (hoje.getMonth() + 1) * 100 + hoje.getDate()
  if (d >= 1201 && d <= 1225) return 'natal'
  if (d >= 1226 || d <= 106) return 'anonovo'
  if (d < 320) return 'verao'
  if (d < 621) return 'outono'
  if (d < 923) return 'inverno'
  return 'primavera'
}
