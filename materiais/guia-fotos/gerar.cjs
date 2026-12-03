// Gera o guia "Como tirar suas fotos" (HTML -> PDF A4) com Playwright.
const fs = require('fs')
const path = require('path')
const { chromium } = require('playwright')

const D = __dirname
const b64 = (f) => 'data:image/png;base64,' + fs.readFileSync(path.join(D, f)).toString('base64')
const LOGO = b64('logo-completa.png')
const LOGO_B = b64('logo-completa-branca.png')
const QR = fs.readFileSync(path.join(D, 'qr.svg'), 'utf8').replace('<svg ', '<svg viewBox="0 0 196 196" class="qr" ')

const PELE = '#4E9CA1'
const ROUPA = '#0A4247'
const OURO = '#F4C542'
const FUNDO = '#ffffff'

// ---------- bonecos ----------
const linha = (pts, w, cor = PELE, contorno = true) => {
  const d = 'M' + pts.map((p) => p.join(' ')).join(' L')
  return (contorno ? `<path d="${d}" fill="none" stroke="${FUNDO}" stroke-width="${w + 5}" stroke-linecap="round" stroke-linejoin="round"/>` : '') +
    `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
}
const poli = (pts, cor = PELE) => `<path d="M${pts.map((p) => p.join(' ')).join(' L')} Z" fill="${cor}" stroke="${cor}" stroke-width="8" stroke-linejoin="round"/>`
const circ = (x, y, r, cor = PELE) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${cor}"/>`
const pontos = (lista) => lista.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.2" fill="${OURO}" stroke="#0A4247" stroke-width="1.6"/>`).join('')
const prumo = (x, y1, y2) => `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="${OURO}" stroke-width="2.4" stroke-dasharray="6 5"/>`

function frente({ costas = false, cor = PELE, roupa = ROUPA } = {}) {
  return [
    circ(100, 17, 8, roupa),
    circ(100, 38, 19, cor),
    linha([[100, 55], [100, 72]], 14, cor, false),
    poli([[70, 80], [130, 80], [124, 140], [120, 192], [80, 192], [76, 140]], cor),
    linha([[70, 86], [61, 140], [57, 194]], 13, cor),
    linha([[130, 86], [139, 140], [143, 194]], 13, cor),
    circ(57, 198, 7, cor), circ(143, 198, 7, cor),
    linha([[87, 194], [85, 278], [85, 356]], 18, cor),
    linha([[113, 194], [115, 278], [115, 356]], 18, cor),
    `<ellipse cx="${costas ? 85 : 81}" cy="364" rx="12" ry="6.5" fill="${cor}"/>`,
    `<ellipse cx="${costas ? 115 : 119}" cy="364" rx="12" ry="6.5" fill="${cor}"/>`,
    `<path d="M76 178 L124 178 L128 226 L104 226 L100 208 L96 226 L72 226 Z" fill="${roupa}" stroke="${roupa}" stroke-width="4" stroke-linejoin="round"/>`,
    costas ? `<line x1="100" y1="64" x2="100" y2="184" stroke="${OURO}" stroke-width="2.4" stroke-dasharray="6 5"/>` +
      `<path d="M80 100 Q86 112 92 104 M120 100 Q114 112 108 104" fill="none" stroke="#2F7A7F" stroke-width="2.4" stroke-linecap="round"/>` : ''
  ].join('')
}

function lado({ bracosCima = false, marcar = true } = {}) {
  const braco = bracosCima ? [[102, 86], [111, 32], [115, -20]] : [[100, 86], [100, 140], [103, 192]]
  const mao = bracosCima ? [115, -24] : [103, 196]
  return [
    marcar ? prumo(99, 6, 372) : '',
    linha([[95, 196], [95, 280], [93, 356]], 17, '#3B8388', false),
    `<path d="M88 362 L116 364" stroke="#3B8388" stroke-width="10" stroke-linecap="round"/>`,
    circ(82, 30, 8, ROUPA),
    circ(102, 38, 19),
    `<path d="M119 34 L126 42 L119 46 Z" fill="${PELE}" stroke="${PELE}" stroke-width="3" stroke-linejoin="round"/>`,
    linha([[98, 55], [98, 74]], 14, PELE, false),
    `<path d="M85 78 Q117 75 122 102 Q125 140 117 166 Q122 186 118 198 L84 198 Q77 170 82 140 Q79 100 85 78 Z" fill="${PELE}"/>`,
    `<path d="M81 182 L120 182 L122 228 L83 228 Z" fill="${ROUPA}" stroke="${ROUPA}" stroke-width="4" stroke-linejoin="round"/>`,
    linha([[101, 198], [103, 280], [99, 356]], 18),
    `<path d="M93 364 L124 366" stroke="${FUNDO}" stroke-width="15" stroke-linecap="round"/><path d="M93 364 L124 366" stroke="${PELE}" stroke-width="10" stroke-linecap="round"/>`,
    linha(braco, 13),
    circ(mao[0], mao[1], 7),
    marcar && !bracosCima ? pontos([[98, 40], [100, 86], [101, 200], [103, 280], [99, 356]]) : '',
    marcar && !bracosCima ? '' : '',
    `<circle cx="97" cy="40" r="3" fill="${bracosCima ? '#2F7A7F' : 'none'}"/>`
  ].join('')
}

function adams() {
  return [
    linha([[91, 200], [91, 280], [92, 356]], 18),
    linha([[109, 200], [109, 280], [108, 356]], 18),
    `<ellipse cx="91" cy="364" rx="11" ry="6.5" fill="${PELE}"/><ellipse cx="109" cy="364" rx="11" ry="6.5" fill="${PELE}"/>`,
    `<path d="M78 192 L122 192 L124 236 L103 236 L100 218 L97 236 L76 236 Z" fill="${ROUPA}" stroke="${ROUPA}" stroke-width="4" stroke-linejoin="round"/>`,
    `<path d="M62 170 Q100 136 138 170 Q134 196 122 200 L78 200 Q66 196 62 170 Z" fill="${PELE}"/>`,
    linha([[67, 174], [71, 232], [76, 286]], 13),
    linha([[133, 174], [129, 232], [124, 286]], 13),
    circ(76, 290, 7), circ(124, 290, 7),
    `<line x1="100" y1="150" x2="100" y2="196" stroke="${OURO}" stroke-width="2.4" stroke-dasharray="6 5"/>`,
    `<line x1="60" y1="160" x2="140" y2="160" stroke="${OURO}" stroke-width="2.4"/>`,
    `<path d="M60 154 L60 166 M140 154 L140 166" stroke="${OURO}" stroke-width="2.4" stroke-linecap="round"/>`
  ].join('')
}

function agacho() {
  return [
    circ(100, 97, 8, ROUPA),
    circ(100, 118, 19),
    linha([[100, 135], [100, 152]], 14, PELE, false),
    poli([[70, 160], [130, 160], [124, 205], [120, 250], [80, 250], [76, 205]]),
    linha([[86, 250], [70, 300], [81, 356]], 18),
    linha([[114, 250], [130, 300], [119, 356]], 18),
    `<ellipse cx="77" cy="364" rx="12" ry="6.5" fill="${PELE}"/><ellipse cx="123" cy="364" rx="12" ry="6.5" fill="${PELE}"/>`,
    `<path d="M76 238 L124 238 L132 282 L105 280 L100 262 L95 280 L68 282 Z" fill="${ROUPA}" stroke="${ROUPA}" stroke-width="4" stroke-linejoin="round"/>`,
    linha([[70, 166], [50, 206], [80, 232]], 13),
    linha([[130, 166], [150, 206], [120, 232]], 13),
    `<line x1="77" y1="366" x2="72" y2="290" stroke="${OURO}" stroke-width="2.4" stroke-dasharray="6 5"/>`,
    `<line x1="123" y1="366" x2="128" y2="290" stroke="${OURO}" stroke-width="2.4" stroke-dasharray="6 5"/>`,
    pontos([[70, 300], [130, 300]])
  ].join('')
}

const espelhar = (g) => `<g transform="translate(200 0) scale(-1 1)">${g}</g>`
const grade = `<defs><pattern id="gr" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0 L0 0 0 20" fill="none" stroke="#DCEBEC" stroke-width="1"/></pattern></defs>`
const svgBoneco = (g, vb = '0 -40 200 420') => `<svg viewBox="${vb}" class="boneco" xmlns="http://www.w3.org/2000/svg">${g}</svg>`

// ---------- ícones ----------
const IC = {
  camisa: '<path d="M8 4l-5 3 2 5 3-1v10h12V11l3 1 2-5-5-3c-1 2-2.5 3-4 3s-3-1-4-3z"/>',
  casa: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  celular: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
  pessoa: '<circle cx="12" cy="5" r="2.5"/><path d="M12 8v7m0 0l-3 6m3-6l3 6M7 11h10"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  parede: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v6M15 9v6M9 15v6"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  enviar: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
  cadeado: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  alerta: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
  foto: '<path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>'
}
const ic = (n, cls = '') => `<svg viewBox="0 0 24 24" class="ic ${cls}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[n]}</svg>`

// ---------- montagem do celular (diagrama) ----------
const pessoaPequena = `<g transform="translate(70 30) scale(0.5)">${lado({ marcar: false })}</g>`
const montagem = `<svg viewBox="0 0 640 270" class="montagem" xmlns="http://www.w3.org/2000/svg">
  <rect x="20" y="14" width="26" height="214" fill="#E3EEEF"/>
  <text x="33" y="120" font-size="12" font-weight="700" fill="#5B7B7D" transform="rotate(-90 33 120)" text-anchor="middle">PAREDE LISA</text>
  <line x1="20" y1="228" x2="620" y2="228" stroke="#9FB9BB" stroke-width="2"/>
  ${pessoaPequena}
  <line x1="485" y1="128" x2="110" y2="18" stroke="#0E5C62" stroke-width="1.6" stroke-dasharray="5 5" opacity=".55"/>
  <line x1="485" y1="128" x2="110" y2="226" stroke="#0E5C62" stroke-width="1.6" stroke-dasharray="5 5" opacity=".55"/>
  <line x1="122" y1="128" x2="474" y2="128" stroke="${OURO}" stroke-width="2.4" stroke-dasharray="7 6"/>
  <rect x="300" y="108" width="128" height="22" rx="11" fill="${OURO}"/>
  <text x="364" y="123" font-size="11.5" font-weight="800" fill="#0A4247" text-anchor="middle">ALTURA DO UMBIGO</text>
  <path d="M485 146 L462 228 M485 146 L508 228 M485 146 L485 228" stroke="#2c3e40" stroke-width="3.5" stroke-linecap="round"/>
  <rect x="476" y="104" width="20" height="40" rx="4" fill="#0A4247"/>
  <circle cx="486" cy="112" r="3.2" fill="${OURO}"/>
  <text x="530" y="112" font-size="12" font-weight="800" fill="#0A4247">CELULAR</text>
  <text x="530" y="127" font-size="11" font-weight="600" fill="#5B7B7D">em pé e reto</text>
  <g transform="translate(560 30)" stroke="${OURO}" stroke-width="3" stroke-linecap="round">
    <circle cx="0" cy="0" r="11" fill="${OURO}" stroke="none"/>
    <path d="M0 -20v-6M0 20v6M-20 0h-6M20 0h6M-14 -14l-4 -4M14 14l4 4M-14 14l-4 4M14 -14l4 -4"/>
  </g>
  <text x="560" y="74" font-size="11" font-weight="700" fill="#5B7B7D" text-anchor="middle">luz de frente</text>
  <line x1="110" y1="248" x2="485" y2="248" stroke="#0A4247" stroke-width="2"/>
  <path d="M118 242 L110 248 L118 254 M477 242 L485 248 L477 254" fill="none" stroke="#0A4247" stroke-width="2"/>
  <rect x="226" y="238" width="144" height="22" rx="11" fill="#0A4247"/>
  <text x="298" y="253" font-size="12" font-weight="800" fill="#fff" text-anchor="middle">2,5 A 3 METROS</text>
</svg>`

// ---------- erros ----------
const molduraErro = (g, clip = '') => `<svg viewBox="0 0 160 210" class="erro-svg" xmlns="http://www.w3.org/2000/svg">
  <defs><clipPath id="c${clip}"><rect x="22" y="8" width="116" height="194" rx="12"/></clipPath></defs>
  <rect x="22" y="8" width="116" height="194" rx="12" fill="#F3F8F8" stroke="#C9DADB" stroke-width="2"/>
  <g clip-path="url(#c${clip})">${g}</g></svg>`
const erros = [
  ['Pés ou cabeça cortados', 'O corpo todo precisa aparecer, com uma folga em cima e embaixo.',
    molduraErro(`<g transform="translate(30 30) scale(0.62)">${frente()}</g>`, 'a')],
  ['Celular torto ou inclinado', 'Foto de cima ou de baixo muda as proporções do corpo.',
    molduraErro(`<g transform="rotate(-9 80 105) translate(42 14) scale(0.4)">${frente()}</g>`, 'b')],
  ['Luz atrás de você', 'Janela ou luz nas costas deixa o corpo escuro, sem detalhes.',
    molduraErro(`<rect x="40" y="20" width="80" height="120" fill="#FFF3C4"/><rect x="40" y="20" width="80" height="120" fill="none" stroke="#F4D77A" stroke-width="3"/><g transform="translate(42 14) scale(0.4)">${frente({ cor: '#1d2b2c', roupa: '#0b1213' })}</g>`, 'c')],
  ['Roupa larga', 'Camiseta e bermuda larga escondem ombros, coluna e quadril.',
    molduraErro(`<g transform="translate(42 14) scale(0.4)">${frente()}<path d="M58 76 L142 76 L156 128 L138 134 L134 120 L136 238 L64 238 L66 120 L62 134 L44 128 Z" fill="#9AA9AA" stroke="#9AA9AA" stroke-width="6" stroke-linejoin="round"/></g>`, 'd')]
]

// ---------- poses ----------
const poses = [
  { n: 1, t: 'De frente', s: 'Olhando para o celular', g: frente(), dicas: ['Rosto, ombros e pés aparecendo', 'Braços soltos ao lado do corpo'] },
  { n: 2, t: 'De costas', s: 'Costas para o celular', g: frente({ costas: true }), dicas: ['Cabelo preso, nuca à mostra', 'Mesmo lugar da foto 1, só gire'] },
  { n: 3, t: 'Lado direito', s: 'Ombro direito virado para o celular', g: lado(), dicas: ['Orelha à mostra', 'Olhando reto para a frente'] },
  { n: 4, t: 'Lado esquerdo', s: 'Ombro esquerdo virado para o celular', g: espelhar(lado()), dicas: ['Orelha à mostra', 'Olhando reto para a frente'] }
]
const extras = [
  { n: 5, t: 'Inclinado para a frente', s: 'De costas para o celular', g: adams(), vb: '0 110 200 280',
    dicas: ['Pés juntos e joelhos esticados', 'Desça o tronco devagar, braços soltos, até onde for confortável'],
    ajuda: 'Mostra se um lado das costas fica mais alto que o outro.' },
  { n: 6, t: 'Braços para cima', s: 'Lado direito para o celular', g: lado({ bracosCima: true, marcar: false }),
    dicas: ['Braços esticados, o mais alto que conseguir', 'Sem forçar e sem arquear as costas de propósito'],
    ajuda: 'Mostra até onde os ombros sobem e como a coluna acompanha.' },
  { n: 7, t: 'Agachamento', s: 'De frente para o celular', g: agacho(), vb: '0 60 200 330',
    dicas: ['Mãos na cintura, desça como quem vai sentar', 'Pare 2 segundos embaixo para a foto'],
    ajuda: 'Mostra o caminho dos joelhos em relação aos pés.' }
]

const cartaoPose = (p, extra = false) => `
  <div class="pose ${extra ? 'extra' : ''}">
    <div class="pose-top"><span class="num">${p.n}</span><div><div class="pose-t">${p.t}</div><div class="pose-s">${p.s}</div></div></div>
    <div class="pose-fig">${svgBoneco(grade + `<rect x="0" y="-60" width="200" height="460" fill="url(#gr)"/>` + p.g, p.vb)}</div>
    ${p.ajuda ? `<div class="ajuda">${p.ajuda}</div>` : ''}
    <ul class="dicas">${p.dicas.map((d) => `<li>${ic('check')}<span>${d}</span></li>`).join('')}</ul>
  </div>`

const rodape = (n) => `<div class="rodape"><img src="${LOGO}" alt="Dr. Pablo Andrade"><span>Guia de fotos · Avaliação postural</span><span class="pg">${n}/5</span></div>`

const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
<style>
@page { size: A4; margin: 0 }
* { box-sizing: border-box; margin: 0; padding: 0 }
html, body { font-family: Montserrat, sans-serif; color: #1d2b2c; -webkit-print-color-adjust: exact; print-color-adjust: exact }
.page { width: 210mm; height: 297mm; position: relative; overflow: hidden; page-break-after: always; padding: 15mm 14mm 0; background: #fff }
.page:last-child { page-break-after: auto }
b, strong { font-weight: 800; color: #0A4247 }
.ic { width: 18px; height: 18px; flex-shrink: 0 }
.eyebrow { font-size: 10.5px; font-weight: 800; letter-spacing: .2em; text-transform: uppercase; color: #0E5C62 }
h2 { font-size: 27px; font-weight: 900; line-height: 1.05; color: #0A4247; margin-top: 5px }
h2 em { font-style: normal; background: linear-gradient(transparent 60%, #F4C542 60%); padding: 0 2px }
.lead { font-size: 13px; line-height: 1.5; color: #4a5f61; margin-top: 7px; max-width: 150mm }
.rodape { position: absolute; left: 14mm; right: 14mm; bottom: 9mm; display: flex; align-items: center; gap: 12px; border-top: 1px solid #E3EEEF; padding-top: 9px; font-size: 9.5px; font-weight: 600; color: #7a9092 }
.rodape img { height: 20px }
.rodape .pg { margin-left: auto; font-weight: 800; color: #0E5C62 }

/* capa */
.capa { padding: 0; background: radial-gradient(120% 70% at 85% 0%, #127078 0%, #0A4247 55%, #062628 100%); color: #fff }
.capa .topo { padding: 16mm 15mm 0 }
.capa .topo img { height: 46px }
.capa h1 { font-size: 50px; font-weight: 900; line-height: .98; letter-spacing: -.02em; margin-top: 15mm }
.capa h1 span { color: #F4C542 }
.capa .sub { font-size: 15px; line-height: 1.5; color: rgba(255,255,255,.8); margin-top: 12px; max-width: 120mm }
.capa .eyebrow { color: #7FE7DC; margin-top: 16mm }
.capa .trio { display: flex; gap: 10px; margin-top: 9mm }
.capa .trio > div { flex: 1; border: 1px solid rgba(255,255,255,.14); background: rgba(255,255,255,.06); border-radius: 18px; padding: 13px 14px }
.capa .trio .v { font-size: 30px; font-weight: 900; color: #F4C542; line-height: 1 }
.capa .trio .r { font-size: 11px; font-weight: 600; color: rgba(255,255,255,.7); margin-top: 6px; line-height: 1.3 }
.capa .bonecos { position: absolute; right: 8mm; bottom: 40mm; display: flex; align-items: flex-end; gap: 0; opacity: .95 }
.capa .bonecos svg { width: 30mm; height: auto }
.capa .precisa { position: absolute; left: 15mm; bottom: 40mm; width: 92mm }
.capa .precisa h3 { font-size: 11px; font-weight: 800; letter-spacing: .16em; text-transform: uppercase; color: #7FE7DC; margin-bottom: 9px }
.capa .precisa li { list-style: none; display: flex; align-items: center; gap: 10px; font-size: 13px; font-weight: 600; padding: 7px 0; border-bottom: 1px solid rgba(255,255,255,.1) }
.capa .precisa .ic { color: #F4C542 }
.capa .base { position: absolute; left: 0; right: 0; bottom: 0; background: #F4C542; color: #0A4247; padding: 8mm 15mm; display: flex; align-items: center; justify-content: space-between; font-size: 12px; font-weight: 700 }
.capa .base b { font-size: 15px; font-weight: 900; display: block }

/* blocos */
.blocos { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 8mm }
.bloco { border: 1px solid #E3EEEF; border-radius: 18px; padding: 14px 15px; background: #fff }
.bloco-h { display: flex; align-items: center; gap: 10px; margin-bottom: 8px }
.bloco-h .bol { width: 34px; height: 34px; border-radius: 11px; background: #0A4247; color: #F4C542; display: flex; align-items: center; justify-content: center }
.bloco-h .bol .ic { width: 19px; height: 19px }
.bloco-h h3 { font-size: 15px; font-weight: 900; color: #0A4247 }
.bloco-h p { font-size: 10.5px; font-weight: 600; color: #6c8486 }
.bloco ul { list-style: none }
.bloco li { display: flex; gap: 8px; font-size: 12px; line-height: 1.4; padding: 4.5px 0; border-top: 1px dashed #E3EEEF }
.bloco li:first-child { border-top: 0 }
.bloco li .ic { width: 15px; height: 15px; color: #0E5C62; margin-top: 1px }
.bloco.largo { grid-column: 1 / -1 }
.montagem { width: 100%; height: auto; margin: 4px 0 2px }
.cols2 { display: grid; grid-template-columns: 1fr 1fr; column-gap: 18px }

/* poses */
.regras { display: flex; gap: 8px; margin-top: 6mm; flex-wrap: wrap }
.regras span { display: inline-flex; align-items: center; gap: 6px; background: #EAF4F4; color: #0A4247; font-size: 11px; font-weight: 700; padding: 7px 11px; border-radius: 999px }
.regras .ic { width: 14px; height: 14px; color: #0E5C62 }
.poses { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 6mm }
.poses.tres { grid-template-columns: 1fr 1fr 1fr }
.pose { border: 1px solid #E3EEEF; border-radius: 18px; overflow: hidden; background: #fff; display: flex; flex-direction: column }
.pose-top { display: flex; align-items: center; gap: 10px; padding: 11px 13px; background: #0A4247; color: #fff }
.pose.extra .pose-top { background: #0E5C62 }
.num { width: 30px; height: 30px; border-radius: 10px; background: #F4C542; color: #0A4247; font-size: 16px; font-weight: 900; display: flex; align-items: center; justify-content: center; flex-shrink: 0 }
.pose-t { font-size: 15px; font-weight: 900; line-height: 1.1 }
.pose-s { font-size: 10.5px; font-weight: 600; color: rgba(255,255,255,.72); margin-top: 2px }
.pose-fig { background: #F7FBFB; display: flex; justify-content: center; padding: 6px 0 }
.boneco { height: 66mm; width: auto; display: block }
.poses.tres .boneco { height: 56mm }
.ajuda { font-size: 10.5px; font-weight: 700; color: #0E5C62; background: #EAF4F4; padding: 7px 12px; line-height: 1.35 }
.dicas { list-style: none; padding: 8px 12px 11px }
.dicas li { display: flex; gap: 7px; font-size: 11.5px; line-height: 1.35; padding: 3px 0; font-weight: 500 }
.dicas .ic { width: 14px; height: 14px; color: #1BA672; margin-top: 1px }
.aviso { display: flex; gap: 10px; align-items: flex-start; margin-top: 8px; border-radius: 14px; background: #FFF6DC; border: 1px solid #F4DB8A; padding: 10px 13px; font-size: 11.5px; line-height: 1.45; color: #5d4a0c }
.aviso .ic { color: #C48A00; margin-top: 1px }

/* erros */
.erros { display: grid; grid-template-columns: repeat(4, 1fr); gap: 9px; margin-top: 4mm }
.erro { border: 1px solid #F3D3CF; background: #FFF9F8; border-radius: 16px; padding: 8px 9px 10px; position: relative }
.erro .marca { position: absolute; top: 8px; right: 8px; width: 24px; height: 24px; border-radius: 50%; background: #E0503F; color: #fff; display: flex; align-items: center; justify-content: center }
.erro .marca .ic { width: 14px; height: 14px; stroke-width: 3 }
.erro-svg { width: 100%; height: auto; display: block }
.erro h4 { font-size: 11.5px; font-weight: 900; color: #8f2a1f; margin-top: 4px; line-height: 1.2 }
.erro p { font-size: 10px; line-height: 1.35; color: #6b4a46; margin-top: 3px }

/* final */
.recebe { margin-top: 10px; border-radius: 20px; padding: 16px 18px; color: #fff; background: radial-gradient(120% 120% at 100% 0%, #127078 0%, #0A4247 55%, #062628 100%) }
.recebe h3 { font-size: 20px; font-weight: 900; margin-top: 4px }
.recebe h3 span { color: #F4C542 }
.recebe > p { font-size: 12px; color: rgba(255,255,255,.75); margin-top: 3px }
.recebe-g { display: grid; grid-template-columns: repeat(3, 1fr); gap: 9px; margin-top: 12px }
.recebe-g > div { border: 1px solid rgba(255,255,255,.14); background: rgba(255,255,255,.06); border-radius: 14px; padding: 11px 12px }
.recebe-g .ic { color: #F4C542; width: 20px; height: 20px }
.recebe-g b { display: block; color: #fff; font-size: 12.5px; margin-top: 6px; line-height: 1.2 }
.recebe-g span { display: block; font-size: 10.5px; color: rgba(255,255,255,.68); margin-top: 4px; line-height: 1.35 }
.passos { list-style: none; margin-top: 4mm; counter-reset: p }
.passos li { display: flex; gap: 12px; align-items: flex-start; padding: 11px 0; border-top: 1px solid #E3EEEF; font-size: 12.5px; line-height: 1.45 }
.passos li:first-child { border-top: 0 }
.passos .n { width: 26px; height: 26px; border-radius: 9px; background: #0A4247; color: #F4C542; font-weight: 900; font-size: 13px; display: flex; align-items: center; justify-content: center; flex-shrink: 0 }
.check { margin-top: 4mm; border-radius: 20px; background: #0A4247; color: #fff; padding: 16px 18px }
.check h3 { font-size: 16px; font-weight: 900 }
.check h3 span { color: #F4C542 }
.check ul { list-style: none; display: grid; grid-template-columns: 1fr 1fr; gap: 2px 18px; margin-top: 10px }
.check li { display: flex; gap: 9px; align-items: center; font-size: 12px; font-weight: 600; padding: 6px 0; border-bottom: 1px solid rgba(255,255,255,.1) }
.check .cx { width: 17px; height: 17px; border: 2px solid #F4C542; border-radius: 5px; flex-shrink: 0 }
.duo { display: grid; grid-template-columns: 1.25fr 1fr; gap: 10px; margin-top: 10px }
.priv { border-radius: 18px; border: 1px solid #E3EEEF; padding: 14px 15px; font-size: 11.5px; line-height: 1.5; color: #4a5f61 }
.priv h4 { display: flex; align-items: center; gap: 8px; font-size: 13.5px; font-weight: 900; color: #0A4247; margin-bottom: 5px }
.priv h4 .ic { color: #0E5C62 }
.zap { border-radius: 18px; background: #F4C542; padding: 14px; display: flex; gap: 12px; align-items: center; color: #0A4247 }
.zap .qr { width: 27mm; height: 27mm; background: #fff; padding: 6px; border-radius: 10px; flex-shrink: 0 }
.zap b { font-size: 14px; font-weight: 900; display: block; line-height: 1.15 }
.zap span { font-size: 11px; font-weight: 600; line-height: 1.4; display: block; margin-top: 4px }
.zap .tel { font-size: 14px; font-weight: 900; margin-top: 6px }
</style></head><body>

<!-- 1. CAPA -->
<section class="page capa">
  <div class="topo">
    <img src="${LOGO_B}" alt="Dr. Pablo Andrade">
    <div class="eyebrow">Avaliação postural online</div>
    <h1>Como tirar<br>suas <span>fotos</span></h1>
    <p class="sub">Um guia rápido para suas fotos saírem do jeito certo. Foto boa = avaliação mais precisa.</p>
    <div class="trio">
      <div><div class="v">7</div><div class="r">fotos: 4 essenciais<br>e 3 complementares</div></div>
      <div><div class="v">10 min</div><div class="r">é o tempo para<br>fazer tudo</div></div>
      <div><div class="v">1</div><div class="r">ajudante, ou o celular<br>apoiado com temporizador</div></div>
    </div>
  </div>
  <div class="precisa">
    <h3>O que você vai precisar</h3>
    <ul>
      <li>${ic('celular')} Celular com câmera traseira</li>
      <li>${ic('parede')} Uma parede lisa e clara</li>
      <li>${ic('sol')} Boa luz, vindo de frente</li>
      <li>${ic('camisa')} Roupa de banho ou bem justa</li>
    </ul>
  </div>
  <div class="bonecos">
    ${svgBoneco(frente({ cor: '#7FC3C6', roupa: '#06272a' }))}
    ${svgBoneco(lado({ marcar: true }).replaceAll(PELE, '#7FC3C6').replaceAll('#3B8388', '#5FA7AB').replaceAll(FUNDO, '#0A4247').replaceAll(ROUPA, '#06272a'))}
  </div>
  <div class="base"><div><b>Dr. Pablo Andrade</b>Quiropraxia e fisioterapia · Três Pontas-MG</div><div>WhatsApp (35) 99873-2804</div></div>
</section>

<!-- 2. ANTES DE COMEÇAR -->
<section class="page">
  <div class="eyebrow">Passo 1</div>
  <h2>Antes de <em>começar</em></h2>
  <p class="lead">Três coisas fazem toda a diferença: a <b>roupa</b>, o <b>lugar</b> e a <b>posição do celular</b>.</p>
  <div class="blocos">
    <div class="bloco">
      <div class="bloco-h"><span class="bol">${ic('camisa')}</span><div><h3>Roupa</h3><p>O corpo precisa aparecer</p></div></div>
      <ul>
        <li>${ic('check')}<span><b>Homens:</b> sem camisa, com short curto ou sunga.</span></li>
        <li>${ic('check')}<span><b>Mulheres:</b> top ou biquíni e short curto justo.</span></li>
        <li>${ic('check')}<span><b>Descalço(a)</b> e sem meia.</span></li>
        <li>${ic('check')}<span><b>Cabelo preso</b> no alto, com orelhas e nuca à mostra.</span></li>
        <li>${ic('check')}<span>Tire relógio, colar, boné e óculos.</span></li>
      </ul>
    </div>
    <div class="bloco">
      <div class="bloco-h"><span class="bol">${ic('casa')}</span><div><h3>Lugar</h3><p>Fundo limpo e boa luz</p></div></div>
      <ul>
        <li>${ic('check')}<span><b>Parede lisa e clara</b>, sem móveis ou quadros atrás.</span></li>
        <li>${ic('check')}<span><b>Chão reto</b>, sem tapete fofo.</span></li>
        <li>${ic('check')}<span><b>Luz de frente</b> para você. Nunca uma janela atrás.</span></li>
        <li>${ic('check')}<span>Uns <b>3 metros livres</b> na sua frente.</span></li>
        <li>${ic('check')}<span>Fique a um passo da parede, sem encostar.</span></li>
      </ul>
    </div>
    <div class="bloco largo">
      <div class="bloco-h"><span class="bol">${ic('celular')}</span><div><h3>Celular</h3><p>A parte mais importante</p></div></div>
      ${montagem}
      <ul class="cols2">
        <li>${ic('check')}<span><b>Outra pessoa tira a foto.</b> Sozinho(a)? Apoie o celular e use o temporizador de 10 segundos.</span></li>
        <li>${ic('check')}<span>Celular <b>em pé</b> (na vertical) e <b>reto</b>: nem apontando para cima, nem para baixo.</span></li>
        <li>${ic('check')}<span>Na <b>altura do umbigo</b>, a <b>2,5 a 3 metros</b> de você.</span></li>
        <li>${ic('check')}<span><b>Sem zoom</b> e sem o modo <b>0,5×</b>. Os dois deformam o corpo na foto.</span></li>
        <li>${ic('check')}<span><b>Corpo inteiro</b> na foto, com uma folga acima da cabeça e abaixo dos pés.</span></li>
        <li>${ic('check')}<span>Câmera de trás. <b>Nada de selfie no espelho</b>: o espelho inverte os lados.</span></li>
      </ul>
    </div>
  </div>
  ${rodape(2)}
</section>

<!-- 3. AS 4 ESSENCIAIS -->
<section class="page">
  <div class="eyebrow">Passo 2 · obrigatórias</div>
  <h2>As <em>4 fotos</em> essenciais</h2>
  <p class="lead"><b>Fique do seu jeito normal.</b> Não precisa “se arrumar”: a ideia é ver como você fica no dia a dia.</p>
  <div class="regras">
    <span>${ic('check')}Pés na largura do quadril</span>
    <span>${ic('check')}Braços soltos</span>
    <span>${ic('check')}Olhar para a frente</span>
    <span>${ic('check')}Ombros relaxados</span>
    <span>${ic('check')}Mesmo lugar, só gire o corpo</span>
  </div>
  <div class="poses">${poses.map((p) => cartaoPose(p)).join('')}</div>
  ${rodape(3)}
</section>

<!-- 4. COMPLEMENTARES + ERROS -->
<section class="page">
  <div class="eyebrow">Passo 3 · recomendadas</div>
  <h2>Mais <em>3 fotos</em> que ajudam muito</h2>
  <p class="lead">Elas mostram o corpo <b>em movimento</b> e completam a avaliação. Faça devagar e até onde for confortável.</p>
  <div class="poses tres">${extras.map((p) => cartaoPose(p, true)).join('')}</div>
  <div class="aviso">${ic('alerta')}<span><b>Sentiu dor em alguma delas?</b> Pare e pule essa foto. Avise na mensagem que vai junto com as fotos.</span></div>
  <h3 style="font-size:17px;font-weight:900;color:#0A4247;margin-top:7mm">Erros que mais atrapalham</h3>
  <div class="erros">${erros.map(([t, d, s]) => `<div class="erro"><span class="marca">${ic('x')}</span>${s}<h4>${t}</h4><p>${d}</p></div>`).join('')}</div>
  ${rodape(4)}
</section>

<!-- 5. ENVIAR -->
<section class="page">
  <div class="eyebrow">Passo 4</div>
  <h2>Como <em>enviar</em></h2>
  <p class="lead">Pronto! Agora é só mandar as fotos para o Dr. Pablo pelo WhatsApp.</p>
  <ol class="passos">
    <li><span class="n">1</span><span>No WhatsApp, toque no <b>clipe</b>, depois em <b>Documento</b>, e escolha as fotos. Assim elas chegam <b>sem perder qualidade</b>. Se mandar pela galeria, ative o <b>HD</b>.</span></li>
    <li><span class="n">2</span><span>Mande <b>todas de uma vez</b>, na ordem deste guia (1 a 7). Não precisa dar nome.</span></li>
    <li><span class="n">3</span><span><b>Sem filtro</b> e sem editar. Também não precisa recortar.</span></li>
    <li><span class="n">4</span><span>Junto, mande uma mensagem curta: <b>sua idade</b>, <b>onde incomoda</b> (se incomoda) e <b>há quanto tempo</b>.</span></li>
  </ol>
  <div class="check">
    <h3>Confira antes de enviar <span>✓</span></h3>
    <ul>
      <li><span class="cx"></span>Roupa justa ou de banho, descalço(a)</li>
      <li><span class="cx"></span>Cabelo preso, orelhas à mostra</li>
      <li><span class="cx"></span>Parede lisa e luz de frente</li>
      <li><span class="cx"></span>Celular em pé, reto, na altura do umbigo</li>
      <li><span class="cx"></span>2,5 a 3 metros, sem zoom e sem 0,5×</li>
      <li><span class="cx"></span>Corpo inteiro, da cabeça aos pés</li>
      <li><span class="cx"></span>4 essenciais + 3 complementares</li>
      <li><span class="cx"></span>Enviadas como Documento (ou HD)</li>
    </ul>
  </div>
  <div class="duo">
    <div class="priv">
      <h4>${ic('cadeado')} Suas fotos ficam protegidas</h4>
      As fotos são usadas <b>só na sua avaliação</b> e ficam guardadas em uma área privada. Elas não são publicadas nem mostradas para outras pessoas.
    </div>
    <div class="zap">
      ${QR}
      <div><b>Ficou com dúvida?</b><span>Aponte a câmera para o código e fale com o Dr. Pablo.</span><div class="tel">(35) 99873-2804</div></div>
    </div>
  </div>
  <div class="recebe">
    <div class="eyebrow" style="color:#7FE7DC">Depois das fotos</div>
    <h3>O que você <span>recebe</span></h3>
    <p>Sua avaliação chega em um link só seu, fácil de entender pelo celular.</p>
    <div class="recebe-g">
      <div>${ic('foto')}<b>Suas fotos marcadas</b><span>Ponto a ponto: cabeça, ombros, quadril, joelhos e pés.</span></div>
      <div>${ic('check')}<b>Explicado em palavras simples</b><span>O que foi encontrado, sem termos difíceis.</span></div>
      <div>${ic('pessoa')}<b>Exercícios para você</b><span>Cada achado com o exercício certo para trabalhar.</span></div>
    </div>
  </div>
  ${rodape(5)}
</section>
</body></html>`

;(async () => {
  fs.writeFileSync(path.join(D, 'guia.html'), html)
  const br = await chromium.launch()
  const pg = await br.newPage()
  await pg.goto('file://' + path.join(D, 'guia.html'), { waitUntil: 'networkidle' })
  await pg.evaluate(() => document.fonts.ready)
  await pg.pdf({ path: path.join(D, 'guia.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true })
  // prévias
  await pg.setViewportSize({ width: 794, height: 1123 })
  const secoes = await pg.$$('section.page')
  for (let i = 0; i < secoes.length; i++) await secoes[i].screenshot({ path: path.join(D, `p${i + 1}.png`) })
  await br.close()
  console.log('ok', secoes.length)
})()
