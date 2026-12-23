/* Monta o Excel: abas Geral, Fornecedores e Impostos, agrupadas por empresa, com subtotais em fórmula. */
import { centavos } from './leitura-pdf.js';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
// Estilos: 1 cabeçalho, 2 data, 3 valor, 4 título da empresa, 5 subtotal (texto), 6 subtotal (valor).
const ESTILOS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="#,##0.00"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F6B57"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCE8E3"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="165" fontId="2" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/></cellXfs></styleSheet>`;
const xml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
const col = i => String.fromCharCode(65 + i);
const texto = (i, r, v, s) => `<c r="${col(i)}${r}"${s ? ` s="${s}"` : ''} t="inlineStr"><is><t>${xml(v)}</t></is></c>`;
const num = (i, r, v, s) => `<c r="${col(i)}${r}"${s ? ` s="${s}"` : ''}><v>${v}</v></c>`;
const formula = (i, r, f, v) => `<c r="${col(i)}${r}" s="6"><f>${f}</f><v>${v}</v></c>`;
const BASE = Date.UTC(1899, 11, 30);
// k, título, largura e célula de cada coluna. «soma»: entra nos subtotais.
const COLUNAS = [
  { k: 'conta', t: 'Conta', larg: 10, cel: (i, r, l) => num(i, r, l.conta) },
  { k: 'empresa', t: 'Empresa', larg: 10, cel: (i, r, l) => num(i, r, l.empresa) },
  { k: 'doc', t: 'Nr.Doc.', larg: 14, cel: (i, r, l) => texto(i, r, l.doc) },
  { k: 'parc', t: 'Parc.', larg: 8, cel: (i, r, l) => (typeof l.parc === 'number' ? num : texto)(i, r, l.parc) },
  { k: 'forn', t: 'Fornecedor', larg: 34, cel: (i, r, l) => texto(i, r, l.forn) },
  { k: 'venc', t: 'Vencimento', larg: 13, cel: (i, r, l) => num(i, r, Math.round((l.venc - BASE) / 86400000), 2) },
  { k: 'dias', t: 'Dias em Atraso', larg: 15, cel: (i, r, l) => num(i, r, l.dias) },
  { k: 'dup', t: 'Valor da Duplicata', larg: 19, soma: true, cel: (i, r, l) => num(i, r, l.dup, 3) },
  { k: 'aberto', t: 'Valor em Aberto', larg: 17, soma: true, cel: (i, r, l) => num(i, r, l.aberto, 3) }
];

function abaXml(lista, colunas) {
  const partes = [], linha = (r, c) => partes.push(`<row r="${r}">${c}</row>`), somas = colunas.filter(c => c.soma);
  const faixa = (r, s, rotulo, ate = colunas.length) => texto(0, r, rotulo, s) + Array.from({ length: ate - 1 }, (_, i) => `<c r="${col(i + 1)}${r}" s="${s}"/>`).join('');
  // Rótulo antes das somas. Se a primeira coluna já é de soma, o rótulo ganha uma linha só dele.
  const faixaSoma = (r, rotulo, formulaDe, totais) => {
    const antes = colunas.length - somas.length;
    if (!antes) linha(r++, faixa(r - 1, 5, rotulo));
    linha(r, (antes ? faixa(r, 5, rotulo, antes) : '') + somas.map((c, i) => formula(antes + i, r, formulaDe(col(antes + i)), centavos(totais[c.k]))).join(''));
    return r;
  };
  linha(1, colunas.map((c, i) => texto(i, 1, c.t, 1)).join(''));
  const porEmpresa = new Map();
  for (const l of lista) { if (!porEmpresa.has(l.empresa)) porEmpresa.set(l.empresa, []); porEmpresa.get(l.empresa).push(l); }
  const empresas = [...porEmpresa.keys()].sort((a, b) => a - b), subtotais = [], geral = { dup: 0, aberto: 0 };
  let r = 1;
  for (const e of empresas) {
    const itens = porEmpresa.get(e), total = { dup: 0, aberto: 0 };
    linha(++r, faixa(r, 4, 'Empresa ' + e));
    const primeira = r + 1;
    for (const l of itens) { r++; total.dup += l.dup; total.aberto += l.aberto; linha(r, colunas.map((c, i) => c.cel(i, r, l)).join('')); }
    const ultima = r;
    r = faixaSoma(r + 1, `Subtotal empresa ${e} (${itens.length} registros)`, c => `SUM(${c}${primeira}:${c}${ultima})`, total);
    geral.dup += centavos(total.dup); geral.aberto += centavos(total.aberto); subtotais.push(r);
    r++;   // linha em branco entre empresas
  }
  if (empresas.length > 1) faixaSoma(r + 1, `Total geral (${lista.length} registros)`, c => subtotais.map(n => c + n).join('+'), geral);
  return `${XML}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${colunas.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.larg}" customWidth="1"/>`).join('')}</cols><sheetData>${partes.join('')}</sheetData></worksheet>`;
}

/** abas: [[nome, linhas], …]; saem: chaves das colunas que saem (sem isso, todas). Devolve o arquivo .xlsx como Blob. */
export async function gerarExcel(abas, saem) {
  const colunas = COLUNAS.filter(c => !saem || saem.includes(c.k));
  const z = new window.JSZip(), tipo = 'application/vnd.openxmlformats-officedocument.spreadsheetml', rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', pac = 'http://schemas.openxmlformats.org/package/2006';
  abas.forEach(([, linhas], i) => z.file(`xl/worksheets/sheet${i + 1}.xml`, abaXml(linhas, colunas)));
  z.file('[Content_Types].xml', `${XML}<Types xmlns="${pac}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipo}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipo}.styles+xml"/>${abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${tipo}.worksheet+xml"/>`).join('')}</Types>`);
  z.file('_rels/.rels', `${XML}<Relationships xmlns="${pac}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  z.file('xl/workbook.xml', `${XML}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets>${abas.map(([n], i) => `<sheet name="${xml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  z.file('xl/_rels/workbook.xml.rels', `${XML}<Relationships xmlns="${pac}/relationships">${abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rIdEstilos" Type="${rel}/styles" Target="styles.xml"/></Relationships>`);
  z.file('xl/styles.xml', ESTILOS);
  return z.generateAsync({ type: 'blob', mimeType: tipo + '.sheet', compression: 'DEFLATE' });
}
