// node render.cjs <saida> <slug,...> [modo=teste|tudo] [W] [H] [largura final] [altura final]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process')
const [saida, lista, modo = 'teste', W = '1920', H = '1440', SW = '1280', SH = '960'] = process.argv.slice(2)
const poses = JSON.parse(fs.readFileSync(path.join(__dirname, process.env.POSES || 'poses.json')))
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const pg = await b.newPage({ viewport: { width: +W, height: +H } })
  pg.on('console', m => console.log('[pg]', m.text())); pg.on('pageerror', e => console.log('[erro]', e.message))
  if (process.env.OPC) await pg.addInitScript((o) => { window.OPC = o }, JSON.parse(process.env.OPC))
  if (process.env.PABLO) await pg.addInitScript(() => { window.PABLO = true })
  if (process.env.FOCO) poses.forEach((p) => { p.foco = JSON.parse(process.env.FOCO) })
  await pg.goto('file://' + path.join(__dirname, 'pagina.html'))
  await pg.evaluate(async ([w, h]) => { window.R = window.motor.criar(document.getElementById('c'), w, h, window.OPC || {}); await new Promise(r => setTimeout(r, 1500)) }, [+W, +H])
  const slugs = lista === 'todos' ? poses.map(p => p.slug) : lista.split(',')
  fs.mkdirSync(saida, { recursive: true })
  for (const slug of slugs) {
    const ex = poses.find(p => p.slug === slug); if (!ex) { console.log('?', slug); continue }
    if (modo === 'tudo' && process.env.RETOMA && fs.existsSync(path.join(saida, `3d-${slug}.mp4`))) continue
    await pg.evaluate(e => { if (e.ciclo) { e.ini = window.R.caminhada(0); e.fim = window.R.caminhada(0.5) } window.EX = e; window.R.enquadrar(e) }, ex)
    const ts = modo === 'teste' ? [0, 0.5, 1] : modo === 'fases' ? [0, 0.2, 0.35, 0.5, 0.65, 0.8, 1] : null
    if (ts) {
      for (const [t, sn, nome] of modo === 'fases' ? ts.map((t) => [t, 1, String(t)]) : [[0, 1, '0'], [0.5, 1, '0.5'], [1, 1, '1'], [0.5, -1, 'v']]) {
        const url = await pg.evaluate(([t, sn]) => { const e = window.EX; const p = e.ciclo ? window.R.caminhada(t % 1) : window.R.interpolar(e.ini, e.fim, t); window.R.desenhar(e, p, 0.3, t >= 1, 0, sn); return document.getElementById('c').toDataURL('image/png') }, [t, sn])
        fs.writeFileSync(path.join(saida, `${slug}-${nome}.png`), Buffer.from(url.split(',')[1], 'base64'))
      }
    } else {
      const dir = path.join(saida, slug); fs.mkdirSync(dir, { recursive: true })
      // 0.6 s parado, 1.2 s indo, 0.8 s parado no fim, 1.2 s voltando = 3.8 s, 30 fps
      const fps = 30, q = (s) => Math.round(s * fps)
      // ---- RITMO NOVO (protótipo): curva de "mínimo solavanco", tempos por tipo de exercício e respiração de fundo
      const NOVO = !process.env.ANTIGO
      const cub = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
      const mj = (x) => x * x * x * (10 - 15 * x + 6 * x * x)          // pico de velocidade 1,875x a média (o cúbico dá 3x)
      const ease = NOVO ? mj : cub
      const SEGURA = /^(prancha|agachamento-parede|equilibrio-uma-perna|quadriceps-(em-pe|brucos)|panturrilha-parede|borboleta|posterior-(sentado|degrau|toalha)|gluteo-(cadeira|figura-4)|piriforme|iliopsoas|trapezio-superior|levantador-escapula|triceps-dorsal|abertura-peito|lateral-tronco-sentado|joelhos-ao-peito|extensao-toracica-toalha|isometria-cervical|aceno-cabeca|crescimento-axial|curl-up-mcgill|retracao-escapular)/
      const VAIVEM = /^(pendulo-ombro|marcha-(estacionaria|sentada|deitada)|balanco-quatro-apoios|gato-camelo-sentado|bascula-(parede|sentado))/
      const padrao = !NOVO ? [0.6, 1.2, 0.8, 1.2] : SEGURA.test(slug) ? [0.5, 1.5, 2.2, 1.6] : VAIVEM.test(slug) ? [0.15, 1.7, 0.15, 1.7] : [0.5, 1.6, 0.8, 1.9]
      const seq = [], [t0, t1, t2, t3] = ex.tempo || padrao
      if (ex.ciclo) { for (let c = 0; c < 3; c++) for (let i = 0; i < q(ex.ciclo); i++) seq.push(i / q(ex.ciclo)) } else {
        for (let i = 0; i < q(t0); i++) seq.push(0)
        for (let i = 1; i <= q(t1); i++) seq.push(ease(i / q(t1)))
        for (let i = 0; i < q(t2); i++) seq.push(1)
        for (let i = q(t3) - 1; i >= 1; i--) seq.push(ease(i / q(t3)))
      }
      // respiração de fundo: um ciclo por laço (fecha sem tranco). Solta o ar no esforço (ida), puxa na volta.
      // Em quem segura a posição (SEGURA), dois ciclos, para mostrar "continue respirando".
      const respira = NOVO && !ex.ciclo && !(ex.ini.x && ex.ini.x.ar != null)
      const nResp = SEGURA.test(slug) ? 2 : 1, kPico = q(t0) // pulmão cheio no instante em que o movimento começa
      const vida = (k) => respira ? 0.10 + 0.20 * Math.cos(2 * Math.PI * nResp * (k - kPico) / seq.length) : 0
      let n = 0; const cache = new Map()
      for (const [k, t] of seq.entries()) {
        const fase = (k / fps) % 1
        const temAnel = ex.props_fim.some(p => p[0] === 'aperto') && t >= 1
        const v = vida(k), sn = k < q(t0) + q(t1) + q(t2) ? 1 : -1, chave = temAnel ? null : t.toFixed(5) + '|' + v.toFixed(3) + '|' + sn
        let buf = chave && cache.get(chave)
        if (!buf) {
          const url = await pg.evaluate(([t, f, v, sn]) => { const e = window.EX; const p = e.ciclo ? window.R.caminhada(t % 1) : window.R.interpolar(e.ini, e.fim, t); window.R.desenhar(e, p, f, t >= 1, v, sn); return document.getElementById('c').toDataURL('image/png') }, [t, fase, v, sn])
          buf = Buffer.from(url.split(',')[1], 'base64'); if (chave) cache.set(chave, buf)
        }
        fs.writeFileSync(path.join(dir, `f${String(n++).padStart(4, '0')}.png`), buf)
      }
      // codifica: MP4 em laço + pôsteres (início e fim) em WebP; apaga os quadros
      const VF = `scale=${SW}:${SH}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p`, VFW = `scale=${SW}:${SH}:flags=lanczos`
      const iFim = ex.ciclo ? q(ex.ciclo / 2) : q(t0) + q(t1) + 2
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '30', '-i', path.join(dir, 'f%04d.png'), '-vf', VF, '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-tune', 'animation', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', '-an', path.join(saida, `3d-${slug}.mp4`)])
      // pôsteres sem o rótulo de respiração (a capa é cortada nas listas e o rótulo ficaria pela metade)
      for (const [i, t] of [[0, 0], [iFim, ex.ciclo ? 0.5 : 1]]) {
        const url = await pg.evaluate(([t]) => { window.SEM_ROTULO = true; const e = window.EX; const p = e.ciclo ? window.R.caminhada(t % 1) : window.R.interpolar(e.ini, e.fim, t); window.R.desenhar(e, p, 0.3, t >= 1, 0, 1); window.SEM_ROTULO = false; return document.getElementById('c').toDataURL('image/png') }, [t])
        fs.writeFileSync(path.join(dir, `f${String(i).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'))
      }
      for (const [k, i] of [[1, 0], [2, iFim]]) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', path.join(dir, `f${String(i).padStart(4, '0')}.png`), '-vf', VFW, '-c:v', 'libwebp', '-quality', '86', path.join(saida, `3d-${slug}-${k}.webp`)])
      if (!process.env.GUARDA) fs.rmSync(dir, { recursive: true, force: true })
    }
    console.log('ok', slug)
  }
  await b.close()
})()
