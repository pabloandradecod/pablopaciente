// Exercícios do Dr. Pablo que tinham só foto parada (ou nenhuma) e ganharam a animação 3D depois.
// A ligação fica aqui, e não no banco: as fotos originais continuam guardadas no cadastro, intactas.
// Para voltar a mostrar a foto de um exercício, basta apagar a linha dele. Vídeo próprio sempre vem primeiro.
const POR_FOTO = {
  'anjo-na-parede': 'anjo-na-parede',
  'bascula-pelvica-curta': 'bascula-pelvica-curta',
  'bascula-pelvica': 'bascula-pelvica',
  'caminhada-curta': 'caminhada-curta',
  'dead-bug': 'dead-bug',
  'pernas-apoiadas-cadeira': 'descanso-pernas-cadeira',
  'descanso-de-lado': 'descanso-de-lado',
  'extensao-lombar-em-pe': 'extensao-lombar-em-pe',
  'inclinacao-lateral-em-pe': 'inclinacao-lateral-em-pe',
  'joelho-ao-peito': 'joelho-ao-peito',
  'joelho-ao-peito-parcial': 'joelho-ao-peito-parcial',
  'respiracao-ativacao-centro': 'respiracao-ativacao-centro',
  'respiracao-diafragmatica': 'respiracao-diafragmatica',
  'respiracao-sentado': 'respiracao-sentado',
  'rotacao-tronco-sentado': 'rotacao-tronco-sentado',
  'rotacao-lombar-deitado': 'rotacao-lombar',
  'sentar-e-levantar': 'sentar-levantar'
}
const POR_NOME = {
  'abertura controlada da boca com lingua no ceu da boca': 'abertura-boca',
  'relaxamento da mandibula com respiracao': 'relaxamento-mandibula',
  'alongamento passivo de panturrilha deitado': 'panturrilha-passiva',
  'alongamento passivo de punho, dedos e cotovelo': 'punho-dedos-passivo',
  'isometria de quadriceps com rolo sob o joelho': 'quadriceps-rolo',
  'levantar a ponta do pe com ajuda': 'ponta-do-pe'
}
const normal = (n) => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

// Fotos para MOSTRAR (tela, PDF e miniatura). Para editar o cadastro, use sempre as fotos originais.
export function fotosDe(e) {
  const fotos = e?.fotos || []
  if (!e || e.video_path) return fotos
  const m = /^fotos-exercicios\/(.+)-1\.webp$/.exec(fotos[0] || '')
  const slug = fotos.length ? m && POR_FOTO[m[1]] : POR_NOME[normal(e.nome)]
  return slug ? [`fotos-exercicios/desenho-${slug}-1.webp`, `fotos-exercicios/desenho-${slug}-2.webp`] : fotos
}
export const comAnimacao = (e) => (e ? { ...e, fotos: fotosDe(e) } : e)
