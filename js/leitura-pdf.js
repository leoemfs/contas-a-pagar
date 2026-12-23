/* Lê o «Relatório Central de Pagamento» do SOULMV.
   As colunas têm posição fixa (em pontos do PDF): Conta começa em ~27-32; Empresa termina em ~97; Nr.Doc. começa em ~100;
   Parc. termina em ~173,5; Fornecedor começa em ~183; Vencimento em ~337.
   Nr.Doc. e Fornecedor podem ter espaços, e o pdf.js às vezes junta «Empresa + Nr.Doc.» num texto só: por isso a leitura
   usa a POSIÇÃO de cada texto, e não a contagem de palavras da linha.
   Os três valores (duplicata, pago, em aberto) são alinhados à direita: quanto maior o valor, mais à esquerda ele começa.
   Por isso são reconhecidos pelo formato, e a linha só vale com os três (um corte por posição zerava valores grandes). */
const X = { contaFim: 58, docIni: 99.5, parcIni: 160, fornIni: 179, vencIni: 332, diasIni: 387 };
const DATA = /^(\d{2})\/(\d{2})\/(\d{4})$/, VALOR = /^-?[\d.]*\d,\d{2}$/;
const numero = s => parseFloat(s.replace(/\./g, '').replace(',', '.'));
export const centavos = v => Math.round(v * 100) / 100;

let pdfjs = null;
async function carregarPdfjs() {
  if (!pdfjs) {
    const lib = await import('../lib/pdf.min.mjs');
    lib.GlobalWorkerOptions.workerSrc = new URL('../lib/pdf.worker.min.mjs', import.meta.url).href;
    pdfjs = lib;
  }
  return pdfjs;
}

function lerLinha(partes) {
  let conta = null, empresa = null, parc = null, vencTxt = null, dias = null;
  const doc = [], forn = [], valores = [];
  for (const { x, fim, s } of partes) {
    if (x < X.contaFim) {
      if (conta !== null || !/^\d+$/.test(s)) return null;
      conta = s;
    } else if (x < X.fornIni) {
      if (fim > X.parcIni) parc = parc === null ? s : parc + ' ' + s;
      else if (x < X.docIni) {
        const m = /^(\d+)(?:\s+([\s\S]*))?$/.exec(s);
        if (!m || empresa !== null) return null;
        empresa = m[1]; if (m[2]) doc.push(m[2]);
      } else doc.push(s);
    } else if (x < X.vencIni) forn.push(s);
    else if (x < X.diasIni) { if (DATA.test(s)) vencTxt = s; }
    else if (VALOR.test(s)) valores.push(s);
    else if (dias === null && /^-?\d+$/.test(s)) dias = +s;
  }
  if ([conta, empresa, parc, vencTxt, dias].includes(null) || valores.length !== 3) return null;
  const [, d, m, a] = DATA.exec(vencTxt);
  return {
    conta: +conta, empresa: +empresa, doc: doc.join(' ').trim(), parc: /^\d+$/.test(parc) ? +parc : parc,
    forn: forn.join(' ').replace(/\s+/g, ' ').trim(), venc: Date.UTC(+a, +m - 1, +d), vencTxt, dias,
    dup: numero(valores[0]), aberto: numero(valores[2])
  };
}

function linhasDaPagina(itens) {
  const partes = itens.filter(i => i.str?.trim()).map(i => ({ x: i.transform[4], fim: i.transform[4] + i.width, y: i.transform[5], s: i.str.trim() }));
  partes.sort((a, b) => b.y - a.y || a.x - b.x);
  const linhas = [];
  for (const p of partes) {
    const l = linhas.at(-1);
    if (l && Math.abs(l.y - p.y) <= 3) l.partes.push(p); else linhas.push({ y: p.y, partes: [p] });
  }
  return linhas.map(l => l.partes.sort((a, b) => a.x - b.x));
}

/** Devolve { linhas, ignoradas, total }: total é o que o próprio PDF informa na última página (ou null). */
export async function lerPdf(arquivo, aoAvancar = () => { }) {
  const lib = await carregarPdfjs(), tarefa = lib.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) });
  try {
    const pdf = await tarefa.promise, linhas = [];
    let ignoradas = 0, total = null, esperaTotal = false;
    for (let n = 1; n <= pdf.numPages; n++) {
      const pagina = await pdf.getPage(n);
      for (const partes of linhasDaPagina((await pagina.getTextContent()).items)) {
        if (/Total Duplicata/.test(partes.map(p => p.s).join(' '))) { esperaTotal = true; continue; }
        if (esperaTotal) {
          const v = partes.map(p => p.s).filter(s => VALOR.test(s));
          if (v.length >= 3) { total = { dup: numero(v[0]), aberto: numero(v.at(-1)) }; esperaTotal = false; continue; }
        }
        const r = lerLinha(partes);
        if (r) linhas.push(r);
        else if (partes.length > 3 && partes[0].x < X.contaFim && /^\d+$/.test(partes[0].s)) ignoradas++;
      }
      pagina.cleanup();
      aoAvancar(n, pdf.numPages);
    }
    return { linhas, ignoradas, total };
  } finally { await tarefa.destroy(); }
}

/** Compara a soma do que foi lido com o total impresso no PDF. */
export function conferir({ linhas, total }) {
  const dup = centavos(linhas.reduce((t, l) => t + l.dup, 0)), aberto = centavos(linhas.reduce((t, l) => t + l.aberto, 0));
  return { dup, aberto, confere: total ? Math.abs(dup - total.dup) < 0.01 && Math.abs(aberto - total.aberto) < 0.01 : null };
}
