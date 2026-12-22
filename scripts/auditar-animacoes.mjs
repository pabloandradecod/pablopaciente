// node scripts/auditar-animacoes.mjs exercicios.json : confere se todo exercício do Dr. Pablo tem demonstração em movimento.
// exercicios.json = [{ nome, video_path, fotos, ativo }] exportado do banco (tabela exercicios, sem os "galeria/").
import fs from 'node:fs'
import { fotosDe } from '../src/lib/animacoes.js'
const lista = JSON.parse(fs.readFileSync(process.argv[2])), conta = {}, usados = new Set(), erros = []
const existe = (p) => fs.existsSync(`public/${p}`) && fs.statSync(`public/${p}`).size > 5000
for (const e of lista) {
  const f = fotosDe(e), m = /desenho-(.+)-1\.webp$/.exec(f[0] || '')
  const tipo = e.video_path ? 'vídeo do Dr. Pablo' : m ? 'personagem 3D' : 'SEM MOVIMENTO'
  ;(conta[tipo] ||= []).push(e.nome)
  if (m) usados.add(m[1])
  for (const p of [...f, ...(e.fotos || []), e.video_path, !e.video_path && m && `videos-exercicios/3d-${m[1]}.mp4`]) if (/^(fotos|videos)-exercicios\//.test(p || '') && !existe(p)) erros.push(`${e.nome}: falta ${p}`)
}
console.log(`${lista.length} exercícios`); for (const [t, n] of Object.entries(conta)) console.log(`  ${t}: ${n.length}`)
if (conta['SEM MOVIMENTO']) console.log(conta['SEM MOVIMENTO'])
const orfaos = fs.readdirSync('public/videos-exercicios').map((a) => /^3d-(.+)\.mp4$/.exec(a)?.[1]).filter((s) => s && !usados.has(s))
console.log('animações sem exercício:', orfaos.length ? orfaos : 'nenhuma'); console.log(erros.length ? erros : 'arquivos: todos presentes')
process.exit(erros.length || conta['SEM MOVIMENTO'] ? 1 : 0)
