// node render.cjs <saida> <slug,...> [modo=teste|tudo] [W] [H] [largura final] [altura final]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process')
const [saida, lista, modo = 'teste', W = '1920', H = '1440', SW = '1280', SH = '960'] = process.argv.slice(2)
const poses = JSON.parse(fs.readFileSync(path.join(__dirname, 'poses.json')))
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const pg = await b.newPage({ viewport: { width: +W, height: +H } })
  pg.on('console', m => console.log('[pg]', m.text())); pg.on('pageerror', e => console.log('[erro]', e.message))
  if (process.env.PABLO) await pg.addInitScript(() => { window.PABLO = true })
  if (process.env.FOCO) poses.forEach((p) => { p.foco = JSON.parse(process.env.FOCO) })
  await pg.goto('file://' + path.join(__dirname, 'pagina.html'))
  await pg.evaluate(async ([w, h]) => { window.R = window.motor.criar(document.getElementById('c'), w, h); await new Promise(r => setTimeout(r, 1500)) }, [+W, +H])
  const slugs = lista === 'todos' ? poses.map(p => p.slug) : lista.split(',')
  fs.mkdirSync(saida, { recursive: true })
  for (const slug of slugs) {
    const ex = poses.find(p => p.slug === slug); if (!ex) { console.log('?', slug); continue }
    await pg.evaluate(e => { if (e.ciclo) { e.ini = window.R.caminhada(0); e.fim = window.R.caminhada(0.5) } window.EX = e; window.R.enquadrar(e) }, ex)
    const ts = modo === 'teste' ? [0, 0.5, 1] : null
    if (ts) {
      for (const t of ts) {
        const url = await pg.evaluate(t => { const e = window.EX; const p = e.ciclo ? window.R.caminhada(t % 1) : window.R.interpolar(e.ini, e.fim, t); window.R.desenhar(e, p, 0.3, t >= 1); return document.getElementById('c').toDataURL('image/png') }, t)
        fs.writeFileSync(path.join(saida, `${slug}-${t}.png`), Buffer.from(url.split(',')[1], 'base64'))
      }
    } else {
      const dir = path.join(saida, slug); fs.mkdirSync(dir, { recursive: true })
      // 0.6 s parado, 1.2 s indo, 0.8 s parado no fim, 1.2 s voltando = 3.8 s, 30 fps
      const fps = 30, q = (s) => Math.round(s * fps)
      const ease = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
      const seq = [], [t0, t1, t2, t3] = ex.tempo || [0.6, 1.2, 0.8, 1.2] // exercícios de respiração têm ritmo mais lento
      if (ex.ciclo) { for (let c = 0; c < 3; c++) for (let i = 0; i < q(ex.ciclo); i++) seq.push(i / q(ex.ciclo)) } else {
        for (let i = 0; i < q(t0); i++) seq.push(0)
        for (let i = 1; i <= q(t1); i++) seq.push(ease(i / q(t1)))
        for (let i = 0; i < q(t2); i++) seq.push(1)
        for (let i = q(t3) - 1; i >= 1; i--) seq.push(ease(i / q(t3)))
      }
      let n = 0; const cache = new Map()
      for (const [k, t] of seq.entries()) {
        const fase = (k / fps) % 1
        const temAnel = ex.props_fim.some(p => p[0] === 'aperto') && t >= 1
        const chave = temAnel ? null : t.toFixed(5)
        let buf = chave && cache.get(chave)
        if (!buf) {
          const url = await pg.evaluate(([t, f]) => { const e = window.EX; const p = e.ciclo ? window.R.caminhada(t % 1) : window.R.interpolar(e.ini, e.fim, t); window.R.desenhar(e, p, f, t >= 1); return document.getElementById('c').toDataURL('image/png') }, [t, fase])
          buf = Buffer.from(url.split(',')[1], 'base64'); if (chave) cache.set(chave, buf)
        }
        fs.writeFileSync(path.join(dir, `f${String(n++).padStart(4, '0')}.png`), buf)
      }
      // codifica: MP4 em laço + pôsteres (início e fim) em WebP; apaga os quadros
      const VF = `scale=${SW}:${SH}:flags=lanczos`
      const iFim = ex.ciclo ? q(ex.ciclo / 2) : q(t0) + q(t1) + 2
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '30', '-i', path.join(dir, 'f%04d.png'), '-vf', VF, '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', path.join(saida, `3d-${slug}.mp4`)])
      for (const [k, i] of [[1, 0], [2, iFim]]) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', path.join(dir, `f${String(i).padStart(4, '0')}.png`), '-vf', VF, '-c:v', 'libwebp', '-quality', '82', path.join(saida, `3d-${slug}-${k}.webp`)])
      fs.rmSync(dir, { recursive: true, force: true })
    }
    console.log('ok', slug)
  }
  await b.close()
})()
