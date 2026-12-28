// Motor 3D dos exercícios: personagem humano (personagem.js) guiado pelas poses 2D do catálogo,
// com luz de estúdio, sombras suaves e os objetos de cada exercício.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { Personagem } from './personagem.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const COR = { fundo: 0xe9f0f0, piso: 0xe4ecec, amarelo: 0xf4c542, petroleo: 0x0e5c62, madeira: 0xc79a6b, metal: 0x20292d }

// ------------------------------------------------------------------ interpolação de poses
const PAI = {
  ombro: 'pelvis', cabeca: 'ombro', ombroN: 'ombro', ombroF: 'ombro', quadrilN: 'pelvis', quadrilF: 'pelvis',
  joelhoN: 'quadrilN', tornN: 'joelhoN', peN: 'tornN', joelhoF: 'quadrilF', tornF: 'joelhoF', peF: 'tornF',
  cotoveloN: 'ombroN', maoN: 'cotoveloN', cotoveloF: 'ombroF', maoF: 'cotoveloF'
}
const ORDEM = ['ombro', 'cabeca', 'ombroN', 'ombroF', 'quadrilN', 'quadrilF', 'joelhoN', 'tornN', 'peN', 'joelhoF', 'tornF', 'peF', 'cotoveloN', 'maoN', 'cotoveloF', 'maoF']
const MEMBROS = [['quadrilN', 'joelhoN', 'tornN'], ['quadrilF', 'joelhoF', 'tornF'], ['ombroN', 'cotoveloN', 'maoN'], ['ombroF', 'cotoveloF', 'maoF']]
const lerp = (a, b, t) => a + (b - a) * t
const lerpAng = (a, b, t) => { let d = ((b - a + 540) % 360) - 180; return a + d * t }
const polar = (p, q) => [Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI, Math.hypot(q[0] - p[0], q[1] - p[1])]
const desde = (p, a, l) => [p[0] + l * Math.cos(a * Math.PI / 180), p[1] + l * Math.sin(a * Math.PI / 180)]
const dist2 = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1])

function ik2(raiz, alvo, l1, l2, sinal) {
  const d = Math.max(1e-4, Math.min(dist2(raiz, alvo), l1 + l2 - 0.02))
  const base = Math.atan2(alvo[1] - raiz[1], alvo[0] - raiz[0]) * 180 / Math.PI
  const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)
  const a = Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI
  return desde(raiz, base + sinal * a, l1)
}
const dobra = (r, m, f) => (m[0] - r[0]) * (f[1] - r[1]) - (m[1] - r[1]) * (f[0] - r[0])
const lado = (r, m, f) => Math.sign((m[0] - r[0]) * (f[1] - r[1]) - (m[1] - r[1]) * (f[0] - r[0])) || 1

// extras da pose (respiração, mandíbula, mãos presas ao corpo): mesmos campos no início e no fim
const mistura = (a, b, t) => {
  if (a == null && b == null) return undefined
  if (typeof (a ?? b) === 'number') return lerp(a ?? 0, b ?? 0, t)
  if (Array.isArray(a) && b) return a.map((v, i) => mistura(v, b[i], t))
  if (typeof (a ?? b) === 'object') return Object.fromEntries([...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].map((k) => [k, mistura(a?.[k], b?.[k], t)]))
  return a ?? b
}
export function interpolar(A, B, t) {
  if (t <= 0) return A
  if (t >= 1) return B
  if (A.meio) { const { meio, ...a } = A, x = interpolar(a, meio, t), y = interpolar(meio, B, t); return { ...interpolar(x, y, t), _t: t } } // passa perto de uma pose intermediária
  const j = { pelvis: [lerp(A.j.pelvis[0], B.j.pelvis[0], t), lerp(A.j.pelvis[1], B.j.pelvis[1], t)] }
  for (const k of ORDEM) {
    const [a1, l1] = polar(A.j[PAI[k]], A.j[k]), [a2, l2] = polar(B.j[PAI[k]], B.j[k])
    let ang = lerpAng(a1, a2, t)
    if (k.startsWith('pe') && Math.abs(lerpAng(a1, a2, 1) - a1) > 100) { // pé que gira muito acompanha a canela, sem dar a volta pelo lado errado
      const jo = k.replace('pe', 'joelho'), to = k.replace('pe', 'torn'), cA = polar(A.j[jo], A.j[to])[0], cB = polar(B.j[jo], B.j[to])[0]
      ang = polar(j[jo], j[to])[0] + lerpAng(a1 - cA, a2 - cB, t)
    }
    j[k] = desde(j[PAI[k]], ang, lerp(l1, l2, t))
  }
  // Membro com a ponta parada (mão ou pé apoiado): cinemática inversa para não escorregar.
  for (const [r, m, f] of MEMBROS) {
    if (dist2(A.j[f], B.j[f]) < 1.5) {
      const alvo = [lerp(A.j[f][0], B.j[f][0], t), lerp(A.j[f][1], B.j[f][1], t)]
      const l1 = lerp(dist2(A.j[r], A.j[m]), dist2(B.j[r], B.j[m]), t), l2 = lerp(dist2(A.j[m], A.j[f]), dist2(B.j[m], B.j[f]), t)
      const dA = dobra(A.j[r], A.j[m], A.j[f]), dB = dobra(B.j[r], B.j[m], B.j[f]) // vale o lado da pose mais dobrada (membro reto não tem lado)
      const s = Math.sign(Math.abs(dA) > Math.abs(dB) ? dA : dB) || 1
      j[m] = ik2(j[r], alvo, l1, l2, s > 0 ? -1 : 1)
      if (lado(j[r], j[m], alvo) !== s) j[m] = ik2(j[r], alvo, l1, l2, s > 0 ? 1 : -1)
      const desl = [alvo[0] - j[f][0], alvo[1] - j[f][1]]
      const pe = f.replace('torn', 'pe')
      j[f] = alvo
      if (pe !== f && j[pe]) j[pe] = [j[pe][0] + desl[0], j[pe][1] + desl[1]]
    }
  }
  return {
    _t: t, j, x: mistura(A.x, B.x, t), vista: A.vista, T: lerpAng(A.T, B.T, t), H: lerpAng(A.H, B.H, t),
    rosto: A.rosto == null || B.rosto == null ? (t < 0.5 ? A.rosto : B.rosto) : lerpAng(A.rosto, B.rosto, t),
    giro: lerp(A.giro || 0, B.giro || 0, t)
  }
}

// caminhada: pose em cada fase do passo (0 a 1), no lugar, com o chão andando para trás
const PASSO = 50
export function caminhada(fase) {
  const S = [2 * 0 + 0, 134], pel = [0, 82.5 + 0.9 * Math.cos(fase * 4 * Math.PI)]; S[1] = pel[1] + 50; S[0] = 1.5
  const j = { pelvis: pel, ombro: S, cabeca: [S[0] + 0.8, S[1] + 15.5], ombroN: S, ombroF: S, quadrilN: pel, quadrilF: pel }
  for (const [s, d] of [['N', 0], ['F', 0.5]]) {
    const f = (fase + d) % 1; let x, y = 2, pe
    const sv = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
    if (f < 0.6) { x = PASSO / 2 - PASSO * f / 0.6; pe = 14 * (1 - sv(0, 0.1, f)) - 30 * sv(0.42, 0.6, f); y += 6 * sv(0.42, 0.6, f) } else { const t = (f - 0.6) / 0.4; x = -PASSO / 2 + PASSO * (t - Math.sin(2 * Math.PI * t) / (2 * Math.PI)); y += 6 * (1 - t) ** 2 + 5.5 * Math.sin(Math.PI * t); pe = -30 + 44 * sv(0, 0.75, t) }
    const m = ik2(pel, [x, y], 42, 40, 1); j['joelho' + s] = m; j['torn' + s] = [x, y]; j['pe' + s] = desde([x, y], pe, 11)
    const b = 270 - 20 * Math.cos(2 * Math.PI * f), c = desde(S, b, 27); j['cotovelo' + s] = c; j['mao' + s] = desde(c, b + 14, 25)
  }
  return { j, x: {}, vista: 'lado', rosto: 0, giro: 0, T: 88, H: 87, fase }
}

function material(cor, rough = 0.6, extra = {}) {
  return new THREE.MeshPhysicalMaterial({ color: cor, roughness: rough, metalness: 0, envMapIntensity: 0.8, ...extra })
}

// ------------------------------------------------------------------ objetos de cena
function caixa(w, h, d, cor, r = 1.5, rough = 0.7, extra = {}) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 5, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), material(cor, rough, extra))
  m.castShadow = true; m.receiveShadow = true
  return m
}
function cilindro(r, l, cor, rough = 0.6) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 32), material(cor, rough)); m.castShadow = true; m.receiveShadow = true
  return m
}
function entre(m, a, b) {
  const d = b.clone().sub(a); m.position.copy(a).add(b).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize())
}

function pernas(add, xs, zs, y0, y1, r = 1.35) { for (const x of xs) for (const z of zs) { const p = cilindro(r, y1 - y0, COR.metal, 0.35); p.material.metalness = 0.6; p.position.set(x, (y0 + y1) / 2, z); add(p) } }

function montarProps(grupo, props, pers, pose) {
  while (grupo.children.length) { const c = grupo.children[0]; c.geometry?.dispose(); grupo.remove(c) }
  const add = (m) => grupo.add(m)
  const frontal = pose.vista === 'frente', { piso, assento } = pers.ctx
  for (const pr of props) {
    const k = pr[0]
    if (k === 'tapete') {
      const w = pr[2] - pr[1], prof = frontal ? 90 : 74, cx = pr[1] + w / 2
      const m = caixa(w, 1.4, prof, 0x1b7f80, 0.65, 0.92, { sheen: 0.5, sheenColor: new THREE.Color(0x8fe0d8), sheenRoughness: 0.6 }); m.position.set(cx, piso + 0.7, 0); add(m)
      for (const sz of [-1, 1]) { const l = caixa(w - 8, 0.08, 0.7, 0x66b7b2, 0.03, 0.9); l.castShadow = false; l.position.set(cx, piso + 1.43, sz * (prof / 2 - 4)); add(l) }
    } else if (k === 'parede_fundo') {
      const m = caixa(190, 230, 8, 0xeef4f4, 1, 0.95, { emissive: 0xb9d2d2, emissiveIntensity: 0.32 }); m.position.set(0, piso + 115, pr[1] - 4); add(m)
      const rod = caixa(190.5, 7, 9.4, 0xf6f9f9, 0.6, 0.6); rod.position.set(0, piso + 3.5, pr[1] - 4); add(rod)
    } else if (k === 'cadeira_pernas') { // cadeira no chão, só para apoiar as pernas
      const x = pr[1], alt = pr[2], z = 0
      const s1 = caixa(44, 3.2, 48, COR.madeira, 1.5, 0.5); s1.position.set(x, alt - 4, z); add(s1)
      const s2 = caixa(42, 3.2, 46, COR.petroleo, 1.5, 0.75); s2.position.set(x, alt - 1.6, z); add(s2)
      pernas(add, [x - 19, x + 19], [z - 20, z + 20], piso, alt - 5)
      const e = caixa(3.4, 26, 46, COR.madeira, 1.6, 0.5); e.position.set(x - 21, alt + 35, z); add(e); pernas(add, [x - 21], [z - 20, z + 20], alt - 4, alt + 34, 1.2)
    } else if (k === 'travesseiro_cabeca' || k === 'travesseiro_joelhos') {
      const cb = k === 'travesseiro_cabeca', h = cb ? pr[1] + 4 : 0
      const m = cb ? caixa(34, h, 50, 0xf7fafa, 5, 0.95) : caixa(40, pr[1], 26, 0xf7fafa, 5, 0.95)
      if (cb) m.position.set(pers.cabeca.position.x + 3, pers.ctx.apoio + h / 2 - 0.6, pers.cabeca.position.z - 1)
      else { const a = pers.pontoJunta('joelhoN').add(pers.pontoJunta('joelhoF')).multiplyScalar(0.5), b = pers.pontoJunta('tornN').add(pers.pontoJunta('tornF')).multiplyScalar(0.5); m.position.copy(a).lerp(b, 0.32); m.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x) }
      add(m)
    } else if (k === 'chao_anda') {
      const per = PASSO / 0.6 / 1, d = ((pose.fase || 0) * per) % per
      for (let i = -4; i <= 4; i++) { const x = i * per - d, m = caixa(26, 0.5, 5, 0x4fa3a0, 0.14, 0.9); m.material.transparent = true; m.material.opacity = 0.75 * Math.max(0, 1 - (Math.abs(x) / 100) ** 2); m.castShadow = false; m.position.set(x, piso + 0.6, 30); if (m.material.opacity > 0.01) add(m) }
    } else if (k === 'parede') {
      const ladoP = pr.length > 2 ? pr[2] : 1
      const m = caixa(8, 230, frontal ? 110 : 190, 0xdfe9e4, 1, 0.95, { emissive: 0xb7cdc5, emissiveIntensity: 0.22 }); m.position.set(pr[1] + 4 * ladoP, piso + 115, frontal ? -26 : -46); add(m)
      const rod = caixa(9.4, 7, frontal ? 110.5 : 190.5, 0xffffff, 0.6, 0.6); rod.position.set(pr[1] + 4 * ladoP, piso + 3.5, frontal ? -26 : -46); add(rod)
    } else if (k === 'cadeira') {
      const enc = pers.ctx.encosto, x = enc ? enc.x + 21 : pr[1], f = enc ? 1 : pr.length > 2 ? pr[2] : 1, z = frontal ? -6 : 0, alt = assento ?? piso + 47
      const s1 = caixa(44, 3.2, 46, COR.madeira, 1.5, 0.5); s1.position.set(x, alt - 4, z); add(s1)
      const s2 = caixa(42, 3.2, 44, COR.petroleo, 1.5, 0.75); s2.position.set(x, alt - 1.6, z); add(s2)
      pernas(add, [x - 19, x + 19], [z - 20, z + 20], piso, alt - 5)
      if (frontal) { const e = caixa(42, 28, 3.4, COR.madeira, 1.6, 0.5); e.position.set(x, alt + 34, z - 23); add(e); pernas(add, [x - 18, x + 18], [z - 23], alt - 4, alt + 34, 1.2) } else {
        const e = caixa(3.4, 26, 44, COR.madeira, 1.6, 0.5); e.position.set(x - 21 * f, alt + 35, z); add(e); pernas(add, [x - 21 * f], [z - 19, z + 19], alt - 4, alt + 34, 1.2) }
    } else if (k === 'degrau') {
      const cx = pr[1] + pr[2] / 2, m = caixa(pr[2], pr[3], 64, COR.petroleo, 2, 0.7); m.position.set(cx, piso + pr[3] / 2, 0); add(m)
      const t = caixa(pr[2] - 3, 0.6, 61, 0x16393e, 0.28, 0.95); t.position.set(cx, piso + pr[3] + 0.05, 0); add(t)
      const fx = caixa(2.2, 0.7, 61, COR.amarelo, 0.3); fx.position.set(pr[1] + 3.2, piso + pr[3] + 0.1, 0); add(fx)
    } else if (k === 'cama') {
      const [x0, x1] = [pr[1], pr[2]], h = assento ?? pr[3], w = x1 - x0, cx = (x0 + x1) / 2
      const alto = pr[3] > 45
      const c = caixa(w, 9, 78, alto ? COR.petroleo : COR.petroleo, 3.6, 0.6); c.position.set(cx, h - 4.5, -4); add(c)
      const e = caixa(w - 4, 3.6, 72, COR.madeira, 1.2, 0.5); e.position.set(cx, h - 10.6, -4); add(e)
      pernas(add, [x0 + 9, x1 - 9], [-33, 25], piso, h - 12, 2)
    } else if (k === 'bola' || k === 'bola_j') {
      let c, r
      if (k === 'bola') { c = V(pr[1], pr[2], 0); r = pr[3] } else { const a = pers.pontoJunta('joelhoN'), b = pers.pontoJunta('joelhoF'); c = a.clone().add(b).multiplyScalar(0.5); c.y += 1.5; r = Math.min(pr[4], a.distanceTo(b) / 2 - 4.2) }
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), material(COR.amarelo, 0.32, { clearcoat: 0.4 })); m.position.copy(c); m.castShadow = true; m.receiveShadow = true; add(m)
    } else if (k === 'toalha_rolo') {
      const m = cilindro(5, 50, 0xf3e6bd, 0.95); m.rotation.x = Math.PI / 2; m.position.set(pr[1], piso + pr[2], 0); add(m)
    } else if (k === 'faixa') {
      const a = pers.pontoJunta(pr[1]), b = pers.pontoJunta(pr[2])
      const pe = pr[2].startsWith('pe') || pr[2].startsWith('torn')
      const m = caixa(3.4, a.distanceTo(b), 0.7, COR.amarelo, 0.3, 0.85); entre(m, a, b); add(m); void pe
    } else if (k === 'bastao') {
      const c = pers.pontoJunta('maoN').add(pers.pontoJunta('maoF')).multiplyScalar(0.5)
      const dir = pers.pontoJunta('maoN').sub(pers.pontoJunta('cotoveloN')).normalize(); c.addScaledVector(dir, 8.5)
      const m = cilindro(1.4, 120, COR.madeira, 0.4); m.rotation.x = Math.PI / 2; m.position.copy(c); add(m)
    } else if (k === 'bastao_costas') {
      const fr = pers.frente, ei = pers.eixo, pel = pers.pontoJunta('pelvis')
      const a = pel.clone().addScaledVector(ei, -16).addScaledVector(fr, -13.5), b = pel.clone().addScaledVector(ei, 88).addScaledVector(fr, -11)
      const m = cilindro(1.4, a.distanceTo(b), COR.madeira, 0.4); entre(m, a, b); add(m)
    } else if (k === 'banco') {
      const w = pr[2] - pr[1], cx = (pr[1] + pr[2]) / 2, alt = assento ?? pr[3]
      const m = caixa(w + 8, 5, 42, COR.petroleo, 2.2, 0.65); m.position.set(cx, alt - 2.5, -4); add(m)
      const e = caixa(w + 4, 2.4, 38, COR.madeira, 1, 0.5); e.position.set(cx, alt - 6, -4); add(e)
      pernas(add, [pr[1] + 2, pr[2] - 2], [-19, 11], piso, alt - 7)
    }
  }
}

function aneis(grupo, props, pers, fase) {
  while (grupo.children.length) grupo.remove(grupo.children[0])
  for (const pr of props) {
    if (pr[0] !== 'aperto') continue
    const c = pers.pontoJunta(pr[1])
    for (let i = 0; i < 2; i++) {
      const f = (fase + i * 0.5) % 1
      const m = new THREE.Mesh(new THREE.TorusGeometry(7 + f * 11, 0.7, 10, 48), new THREE.MeshBasicMaterial({ color: COR.amarelo, transparent: true, opacity: 0.9 * (1 - f) }))
      m.position.copy(c).add(V(0, 0, 18)); grupo.add(m)
    }
  }
}

// ------------------------------------------------------------------ cena / câmera / render
function comporAO(renderer, cena, camera, W, H) {
  const c = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }))
  c.addPass(new RenderPass(cena, camera))
  const ao = new GTAOPass(cena, camera, W, H); ao.updateGtaoMaterial({ radius: 9, distanceExponent: 1.4, thickness: 6, scale: 1.15, samples: 12, screenSpaceRadius: false }); c.addPass(ao)
  c.addPass(new OutputPass()); return c
}
export function criar(canvas, W, H, opcoes = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, alpha: !!opcoes.transparente })
  renderer.setPixelRatio(1); renderer.setSize(W, H, false)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.0
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.VSMShadowMap
  const cena = new THREE.Scene()
  const pm = new THREE.PMREMGenerator(renderer)
  cena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
  cena.environmentIntensity = 0.5
  cena.add(new THREE.HemisphereLight(0xffffff, 0xb9cccc, 0.7))
  // luz principal (com sombra), preenchimento suave e recorte por trás
  const sol = new THREE.DirectionalLight(0xfff4e6, 2.7); sol.castShadow = !opcoes.semSol
  sol.shadow.mapSize.set(1536, 1536); sol.shadow.radius = 7; sol.shadow.blurSamples = 14; sol.shadow.intensity = 0.34; sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.5
  Object.assign(sol.shadow.camera, { left: -190, right: 190, top: 190, bottom: -190, near: 10, far: 900 })
  cena.add(sol); cena.add(sol.target)
  const recorte = new THREE.DirectionalLight(0xc9f5f2, 2.4); cena.add(recorte); cena.add(recorte.target)
  const lateral = new THREE.DirectionalLight(0xdfeaf5, 0.55); cena.add(lateral); cena.add(lateral.target)
  // estúdio: fundo infinito em degradê, com halo atrás do personagem
  const fundoMat = new THREE.ShaderMaterial({ depthWrite: false, depthTest: false, toneMapped: false, uniforms: { hz: { value: 0.42 } }, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: `varying vec2 q;uniform float hz;void main(){vec2 d=(q-vec2(.5,.58))*vec2(1.1,1.);float r=smoothstep(.05,.75,length(d));vec3 a=vec3(1.,1.,.996),b=vec3(.9647,.9686,.9529);vec3 c=mix(a,b,r);c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;gl_FragColor=vec4(pow(c,vec3(2.2)),1.);
    #include <colorspace_fragment>
    }` })
  const fundo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fundoMat); fundo.frustumCulled = false; fundo.renderOrder = -10; if (!opcoes.transparente) cena.add(fundo)
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.ShadowMaterial({ color: 0x0a383a, opacity: 0.5 }))
  piso.rotation.x = -Math.PI / 2; piso.receiveShadow = true; piso.renderOrder = -8; if (!opcoes.transparente) cena.add(piso)
  const palco = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 q;void main(){float r=length(q-.5)*2.;float a=1.-smoothstep(.45,1.,r);vec3 c=mix(vec3(.871,.949,.914),vec3(.80,.905,.875),smoothstep(0.,.9,r));c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;gl_FragColor=vec4(pow(c,vec3(2.2)),a*.95);
    #include <colorspace_fragment>
    }` }))
  palco.rotation.x = -Math.PI / 2; palco.renderOrder = -9; if (!opcoes.transparente) cena.add(palco)
  // sombra de contato: luz a pino sem brilho, só escurece o chão logo abaixo do corpo
  const contato = new THREE.DirectionalLight(0xffffff, 0.0001); contato.castShadow = !opcoes.semContato
  contato.shadow.mapSize.set(1024, 1024); contato.shadow.radius = 9; contato.shadow.blurSamples = 14; contato.shadow.bias = -0.0006; contato.shadow.normalBias = 0.5; contato.shadow.intensity = 0.5
  Object.assign(contato.shadow.camera, { left: -190, right: 190, top: 190, bottom: -190, near: 10, far: 900 })
  cena.add(contato); cena.add(contato.target)
  const camera = new THREE.PerspectiveCamera(26, W / H, 1, 3000)
  const pers = new Personagem(cena)
  const compor = opcoes.ao ? comporAO(renderer, cena, camera, W, H) : null
  const gProps = new THREE.Group(); cena.add(gProps)
  const gAneis = new THREE.Group(); cena.add(gAneis)
  let enq = null, cuid = null; const gPropsC = new THREE.Group(); cena.add(gPropsC)
  // segunda pessoa em cena (cuidador), com o uniforme claro
  function prepararCuidador(ex) {
    if (!ex.cuid) { if (cuid) cuid.g.visible = false; return }
    cuid ||= new Personagem(cena, true); cuid.g.visible = true; cuid.outro = pers; cuid.g.position.set(0, 0, 0)
    const c = { slug: 'cuidador', props: ex.cuid.props, props_fim: [], ini: ex.cuid.ini, fim: ex.cuid.fim }
    cuid.calibrar(c); cuid.g.position.y = pers.ctx.piso - cuid.ctx.piso; cuid.tabelar(c, interpolar)
  }
  const poseCuid = (ex, t) => interpolar(ex.cuid.ini, ex.cuid.fim, t)
  function luzes(alvo, az, ladoSol) {
    const g = Math.sign(az) || 1
    sol.target.position.copy(alvo); sol.position.copy(alvo).add(V(ladoSol ? 110 * ladoSol : -70 * g, 330, 150))
    contato.target.position.copy(alvo); contato.position.copy(alvo).add(V(6, 420, 24))
    recorte.target.position.copy(alvo); recorte.position.copy(alvo).add(V(-150 * g, 170, -240))
    lateral.target.position.copy(alvo); lateral.position.copy(alvo).add(V(260 * g, 60, 120))
  }
  const gRastro = new THREE.Group(); cena.add(gRastro)
  const matsRastro = Array.from({ length: 10 }, (_, i) => new THREE.MeshBasicMaterial({ color: 0xf0a800, toneMapped: false, transparent: true, opacity: 0.4 + 0.06 * i }))
  const geoRastro = new THREE.SphereGeometry(1, 12, 8)
  let rastro = [], guia = null, resp = null
  // --- sinais didáticos (protótipo): seta de sentido, balão de respiração, zona que trabalha
  const COR_SETA = 0xf08a00
  const matTrilho = new THREE.MeshBasicMaterial({ color: COR_SETA, toneMapped: false, transparent: true, opacity: 0.26, depthWrite: false })
  const matSeta = new THREE.MeshBasicMaterial({ color: COR_SETA, toneMapped: false, transparent: true, opacity: 0.96 })
  const gSinais = new THREE.Group(); cena.add(gSinais); cena.add(camera)
  const texDisco = (c0, c1) => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, c0); gr.addColorStop(0.62, c1); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t }
  const spBalao = new THREE.Sprite(new THREE.SpriteMaterial({ map: texDisco('rgba(120,205,255,.95)', 'rgba(70,165,235,.55)'), transparent: true, depthTest: false, toneMapped: false })); spBalao.renderOrder = 20; spBalao.visible = false; cena.add(spBalao)
  const spZona = new THREE.Sprite(new THREE.SpriteMaterial({ map: texDisco('rgba(255,120,60,.95)', 'rgba(255,140,70,.5)'), transparent: true, depthTest: false, toneMapped: false })); spZona.renderOrder = 19; spZona.visible = false; cena.add(spZona)
  const rotulo = (txt, cor, sobe) => { const cv = document.createElement('canvas'); cv.width = 640; cv.height = 160; const g = cv.getContext('2d'); g.fillStyle = cor; g.beginPath(); g.roundRect(4, 4, 632, 152, 76); g.fill(); g.fillStyle = '#fff'; g.font = '700 74px system-ui, Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(txt, 150, 84)
    g.lineWidth = 13; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.beginPath(); const y0 = sobe ? 112 : 48, y1 = sobe ? 48 : 112, k = sobe ? 26 : -26; g.moveTo(88, y0); g.lineTo(88, y1); g.moveTo(62, y1 + k); g.lineTo(88, y1); g.lineTo(114, y1 + k); g.stroke()
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, toneMapped: false })); sp.renderOrder = 30; sp.visible = false; camera.add(sp); return sp }
  const rotIns = rotulo('Puxe o ar', '#1f7fc4', true), rotExp = rotulo('Solte o ar', '#0e5c62', false)
  const CENTRAIS = new Set(['pelvis', 'ombro', 'quadrilN', 'quadrilF', 'ombroN', 'ombroF'])
  const pontoGuia = (k) => { const p = pers.pontoJunta(k)
    if (CENTRAIS.has(k)) return p.addScaledVector(camera.position.clone().sub(p).normalize(), 30) // junta do tronco: seta à frente do corpo, do lado da câmera
    const c = pers.pontoJunta('pelvis').lerp(pers.pontoJunta('ombro'), 0.5), d = p.clone().sub(c); return p.addScaledVector(d.normalize(), 9) }

  function enquadrar(ex) {
    pers.calibrar(ex); if (!ex.ciclo) pers.tabelar(ex, interpolar); prepararCuidador(ex); piso.position.y = pers.ctx.piso
    // caixa das duas poses e dos objetos
    const pts = []
    for (const pose of [ex.ini, ex.fim]) {
      pers.aplicar(pose)
      for (const v of Object.values(pers.J3)) pts.push(v)
      pts.push(pers.cabeca.position.clone().addScaledVector(pers.cimaCab, 12))
      pts.push(pers.tronco.position.clone())
      if (ex.cuid) { cuid.aplicar(poseCuid(ex, pose === ex.fim ? 1 : 0), false); for (const v of [...Object.values(cuid.J3), cuid.cabeca.position.clone().addScaledVector(cuid.cimaCab, 12)]) pts.push(v.clone().add(cuid.g.position)) }
    }
    for (const pr of [...ex.props, ...ex.props_fim]) {
      if (pr[0] === 'tapete') { pts.push(V(pr[1] + 10, 0, 0), V(pr[2] - 10, 0, 0)) }
      if (pr[0] === 'cadeira') { pts.push(V(pr[1] - 20, 0, 0), V(pr[1] + 20, 80, 0)) }
      if (pr[0] === 'degrau') { pts.push(V(pr[1], 0, 0), V(pr[1] + pr[2], pr[3], 0)) }
      if (pr[0] === 'cama') { pts.push(V(pr[1], 0, 0), V(pr[2], pr[3], 0)) }
      if (pr[0] === 'banco') { pts.push(V(pr[1], 0, 0), V(pr[2], pr[3], 0)) }
      if (pr[0] === 'parede') { pts.push(V(pr[1], 0, 0)) }
    }
    // junta que mais se move (para o rastro pontilhado)
    rastro = []
    const CAND = ['maoN', 'maoF', 'tornN', 'tornF', 'cabeca', 'joelhoN', 'joelhoF', 'cotoveloN', 'cotoveloF']
    pers.aplicar(ex.ini); const pi = Object.fromEntries(CAND.map((k) => [k, pers.pontoJunta(k)]))
    pers.aplicar(ex.fim); const pf = Object.fromEntries(CAND.map((k) => [k, pers.pontoJunta(k)]))
    const peso = (k) => (k === 'cabeca' ? 0.45 : k.startsWith('joelho') || k.startsWith('cotovelo') ? 0.8 : 1)
    let melhor = null, dm = 9
    for (const k of CAND) { const d = pi[k].distanceTo(pf[k]) * peso(k); if (d > dm) { dm = d; melhor = k } }
    const nR = Math.max(6, Math.min(14, Math.round(dm / 5)))
    if (ex.ciclo || ex.foco) melhor = null
    const melhorJ = melhor; melhor = null
    const a0 = ex.ini.x?.ar ?? 0, a1 = ex.fim.x?.ar ?? 0
    resp = !ex.ciclo && ex.resp !== false && Math.abs(a1 - a0) > 0.6 ? { a0, a1 } : null
    if (melhor) for (let i = 0; i <= nR; i++) {
      const t = i / nR; pers.aplicar(interpolar(ex.ini, ex.fim, t)); rastro.push({ t, p: pers.pontoJunta(melhor) })
    }
    const b = new THREE.Box3().setFromPoints(pts)
    b.min.y = Math.min(b.min.y, pers.ctx.piso)
    const c = b.getCenter(V()), s = b.getSize(V())
    if (ex.camera) {
      // "foto" postural: câmera parada na altura do quadril, de frente, lente longa
      camera.fov = ex.camera.fov || 16; camera.updateProjectionMatrix()
      const fovF = camera.fov * Math.PI / 180
      const alt = Math.max(s.y * 1.16 + 16, (s.x * 1.4 + 30) / camera.aspect)
      const dF = alt / 2 / Math.tan(fovF / 2)
      const alvoF = V(c.x, s.y * 0.5 - 2, 0)
      camera.position.set(c.x + dF * Math.sin(ex.camera.az || 0), alvoF.y + dF * (ex.camera.elev || 0), dF * Math.cos(ex.camera.az || 0))
      camera.lookAt(alvoF)
      luzes(alvoF, 0.2)
      return
    }
    if (camera.fov !== 26) { camera.fov = 26; camera.updateProjectionMatrix() }
    const fov = camera.fov * Math.PI / 180
    if (ex.foco) { const h = pers.cabeca.position; c.set(h.x + ex.foco[0], h.y + ex.foco[1], 0) }
    const altura = ex.foco ? ex.foco[2] : Math.max(s.y * 1.13 + 22, (s.x * 1.1 + 46) / camera.aspect, 112)
    const d = altura / 2 / Math.tan(fov / 2)
    const alvo = V(c.x, c.y + 1, 0)
    let az = ex.ini.vista === 'frente' || ex.ini.rosto == null ? 0.36 : 0.26
    // parede à direita do corpo: olha pelo outro lado para não esconder o paciente
    if ([...ex.props, ...ex.props_fim].some((p) => p[0] === 'parede' && p[1] > c.x)) az = -az
    if (ex.az != null) az = ex.az
    camera.position.set(c.x + d * Math.sin(az), alvo.y + d * (ex.elev ?? (ex.foco ? 0.05 : s.x > 1.5 * s.y ? 0.27 : 0.19)), d * Math.cos(az))
    camera.lookAt(alvo)
    const par = [...ex.props, ...ex.props_fim].find((p) => p[0] === 'parede') // sol sempre do lado aberto: a parede não escurece o paciente nem o chão
    luzes(alvo, az, par ? (par[1] > c.x ? -1 : 1) : 0)
    palco.position.set(c.x, pers.ctx.piso + 0.02, 0); palco.scale.setScalar(altura * camera.aspect * 0.5)
    enq = { alvo }
    guia = null
    { const k = ex.ciclo ? null : (ex.seta && ex.seta[0]) || melhorJ
      if (k && !ex.semSeta) { const N = 26, pp = []; for (let i = 0; i <= N; i++) { pers.aplicar(interpolar(ex.ini, ex.fim, i / N)); pp.push(pontoGuia(k)) }
        let L = 0; for (let i = 1; i <= N; i++) L += pp[i].distanceTo(pp[i - 1])
        if (L > 16) guia = { pp, L, N } } }
  }

  function sinais(ex, pose, t, fase, sentido) {
    for (const c of [...gSinais.children]) { c.geometry.dispose(); gSinais.remove(c) }
    if (guia) {
      const { pp, N } = guia, CAB = 8.5
      const tubo = (pts, r, mat) => { if (pts.length < 2) return; const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(8, pts.length * 3), r, 10), mat); gSinais.add(m) }
      // corta a ponta para caber a cabeça da seta
      let fimI = N, rest = CAB; while (fimI > 1 && rest > 0) { rest -= pp[fimI].distanceTo(pp[fimI - 1]); fimI-- }
      const corpo = pp.slice(0, fimI + 1)
      tubo(corpo, 0.7, matTrilho)
      const ate = Math.min(fimI, t * N), i0 = Math.floor(ate), cheio = corpo.slice(0, i0 + 1); if (ate > i0 && i0 < fimI) cheio.push(pp[i0].clone().lerp(pp[i0 + 1], ate - i0))
      if (t > 0.02) tubo(cheio, 1.25, matSeta)
      const dir = pp[N].clone().sub(pp[fimI]).normalize(), pulso = t >= 1 ? 1 + 0.16 * Math.sin(fase * 2 * Math.PI) : 1
      const cone = new THREE.Mesh(new THREE.ConeGeometry(3.6 * pulso, CAB, 24), matSeta); cone.position.copy(pp[fimI]).addScaledVector(dir, CAB / 2); cone.quaternion.setFromUnitVectors(V(0, 1, 0), dir); gSinais.add(cone)
    }
    // respiração: balão sobre o abdome (cresce ao puxar o ar) + rótulo fixo no canto
    spBalao.visible = rotIns.visible = rotExp.visible = false
    if (resp) {
      const ar = pose.x?.ar ?? 0, lo = Math.min(resp.a0, resp.a1), hi = Math.max(resp.a0, resp.a1), u = (ar - lo) / (hi - lo)
      const c = pers.pontoJunta('pelvis').lerp(pers.pontoJunta('ombro'), 0.42).addScaledVector(pers.frente, 16)
      spBalao.position.copy(c); spBalao.scale.setScalar(17 + 21 * u); spBalao.material.opacity = 0.34 + 0.3 * u; spBalao.visible = true
      const puxa = (resp.a1 - resp.a0) * (sentido || 1) > 0, sp = puxa ? rotIns : rotExp
      const h = 100 * Math.tan(camera.fov * Math.PI / 360), w = h * camera.aspect, alt = h * 0.2
      sp.scale.set(alt * 4, alt, 1); sp.position.set(-w + alt * 2 + h * 0.07, -h + alt / 2 + h * 0.07, -100); sp.visible = !window.SEM_ROTULO
    }
    // zona que trabalha: aparece ao chegar e pulsa enquanto segura
    spZona.visible = false
    if (ex.zona) {
      const [ja, jb, f, raio] = ex.zona, k = Math.max(0, Math.min(1, (t - 0.55) / 0.4)), e = k * k * (3 - 2 * k)
      if (e > 0.01) { spZona.position.copy(pers.pontoJunta(ja).lerp(pers.pontoJunta(jb), f)); spZona.scale.setScalar(raio * 2 * (t >= 1 ? 1 + 0.1 * Math.sin(fase * 2 * Math.PI) : 1)); spZona.material.opacity = 0.46 * e; spZona.visible = true }
    }
  }
  function desenhar(ex, pose, faseAnel = 0, propsFim = false, vida = 0, sentido = 1) {
    const tP = pose === ex.ini ? 0 : pose === ex.fim ? 1 : pose._t ?? 0
    // respiração de fundo: só infla barriga e costelas (não mexe em osso nenhum); _t explícito porque a pose vira cópia
    const comAr = (p, t) => vida ? { ...p, _t: t, x: { ...(p.x || {}), ar: (p.x?.ar || 0) + vida } } : p
    if (vida && !ex.ciclo) pose = comAr(pose, tP)
    pers.aplicar(pose); if (ex.cuid) cuid.aplicar(comAr(poseCuid(ex, tP), tP))
    montarProps(gProps, [...ex.props, ...(propsFim ? ex.props_fim.filter((p) => p[0] !== 'aperto') : [])], pers, pose)
    if (ex.cuid) gPropsC.position.copy(cuid.g.position); montarProps(gPropsC, ex.cuid?.props || [], ex.cuid ? cuid : pers, pose)
    aneis(gAneis, propsFim ? ex.props_fim : [], pers, faseAnel)
    while (gRastro.children.length) gRastro.remove(gRastro.children[0])
    const tAtual = rastro.length ? Math.max(0, Math.min(1, tP)) : 0
    for (const r of rastro) {
      if (r.t > tAtual + 1e-6 || r.t === 0) continue
      const idade = Math.min(1, (tAtual - r.t) / 0.7)
      const m = new THREE.Mesh(geoRastro, matsRastro[Math.round((1 - idade) * 9)]); m.position.copy(r.p); m.scale.setScalar(0.9 + 0.5 * (1 - idade)); gRastro.add(m)
    }
    sinais(ex, pose, tP, faseAnel, sentido)
    if (compor) compor.render(); else renderer.render(cena, camera)
  }
  // Marcos anatômicos projetados na imagem (0 a 1000), para a marcação de demonstração.
  function marcos(ex, tipo) {
    pers.aplicar(ex.ini)
    const proj = (v) => { const p = v.clone().project(camera); return { x: Math.round((p.x + 1) / 2 * 1000), y: Math.round((1 - p.y) / 2 * 1000) } }
    const J = pers.J3, e = pers.eixo, la = pers.lat, cab = pers.cabeca.position, up = pers.cimaCab, fa = pers.face
    const pel = pers.pontoJunta('pelvis')
    if (tipo === 'frontal') return {
      topo_cabeca: proj(cab.clone().add(up.clone().multiplyScalar(10.9))), cabeca: proj(cab),
      ombro_d: proj(J.ombroF.clone().add(e.clone().multiplyScalar(2.5))), ombro_e: proj(J.ombroN.clone().add(e.clone().multiplyScalar(2.5))),
      quadril_d: proj(pel.clone().add(e.clone().multiplyScalar(9)).add(la.clone().multiplyScalar(-12.5))),
      quadril_e: proj(pel.clone().add(e.clone().multiplyScalar(9)).add(la.clone().multiplyScalar(12.5))),
      joelho_d: proj(J.joelhoF), joelho_e: proj(J.joelhoN), tornozelo_d: proj(J.tornF), tornozelo_e: proj(J.tornN)
    }
    return {
      topo_cabeca: proj(cab.clone().add(up.clone().multiplyScalar(10.9))),
      nariz: proj(cab.clone().add(fa.clone().multiplyScalar(10)).add(up.clone().multiplyScalar(-0.6))),
      orelha: proj(cab.clone().add(fa.clone().multiplyScalar(-0.6)).add(up.clone().multiplyScalar(-0.8))),
      ombro: proj(J.ombroN.clone().add(e.clone().multiplyScalar(2))), quadril: proj(J.quadrilN),
      joelho: proj(J.joelhoN), tornozelo: proj(J.tornN)
    }
  }
  return { enquadrar, desenhar, interpolar, caminhada, marcos, pers, canvas, camera }
}
