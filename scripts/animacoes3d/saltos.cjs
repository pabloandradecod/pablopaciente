// node saltos.cjs <parte> <de quantas> : procura pulos entre quadros (pé, mão ou corpo que vira de repente)
const { chromium } = require('playwright'); const path = require('path')
const [p, n] = process.argv.slice(2).map(Number); const poses = require('./poses.json').filter((_, i) => i % n === p && !_.ciclo && !_.cuid)
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const pg = await b.newPage()
  await pg.goto('file://' + path.join(__dirname, 'pagina.html')); await pg.evaluate(() => { window.R = window.motor.criar(document.createElement('canvas'), 64, 48) })
  for (const ex of poses) {
    const r = await pg.evaluate((ex) => {
      const { pers, interpolar } = R, N = 20, c = pers.partes.corpo; pers.calibrar(ex); pers.tabelar(ex, interpolar); let ant = null; const passo = []
      for (let i = 0; i <= N; i++) { pers.aplicar(interpolar(ex.ini, ex.fim, i / N), false); const q = []; for (let k = 0; k < c.n; k += 97) q.push(c.p[3 * k], c.p[3 * k + 1], c.p[3 * k + 2]); if (ant) { let m = 0, mk = 0; for (let k = 0; k < q.length; k += 3) { const d = Math.hypot(q[k] - ant[k], q[k + 1] - ant[k + 1], q[k + 2] - ant[k + 2]); if (d > m) { m = d; mk = k / 3 * 97 } } passo.push([m, mk]) } ant = q }
      const o = passo.map((x) => x[0]).sort((a, b) => a - b), med = o[N >> 1], i = passo.findIndex((x) => x[0] === o[N - 1]), v = passo[i][1]
      return { max: o[N - 1], med, i, rep: Array.from(c.d.P.slice(3 * v, 3 * v + 3)).map(Math.round) }
    }, ex)
    if (r.max > 5 && r.max > 2.2 * r.med) console.log(ex.slug, 'pulo', r.max.toFixed(1), 'normal', r.med.toFixed(1), 'passo', r.i, 'ponto', r.rep.join(','))
  }
  await b.close()
})()
