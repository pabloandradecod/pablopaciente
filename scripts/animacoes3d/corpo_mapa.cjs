// node corpo_mapa.cjs <pasta>: corpo-frente.png, corpo-costas.png (transparentes) e pontos.json (0 a 1000)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path')
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true })
const cenas = JSON.parse(fs.readFileSync(path.join(__dirname, 'corpo-mapa.json')))
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const pg = await b.newPage({ viewport: { width: 900, height: 1500 } })
  pg.on('pageerror', (e) => console.log('[erro]', e.message))
  await pg.goto('file://' + path.join(__dirname, 'pagina.html'))
  await pg.evaluate(() => { window.R = window.motor.criar(document.getElementById('c'), 900, 1500, { transparente: true }) })
  const P = {}
  for (const c of cenas.slice(0, 2)) {
    const r = await pg.evaluate((e) => {
      R.enquadrar(e); R.desenhar(e, e.ini)
      const pr = (v) => { const p = v.clone().project(R.camera); return [Math.round((p.x + 1) * 500), Math.round((1 - p.y) * 500)] }
      return { url: document.getElementById('c').toDataURL('image/png'), p: { ...Object.fromEntries(Object.entries(R.pers.J3).map(([k, v]) => [k, pr(v)])), cabeca: pr(R.pers.cabeca.position), pelvis: pr(R.pers.pontoJunta('pelvis')) } }
    }, c)
    fs.writeFileSync(path.join(OUT, c.slug + '.png'), Buffer.from(r.url.split(',')[1], 'base64')); P[c.slug] = r.p
  }
  fs.writeFileSync(path.join(OUT, 'pontos.json'), JSON.stringify(P, null, 1)); console.log(JSON.stringify(P))
  await b.close()
})()
