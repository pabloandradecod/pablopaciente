// Regiões do mapa da dor, sobre as imagens public/corpo/frente.webp e costas.webp (560 x 1235).
// De frente, a direita da pessoa fica à esquerda da imagem; de costas, os lados coincidem.
export const LARG = 560
export const ALT = 1235
const F = (id, nome, x, y, r) => ({ id, nome, x, y, r })

export const FRENTE = [
  F('cabeca', 'Cabeça', 280, 85, 62), F('garganta', 'Pescoço, na frente', 280, 178, 40),
  F('ombro_d', 'Ombro direito', 152, 250, 54), F('ombro_e', 'Ombro esquerdo', 408, 250, 54), F('peito', 'Peito', 280, 300, 74),
  F('braco_d', 'Braço direito', 88, 368, 50), F('braco_e', 'Braço esquerdo', 472, 368, 50),
  F('antebraco_d', 'Antebraço direito', 54, 480, 48), F('antebraco_e', 'Antebraço esquerdo', 506, 480, 48),
  F('mao_d', 'Mão direita', 44, 586, 44), F('mao_e', 'Mão esquerda', 516, 586, 44),
  F('barriga', 'Barriga', 280, 446, 76), F('quadril_d', 'Quadril direito', 200, 572, 58), F('quadril_e', 'Quadril esquerdo', 360, 572, 58),
  F('coxa_d', 'Coxa direita', 198, 704, 60), F('coxa_e', 'Coxa esquerda', 362, 704, 60),
  F('joelho_d', 'Joelho direito', 192, 862, 52), F('joelho_e', 'Joelho esquerdo', 368, 862, 52),
  F('canela_d', 'Canela direita', 190, 996, 52), F('canela_e', 'Canela esquerda', 370, 996, 52),
  F('pe_d', 'Pé direito', 184, 1165, 50), F('pe_e', 'Pé esquerdo', 376, 1165, 50)
]
export const COSTAS = [
  F('nuca', 'Nuca', 280, 176, 42),
  F('trapezio_e', 'Entre o pescoço e o ombro esquerdo', 192, 228, 46), F('trapezio_d', 'Entre o pescoço e o ombro direito', 368, 228, 46),
  F('escapula_e', 'Perto da escápula esquerda', 190, 326, 52), F('escapula_d', 'Perto da escápula direita', 370, 326, 52),
  F('meio_costas', 'Meio das costas', 280, 332, 50),
  F('lombar', 'Lombar, no centro', 280, 480, 50), F('lombar_e', 'Lombar, lado esquerdo', 192, 480, 46), F('lombar_d', 'Lombar, lado direito', 368, 480, 46),
  F('gluteo_e', 'Glúteo esquerdo', 204, 590, 56), F('gluteo_d', 'Glúteo direito', 356, 590, 56),
  F('coxa_tras_e', 'Atrás da coxa esquerda', 198, 720, 58), F('coxa_tras_d', 'Atrás da coxa direita', 362, 720, 58),
  F('joelho_tras_e', 'Atrás do joelho esquerdo', 192, 862, 46), F('joelho_tras_d', 'Atrás do joelho direito', 368, 862, 46),
  F('panturrilha_e', 'Panturrilha esquerda', 190, 990, 54), F('panturrilha_d', 'Panturrilha direita', 370, 990, 54),
  F('calcanhar_e', 'Calcanhar esquerdo', 188, 1160, 48), F('calcanhar_d', 'Calcanhar direito', 372, 1160, 48)
]
export const REGIOES = Object.fromEntries([...FRENTE, ...COSTAS].map((r) => [r.id, r]))
export const NIVEIS = { 1: { nome: 'Leve', cor: '#FFCD53' }, 2: { nome: 'Média', cor: '#F2913D' }, 3: { nome: 'Forte', cor: '#E5484D' } }

// "Lombar, no centro (forte), Glúteo direito (leve)", da mais forte para a mais leve.
export function mapaEmTexto(mapa = {}) {
  return Object.entries(mapa)
    .filter(([k, n]) => REGIOES[k] && NIVEIS[n])
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `${REGIOES[k].nome} (${NIVEIS[n].nome.toLowerCase()})`)
    .join(', ')
}
export const mediaAtividades = (l = []) => (l.length ? Math.round((l.reduce((s, a) => s + a.nota, 0) / l.length) * 10) / 10 : null)

// Diferença entre dois check-ups, só com o que dá para comparar (mesma atividade, mesmo teste).
export function compararAtividades(atual, anterior) {
  return (atual?.atividades || []).map((a) => ({ ...a, antes: anterior?.atividades?.find((b) => b.nome === a.nome)?.nota ?? null }))
}
