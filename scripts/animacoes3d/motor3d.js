// Motor 3D dos exercícios: personagem (manequim) guiado pelas poses 2D do catálogo,
// com luz de estúdio, sombras suaves e os objetos de cada exercício.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const COR = {
  pele: 0xe7ddd3, camisa: 0x0e5c62, camisaEscura: 0x0a4247, short: 0x24313a, tenis: 0xf4f5f5, sola: 0xf4c542,
  fundo: 0xf1f4f4, piso: 0xe9eeee, amarelo: 0xf4c542
}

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
const lado = (r, m, f) => Math.sign((m[0] - r[0]) * (f[1] - r[1]) - (m[1] - r[1]) * (f[0] - r[0])) || 1

export function interpolar(A, B, t) {
  if (t <= 0) return A
  if (t >= 1) return B
  const j = { pelvis: [lerp(A.j.pelvis[0], B.j.pelvis[0], t), lerp(A.j.pelvis[1], B.j.pelvis[1], t)] }
  for (const k of ORDEM) {
    const [a1, l1] = polar(A.j[PAI[k]], A.j[k]), [a2, l2] = polar(B.j[PAI[k]], B.j[k])
    j[k] = desde(j[PAI[k]], lerpAng(a1, a2, t), lerp(l1, l2, t))
  }
  // Membro com a ponta parada (mão ou pé apoiado): cinemática inversa para não escorregar.
  for (const [r, m, f] of MEMBROS) {
    if (dist2(A.j[f], B.j[f]) < 1.5) {
      const alvo = [lerp(A.j[f][0], B.j[f][0], t), lerp(A.j[f][1], B.j[f][1], t)]
      const l1 = lerp(dist2(A.j[r], A.j[m]), dist2(B.j[r], B.j[m]), t), l2 = lerp(dist2(A.j[m], A.j[f]), dist2(B.j[m], B.j[f]), t)
      const s = lado(A.j[r], A.j[m], A.j[f])
      j[m] = ik2(j[r], alvo, l1, l2, s > 0 ? -1 : 1)
      if (lado(j[r], j[m], alvo) !== s) j[m] = ik2(j[r], alvo, l1, l2, s > 0 ? 1 : -1)
      const desl = [alvo[0] - j[f][0], alvo[1] - j[f][1]]
      const pe = f.replace('torn', 'pe')
      j[f] = alvo
      if (pe !== f && j[pe]) j[pe] = [j[pe][0] + desl[0], j[pe][1] + desl[1]]
    }
  }
  return {
    _t: t, j, vista: A.vista, T: lerpAng(A.T, B.T, t), H: lerpAng(A.H, B.H, t),
    rosto: A.rosto == null || B.rosto == null ? (t < 0.5 ? A.rosto : B.rosto) : lerpAng(A.rosto, B.rosto, t),
    giro: lerp(A.giro || 0, B.giro || 0, t)
  }
}

// ------------------------------------------------------------------ geometrias do corpo
function lathe(perfil, seg = 40) {
  // perfil: [[t, raio], ...] com t de 0 a 1 ao longo do segmento
  const pts = perfil.map(([t, r]) => new THREE.Vector2(Math.max(r, 0.001), t))
  const g = new THREE.LatheGeometry(pts, seg)
  g.computeVertexNormals()
  return g
}
const suave = (lista, n = 6) => {
  // Catmull-Rom no perfil para curvas orgânicas
  const out = []
  for (let i = 0; i < lista.length - 1; i++) {
    const p0 = lista[Math.max(0, i - 1)], p1 = lista[i], p2 = lista[i + 1], p3 = lista[Math.min(lista.length - 1, i + 2)]
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])])
    }
  }
  out.push(lista[lista.length - 1])
  return out
}
const PERFIL = {
  coxa: suave([[-0.06, 0.1], [-0.03, 5.4], [0.04, 7.3], [0.3, 6.9], [0.65, 5.6], [0.92, 4.7], [1.02, 4.3], [1.06, 0.1]]),
  perna: suave([[-0.05, 0.1], [-0.02, 4.4], [0.06, 4.6], [0.28, 5.1], [0.55, 4.1], [0.88, 3.0], [1.0, 2.8], [1.04, 0.1]]),
  braco: suave([[-0.08, 0.1], [-0.04, 4.6], [0.08, 4.8], [0.35, 4.0], [0.7, 3.5], [0.97, 3.2], [1.03, 0.1]]),
  antebraco: suave([[-0.04, 0.1], [-0.01, 3.1], [0.2, 3.4], [0.55, 2.8], [0.93, 2.15], [1.02, 2.05], [1.05, 0.1]]),
  manga: suave([[-0.09, 0.1], [-0.05, 5.3], [0.1, 5.4], [0.42, 4.75], [0.46, 4.7], [0.47, 0.1]]),
  shortCoxa: suave([[-0.08, 0.1], [-0.04, 6.4], [0.05, 8.0], [0.3, 7.6], [0.42, 7.3], [0.43, 0.1]]),
  // tronco: t de 0 (abaixo do quadril) a 1 (base do pescoço); raio = meia-largura lateral
  tronco: suave([[0, 0.5], [0.03, 9], [0.09, 14.6], [0.2, 16.4], [0.38, 13.6], [0.58, 15.2], [0.78, 16.8], [0.9, 16.4], [0.97, 11], [1, 4]]),
  shortTronco: suave([[0, 0.5], [0.03, 9.6], [0.09, 15.2], [0.2, 17.0], [0.3, 15.9], [0.31, 0.1]]),
  camisa: suave([[0.255, 0.1], [0.26, 15.5], [0.38, 14.0], [0.58, 15.6], [0.78, 17.2], [0.9, 16.8], [0.965, 11.6], [0.985, 6.5], [0.99, 0.1]])
}

function material(cor, rough = 0.6, extra = {}) {
  return new THREE.MeshStandardMaterial({ color: cor, roughness: rough, metalness: 0, ...extra })
}

// ------------------------------------------------------------------ personagem
class Personagem {
  constructor(cena) {
    this.g = new THREE.Group()
    cena.add(this.g)
    const M = {
      pele: material(COR.pele, 0.42, { envMapIntensity: 0.6 }),
      camisa: material(COR.camisa, 0.82),
      short: material(COR.short, 0.88),
      tenis: material(COR.tenis, 0.5),
      sola: material(COR.sola, 0.6),
      cabelo: material(0x2f2724, 0.75)
    }
    this.M = M
    const malha = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; this.g.add(m); return m }
    this.seg = {}
    for (const s of ['N', 'F']) {
      this.seg['coxa' + s] = malha(lathe(PERFIL.coxa), M.pele)
      this.seg['shortCoxa' + s] = malha(lathe(PERFIL.shortCoxa), M.short)
      this.seg['perna' + s] = malha(lathe(PERFIL.perna), M.pele)
      this.seg['braco' + s] = malha(lathe(PERFIL.braco), M.pele)
      this.seg['manga' + s] = malha(lathe(PERFIL.manga), M.camisa)
      this.seg['antebraco' + s] = malha(lathe(PERFIL.antebraco), M.pele)
      this.seg['mao' + s] = malha(new THREE.CapsuleGeometry(2.3, 5.2, 6, 16), M.pele)
      this.seg['ombroBola' + s] = malha(new THREE.SphereGeometry(4.6, 24, 16), M.camisa)
      const tenis = new THREE.Group()
      const parte = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true; tenis.add(m); return m }
      const cinza = material(0xdfe4e4, 0.55), faixa = material(COR.sola, 0.5)
      parte(new RoundedBoxGeometry(8.2, 6.6, 21, 4, 3.0), M.tenis, 0, 1.9, -0.4)          // cabedal
      parte(new THREE.SphereGeometry(1, 24, 16), M.tenis, 0, 0.6, 9.4, 4.1, 3.0, 4.4)     // biqueira
      parte(new THREE.CylinderGeometry(4.2, 4.5, 5.0, 24), M.tenis, 0, 3.4, -5.8)          // gola
      parte(new RoundedBoxGeometry(9.0, 2.0, 25.2, 3, 0.9), cinza, 0, -1.6, 1.0)          // sola
      for (const sx of [-1, 1]) parte(new RoundedBoxGeometry(0.5, 1.5, 13, 2, 0.24), faixa, sx * 4.12, 1.2, 0.5) // faixa lateral
      this.g.add(tenis)
      this.seg['tenis' + s] = tenis
      this.seg['joelho' + s] = malha(new THREE.SphereGeometry(4.5, 20, 14), M.pele)
      this.seg['cotovelo' + s] = malha(new THREE.SphereGeometry(3.25, 18, 12), M.pele)
      this.seg['tornozelo' + s] = malha(new THREE.SphereGeometry(3.0, 16, 12), M.pele)
    }
    // tronco (grupo orientado por base lateral/eixo/frente)
    this.tronco = new THREE.Group(); this.g.add(this.tronco)
    const tr = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; this.tronco.add(m); return m }
    this.troncoPele = tr(lathe(PERFIL.tronco, 48), M.pele)
    this.troncoShort = tr(lathe(PERFIL.shortTronco, 48), M.short)
    this.troncoCamisa = tr(lathe(PERFIL.camisa, 48), M.camisa)
    this.pescoco = malha(lathe(suave([[-0.1, 4.6], [0.3, 4.2], [0.8, 4.0], [1.1, 4.1]])), M.pele)
    // cabeça
    this.cabeca = new THREE.Group(); this.g.add(this.cabeca)
    const cab = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), M.pele); cab.scale.set(8.0, 10.2, 9.2); cab.castShadow = true
    const queixo = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), M.pele); queixo.scale.set(5.6, 4.6, 5.8); queixo.position.set(0, -5.6, 2.6); queixo.castShadow = true
    const nariz = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), M.pele); nariz.scale.set(1.25, 1.9, 1.7); nariz.position.set(0, -0.6, 9.0)
    const cabelo = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.55), M.cabelo)
    cabelo.scale.set(8.45, 10.5, 9.65); cabelo.rotation.x = -0.35; cabelo.position.set(0, 0.6, -0.7); cabelo.castShadow = true
    for (const s of [-1, 1]) {
      const orelha = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), M.pele); orelha.scale.set(0.9, 2.4, 1.6); orelha.position.set(7.8 * s, -0.8, -0.4)
      this.cabeca.add(orelha)
    }
    this.cabeca.add(cab, queixo, nariz, cabelo)
    // anéis de força (isometria)
    this.aneis = []
  }

  // pose: { j: juntas 2D, vista, rosto, giro }
  aplicar(pose) {
    const P = pose.j
    const lateral2D = pose.vista === 'frente'
    const deLado = !lateral2D && pose.rosto == null
    const p3 = (k, z = 0) => V(P[k][0], P[k][1], z)
    const pel = p3('pelvis'), omb = p3('ombro')
    const eixo = omb.clone().sub(pel).normalize()
    // frente do tórax e eixo lateral (de F para N)
    let frente, lat
    if (lateral2D) {
      lat = V(P.ombroN[0] - P.ombroF[0], P.ombroN[1] - P.ombroF[1], 0).normalize()
      frente = V(0, 0, 1)
    } else if (deLado) {
      lat = V(-eixo.y, eixo.x, 0); if (lat.y < 0) lat.negate()
      frente = V(0, 0, 1)
    } else {
      lat = V(0, 0, 1)
      const r = pose.rosto * Math.PI / 180
      frente = V(-eixo.y, eixo.x, 0)
      if (frente.dot(V(Math.cos(r), Math.sin(r), 0)) < 0) frente.negate()
    }
    frente.sub(eixo.clone().multiplyScalar(frente.dot(eixo))).normalize()
    // base destra (lado = eixo × frente) e o sentido do lado "perto" (N) guardado à parte
    const base = eixo.clone().cross(frente).normalize()
    const sN = Math.sign(base.dot(lat)) || 1
    lat = base.clone().multiplyScalar(sN)
    // juntas em 3D
    const off = (k, w) => (lateral2D ? 0 : w)
    const J3 = {}
    const ombW = 15.5, quadW = 8.6
    for (const s of ['N', 'F']) {
      const sg = s === 'N' ? 1 : -1
      const base = (k, w) => {
        const b = p3(k)
        if (!lateral2D) b.add(lat.clone().multiplyScalar(sg * w))
        return b
      }
      J3['ombro' + s] = lateral2D ? p3('ombro' + s) : base('ombro', ombW)
      J3['quadril' + s] = lateral2D ? p3('quadril' + s) : base('pelvis', quadW)
      const desloc = (lateral2D ? V() : lat.clone().multiplyScalar(sg * (s === 'N' ? 1 : 1)))
      const zOf = (k, w) => { const b = p3(k); if (!lateral2D) b.add(lat.clone().multiplyScalar(sg * w)); return b }
      J3['cotovelo' + s] = zOf('cotovelo' + s, ombW + 1.5)
      J3['mao' + s] = zOf('mao' + s, ombW + 0.5)
      J3['joelho' + s] = zOf('joelho' + s, quadW + 0.4)
      J3['torn' + s] = zOf('torn' + s, quadW + 0.4)
      J3['pe' + s] = zOf('pe' + s, quadW + 0.4)
      void desloc
    }
    if (lateral2D || deLado) {
      const CAD = [['quadril', 'joelho', 'torn', 42, 40], ['ombro', 'cotovelo', 'mao', 27, 25]]
      for (const s of ['N', 'F']) for (const [r, m, f, l1, l2] of CAD) {
        const R = J3[r + s], Mm = J3[m + s], F = J3[f + s]
        const d1 = Math.hypot(Mm.x - R.x, Mm.y - R.y), d2 = Math.hypot(F.x - Mm.x, F.y - Mm.y)
        const z1 = Math.sqrt(Math.max(0, l1 * l1 - d1 * d1)), z2 = Math.sqrt(Math.max(0, l2 * l2 - d2 * d2))
        Mm.z = R.z + (z1 > 3 ? z1 : 0); F.z = Mm.z + (z2 > 3 ? z2 : 0)
        if (f === 'torn') J3['pe' + s].z = F.z
      }
    }
    this.J3 = J3; this.lat = lat; this.frente = frente; this.eixo = eixo
    // segmentos
    const coloca = (m, a, b, ext = 0) => {
      const d = b.clone().sub(a); const l = d.length() || 1e-3
      m.position.copy(a)
      m.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize())
      m.scale.set(1, l, 1)
    }
    for (const s of ['N', 'F']) {
      coloca(this.seg['coxa' + s], J3['quadril' + s], J3['joelho' + s])
      coloca(this.seg['shortCoxa' + s], J3['quadril' + s], J3['joelho' + s])
      coloca(this.seg['perna' + s], J3['joelho' + s], J3['torn' + s])
      coloca(this.seg['braco' + s], J3['ombro' + s], J3['cotovelo' + s])
      coloca(this.seg['manga' + s], J3['ombro' + s], J3['cotovelo' + s])
      coloca(this.seg['antebraco' + s], J3['cotovelo' + s], J3['mao' + s])
      this.seg['joelho' + s].position.copy(J3['joelho' + s])
      this.seg['cotovelo' + s].position.copy(J3['cotovelo' + s])
      this.seg['tornozelo' + s].position.copy(J3['torn' + s])
      this.seg['ombroBola' + s].position.copy(J3['ombro' + s]).add(eixo.clone().multiplyScalar(-1.2)).add(lat.clone().multiplyScalar((s === 'N' ? -1 : 1) * 0.8))
      // mão: continua o antebraço
      const dm = J3['mao' + s].clone().sub(J3['cotovelo' + s]).normalize()
      const mao = this.seg['mao' + s]
      mao.position.copy(J3['mao' + s]).add(dm.clone().multiplyScalar(4.4))
      mao.quaternion.setFromUnitVectors(V(0, 1, 0), dm)
      mao.scale.set(1, 1, 0.62)
      // tênis
      const t = J3['torn' + s]
      let dp
      if (lateral2D || deLado) {
        const dx = P['pe' + s][0] - P['torn' + s][0], dy = P['pe' + s][1] - P['torn' + s][1]
        dp = V(dx * 0.25, lateral2D ? 0 : dy * 0.25, 1).normalize()
      } else {
        dp = J3['pe' + s].clone().sub(t).normalize()
      }
      const perna = J3['joelho' + s].clone().sub(t).normalize()
      let cima
      if (lateral2D) cima = V(0, 1, 0)
      else if (deLado) { cima = perna.clone() }
      else {
        cima = V(-dp.y, dp.x, 0).normalize()
        if (cima.dot(perna) < 0) cima.negate()
      }
      cima.sub(dp.clone().multiplyScalar(cima.dot(dp))).normalize()
      const ladoPe = cima.clone().cross(dp).normalize()
      const tenis = this.seg['tenis' + s]
      tenis.position.copy(t).add(dp.clone().multiplyScalar(5.5))
      tenis.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ladoPe, cima, dp))
    }
    // tronco: de 8 abaixo do quadril até 3 acima do ombro
    const ini = pel.clone().add(eixo.clone().multiplyScalar(-8))
    const comp = omb.distanceTo(pel) + 11
    this.tronco.position.copy(ini)
    this.tronco.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(base, eixo, frente))
    const largura = lateral2D ? Math.max(0.6, Math.min(1.15, V(P.ombroN[0] - P.ombroF[0], P.ombroN[1] - P.ombroF[1]).length() / 30)) : 1
    for (const m of [this.troncoPele, this.troncoShort, this.troncoCamisa]) m.scale.set(largura, comp, 0.6)
    // pescoço e cabeça
    const cab = p3('cabeca')
    const topoTronco = omb.clone().add(eixo.clone().multiplyScalar(1.5))
    const dirPesc = cab.clone().sub(topoTronco).normalize()
    coloca(this.pescoco, topoTronco, topoTronco.clone().add(dirPesc.clone().multiplyScalar(7.5)))
    const cimaCab = dirPesc.clone()
    let face
    if (lateral2D || deLado) {
      face = frente.clone()
      if (lateral2D && pose.giro) face.applyAxisAngle(cimaCab, -pose.giro * 1.05)
    } else {
      const r = pose.rosto * Math.PI / 180
      face = V(Math.cos(r), Math.sin(r), 0)
    }
    face.sub(cimaCab.clone().multiplyScalar(face.dot(cimaCab))).normalize()
    const latCab = cimaCab.clone().cross(face).normalize()
    this.cabeca.position.copy(cab)
    this.face = face; this.cimaCab = cimaCab
    this.cabeca.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(latCab, cimaCab, face))
  }

  pontoJunta(nome) {
    if (this.J3[nome]) return this.J3[nome].clone()
    if (nome === 'cabeca') return this.cabeca.position.clone()
    if (nome === 'pelvis') return this.tronco.position.clone().add(this.eixo.clone().multiplyScalar(8))
    if (nome === 'ombro') return this.J3.ombroN.clone().add(this.J3.ombroF).multiplyScalar(0.5)
    return V()
  }
}

// ------------------------------------------------------------------ objetos de cena
function caixa(w, h, d, cor, r = 1.5, rough = 0.7) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), material(cor, rough))
  m.castShadow = true; m.receiveShadow = true
  return m
}
function cilindro(r, l, cor, rough = 0.6) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 24), material(cor, rough)); m.castShadow = true; m.receiveShadow = true
  return m
}
function entre(m, a, b) {
  const d = b.clone().sub(a); m.position.copy(a).add(b).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize())
}

function montarProps(grupo, props, pers, pose) {
  while (grupo.children.length) grupo.remove(grupo.children[0])
  const add = (m) => grupo.add(m)
  const frontal = pose.vista === 'frente'
  for (const pr of props) {
    const k = pr[0]
    if (k === 'tapete') {
      const w = pr[2] - pr[1]; const m = caixa(w, 1.4, 64, 0x8fbcbc, 0.7, 0.95); m.position.set(pr[1] + w / 2, 0.7, 0); add(m)
    } else if (k === 'parede') {
      const ladoP = pr.length > 2 ? pr[2] : 1
      const m = caixa(8, 170, frontal ? 80 : 130, 0xe4eaea, 1, 0.95); m.position.set(pr[1] + 4 * ladoP, 85, frontal ? -14 : -20); add(m)
    } else if (k === 'cadeira') {
      const x = pr[1], f = pr.length > 2 ? pr[2] : 1
      const madeira = 0xc9a27c
      const assento = caixa(40, 4, 42, madeira, 1.5, 0.6); assento.position.set(x, 38, frontal ? -6 : 0); add(assento)
      for (const [dx, dz] of [[-17, -17], [17, -17], [-17, 17], [17, 17]]) { const p = cilindro(1.3, 37, 0x2a3236, 0.4); p.position.set(x + dx, 18.5, dz + (frontal ? -6 : 0)); add(p) }
      if (frontal) {
        const enc = caixa(40, 30, 3.5, madeira, 1.5, 0.6); enc.position.set(x, 66, -26); add(enc)
        for (const dx of [-17, 17]) { const p = cilindro(1.2, 30, 0x2a3236, 0.4); p.position.set(x + dx, 50, -26); add(p) }
      } else {
        const enc = caixa(4, 30, 42, madeira, 1.5, 0.6); enc.position.set(x - 18 * f, 66, 0); enc.rotation.z = 0.08 * f; add(enc)
        for (const dz of [-17, 17]) { const p = cilindro(1.2, 30, 0x2a3236, 0.4); p.position.set(x - 18 * f, 50, dz); add(p) }
      }
    } else if (k === 'degrau') {
      const m = caixa(pr[2], pr[3], 56, 0xd3dada, 2, 0.8); m.position.set(pr[1] + pr[2] / 2, pr[3] / 2, 0); add(m)
      const faixa = caixa(3.2, 0.7, 54, COR.amarelo, 0.3); faixa.position.set(pr[1] + 2.2, pr[3] + 0.2, 0); add(faixa)
    } else if (k === 'cama') {
      const [x0, x1, h] = [pr[1], pr[2], pr[3]]
      const esp = Math.max(8, h * 0.22)
      const colchao = caixa(x1 - x0, esp, 74, 0xdde9e9, 3.5, 0.95); colchao.position.set((x0 + x1) / 2, h - esp / 2, -4); add(colchao)
      const estrado = caixa(x1 - x0 + 2, 4, 76, 0x8a6a4e, 1.2, 0.55); estrado.position.set((x0 + x1) / 2, h - esp - 2, -4); add(estrado)
      for (const xx of [x0 + 4, x1 - 4]) for (const zz of [-36, 28]) { const p = cilindro(1.8, h - esp - 4, 0x8a6a4e, 0.5); p.position.set(xx, (h - esp - 4) / 2, zz); add(p) }
    } else if (k === 'bola' || k === 'bola_j') {
      let c, r
      if (k === 'bola') { c = V(pr[1], pr[2], 0); r = pr[3] } else { const b = pers.pontoJunta(pr[1]); c = V(b.x + pr[2], b.y + pr[3], 0); r = pr[4] }
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), material(COR.amarelo, 0.35)); m.position.copy(c); m.castShadow = true; add(m)
    } else if (k === 'toalha_rolo') {
      const m = cilindro(5, 44, 0xf2e3b3, 0.95); m.rotation.x = Math.PI / 2; m.position.set(pr[1], pr[2], 0); add(m)
    } else if (k === 'faixa') {
      const a = pers.pontoJunta(pr[1]), b = pers.pontoJunta(pr[2])
      const m = cilindro(0.9, a.distanceTo(b), COR.amarelo, 0.7); entre(m, a, b); add(m)
    } else if (k === 'bastao') {
      const c = pers.pontoJunta('maoN').add(pers.pontoJunta('maoF')).multiplyScalar(0.5)
      const m = cilindro(1.2, 120, 0x9a6b3f, 0.45); m.rotation.x = Math.PI / 2; m.position.copy(c); add(m)
    } else if (k === 'bastao_costas') {
      const fr = pers.frente, ei = pers.eixo
      const pel = pers.pontoJunta('pelvis'), cab = pers.pontoJunta('cabeca')
      const a = pel.clone().add(ei.clone().multiplyScalar(-14)).add(fr.clone().multiplyScalar(-11.5))
      const b = cab.clone().add(ei.clone().multiplyScalar(14)).add(fr.clone().multiplyScalar(-10.5))
      const m = cilindro(1.2, a.distanceTo(b), 0x9a6b3f, 0.45); entre(m, a, b); add(m)
    } else if (k === 'banco') {
      const w = pr[2] - pr[1]
      const m = caixa(w + 8, 4, 40, 0xc9a27c, 1.5, 0.6); m.position.set((pr[1] + pr[2]) / 2, pr[3] - 2, -6); add(m)
      for (const xx of [pr[1], pr[2]]) for (const zz of [-22, 10]) { const p = cilindro(1.3, pr[3] - 4, 0x2a3236, 0.4); p.position.set(xx, (pr[3] - 4) / 2, zz); add(p) }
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
export function criar(canvas, W, H) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(W, H, false)
  renderer.setPixelRatio(1)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const cena = new THREE.Scene()
  cena.background = new THREE.Color(COR.fundo)
  cena.fog = new THREE.Fog(COR.fundo, 500, 1100)
  const pm = new THREE.PMREMGenerator(renderer)
  cena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
  cena.environmentIntensity = 0.55
  cena.add(new THREE.HemisphereLight(0xffffff, 0xcfd9d9, 0.9))
  const sol = new THREE.DirectionalLight(0xffffff, 2.4)
  sol.position.set(-110, 260, 220); sol.castShadow = true
  sol.shadow.mapSize.set(2048, 2048); sol.shadow.radius = 6; sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.6
  Object.assign(sol.shadow.camera, { left: -220, right: 220, top: 220, bottom: -220, near: 10, far: 900 })
  cena.add(sol); cena.add(sol.target)
  const recorte = new THREE.DirectionalLight(0xdff3f3, 1.3); recorte.position.set(160, 140, -220); cena.add(recorte)
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), material(COR.piso, 0.95))
  piso.rotation.x = -Math.PI / 2; piso.receiveShadow = true; cena.add(piso)
  const camera = new THREE.PerspectiveCamera(26, W / H, 1, 3000)
  const pers = new Personagem(cena)
  const gProps = new THREE.Group(); cena.add(gProps)
  const gAneis = new THREE.Group(); cena.add(gAneis)
  let enq = null
  const gRastro = new THREE.Group(); cena.add(gRastro)
  const matsRastro = Array.from({ length: 10 }, (_, i) => new THREE.MeshBasicMaterial({ color: COR.amarelo, transparent: true, opacity: 0.3 + 0.07 * i }))
  const geoRastro = new THREE.SphereGeometry(1, 12, 8)
  let rastro = []

  function enquadrar(ex) {
    // caixa das duas poses e dos objetos
    const pts = []
    for (const pose of [ex.ini, ex.fim]) {
      pers.aplicar(pose)
      for (const v of Object.values(pers.J3)) pts.push(v)
      pts.push(pers.cabeca.position.clone().add(V(0, 11, 0)))
      pts.push(pers.tronco.position.clone())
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
    if (melhor) for (let i = 0; i <= nR; i++) {
      const t = i / nR; pers.aplicar(interpolar(ex.ini, ex.fim, t)); rastro.push({ t, p: pers.pontoJunta(melhor) })
    }
    const b = new THREE.Box3().setFromPoints(pts)
    b.min.y = Math.min(b.min.y, 0)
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
      sol.target.position.copy(alvoF); sol.position.copy(alvoF).add(V(-110, 260, 220))
      return
    }
    if (camera.fov !== 26) { camera.fov = 26; camera.updateProjectionMatrix() }
    const fov = camera.fov * Math.PI / 180
    const altura = Math.max(s.y * 1.32 + 30, (s.x * 1.25 + 40) / camera.aspect, 120)
    const d = altura / 2 / Math.tan(fov / 2)
    const alvo = V(c.x, c.y * 0.92 + 4, 0)
    let az = ex.ini.vista === 'frente' || ex.ini.rosto == null ? 0.36 : 0.26
    // parede à direita do corpo: olha pelo outro lado para não esconder o paciente
    if ([...ex.props, ...ex.props_fim].some((p) => p[0] === 'parede' && p[1] > c.x)) az = -az
    camera.position.set(c.x + d * Math.sin(az), alvo.y + d * 0.19, d * Math.cos(az))
    camera.lookAt(alvo)
    sol.target.position.copy(alvo); sol.position.copy(alvo).add(V(-110, 260, 220))
    enq = { alvo }
  }

  function desenhar(ex, pose, faseAnel = 0, propsFim = false) {
    pers.aplicar(pose)
    montarProps(gProps, [...ex.props, ...(propsFim ? ex.props_fim.filter((p) => p[0] !== 'aperto') : [])], pers, pose)
    aneis(gAneis, propsFim ? ex.props_fim : [], pers, faseAnel)
    while (gRastro.children.length) gRastro.remove(gRastro.children[0])
    const tAtual = rastro.length ? Math.max(0, Math.min(1, pose === ex.ini ? 0 : pose === ex.fim ? 1 : (pose._t ?? 0))) : 0
    for (const r of rastro) {
      if (r.t > tAtual + 1e-6 || r.t === 0) continue
      const idade = Math.min(1, (tAtual - r.t) / 0.7)
      const m = new THREE.Mesh(geoRastro, matsRastro[Math.round((1 - idade) * 9)]); m.position.copy(r.p); m.scale.setScalar(0.9 + 0.5 * (1 - idade)); gRastro.add(m)
    }
    renderer.render(cena, camera)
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
  return { enquadrar, desenhar, interpolar, marcos, canvas }
}
