/* Monta o Excel: abas Geral, Fornecedores e Impostos, agrupadas por empresa, com subtotais em fórmula. */
import { centavos } from './leitura-pdf.js';
const CABECALHO = ['Conta', 'Empresa', 'Nr.Doc.', 'Parc.', 'Fornecedor', 'Vencimento', 'Dias em Atraso', 'Valor da Duplicata', 'Valor em Aberto'];
const LARGURAS = [10, 10, 14, 8, 34, 13, 15, 19, 17];
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
// Estilos: 1 cabeçalho, 2 data, 3 valor, 4 título da empresa, 5 subtotal (texto), 6 subtotal (valor).
const ESTILOS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="#,##0.00"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F6B57"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCE8E3"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="165" fontId="2" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/></cellXfs></styleSheet>`;
const xml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
const col = i => String.fromCharCode(65 + i);
const texto = (i, r, v, s) => `<c r="${col(i)}${r}"${s ? ` s="${s}"` : ''} t="inlineStr"><is><t>${xml(v)}</t></is></c>`;
const num = (i, r, v, s) => `<c r="${col(i)}${r}"${s ? ` s="${s}"` : ''}><v>${v}</v></c>`;
const formula = (i, r, f, v) => `<c r="${col(i)}${r}" s="6"><f>${f}</f><v>${v}</v></c>`;
const faixa = (r, s, rotulo, ate = 9) => texto(0, r, rotulo, s) + Array.from({ length: ate - 1 }, (_, i) => `<c r="${col(i + 1)}${r}" s="${s}"/>`).join('');

function abaXml(lista) {
  const partes = [], linha = (r, c) => partes.push(`<row r="${r}">${c}</row>`), base = Date.UTC(1899, 11, 30);
  linha(1, CABECALHO.map((h, i) => texto(i, 1, h, 1)).join(''));
  const porEmpresa = new Map();
  for (const l of lista) { if (!porEmpresa.has(l.empresa)) porEmpresa.set(l.empresa, []); porEmpresa.get(l.empresa).push(l); }
  const empresas = [...porEmpresa.keys()].sort((a, b) => a - b), subtotais = [];
  let r = 1, totalDup = 0, totalAberto = 0;
  for (const e of empresas) {
    const itens = porEmpresa.get(e);
    linha(++r, faixa(r, 4, 'Empresa ' + e));
    const primeira = r + 1;
    let dup = 0, aberto = 0;
    for (const l of itens) {
      r++; dup += l.dup; aberto += l.aberto;
      linha(r, num(0, r, l.conta) + num(1, r, l.empresa) + texto(2, r, l.doc) + (typeof l.parc === 'number' ? num : texto)(3, r, l.parc) + texto(4, r, l.forn)
        + num(5, r, Math.round((l.venc - base) / 86400000), 2) + num(6, r, l.dias) + num(7, r, l.dup, 3) + num(8, r, l.aberto, 3));
    }
    const ultima = r++;
    dup = centavos(dup); aberto = centavos(aberto); totalDup += dup; totalAberto += aberto; subtotais.push(r);
    linha(r, faixa(r, 5, `Subtotal empresa ${e} (${itens.length} registros)`, 7) + formula(7, r, `SUM(H${primeira}:H${ultima})`, dup) + formula(8, r, `SUM(I${primeira}:I${ultima})`, aberto));
    r++;   // linha em branco entre empresas
  }
  if (empresas.length > 1) {
    r++;
    linha(r, faixa(r, 5, `Total geral (${lista.length} registros)`, 7) + formula(7, r, subtotais.map(n => 'H' + n).join('+'), centavos(totalDup)) + formula(8, r, subtotais.map(n => 'I' + n).join('+'), centavos(totalAberto)));
  }
  return `${XML}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${LARGURAS.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${partes.join('')}</sheetData></worksheet>`;
}

/** abas: [[nome, linhas], …]. Devolve o arquivo .xlsx como Blob. */
export async function gerarExcel(abas) {
  const z = new window.JSZip(), tipo = 'application/vnd.openxmlformats-officedocument.spreadsheetml', rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', pac = 'http://schemas.openxmlformats.org/package/2006';
  abas.forEach(([, linhas], i) => z.file(`xl/worksheets/sheet${i + 1}.xml`, abaXml(linhas)));
  z.file('[Content_Types].xml', `${XML}<Types xmlns="${pac}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipo}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipo}.styles+xml"/>${abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${tipo}.worksheet+xml"/>`).join('')}</Types>`);
  z.file('_rels/.rels', `${XML}<Relationships xmlns="${pac}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  z.file('xl/workbook.xml', `${XML}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets>${abas.map(([n], i) => `<sheet name="${xml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  z.file('xl/_rels/workbook.xml.rels', `${XML}<Relationships xmlns="${pac}/relationships">${abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rIdEstilos" Type="${rel}/styles" Target="styles.xml"/></Relationships>`);
  z.file('xl/styles.xml', ESTILOS);
  return z.generateAsync({ type: 'blob', mimeType: tipo + '.sheet', compression: 'DEFLATE' });
}
