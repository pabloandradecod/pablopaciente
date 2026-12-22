// Gera um arquivo .xlsx de verdade, no próprio navegador (nenhum dado sai do aparelho).
const texto = new TextEncoder()
const TABELA = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = TABELA[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }

// ZIP sem compressão: suficiente para uma planilha.
function zip(arquivos) {
  const partes = [], indice = []
  let pos = 0
  const bloco = (tam, campos) => { const v = new DataView(new ArrayBuffer(tam)); for (const [o, n, val] of campos) (n === 4 ? v.setUint32(o, val, true) : v.setUint16(o, val, true)); return new Uint8Array(v.buffer) }
  for (const [nome, conteudo] of arquivos) {
    const n = texto.encode(nome), d = texto.encode(conteudo), c = crc(d)
    const comum = (o) => [[o, 2, 20], [o + 2, 2, 0x0800], [o + 8, 2, 0x21], [o + 10, 4, c], [o + 14, 4, d.length], [o + 18, 4, d.length], [o + 22, 2, n.length]]
    indice.push(bloco(46, [[0, 4, 0x02014b50], [4, 2, 20], ...comum(6), [42, 4, pos]]), n)
    partes.push(bloco(30, [[0, 4, 0x04034b50], ...comum(4)]), n, d)
    pos += 30 + n.length + d.length
  }
  const tam = indice.reduce((s, x) => s + x.length, 0)
  return new Blob([...partes, ...indice, bloco(22, [[0, 4, 0x06054b50], [8, 2, arquivos.length], [10, 2, arquivos.length], [12, 4, tam], [16, 4, pos]])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

// eslint-disable-next-line no-control-regex
const esc = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const NS = 'http://schemas.openxmlformats.org'

// colunas: [{ titulo, largura, tipo: 'texto' | 'numero' | 'data' }]; datas em AAAA-MM-DD.
export function criarPlanilha(nome, colunas, linhas) {
  const letra = (i) => String.fromCharCode(65 + i)
  const celula = (v, i, l) => {
    if (v == null || v === '') return ''
    const { tipo } = colunas[i], r = `${letra(i)}${l}`
    if (tipo === 'numero') return `<c r="${r}"><v>${Number(v)}</v></c>`
    if (tipo === 'data') return `<c r="${r}" s="2"><v>${Math.round(Date.parse(`${String(v).slice(0, 10)}T00:00:00Z`) / 86400000) + 25569}</v></c>`
    return `<c r="${r}" t="inlineStr" s="3"><is><t xml:space="preserve">${esc(v)}</t></is></c>`
  }
  const topo = colunas.map((c, i) => `<c r="${letra(i)}1" t="inlineStr" s="1"><is><t>${esc(c.titulo)}</t></is></c>`).join('')
  const faixa = `A1:${letra(colunas.length - 1)}${linhas.length + 1}`
  const folha = `${XML}<worksheet xmlns="${NS}/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${colunas.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.largura}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1" ht="22" customHeight="1">${topo}</row>${linhas.map((l, k) => `<row r="${k + 2}">${l.map((v, i) => celula(v, i, k + 2)).join('')}</row>`).join('')}</sheetData><autoFilter ref="${faixa}"/></worksheet>`
  const estilos = `${XML}<styleSheet xmlns="${NS}/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF006B68"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf><xf xfId="0" numFmtId="164" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left"/></xf><xf xfId="0" numFmtId="49" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
  const rel = (id, tipo, alvo) => `<Relationship Id="${id}" Type="${NS}/officeDocument/2006/relationships/${tipo}" Target="${alvo}"/>`
  const tipo = 'application/vnd.openxmlformats-officedocument.spreadsheetml'
  return zip([
    ['[Content_Types].xml', `${XML}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipo}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${tipo}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipo}.styles+xml"/></Types>`],
    ['_rels/.rels', `${XML}<Relationships xmlns="${NS}/package/2006/relationships">${rel('rId1', 'officeDocument', 'xl/workbook.xml')}</Relationships>`],
    ['xl/workbook.xml', `${XML}<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets><sheet name="${esc(nome)}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${esc(nome)}'!$A$1:$${letra(colunas.length - 1)}$${linhas.length + 1}</definedName></definedNames></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${XML}<Relationships xmlns="${NS}/package/2006/relationships">${rel('rId1', 'worksheet', 'worksheets/sheet1.xml')}${rel('rId2', 'styles', 'styles.xml')}</Relationships>`],
    ['xl/styles.xml', estilos],
    ['xl/worksheets/sheet1.xml', folha]
  ])
}

export function baixar(blob, nome) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = nome
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
