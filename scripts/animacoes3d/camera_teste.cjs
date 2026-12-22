// node camera_teste.cjs <pasta>: vídeos que imitam a câmera do celular (.y4m) com o ângulo real de cada movimento, para conferir o Check-up do Movimento.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process')
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true })
const cenas = JSON.parse(fs.readFileSync(path.join(__dirname, 'corpo-mapa.json'))).slice(2)
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const reais = {}
  await Promise.all(cenas.map(async (c) => {
    const pg = await b.newPage({ viewport: { width: 480, height: 640 } })
    await pg.goto('file://' + path.join(__dirname, 'pagina.html'))
    await pg.evaluate((e) => { window.R = window.motor.criar(document.getElementById('c'), 480, 640); R.enquadrar(e) }, c)
    const dir = path.join(OUT, c.slug); fs.mkdirSync(dir, { recursive: true })
    const N = 48; let max = { e: 0, d: 0, lado: 0 }
    for (let i = 0; i < N; i++) {
      const t = 0.5 - 0.5 * Math.cos((i / N) * 2 * Math.PI)
      const r = await pg.evaluate(([e, t]) => {
        const pose = R.interpolar(e.ini, e.fim, t); R.desenhar(e, pose)
        const p2 = (v) => { const p = v.clone().project(R.camera); return [p.x * 240, p.y * 320] }
        const J = Object.fromEntries(Object.entries(R.pers.J3).map(([k, v]) => [k, p2(v)]))
        const ang = (a, b, c) => { const u = [a[0] - b[0], a[1] - b[1]], w = [c[0] - b[0], c[1] - b[1]]; return Math.acos((u[0] * w[0] + u[1] * w[1]) / Math.hypot(...u) / Math.hypot(...w)) * 180 / Math.PI }
        const mo = [(J.ombroN[0] + J.ombroF[0]) / 2, (J.ombroN[1] + J.ombroF[1]) / 2], mq = [(J.quadrilN[0] + J.quadrilF[0]) / 2, (J.quadrilN[1] + J.quadrilF[1]) / 2]
        return { url: document.getElementById('c').toDataURL('image/jpeg', 0.92), e: ang(J.cotoveloN, J.ombroN, J.quadrilN), d: ang(J.cotoveloF, J.ombroF, J.quadrilF), lado: Math.atan2(mo[0] - mq[0], mo[1] - mq[1]) * 180 / Math.PI }
      }, [c, t])
      max = { e: Math.max(max.e, r.e), d: Math.max(max.d, r.d), lado: Math.abs(r.lado) > Math.abs(max.lado) ? r.lado : max.lado }
      fs.writeFileSync(path.join(dir, String(i).padStart(3, '0') + '.jpg'), Buffer.from(r.url.split(',')[1], 'base64'))
    }
    reais[c.slug] = max
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '12', '-i', path.join(dir, '%03d.jpg'), '-pix_fmt', 'yuv420p', path.join(OUT, c.slug + '.y4m')])
  }))
  fs.writeFileSync(path.join(OUT, 'reais.json'), JSON.stringify(reais, null, 1)); console.log(JSON.stringify(reais, null, 1)); await b.close()
})()
