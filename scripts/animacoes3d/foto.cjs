// Renderiza as fotos posturais de demonstração e grava a marcação exata dos pontos.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path')
const fotos = JSON.parse(fs.readFileSync(path.join(__dirname, 'fotos-posturais.json')))
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true })
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const pg = await b.newPage({ viewport: { width: 900, height: 1200 } })
  pg.on('pageerror', (e) => console.log('[erro]', e.message))
  await pg.goto('file://' + path.join(__dirname, 'pagina.html'))
  await pg.evaluate(() => { window.R = window.motor.criar(document.getElementById('c'), 900, 1200) })
  const marc = {}
  for (const ex of fotos) {
    const tipo = ex.slug.endsWith('frente') ? 'frontal' : 'lateral'
    const r = await pg.evaluate(([e, tipo]) => { window.R.enquadrar(e); window.R.desenhar(e, e.ini, 0, false); return { url: document.getElementById('c').toDataURL('image/png'), m: window.R.marcos(e, tipo) } }, [ex, tipo])
    fs.writeFileSync(path.join(OUT, ex.slug + '.png'), Buffer.from(r.url.split(',')[1], 'base64'))
    marc[tipo] = r.m
  }
  fs.writeFileSync(path.join(OUT, 'marcos.json'), JSON.stringify(marc, null, 1))
  await b.close()
})()
