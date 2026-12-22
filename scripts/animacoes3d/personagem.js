// Personagem humano: malha anatômica (recursos CC0 do MakeHuman) com esqueleto próprio, guiada pelas
// juntas 2D do catálogo. A pele é calculada aqui (pesos + "delta mush") para dobrar joelho, quadril e ombro sem amassar.
import * as THREE from 'three'
import cab from './modelo/personagem.json'
import bin from './modelo/personagem.bin'
import texPele from './modelo/pele.jpg'
import texCabelo from './modelo/cabelo.png'
import texOlhos from './modelo/olhos.png'
import texSobr from './modelo/sobrancelha.png'
import texDentes from './modelo/dentes.png'
import texLogo from './modelo/logo.png'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const GR = Math.PI / 180
const TIPOS = { f4: Float32Array, u4: Uint32Array, u1: Uint8Array }
const B = Object.fromEntries(cab.ossos.map((n, i) => [n, i]))
const RJ = (n) => V(cab.juntas[n][0], cab.juntas[n][1], cab.juntas[n][2]) // origem do osso na pose de repouso
const SOLA = 8.3 // altura do tornozelo até o chão, com tênis

// matriz com colunas x,y,z a partir de duas direções (y manda, x ajusta)
const quadroYX = (y, x) => { const Y = y.clone().normalize(); const X = x.clone().addScaledVector(Y, -x.dot(Y)).normalize(); return new THREE.Matrix4().makeBasis(X, Y, X.clone().cross(Y)) }
const quat = (m) => new THREE.Quaternion().setFromRotationMatrix(m)
const eixoAng = (e, a) => new THREE.Quaternion().setFromAxisAngle(e.clone().normalize(), a)

function lerParte(nome) {
  const d = {}; const base = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength)
  for (const [k, [o, n, t]] of Object.entries(cab.partes[nome])) d[k] = new TIPOS[t](base, o, n)
  return d
}

// Versão "Pablo" (opcional, window.PABLO): mesma malha e mesmo esqueleto, só o rosto e o cabelo mudam. O movimento não é tocado.
const PABLO = Boolean(globalThis.PABLO)
const g2 = (x, y, r) => Math.exp(-(x * x + y * y) / (r * r))
function moldar(nome, P) {
  const cabeca = ['corpo', 'cabelo', 'olhos', 'sobrancelha', 'dentes', 'lingua'].includes(nome); if (!cabeca) return
  for (let i = 0; i < P.length; i += 3) {
    let x = P[i], y = P[i + 1], z = P[i + 2]; if (y < 66 || Math.abs(x) > 14) continue
    const s = Math.sign(x) || 1, a = Math.abs(x)
    if (nome === 'corpo' && z > 8) { // sorriso, maçãs do rosto, queixo um pouco mais largo
      const canto = g2(a - 2.7, y - 75.3, 1.5); y += canto * 0.6; x += s * canto * 0.35; z -= canto * 0.25
      const maca = g2(a - 4.4, y - 78.3, 2.2); y += maca * 0.35; z += maca * 0.45
      x += s * g2(a - 4, y - 71.5, 3) * 0.35; z -= g2(a, y - 75.2, 1.9) * 0.4
    }
    if (nome !== 'cabelo') { // olhos maiores
      const ex = a - 3.05, ey = y - 82.2, w = nome === 'olhos' ? 1 : nome === 'sobrancelha' ? 0 : z > 9 ? g2(ex, ey, 2.7) : 0
      x += s * ex * 0.2 * w; y += ey * 0.3 * w; if (nome === 'olhos') z += (z - 13) * 0.12
    }
    if (nome === 'sobrancelha') { y = 84.15 + (y - 83) * 1.75 + (a < 3 ? (a - 3) * -0.12 : 0) - Math.max(0, a - 4.4) * 0.25; z += 0.18 }
    if (nome === 'cabelo') { // testa à mostra e topete para cima
      const frente = sm(3, 11, z), alto = sm(84, 93, y)
      y += frente * (1 - alto) * sm(80, 85, y) * 2.3 * (1 - sm(6, 8.5, a)) + alto * (0.6 + 1.5 * frente) + alto * 0.55 * Math.sin(x * 1.9 + z * 0.8)
      z += alto * frente * 0.8; x += alto * 0.5 * Math.sin(z * 1.3 + y)
      if (a > 6) x -= s * 0.35
    }
    const k = 1 + 0.1 * sm(69, 76, y); x *= k; z = 3 + (z - 3) * k; y = 70 + (y - 70) * k // cabeça um pouco maior
    P[i] = x; P[i + 1] = y; P[i + 2] = z
  }
}

class Pele {
  constructor(nome, mat, { it = 0, lam = 0.5 } = {}) {
    const d = this.d = lerParte(nome), rep0 = PABLO ? d.P.slice() : d.P; if (PABLO && !this.constructor.cuidador) moldar(nome, d.P)
    this.n = d.P.length / 3; this.it = it; this.lam = lam
    this.p = new Float32Array(d.P.length); this.tmp = new Float32Array(d.P.length); this.s = new Float32Array(d.P.length)
    this.grau = new Float32Array(this.n); for (const v of d.A) this.grau[v]++
    this.nrm = new Float32Array(d.P.length)
    this.viz = new Uint32Array(this.n); for (let i = 0; i < d.A.length; i += 2) { this.viz[d.A[i]] = d.A[i + 1]; this.viz[d.A[i + 1]] = d.A[i] }
    this.TV = new Uint32Array(d.T.length); for (let i = 0; i < d.T.length; i++) this.TV[i] = d.RV[d.T[i]]
    if (it) { // guarda o detalhe da forma em relação à versão alisada
      this.s.set(d.P); this.alisar(); this.normais(this.s); this.delta = new Float32Array(d.P.length)
      const f = [0, 0, 0, 0, 0, 0, 0, 0, 0]
      for (let i = 0; i < this.n; i++) { this.quadro(i, f); const a = d.P[3 * i] - this.s[3 * i], b = d.P[3 * i + 1] - this.s[3 * i + 1], c = d.P[3 * i + 2] - this.s[3 * i + 2]; for (let k = 0; k < 3; k++) this.delta[3 * i + k] = a * f[3 * k] + b * f[3 * k + 1] + c * f[3 * k + 2] }
    }
    const nr = d.RV.length, g = this.geo = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nr * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nr * 3), 3))
    g.setAttribute('uv', new THREE.BufferAttribute(d.UV, 2))
    const rep = new Float32Array(nr * 3), ex = new Float32Array(nr * 4)
    for (let i = 0; i < nr; i++) { for (let k = 0; k < 3; k++) rep[3 * i + k] = rep0[3 * d.RV[i] + k]; for (let k = 0; k < 4; k++) ex[4 * i + k] = d.X[4 * d.RV[i] + k] }
    g.setAttribute('aRep', new THREE.BufferAttribute(rep, 3)); g.setAttribute('aRoupa', new THREE.BufferAttribute(ex, 4))
    g.setIndex(new THREE.BufferAttribute(d.T, 1))
    this.malha = new THREE.Mesh(g, mat); this.malha.frustumCulled = false; this.malha.castShadow = true; this.malha.receiveShadow = true
  }
  alisar() {
    const { s, tmp, d, grau, lam } = this, A = d.A
    for (let r = 0; r < this.it; r++) {
      tmp.fill(0)
      for (let i = 0; i < A.length; i += 2) { const a = 3 * A[i], b = 3 * A[i + 1]; tmp[a] += s[b]; tmp[a + 1] += s[b + 1]; tmp[a + 2] += s[b + 2]; tmp[b] += s[a]; tmp[b + 1] += s[a + 1]; tmp[b + 2] += s[a + 2] }
      for (let i = 0; i < this.n; i++) { const g = grau[i] || 1; for (let k = 0; k < 3; k++) s[3 * i + k] += (tmp[3 * i + k] / g - s[3 * i + k]) * lam }
    }
  }
  normais(p) {
    const n = this.nrm, T = this.TV; n.fill(0)
    for (let i = 0; i < T.length; i += 3) {
      const a = 3 * T[i], b = 3 * T[i + 1], c = 3 * T[i + 2]
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
      for (const j of [a, b, c]) { n[j] += x; n[j + 1] += y; n[j + 2] += z }
    }
    for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l }
  }
  quadro(i, f) { // base local: normal + aresta
    const s = this.s, n = this.nrm, j = 3 * this.viz[i], a = 3 * i
    const nx = n[a], ny = n[a + 1], nz = n[a + 2]; let x = s[j] - s[a], y = s[j + 1] - s[a + 1], z = s[j + 2] - s[a + 2]
    const d = x * nx + y * ny + z * nz; x -= d * nx; y -= d * ny; z -= d * nz; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l
    f[0] = x; f[1] = y; f[2] = z; f[3] = nx; f[4] = ny; f[5] = nz; f[6] = ny * z - nz * y; f[7] = nz * x - nx * z; f[8] = nx * y - ny * x
  }
  // ar: 0 = soltou o ar, 1 = barriga cheia (negativo = barriga encolhida)
  posar(M, ar = 0) {
    const { P, I, W, X } = this.d, p = this.p, Q = ar && this.respira !== false ? this.R0 ||= new Float32Array(P.length) : P
    if (Q !== P) {
      Q.set(P)
      for (let i = 0; i < this.n; i++) {
        const y = P[3 * i + 1], z = P[3 * i + 2]; if (y < 2 || y > 58 || X[4 * i + 1] > 0.5 || X[4 * i + 2] > 0.3) continue
        const x = P[3 * i], fr = sm(-1, 11, z), b = Math.exp(-(((y - 25) / 9.5) ** 2)) * Math.exp(-((x / 13) ** 2)), t = Math.exp(-(((y - 40) / 9) ** 2))
        Q[3 * i + 2] += ar * fr * (4.6 * b + 0.7 * t); Q[3 * i] += ar * Math.sign(x) * sm(5, 14, Math.abs(x)) * (0.7 * b + 0.8 * t)
      }
    }
    for (let i = 0; i < this.n; i++) {
      const x = Q[3 * i], y = Q[3 * i + 1], z = Q[3 * i + 2]; let a = 0, b = 0, c = 0
      for (let k = 0; k < 4; k++) { const w = W[4 * i + k]; if (!w) continue; const o = 16 * I[4 * i + k]; a += w * (M[o] * x + M[o + 4] * y + M[o + 8] * z + M[o + 12]); b += w * (M[o + 1] * x + M[o + 5] * y + M[o + 9] * z + M[o + 13]); c += w * (M[o + 2] * x + M[o + 6] * y + M[o + 10] * z + M[o + 14]) }
      p[3 * i] = a; p[3 * i + 1] = b; p[3 * i + 2] = c
    }
    if (this.it) {
      this.s.set(p); this.alisar(); this.normais(this.s); const f = [0, 0, 0, 0, 0, 0, 0, 0, 0], D = this.delta, s = this.s
      for (let i = 0; i < this.n; i++) { this.quadro(i, f); const a = D[3 * i], b = D[3 * i + 1], c = D[3 * i + 2]; for (let k = 0; k < 3; k++) p[3 * i + k] = s[3 * i + k] + a * f[k] + b * f[3 + k] + c * f[6 + k] }
    }
  }
  enviar() {
    this.normais(this.p); const a = this.geo.attributes.position.array, b = this.geo.attributes.normal.array, R = this.d.RV
    for (let i = 0; i < R.length; i++) for (let k = 0; k < 3; k++) { a[3 * i + k] = this.p[3 * R[i] + k]; b[3 * i + k] = this.nrm[3 * R[i] + k] }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.normal.needsUpdate = true
  }
}

// ------------------------------------------------------------------ materiais
const textura = (src, cor = true) => { const t = new THREE.TextureLoader().load(src); if (cor) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
const RUIDO = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float r3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return r3(p)*.55+r3(p*2.1+3.)*.3+r3(p*4.3+7.)*.15;}
vec3 relevo(vec3 n,float h){vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec3 r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(det)*n-g);}
`
function comRoupa(mat, { cor = '', relevo = '', uniforms = {} }) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRep;attribute vec4 aRoupa;varying vec3 vRep;varying vec4 vRoupa;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRep=aRep;vRoupa=aRoupa;')
    const un = Object.keys(uniforms).map((k) => `uniform sampler2D ${k};`).join('')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRep;varying vec4 vRoupa;${un}`)
      .replace('void main() {', `${RUIDO}\nvoid main() {\nfloat u=vRoupa.x,arm=vRoupa.y,perna=vRoupa.z,gola=vRoupa.w;`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${cor}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${relevo}`)
  }
  mat.customProgramCacheKey = () => cor + relevo
  return mat
}
// limites da roupa no corpo de repouso
const MANGA = '0.56', GOLA = '0.0', BARRA = '10.0', PERNA = '0.66'

function materiais(cuidador) {
  const pele = comRoupa(new THREE.MeshPhysicalMaterial({ map: textura(texPele), roughness: 0.52, envMapIntensity: 0.75, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffb59a) }), {
    cor: `bool sobCamisa=(arm<.5||u<${MANGA}-.09)&&vRep.y>${BARRA}+2.&&gola<${GOLA}-1.6;
      bool sobShort=arm<.5&&perna<${PERNA}-.05&&vRep.y<18.;
      bool sobMeia=vRep.y<-72.5&&arm<.5;
      if(sobCamisa||sobShort||sobMeia)discard;
      if(gola>9.4){float fundo=smoothstep(9.5,11.2,gola);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.012,.012),fundo);}
      float cinza=dot(diffuseColor.rgb,vec3(.3,.59,.11));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(cinza),.10)*vec3(1.05,.97,.92);
      if(vRep.y>76.&&vRep.z>9.)diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.02,.94,.93),.5);${PABLO && !cuidador ? `
      diffuseColor.rgb*=vec3(.96,.80,.68);
      if(arm<.5&&vRep.y>66.&&vRep.y<84.&&vRep.z>1.){float ax=abs(vRep.x),y=vRep.y,n=fbm(vRep*vec3(7.,3.,7.));
        float topo=mix(75.2,81.,smoothstep(3.9,7.8,ax));topo=mix(topo,86.,smoothstep(7.3,7.9,ax)*step(5.,vRep.z));
        float b=(1.-smoothstep(topo-1.6,topo+.6,y))*smoothstep(69.6,71.2,y+(vRep.z-9.)*.22)*smoothstep(4.6,6.4,vRep.z-max(0.,y-79.)*.15);
        float big=(1.-smoothstep(2.9,3.9,ax))*smoothstep(75.9,76.3,y)*(1.-smoothstep(77.0,77.7,y))*(1.-.45*(1.-smoothstep(.15,.5,ax)));
        float boca=1.-smoothstep(.8,1.15,(ax*ax)/6.6+(y-75.35)*(y-75.35)/.9);
        float m=max(b,big)*(1.-boca)*step(12.5,vRep.z+ax*2.2);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.030,.014,.008),clamp(m*(.60+.34*n),0.,.86));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.19,.15),boca*step(14.,vRep.z)*.55);}` : ''}`,
    relevo: 'normal=relevo(normal,fbm(vRep*3.2)*.02);roughnessFactor=mix(.46,.6,fbm(vRep*1.7));'
  })
  const malha = '0.'
  const camisa = comRoupa(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.78, sheen: 0.18, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x3fa8a0), side: THREE.DoubleSide, envMapIntensity: 0.7 }), {
    uniforms: { tLogo: { value: textura(texLogo) } },
    cor: `if((arm>=.5&&u>${MANGA})||gola>${GOLA}||(arm<.5&&vRep.y<${BARRA}))discard;
      ${cuidador ? 'vec3 base=vec3(.60,.64,.64),escuro=vec3(.30,.36,.37),am=vec3(.006,.150,.148);' : 'vec3 base=vec3(.006,.150,.148),escuro=vec3(.004,.055,.058),am=vec3(.905,.560,.055);'}
      vec3 c=base;
      float fm=smoothstep(.485,.49,u)*step(.5,arm);c=mix(c,escuro,fm);
      c=mix(c,am,smoothstep(.462,.466,u)*(1.-smoothstep(.484,.488,u))*step(.5,arm));
      c=mix(c,escuro,smoothstep(${GOLA}-1.7,${GOLA}-1.6,gola));
      if(vRep.z>0.&&arm<.5){vec2 q=(vRep.xy-vec2(9.2,46.5))/vec2(11.5,11.5*.31)+.5;
        if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){float a=texture2D(tLogo,q).a;c=mix(c,${cuidador ? 'c' : 'vec3(.93)'},a);}}
      diffuseColor.rgb=c*(gl_FrontFacing?1.:.45);`,
    relevo: `float dob=fbm(vec3(vRep.x*.10,vRep.y*.26,vRep.z*.10)+2.)*1.0+fbm(vRep*vec3(.32,.5,.32))*.35;normal=relevo(normal,(dob*.55+${malha})*(gl_FrontFacing?1.:-1.));`
  })
  const short = comRoupa(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.82, sheen: 0.12, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x50666d), side: THREE.DoubleSide, envMapIntensity: 0.7 }), {
    cor: `if(perna>${PERNA}||vRep.y>17.)discard;
      vec3 c=vec3(.020,.032,.040);
      float l=abs(vRep.z-.5);
      if(abs(vRep.x)>14.5){c=mix(c,vec3(.905,.560,.055),1.-smoothstep(.55,.62,l));c=mix(c,vec3(.006,.150,.148),smoothstep(.62,.7,l)*(1.-smoothstep(2.6,2.7,l)));}
      c*=1.-.35*smoothstep(${PERNA}-.05,${PERNA}-.046,perna)*(1.-smoothstep(${PERNA}-.044,${PERNA}-.04,perna));
      diffuseColor.rgb=c*(gl_FrontFacing?1.:.4);`,
    relevo: `float dob=fbm(vec3(vRep.x*.16,vRep.y*.13,vRep.z*.16))+fbm(vRep*vec3(.4,.25,.4))*.3;normal=relevo(normal,(dob*.7+${malha})*(gl_FrontFacing?1.:-1.));`
  })
  const tenis = comRoupa(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide, envMapIntensity: 0.8 }), {
    cor: `float y=vRep.y+82.;float xx=abs(vRep.x);
      vec3 c=vec3(.80,.83,.83);
      float solado=1.-smoothstep(1.9,2.0,y+.045*(vRep.z-6.));
      float calc=1.-smoothstep(-3.2,-3.0,vRep.z);
      c=mix(c,vec3(.006,.150,.148),calc*(1.-solado));
      c=mix(c,vec3(.93),solado);
      c=mix(c,vec3(.905,.560,.055),1.-smoothstep(.55,.65,y));
      c=mix(c,vec3(.86),smoothstep(9.6,9.8,y));
      diffuseColor.rgb=c;`,
    relevo: 'float y2=vRep.y+82.;normal=relevo(normal,y2>9.7?.05*sin(atan(vRep.z-1.,abs(vRep.x)-19.)*46.):(y2>2.2?.02*sin(vRep.x*9.)*sin(vRep.z*9.):0.));'
  })
  const cabelo = new THREE.MeshPhysicalMaterial({ map: textura(texCabelo), color: PABLO && !cuidador ? 0xb58a6c : 0x8a7466, roughness: 0.82, specularIntensity: 0.35, side: THREE.DoubleSide, alphaTest: 0.35, envMapIntensity: 0.4 })
  const olhos = new THREE.MeshPhysicalMaterial({ map: textura(texOlhos), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, alphaTest: 0.05 })
  const sobr = new THREE.MeshStandardMaterial({ map: textura(texSobr), color: 0x6a5648, roughness: 0.8, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 })
  if (PABLO && !cuidador) sobr.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb=vec3(.030,.014,.008);diffuseColor.a=min(1.,diffuseColor.a*1.35);') }
  const dentes = new THREE.MeshPhysicalMaterial({ map: textura(texDentes), color: 0xe8e2da, roughness: 0.25, clearcoat: 0.6, envMapIntensity: 0.35 }), lingua = new THREE.MeshPhysicalMaterial({ color: 0xb4534f, roughness: 0.4, clearcoat: 0.3, envMapIntensity: 0.3 })
  return { pele, camisa, short, tenis, cabelo, olhos, sobr, dentes, lingua }
}

// ------------------------------------------------------------------ esqueleto
const COMP = (a, b) => RJ(a).distanceTo(RJ(b))
const L = { br: COMP('upperarm01.L', 'lowerarm01.L'), an: COMP('lowerarm01.L', 'wrist.L'), cx: COMP('upperleg01.L', 'lowerleg01.L'), pr: COMP('lowerleg01.L', 'foot.L') }
const OMB = RJ('upperarm01.L'), QUA = RJ('upperleg01.L')
const COLUNA = ['pelvis', 'spine04', 'spine03', 'spine02', 'spine01']
const PIVO = { pelvis: 'spine05', spine04: 'spine04', spine03: 'spine03', spine02: 'spine02', spine01: 'spine01', neck01: 'neck01', neck02: 'neck02', neck03: 'neck03', head: 'head' }
const PESCOCO = ['neck01', 'neck02', 'neck03', 'head']

function ik3(r, alvo, l1, l2, polo) {
  const d = alvo.clone().sub(r); let dist = d.length() || 1e-3; const dir = d.multiplyScalar(1 / dist)
  let k = 1
  if (dist > (l1 + l2) * 0.9995) { k = Math.min(1.05, dist / ((l1 + l2) * 0.9995)); dist = Math.min(dist, (l1 + l2) * 0.9995 * k) }
  l1 *= k; l2 *= k; dist = Math.max(dist, Math.abs(l1 - l2) + 0.5)
  const p = polo.clone().addScaledVector(dir, -polo.dot(dir)).normalize()
  const a = Math.acos(clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1))
  const m = r.clone().addScaledVector(dir, Math.cos(a) * l1).addScaledVector(p, Math.sin(a) * l1)
  return [m, r.clone().addScaledVector(dir, dist)]
}

export class Personagem {
  constructor(cena, cuidador = false) {
    this.g = new THREE.Group(); cena.add(this.g); const M = this.M = materiais(cuidador)
    this.partes = {
      corpo: new Pele('corpo', M.pele, { it: 6 }), camisa: new Pele('camisa', M.camisa, { it: 14 }), short: new Pele('short', M.short, { it: 5 }),
      tenis: new Pele('tenis', M.tenis), cabelo: new Pele('cabelo', M.cabelo), olhos: new Pele('olhos', M.olhos), sobr: new Pele('sobrancelha', M.sobr), dentes: new Pele('dentes', M.dentes), lingua: new Pele('lingua', M.lingua)
    }
    for (const p of Object.values(this.partes)) this.g.add(p.malha)
    for (const [k, m] of [['corpo', M.pele], ['camisa', M.camisa], ['short', M.short]]) { // sombra respeita o corte da roupa
      const c = k === 'corpo' ? '' : k === 'camisa' ? `if((arm>=.5&&u>${MANGA})||gola>${GOLA}||(arm<.5&&vRep.y<${BARRA}))discard;` : `if(perna>${PERNA}||vRep.y>17.)discard;`
      if (!c) continue
      const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })
      dm.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRep;attribute vec4 aRoupa;varying vec3 vRep;varying vec4 vRoupa;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRep=aRep;vRoupa=aRoupa;')
        s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vRep;varying vec4 vRoupa;\nvoid main() {\nfloat u=vRoupa.x,arm=vRoupa.y,perna=vRoupa.z,gola=vRoupa.w;${c}`)
      }
      dm.customProgramCacheKey = () => 'sombra' + k; this.partes[k].malha.customDepthMaterial = dm
    }
    this.partes.dentes.malha.castShadow = this.partes.lingua.malha.castShadow = false
    this.sobr = this.partes.sobr.malha; this.sobr.castShadow = false; this.partes.olhos.malha.castShadow = false
    this.partes.cabelo.malha.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: M.cabelo.map, alphaTest: 0.35, side: THREE.DoubleSide })
    this.MM = new Float32Array(16 * cab.ossos.length)
    this.ctx = { piso: 0, apoio: 0, dy: 0, chao: false, paredeX: null, pega: false, bola: 0, lift: 0 }
  }

  // guarda a transformação repouso -> pose de um osso: rotação R (mundo) em torno do pivô, com esticada opcional no eixo do osso
  poe(nome, R, pivo, pos, eixoRep, k = 1) {
    if (this.grava) this.grava[nome] = { R: R.clone(), pivo: pivo.clone(), pos: pos.clone(), eixoRep: eixoRep && eixoRep.clone(), k }
    const m = new THREE.Matrix4().makeTranslation(pos.x, pos.y, pos.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(R))
    if (Math.abs(k - 1) > 1e-4 && eixoRep) { const e = eixoRep, q = k - 1; m.multiply(new THREE.Matrix4().set(1 + q * e.x * e.x, q * e.x * e.y, q * e.x * e.z, 0, q * e.y * e.x, 1 + q * e.y * e.y, q * e.y * e.z, 0, q * e.z * e.x, q * e.z * e.y, 1 + q * e.z * e.z, 0, 0, 0, 0, 1)) }
    m.multiply(new THREE.Matrix4().makeTranslation(-pivo.x, -pivo.y, -pivo.z))
    this.MM.set(m.elements, 16 * B[nome])
  }

  aplicar(pose, enviar = true) {
    const P = pose.j, C = this.ctx, frontal = pose.vista === 'frente', deLado = !frontal && pose.rosto == null
    const lift = C.lift0 != null ? C.lift0 + (C.lift1 - C.lift0) * (pose._t ?? (pose === C.fim ? 1 : 0)) : 0
    const p3 = (k) => V(P[k][0], P[k][1] + lift, 0)
    const pel = p3('pelvis'), omb = p3('ombro'), eixo = omb.clone().sub(pel).normalize()
    let lat, frente
    if (frontal) { lat = V(P.ombroN[0] - P.ombroF[0], P.ombroN[1] - P.ombroF[1], 0).normalize(); frente = V(0, 0, 1) }
    else if (deLado) { lat = V(-eixo.y, eixo.x, 0); if (lat.y < 0) lat.negate(); frente = V(0, 0, 1) }
    else {
      lat = V(0, 0, 1); frente = V(-eixo.y, eixo.x, 0); const r = (C.rosto0 ?? pose.rosto) * GR
      if (C.sinalFrente) frente.multiplyScalar(C.sinalFrente); else if (frente.dot(V(Math.cos(r), Math.sin(r), 0)) < 0) frente.negate()
    }
    // levantar em bloco: o corpo rola de lado para sentado sem trocar de lado no meio
    const tb = C.bloco ? (pose._t ?? (pose === C.fim ? 1 : 0)) : 0, vira = C.bloco ? sm(0.1, 0.95, tb) : 0
    if (C.bloco) { const fb = V(-eixo.y, eixo.x, 0); frente = V(0, 0, 1).multiplyScalar(Math.cos(vira * Math.PI / 2)).addScaledVector(fb, Math.sin(vira * Math.PI / 2)).normalize() }
    this.vira = vira
    const base = eixo.clone().cross(frente).normalize(), sN = C.bloco ? -1 : Math.sign(base.dot(lat)) || 1
    lat = base.clone().multiplyScalar(sN)
    this.lat = lat; this.frente = frente; this.eixo = eixo
    const LAD = { N: sN > 0 ? 'L' : 'R', F: sN > 0 ? 'R' : 'L' }
    const espelho = (v, S) => V(S === 'L' ? v.x : -v.x, v.y, v.z)

    // ---- coluna: distribui flexão/extensão e inclinação lateral para não dobrar tudo no quadril
    const cabJ = p3('cabeca'), dirCab = cabJ.clone().sub(omb).normalize()
    const angSag = (v) => Math.atan2(v.dot(frente), v.dot(eixo)) / GR // 0 = na linha do tronco, + = para a frente
    let bSag = 0, bLat = 0
    if (!frontal) {
      let fl = 0, ex = 0
      for (const s of ['N', 'F']) { const f = angSag(p3('joelho' + s).sub(p3('quadril' + s)).normalize()); const flex = f >= 0 ? 180 - f : -(180 + f); fl += Math.max(0, flex - 100) / 2; ex += Math.max(0, -flex - 6) / 2 }
      const cabA = angSag(dirCab)
      bSag = 0.45 * fl - 0.95 * ex + (cabA > 6 ? (cabA - 6) * 0.5 : cabA < -8 && !C.chao ? (cabA + 8) * 0.45 : 0)
      bSag = clamp(bSag, -58, 48)
    } else {
      const T = Math.atan2(eixo.y, eixo.x) / GR; bLat = clamp(T - 90, -40, 40) * 0.9 // inclinação do tronco com a pelve nivelada
    }
    const Xt = pose.x || {}; bSag += Xt.bacia || 0; this.X = Xt
    const Qb = quat(new THREE.Matrix4().makeBasis(base, eixo, frente))
    const curva = (f) => { const v = base.clone().multiplyScalar(bSag * f * GR).add(frente.clone().multiplyScalar(bLat * f * GR)); const a = v.length(); return a < 1e-5 ? new THREE.Quaternion() : eixoAng(v, a) }
    const fr = [-0.55, -0.3, 0.02, 0.32, 0.45], R = {}, X = {}
    COLUNA.forEach((n, i) => { R[n] = curva(fr[i]).multiply(Qb) })
    const quadMeio = V(0, QUA.y, QUA.z), ombMeio = V(0, OMB.y, OMB.z)
    X.pelvis = V()
    for (let i = 1; i < COLUNA.length; i++) { const a = RJ(PIVO[COLUNA[i - 1]]), b = RJ(PIVO[COLUNA[i]]); X[COLUNA[i]] = X[COLUNA[i - 1]].clone().add(b.sub(a).applyQuaternion(R[COLUNA[i - 1]])) }
    // alinha a corda quadril-ombro com a do catálogo
    const noOsso = (n, v) => v.clone().sub(RJ(PIVO[n])).applyQuaternion(R[n]).add(X[n])
    const h0 = noOsso('pelvis', quadMeio), s0 = noOsso('spine01', ombMeio), corr = new THREE.Quaternion().setFromUnitVectors(s0.clone().sub(h0).normalize(), eixo)
    for (const n of COLUNA) { R[n].premultiply(corr); X[n].sub(h0).applyQuaternion(corr) }
    // giro do tronco (ombros viram, quadril parado) e quadril que acompanha as pernas caindo para o lado
    if (Xt.giroT || Xt.cai) COLUNA.forEach((n, i) => R[n].premultiply(eixoAng(eixo, ((Xt.giroT || 0) * [0, 0.2, 0.45, 0.75, 1][i] + (Xt.cai || 0) * [0.45, 0.3, 0.15, 0.05, 0][i]) * GR)))
    const comp = omb.distanceTo(pel), cresce = frontal ? 1 : comp / 50, enc = frontal ? Math.max(0, comp - 50) : 0
    const k = 1.03 * cresce
    for (const n of COLUNA) { X[n].multiplyScalar(k).add(pel); this.poe(n, R[n], RJ(PIVO[n]), X[n], V(0, 1, 0), k) }

    // ---- pescoço e cabeça
    let face; const cima = dirCab.clone()
    if (frontal || deLado || C.bloco) { face = frente.clone(); if (frontal && pose.giro) face.applyAxisAngle(cima, -pose.giro * 1.05); if (Xt.giroT) face.applyAxisAngle(cima, Xt.giroT * 1.15 * GR) }
    else { // face a partir da direção do rosto do catálogo, perpendicular ao pescoço
      const r = pose.rosto * GR; face = V(Math.cos(r), Math.sin(r), 0)
      const pf = V(-cima.y, cima.x, 0); if (pf.dot(frente) < 0) pf.negate()
      let d = face.clone().addScaledVector(cima, -face.dot(cima)); if (d.length() < 0.2 || d.dot(pf) < 0) d = pf
      face = d
    }
    face.addScaledVector(cima, -face.dot(cima)).normalize()
    const Rcab = quat(new THREE.Matrix4().makeBasis(cima.clone().cross(face).normalize(), cima, face))
    // olhar um pouco menos "colado" na linha do pescoço
    PESCOCO.forEach((n, i) => { R[n] = R.spine01.clone().slerp(Rcab, [0.3, 0.6, 0.85, 1][i]) })
    X.neck01 = noOsso('spine01', RJ('neck01')).sub(X.spine01).multiplyScalar(k).add(X.spine01)
    for (let i = 1; i < 4; i++) X[PESCOCO[i]] = X[PESCOCO[i - 1]].clone().add(RJ(PIVO[PESCOCO[i]]).sub(RJ(PIVO[PESCOCO[i - 1]])).applyQuaternion(R[PESCOCO[i - 1]]))
    if (C.chao) { // nuca não atravessa o tapete
      const c = noOsso('head', V(0, 86, 2)), raio = 9.6 + (C.travesseiro || 0); const falta = C.apoio + raio - c.y
      if (falta > 0) PESCOCO.forEach((n, i) => { X[n].y += falta * [0.1, 0.4, 0.75, 1][i] })
    }
    PESCOCO.forEach((n) => this.poe(n, R[n], RJ(PIVO[n]), X[n]))
    { const j = RJ('jaw'), lx = V(1, 0, 0).applyQuaternion(R.head), a = Xt.boca || 0 // mandíbula: gira e desliza um pouco para a frente
      this.poe('jaw', eixoAng(lx, a * GR).multiply(R.head), j, noOsso('head', j.clone().add(V(0, -a * 0.012, a * 0.02)))) }
    this.face = V(0, 0, 1).applyQuaternion(R.head); this.cimaCab = V(0, 1, 0).applyQuaternion(R.head)
    const cabC = noOsso('head', V(0, 84.5, 4.5)); this.cabeca = { position: cabC }; this.tronco = { position: pel.clone().addScaledVector(eixo, -8) }

    // ---- membros
    const J3 = { lift }; const noTronco = (n, v) => v.clone().sub(RJ(PIVO[n])).applyQuaternion(R[n]).multiplyScalar(n === 'pelvis' ? 1 : 1).add(X[n])
    this.ombroF = noTronco('spine01', espelho(OMB, LAD.F)).addScaledVector(eixo, 2)
    const PROF = [['quadril', 'joelho', 'torn', 42, 40], ['ombro', 'cotovelo', 'mao', 27, 25]]
    for (const s of ['N', 'F']) {
      const S = LAD[s], sg = s === 'N' ? 1 : -1
      const q = J3['quadril' + s] = noTronco('pelvis', espelho(QUA, S)); let o = J3['ombro' + s] = noTronco('spine01', espelho(OMB, S))
      const ref = { ombro: frontal ? p3('ombro' + s) : omb, quadril: frontal ? p3('quadril' + s) : pel }
      const larg = { ombro: [frontal ? 6.2 : OMB.x + 0.4], quadril: [frontal ? 1.9 : QUA.x + 0.6] }
      for (const [r, m, f, l1, l2] of PROF) {
        const lado = lat.clone().multiplyScalar(sg)
        const pos = {}
        for (const j of [m, f]) {
          const v = p3(j + s); let w = larg[r][0]
          if (frontal && r === 'ombro') w *= sm(2, 13, v.clone().sub(omb).dot(lado)) // braço afastado acompanha o ombro mais largo
          pos[j] = v.addScaledVector(lado, w)
        }
        if (frontal || deLado || C.bloco) { // profundidade perdida no desenho 2D
          const a = P[r + s] || P[r], d1 = Math.hypot(P[m + s][0] - a[0], P[m + s][1] - a[1]), d2 = Math.hypot(P[f + s][0] - P[m + s][0], P[f + s][1] - P[m + s][1])
          const z1 = Math.sqrt(Math.max(0, l1 * l1 - d1 * d1)) * (1 - vira), z2 = Math.sqrt(Math.max(0, l2 * l2 - d2 * d2)) * (1 - vira)
          pos[m].z += z1 > 3 ? z1 : 0; pos[f].z += (z1 > 3 ? z1 : 0) + (z2 > 3 ? z2 : 0)
        }
        J3[m + s] = pos[m]; J3[f + s] = pos[f]
      }
      const pp = Xt['perna' + s]; if (pp) { J3['joelho' + s] = V(...pp.joelho); J3['torn' + s] = V(...pp.torn) }
      const mm = Xt['mao' + s]
      if (mm) { // mão presa a um ponto do corpo (coordenadas do corpo em repouso), a uma junta de outra pessoa ou ao espaço
        const sx = S === 'L' ? 1 : -1, no = (v) => V(v[0] * sg * (lat.x || lat.z ? 1 : 1), v[1], v[2]), it = { curva: mm.curva ?? 18 }
        if (mm.osso) {
          const n = mm.osso, dir = (v) => V(v[0] * sx, v[1], v[2]).applyQuaternion(R[n]).normalize(), pt = V(mm.p[0] * sx, mm.p[1], mm.p[2]); pt.z += (Xt.ar || 0) * 4.4 * Math.exp(-(((mm.p[1] - 25) / 9.5) ** 2))
          it.alvo = noOsso(n, pt); it.palma = dir(mm.palma); it.dedos = dir(mm.dedos); it.polo = dir(mm.polo || [1, -0.4, -0.3])
        } else {
          const ab = (v) => V(...v), base0 = mm.de ? this.outro.noInstante(pose._t ?? (pose === C.fim ? 1 : 0), mm.de).sub(this.g.position) : mm.p ? V() : J3['mao' + s].clone()
          it.alvo = base0.add(ab(mm.p || [0, 0, 0])); it.palma = ab(mm.palma).normalize(); it.dedos = ab(mm.dedos).normalize(); it.polo = mm.polo ? ab(mm.polo).normalize() : null; void no
        }
        J3['mao' + s] = it.alvo; this['fixa' + s] = it
        if (it.polo) J3['cotovelo' + s] = J3['ombro' + s].clone().lerp(it.alvo, 0.5).addScaledVector(it.polo, 20)
      } else this['fixa' + s] = null
      // ombro (clavícula) acompanha o braço levantado e o encolher de ombros
      const dBr = J3['cotovelo' + s].clone().sub(o).normalize(), sobe = sm(-0.1, 0.95, dBr.dot(eixo))
      const cl = RJ('clavicle.L'), pc = noTronco('spine01', espelho(cl, S)), ex = frente.clone().multiplyScalar(S === 'L' ? 1 : -1)
      const Rcl = eixoAng(ex, sobe * 20 * GR + enc * 3.4 * GR).multiply(R.spine01)
      o = J3['ombro' + s] = pc.clone().add(espelho(OMB, S).sub(espelho(cl, S)).applyQuaternion(Rcl))
      this.poe('clavicle.' + S, Rcl, espelho(cl, S), pc)
      this.braco(s, S, sg, J3, R, Rcl, { frontal, deLado, omb, cabJ, cabC, lado: lat.clone().multiplyScalar(sg) })
      this.perna(s, S, sg, J3, R, { frontal, deLado, P })
      void q
    }
    delete J3.lift; this.J3 = J3
    if (this.grava) return
    if (this.tab) this.suavizar(pose._t ?? (pose === C.fim ? 1 : 0))
    for (const p of Object.values(this.partes)) if (enviar || p === this.partes.corpo || p === this.partes.short || p === this.partes.camisa) p.posar(this.MM, pose.x?.ar || 0)
    this.partes.dentes.malha.visible = this.partes.lingua.malha.visible = (this.X.boca || 0) > 0.5
    if (enviar) for (const p of Object.values(this.partes)) p.enviar()
  }

  braco(s, S, sg, J3, R, Rcl, o) {
    const C = this.ctx, { frente, eixo } = this, r = J3['ombro' + s], alvo = J3['mao' + s].clone(), meio = J3['cotovelo' + s].clone()
    const ante = alvo.clone().sub(meio).normalize()
    // mão perto da cabeça acompanha a cabeça humana (mais alta que a do boneco antigo)
    const dc = alvo.distanceTo(o.cabJ.clone().setZ(alvo.z)); const wc = C.especial || this['fixa' + s] ? 0 : 1 - sm(12, 20, dc)
    if (wc > 0) { const desl = o.cabC.clone().sub(o.cabJ).multiplyScalar(wc); alvo.add(desl); meio.addScaledVector(desl, 0.5) }
    if (wc > 0 && !o.frontal && !o.deLado) alvo.addScaledVector(o.lado, -6 * wc)
    if (C.borboleta) { alvo.set(o.lado.x * 9, C.apoio + 14, 25); meio.copy(r).lerp(alvo, 0.5).add(V(o.lado.x * 14, -2, -4)) }
    // contato com o chão ou a parede
    let palma = null, dedos = null, wp = 0, curvaDedos = null
    const E = C.especial, cc = o.cabC, up = this.cimaCab, fc = this.face
    const naCabeca = (a, b, c) => cc.clone().addScaledVector(up, a).addScaledVector(o.lado, b).addScaledVector(fc, c)
    if ((E === 'trapezio-superior' || E === 'levantador-escapula') && s === 'N') { // palma sobre o topo, dedos na têmpora oposta
      alvo.copy(naCabeca(12.6, 3.5, -2.5)); wp = 1; curvaDedos = 24
      dedos = o.lado.clone().multiplyScalar(-1).addScaledVector(up, -0.42).normalize(); palma = up.clone().multiplyScalar(-1).addScaledVector(o.lado, -0.2).normalize(); meio.copy(naCabeca(14, 30, -3))
    } else if (E === 'isometria-cervical' && s === 'N') {
      alvo.copy(naCabeca(-3.5, 1, 13.2)); wp = 1; curvaDedos = 10; dedos = up.clone().addScaledVector(o.lado, -0.35).normalize(); palma = fc.clone().multiplyScalar(-1); meio.copy(alvo).add(V(0, -24, 0)).addScaledVector(o.lado, 8)
    } else if (E === 'extensao-toracica-cadeira' || E === 'bom-dia') { // mãos na nuca, cotovelos abertos
      alvo.copy(naCabeca(-4.5, 9.5, -7.5)); wp = 1; curvaDedos = 16; dedos = o.lado.clone().multiplyScalar(-1).addScaledVector(up, 0.25).addScaledVector(fc, -0.3).normalize(); palma = fc.clone(); meio.copy(naCabeca(-3, 34, 4))
    } else if (E === 'triceps-dorsal') {
      const lf = s === 'F' ? o.lado : o.lado.clone().multiplyScalar(-1) // lado do braço que alonga
      const cotF = J3.quadrilN && this.ombroF ? this.ombroF : cc
      if (s === 'F') { alvo.copy(cc).addScaledVector(up, -5).addScaledVector(fc, -14).addScaledVector(o.lado, 3); wp = 1; curvaDedos = 12; dedos = up.clone().multiplyScalar(-1).addScaledVector(o.lado, -0.35).normalize(); palma = fc.clone(); meio.copy(r).addScaledVector(eixo, 40).addScaledVector(fc, -4) } else {
        alvo.copy(cotF).addScaledVector(eixo, 25).addScaledVector(fc, -9).addScaledVector(lf, -5.5); wp = 1; curvaDedos = 26; dedos = lf.clone().addScaledVector(eixo, -0.1).normalize(); palma = fc.clone().addScaledVector(eixo, -0.5).normalize(); meio.copy(r).addScaledVector(eixo, 22).addScaledVector(o.lado, 12).addScaledVector(fc, -6) }
    } else if (C.encosto) { // segura o encosto da cadeira
      const alv = V(C.encosto.x - 7, C.encosto.y + 4.6, alvo.z * 0.8); alvo.copy(alv); wp = 1; curvaDedos = 40; dedos = V(1, -0.12, 0).normalize(); palma = V(-0.12, -1, 0).normalize()
    }
    const FX = this['fixa' + s]
    if (FX) { alvo.copy(FX.alvo); meio.copy(J3['cotovelo' + s]); wp = 1; palma = FX.palma; dedos = FX.dedos; curvaDedos = FX.curva }
    else if (C.chao && !C.borboleta) {
      const h = alvo.y - C.apoioMao
      if (h < C.maoAte && ante.y < 0.45) {
        const plano = 1 - sm(C.maoAte * 0.6, C.maoAte, h), deitado = 1 - sm(0.3, 0.62, Math.abs(ante.y))
        if (this.maoNoChao) { wp = plano; palma = V(0, -1, 0); dedos = eixo.clone().setY(0); if (deitado > 0.5) dedos = ante.clone().setY(0)
          if (dedos.length() < 0.2) dedos = V(1, 0, 0); dedos.normalize(); alvo.y += (C.apoioMao + (deitado > 0.5 ? 3 : 4.6) - alvo.y) * plano; if (deitado > 0.5) meio.y = Math.max(meio.y, C.apoioMao + 4.6) }
      }
      alvo.y = Math.max(alvo.y, C.apoioMao + 2.6)
    }
    if (C.paredeX != null && !o.frontal && !FX) {
      const dir = Math.sign(C.paredeX - r.x) || 1, dist = (C.paredeX - alvo.x) * dir
      if (dist < 22 && ante.x * dir > 0.3) { const w = 1 - sm(16, 22, dist); wp = w; palma = V(dir, 0, 0); dedos = V(0, 1, 0); alvo.x += (C.paredeX - dir * 2.9 - alvo.x) * w }
    }
    const polo = meio.clone().sub(r), ch = alvo.clone().sub(r).normalize(); polo.addScaledVector(ch, -polo.dot(ch))
    if (!FX) polo.addScaledVector(frente, -1.6).addScaledVector(o.lado, 0.8)
    const [c, m] = ik3(r, alvo, L.br, L.an, polo)
    if (C.chao) c.y = Math.max(c.y, C.apoioMao + 4.4 + (this['fixa' + s] ? 0.4 : 0))
    J3['cotovelo' + s] = c; J3['mao' + s] = m
    const esp = (v) => V(S === 'L' ? v.x : -v.x, v.y, v.z), a0 = esp(OMB), c0 = esp(RJ('lowerarm01.L')), m0 = esp(RJ('wrist.L'))
    const d1r = c0.clone().sub(a0).normalize(), d2r = m0.clone().sub(c0).normalize(), hr = d1r.clone().cross(d2r).normalize()
    const d1 = c.clone().sub(r).normalize(), d2 = m.clone().sub(c).normalize()
    // rolagem: segue a dobra do cotovelo; com o braço reto, transporta a rolagem natural do ombro
    const Rs = new THREE.Quaternion().setFromUnitVectors(d1r.clone().applyQuaternion(Rcl), d1).multiply(Rcl)
    const hx = d1.clone().cross(d2), h = hx.clone().multiplyScalar(1.6).addScaledVector(hr.clone().applyQuaternion(Rs), 0.22); h.addScaledVector(d1, -h.dot(d1)).normalize()
    const f0 = quat(quadroYX(d1r, hr)).invert(), R1 = quat(quadroYX(d1, h)).multiply(f0), g0 = quat(quadroYX(d2r, hr)).invert(), R2 = quat(quadroYX(d2, h)).multiply(g0)
    const k1 = r.distanceTo(c) / L.br, k2 = c.distanceTo(m) / L.an
    this.poe('shoulder01.' + S, Rcl.clone().slerp(Rs, 0.45), a0, r)
    this.poe('upperarm01.' + S, Rs.clone().slerp(R1, 0.4), a0, r, d1r, k1)
    this.poe('upperarm02.' + S, Rs.clone().slerp(R1, 0.9), a0, r, d1r, k1)
    // mão
    let Rm = R2.clone(); const mc = esp(RJ('metacarpal2.L').lerp(RJ('finger3-1.L'), 1)), fr = mc.clone().sub(m0).normalize()
    const lr = esp(RJ('finger2-1.L')).sub(esp(RJ('finger5-1.L'))).normalize(), pr = fr.clone().cross(lr).multiplyScalar(S === 'L' ? 1 : -1).normalize() // normal da palma
    if (wp > 0) { const alvoR = quat(quadroYX(dedos, palma)).multiply(quat(quadroYX(fr, pr)).invert()); Rm.slerp(alvoR, wp) }
    // punho: metade da torção vai para o antebraço
    const tor = Rm.clone().multiply(R2.clone().invert()), pj = V(tor.x, tor.y, tor.z).dot(d2), ta = 2 * Math.atan2(pj, tor.w), t2 = ((ta + Math.PI * 3) % (Math.PI * 2)) - Math.PI
    this.poe('lowerarm01.' + S, eixoAng(d2, t2 * 0.25).multiply(R2), c0, c, d2r, k2)
    this.poe('lowerarm02.' + S, eixoAng(d2, t2 * 0.7).multiply(R2), c0, c, d2r, k2)
    this.poe('wrist.' + S, Rm, m0, m)
    // dedos relaxados, fechados quando seguram algo, abertos quando apoiam
    const fecha = curvaDedos ?? (C.pega ? 62 : 13) * (1 - wp)
    for (let i = 1; i <= 5; i++) {
      let Rp = Rm, xp = m, jp = m0
      for (let k = 1; k <= 3; k++) {
        const n = `finger${i}-${k}`, j = esp(RJ(n + '.L')), x = j.clone().sub(jp).applyQuaternion(Rp).add(xp)
        const eixoD = fr.clone().cross(pr).normalize().applyQuaternion(Rm), a = (i === 1 ? 0.35 : 1 + 0.08 * (i - 2)) * fecha * (k === 1 ? 0.8 : 1)
        let Rd = eixoAng(eixoD, a * GR).multiply(Rp)
        if (k === 1 && i > 1) { const df = esp(RJ(`finger${i}-2.L`)).sub(j).normalize().applyQuaternion(Rm), nm = pr.clone().applyQuaternion(Rm), pl = df.clone().addScaledVector(nm, -df.dot(nm)).normalize(), al = fr.clone().applyQuaternion(Rm); Rd.multiply(new THREE.Quaternion()); const junta = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(pl, al), 0.72); Rd = eixoAng(eixoD, a * GR).multiply(junta).multiply(Rp) }
        if (k === 1 && i === 1) { const df = esp(RJ('finger1-2.L')).sub(j).normalize().applyQuaternion(Rm), al = fr.clone().applyQuaternion(Rm); Rd = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(df, al), 0.35).multiply(Rd) }
         this.poe(n + '.' + S, Rd, j, x); Rp = Rd; xp = x; jp = j
      }
    }
  }

  perna(s, S, sg, J3, R, o) {
    const C = this.ctx, { frente, lat } = this, P = o.P, r = J3['quadril' + s], alvo = J3['torn' + s].clone(), meio = J3['joelho' + s].clone()
    const px = P['pe' + s][0] - P['torn' + s][0], py = P['pe' + s][1] - P['torn' + s][1]
    alvo.y += C.dy; meio.y += C.dy * 0.5
    // se a perna do desenho está quase reta, mantém reta
    const jr = P['quadril' + s] || P.pelvis, reta = Math.hypot(P['torn' + s][0] - jr[0], P['torn' + s][1] - jr[1])
    if (!o.frontal && !o.deLado && (!C.emPe || C.reto) && reta > 81.2) alvo.copy(r).addScaledVector(J3['torn' + s].clone().sub(r).normalize(), (L.cx + L.pr) * 0.998)
    if (C.bola) for (const v of [alvo, meio]) v.addScaledVector(lat, sg * C.bola)
    // direção do pé
    let dp
    const pernaDir = meio.clone().sub(alvo).normalize()
    const fig4 = C.figura4 && s === 'N', atras = C.especial === 'prancha-lateral-joelhos'
    const dF = fig4 ? V(P.joelhoF[0] - (P.quadrilF || P.pelvis)[0], P.joelhoF[1] - (P.quadrilF || P.pelvis)[1], 0).normalize() : null
    if (fig4) dp = dF.clone()
    else if (atras) dp = V(-0.75, 0, -0.66).normalize()
    else if (C.borboleta) dp = V(-sg * 0.12, -0.05, 1).normalize()
    else if (C.bloco) { const a = V(px * 0.25, py * 0.25, 1).normalize(), b = V(px, py, 0).normalize(); dp = a.multiplyScalar(1 - this.vira).addScaledVector(b, this.vira * 1.02).normalize() }
    else if (o.frontal || o.deLado) dp = (o.frontal ? V(px * 0.028, 0, 1) : V(px * 0.25, py * 0.25, 1)).normalize()
    else dp = V(px, py, 0).normalize().addScaledVector(lat, sg * 0.1).normalize()
    let cima
    if (C.borboleta) cima = lat.clone().multiplyScalar(sg).add(V(0, 0.35, 0))
    else if (fig4) cima = lat.clone().multiplyScalar(sg)
    else if (o.frontal) cima = C.chao ? pernaDir.clone() : V(0, 1, 0)
    else if (o.deLado || (C.bloco && this.vira < 0.999)) cima = pernaDir.clone()
    else { const q = Math.sign(this.eixo.x * frente.y - this.eixo.y * frente.x) || 1; cima = V(q * dp.y, -q * dp.x, 0).normalize(); if (cima.dot(pernaDir) < -0.5) cima.negate() } // dorso do pé sempre do lado da frente da canela
    cima.addScaledVector(dp, -cima.dot(dp)).normalize()
    // sola no chão quando o pé está apoiado
    const chaoPe = C.pisoPe(alvo.x), plano = cima.y > 0.93 && Math.abs(dp.y) < 0.25, h = alvo.y - (chaoPe + SOLA)
    let dedo = 0
    if (C.borboleta) { const y = J3['joelho' + s].y; alvo.set(lat.x * sg * 8.6, C.apoio + 6.5, 27); meio.copy(r).lerp(alvo, 0.5).add(V(lat.x * sg * 20, clamp((y - 24) * 0.75, -2, 18), 0)) }
    else if (fig4) { // tornozelo apoiado na coxa oposta, joelho aberto para o lado
      const jf = V(P.joelhoF[0], P.joelhoF[1] + (J3.lift || 0), 0), nm = V(-dF.y, dF.x, 0); if (C.emPe ? nm.y < 0 : nm.dot(frente) < 0) nm.negate()
      alvo.copy(jf).addScaledVector(dF, -8).addScaledVector(nm, 10).addScaledVector(lat, -sg * 5)
      meio.copy(r).lerp(alvo, 0.5).addScaledVector(lat, sg * 30).addScaledVector(nm, 8)
    } else if (atras) { alvo.copy(meio).add(V(-14, 0, -38)); alvo.y = C.apoio + (s === (P.joelhoN[1] < P.joelhoF[1] ? 'N' : 'F') ? 5.5 : 14) }
    else if (plano && C.especial === 'agachamento-parede') alvo.y = chaoPe + SOLA
    else if (plano && h < 7.5) alvo.y += (chaoPe + SOLA - alvo.y) * (1 - sm(4.5, 7.5, h))
    else {
      const inc = Math.asin(clamp(-dp.y, -1, 1)) / GR // ponta para baixo
      if (inc > 8 && cima.dot(pernaDir) > 0) dedo = clamp(inc, 0, 52)
      const pts = [[-6, -SOLA], [dedo ? 13 : 19, -SOLA + (dedo ? 0 : 1.5)], [12, 1.5], [18, -4]]
      if (dedo) pts.pop()
      let mn = 1e9; for (const [f, c] of pts) mn = Math.min(mn, alvo.y + dp.y * f + cima.y * c)
      if (mn < chaoPe) alvo.y += chaoPe - mn
      else if (dedo && mn - chaoPe < 6) alvo.y -= (mn - chaoPe) * (1 - sm(2.5, 6, mn - chaoPe))
      if (dedo && mn - chaoPe > 6) dedo *= 1 - sm(6, 12, mn - chaoPe)
    }
    const polo = meio.clone().sub(r), ch = alvo.clone().sub(r).normalize(); polo.addScaledVector(ch, -polo.dot(ch))
    if (!C.borboleta && !fig4) { // joelho humano só dobra para a frente: a frente da coxa acompanha o quadril
      const fc = V(0, 0, 1).applyQuaternion(R.pelvis).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0).applyQuaternion(R.pelvis), ch))
      if (polo.dot(fc) < 0) polo.addScaledVector(fc, -polo.dot(fc)); polo.addScaledVector(fc, 4)
    }
    const cai = this.X.cai || 0
    if (cai) { const e = this.eixo; polo.copy(meio).sub(r).applyAxisAngle(e, cai * GR); polo.addScaledVector(ch, -polo.dot(ch)); cima.applyAxisAngle(dp, (Math.sign(dp.dot(e)) || 1) * cai * 0.75 * GR); alvo.y += Math.abs(Math.sin(cai * GR)) * 2; if (sg * cai < 0) alvo.y += Math.abs(Math.sin(cai * GR)) * 6 }
    if (C.chao && o.deLado) alvo.y = Math.max(alvo.y, C.apoio + 5.5)
    const [j, t] = ik3(r, alvo, L.cx, L.pr, polo)
    if (C.chao) j.y = Math.max(j.y, C.apoio + 5.6)
    if (C.bloco) { const pso = C.assento + 6 - this.vira * 90; j.y = Math.max(j.y, pso); t.y = Math.max(t.y, pso) }
    J3['joelho' + s] = j; J3['torn' + s] = t; J3['pe' + s] = t.clone().addScaledVector(dp, 12)
    const esp = (v) => V(S === 'L' ? v.x : -v.x, v.y, v.z), q0 = esp(QUA), j0 = esp(RJ('lowerleg01.L')), t0 = esp(RJ('foot.L'))
    const d1r = j0.clone().sub(q0).normalize(), d2r = t0.clone().sub(j0).normalize(), X1 = V(1, 0, 0)
    const d1 = j.clone().sub(r).normalize(), d2 = t.clone().sub(j).normalize()
    const Rs = new THREE.Quaternion().setFromUnitVectors(d1r.clone().applyQuaternion(R.pelvis), d1).multiply(R.pelvis)
    // quadril muito dobrado: a rolagem vem do plano do corpo, não do transporte
    const latC = V(1, 0, 0).applyQuaternion(R.pelvis), ref = latC.clone().addScaledVector(d1, -latC.dot(d1))
    const hx = d1.clone().cross(d2), h1 = hx.multiplyScalar(1.8).addScaledVector(ref.length() > 0.15 ? ref.normalize() : X1.clone().applyQuaternion(Rs), 0.45); h1.addScaledVector(d1, -h1.dot(d1)).normalize()
    const R1 = quat(quadroYX(d1, h1)).multiply(quat(quadroYX(d1r, X1)).invert()), R2 = quat(quadroYX(d2, h1)).multiply(quat(quadroYX(d2r, X1)).invert())
    const k1 = r.distanceTo(j) / L.cx, k2 = j.distanceTo(t) / L.pr
    this.poe('upperleg01.' + S, Rs.clone().slerp(R1, 0.5), q0, r, d1r, k1)
    this.poe('upperleg02.' + S, R1, q0, r, d1r, k1)
    this.poe('lowerleg01.' + S, R2, j0, j, d2r, k2); this.poe('lowerleg02.' + S, R2, j0, j, d2r, k2)
    const Rp = quat(new THREE.Matrix4().makeBasis(cima.clone().cross(dp).normalize(), cima, dp))
    this.poe('foot.' + S, Rp, t0, t)
    const dj = esp(RJ('toe3-1.L')), xd = dj.clone().sub(t0).applyQuaternion(Rp).add(t)
    this.poe('dedos.' + S, eixoAng(cima.clone().cross(dp), -dedo * GR).multiply(Rp), dj, xd)
  }

  // grava os ossos ao longo do movimento para suavizar trocas bruscas (mão que sai do chão, cotovelo que muda de lado)
  tabelar(ex, interpolar, N = 40) {
    const tab = []
    for (let i = 0; i <= N; i++) { this.grava = {}; this.aplicar(interpolar(ex.ini, ex.fim, i / N), false); tab.push({ o: this.grava, J3: this.J3, cab: this.cabeca.position.clone() }) }
    this.grava = null; this.tab = tab
  }
  noInstante(t, junta) {
    const T = this.tab, x = clamp(t, 0, 1) * (T.length - 1), i = Math.min(T.length - 2, Math.floor(x))
    return T[i].J3[junta].clone().lerp(T[i + 1].J3[junta], x - i).add(this.g.position)
  }
  suavizar(t) {
    if (t <= 0 || t >= 1) return
    const T = this.tab, N = T.length - 1, sg = clamp(Math.min(t, 1 - t) * 0.6, 0.014, 0.07), pes = []
    let soma = 0; for (let i = 0; i <= N; i++) { const w = Math.exp(-0.5 * ((i / N - t) / sg) ** 2); if (w > 1e-3) { pes.push([i, w]); soma += w } }
    // corrige o viés do centro para não atrasar perto das pontas
    const media = (f) => { const v = V(); for (const [i, w] of pes) v.addScaledVector(f(T[i]), w / soma); return v }
    for (const n of Object.keys(T[0].o)) {
      const ref = T[Math.round(t * N)].o[n], q = [0, 0, 0, 0]; let k = 0
      for (const [i, w] of pes) { const o = T[i].o[n], s = (o.R.dot(ref.R) < 0 ? -1 : 1) * w; q[0] += o.R.x * s; q[1] += o.R.y * s; q[2] += o.R.z * s; q[3] += o.R.w * s; k += o.k * w / soma }
      this.poe(n, new THREE.Quaternion(...q).normalize(), ref.pivo, media((x) => x.o[n].pos), ref.eixoRep, k)
    }
    for (const n of Object.keys(this.J3)) this.J3[n] = media((x) => x.J3[n])
  }

  // ponto mais baixo da pele (tronco, coxas, joelhos), para apoiar o corpo de verdade
  minimo(filtro) {
    let mn = 1e9
    for (const k of ['corpo', 'camisa', 'short']) { const p = this.partes[k], X = p.d.X, R = p.d.P; for (let i = 0; i < p.n; i++) if (filtro(X[4 * i], X[4 * i + 1], X[4 * i + 2], R[3 * i + 1], p.p[3 * i], X[4 * i + 3])) mn = Math.min(mn, p.p[3 * i + 1]) }
    return mn
  }

  // prepara o apoio do exercício: piso, altura do assento, corpo encostado no tapete
  calibrar(ex) {
    this.tab = null; this.X = {}; this.ctx.reto = ex.slug === 'panturrilha-passiva'
    const C = this.ctx, props = [...ex.props, ...ex.props_fim], tem = (k) => props.find((p) => p[0] === k)
    const a = ex.ini.j, b = ex.fim.j, assento = tem('cadeira') || tem('banco') || tem('cama')
    C.especial = ['trapezio-superior', 'levantador-escapula', 'isometria-cervical', 'extensao-toracica-cadeira', 'bom-dia', 'triceps-dorsal', 'prancha-lateral-joelhos', 'agachamento-parede'].includes(ex.slug) ? ex.slug : null
    C.figura4 = ['gluteo-figura-4', 'gluteo-cadeira'].includes(ex.slug)
    C.bloco = ex.slug === 'levantar-bloco'
    const maoBaixa = Math.min(a.maoN[1], a.maoF[1], b.maoN[1], b.maoF[1]) < 7
    const sentado = assento && a.pelvis[1] < 75
    Object.assign(C, { travesseiro: tem('travesseiro_cabeca') ? tem('travesseiro_cabeca')[1] : 0, lift0: 0, lift1: 0, fim: ex.fim, bola: 0, sinalFrente: 0, rosto0: null })
    C.chao = !assento && (Boolean(tem('tapete')) || a.pelvis[1] < 40 || (maoBaixa && a.pelvis[1] < 60)); C.emPe = !C.chao
    C.dy = C.chao ? 0 : -5.5; C.piso = C.chao ? 0 : 2 + C.dy - SOLA; if (tem('cama') && !C.chao) C.piso = -4
    C.borboleta = C.chao && ex.ini.vista === 'frente' && a.pelvis[1] < 14 && a.ombro[1] > 40
    C.apoio = C.piso + (tem('tapete') ? 1.4 : 0); C.apoioMao = C.apoio
    const dg = tem('degrau'), tp = tem('tapete'); C.pisoPe = (x) => dg && x > dg[1] - 7 && x < dg[1] + dg[2] + 7 ? C.piso + dg[3] : tp && x > tp[1] - 3 && x < tp[2] + 3 ? C.apoio : C.piso
    const pw = tem('parede'); C.paredeX = pw ? pw[1] : null
    C.pega = Boolean(tem('bastao') || tem('faixa')); if (tem('bola_j')) C.bola = 3
    this.maoNoChao = C.chao; C.maoAte = a.pelvis[1] < 25 ? 16 : 9
    // sentido da frente do corpo fixo no exercício inteiro (não vira no meio do movimento)
    if (ex.ini.vista !== 'frente' && ex.ini.rosto != null) {
      const s = (p) => { const e = V(p.j.ombro[0] - p.j.pelvis[0], p.j.ombro[1] - p.j.pelvis[1], 0).normalize(), r = p.rosto * GR; return -e.y * Math.cos(r) + e.x * Math.sin(r) }
      const x = s(ex.ini), y = p1(s(ex.fim)); C.sinalFrente = Math.abs(x) >= Math.abs(y) ? Math.sign(x) : Math.sign(y)
      function p1(v) { return v }
    }
    const lateral = ex.ini.vista !== 'frente' && ex.ini.rosto == null, corpo = (u, arm, perna, y) => arm < 0.5 && y > (lateral ? 4 : -45) && y < 72
    if (C.chao) {
      for (const [pose, k] of [[ex.ini, 'lift0'], [ex.fim, 'lift1']]) {
        C.lift0 = C.lift1 = 0; let v = 0
        for (let i = 0; i < 2; i++) { C.lift0 = C.lift1 = v; this.aplicar(pose, false); const g = this.minimo(corpo) - C.apoio; if (g < 5) v += 0 - g - 0.35 }
        C['_' + k] = v
      }
      C.lift0 = C._lift0; C.lift1 = C._lift1
    }
    C.assento = null
    C.encosto = ['agachamento-cadeira', 'extensao-quadril-em-pe'].includes(ex.slug) ? V(48, C.piso + 95, 0) : null
    if (C.bloco) { // deita e senta na mesma cama: o corpo sobe até o colchão
      C.assento = 42
      for (const [pose, k] of [[ex.ini, 'lift0'], [ex.fim, 'lift1']]) {
        let v = 0; for (let i = 0; i < 2; i++) { C.lift0 = C.lift1 = v; this.aplicar(pose, false); v += C.assento + 0 - 0.6 - this.minimo((u, arm, perna, y, x) => arm < 0.5 && y > 4 && y < 72 && x > -62) }
        C['_' + k] = v
      }
      C.lift0 = C._lift0; C.lift1 = C._lift1; return
    }
    if (sentado || tem('cama')) {
      const x0 = assento[0] === 'cadeira' ? assento[1] - 20 : assento[1], x1 = assento[0] === 'cadeira' ? assento[1] + 20 : assento[2]
      this.aplicar(ex.ini, false); C.assento = this.minimo((u, arm, perna, y, x) => arm < 0.5 && y > -26 && y < 72 && x > x0 && x < x1) + 0.9
      if (C.assento > 500) C.assento = null
    }
  }

  pontoJunta(nome) {
    if (this.J3[nome]) return this.J3[nome].clone()
    if (nome === 'cabeca') return this.cabeca.position.clone()
    if (nome === 'pelvis') return this.tronco.position.clone().add(this.eixo.clone().multiplyScalar(8))
    if (nome === 'ombro') return this.J3.ombroN.clone().add(this.J3.ombroF).multiplyScalar(0.5)
    return V()
  }
}
