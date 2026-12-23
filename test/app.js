// Teste do app inteiro, com PDF fictício. Uso: node test/app.js (precisa do Playwright com Chromium)
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'); const { chromium } = require('playwright');
const raiz = path.join(__dirname, '..'), base = '/contas-a-pagar/'; let falhas = 0, trocar = false;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const ok = (v, t) => { if (!v) falhas++; console.log((v ? '✔ ' : '✘ ') + t); };
const srv = http.createServer((q, r) => {
  const f = path.join(raiz, decodeURIComponent(q.url.split('?')[0]).replace(base, '') || 'index.html');
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  let d = fs.readFileSync(f); if (trocar && f.endsWith('app.js')) d = d.toString().replace(/VERSAO = '[^']+'/, "VERSAO = '9.9.9'");
  r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'text/plain', 'cache-control': 'max-age=600' }); r.end(d);
});
// Posições (em pontos) iguais às do relatório: Empresa e Parc. alinhadas à direita.
const linha = (y, [conta, emp, doc, parc, forn, venc, dias, dup, pago, aberto]) => [[30, conta], [-97, emp], [100, doc], [-173.5, parc], [183, forn], [337, venc], [395, dias], [425, 'Aberto'], [-650, dup], [-710, pago], [-775, aberto]]
  .map(([x, t]) => `<span style="top:${y}pt;${x < 0 ? `right:${842 + x}pt` : `left:${x}pt`}">${t}</span>`).join('');
const relatorio = (linhas, total) => `<style>@page{size:842pt 595pt;margin:0}body{margin:0;font:7pt Arial}span{position:absolute;white-space:nowrap}</style>${linhas.map((l, i) => linha(60 + i * 14, l)).join('')}
  <span style="top:300pt;left:600pt">Total Duplicata</span><span style="top:300pt;left:680pt">Total Pago</span><span style="top:300pt;left:740pt">Total em Aberto</span>${total.map((t, i) => `<span style="top:314pt;left:${600 + i * 70}pt">${t}</span>`).join('')}`;
const LINHAS = [['101', '2', 'NF 10', '1', 'EMPRESA FICTICIA &amp; CIA', '05/01/2027', '-13', '1.234,56', '0,00', '1.234,56'], ['102', '1', '77', '3', 'IMPOSTO DE TESTE', '20/12/2026', '3', '100,10', '0,00', '100,10'], ['103', '2', 'A-1', '1', 'Empresa Fictícia &amp; Cia', '21/12/2026', '2', '10,00', '0,00', '10,00'], ['104', '1', '544', '1', 'EMPRESA FICTICIA &amp; CIA', '07/12/2026', '16', '1.137.748,50', '0,00', '1.137.748,50']];

srv.listen(0, async () => {
  const url = `http://localhost:${srv.address().port}${base}`, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cap-'));
  const fab = await chromium.launch(), pf = await fab.newPage(), pdf = async (n, l, t) => { await pf.setContent(relatorio(l, t)); const f = path.join(dir, n); fs.writeFileSync(f, await pf.pdf({ preferCSSPageSize: true })); return f; };
  const certo = await pdf('certo.pdf', LINHAS, ['1.139.093,16', '0,00', '1.139.093,16']), errado = await pdf('errado.pdf', LINHAS.slice(0, 1), ['9.999,99', '0,00', '9.999,99']);
  await fab.close();
  const falso = path.join(dir, 'falso.pdf'); fs.writeFileSync(falso, 'isto não é um PDF');
  const b = await chromium.launchPersistentContext(path.join(dir, 'perfil'), { acceptDownloads: true });
  try {
    const p = b.pages()[0], er = []; p.on('pageerror', e => er.push(e.message));
    const T = s => p.textContent(s), ler = async f => { await p.setInputFiles('#arquivo', f); await p.waitForFunction(() => !document.querySelector('#solta.lendo')); };
    await p.goto(url); await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1));

    await ler(certo);
    ok(await T('#nReg') === '4' && await T('#nAberto') === 'R$ 1.139.093,16', 'lê os registros e soma: ' + await T('#nReg') + ', ' + await T('#nAberto'));
    ok((await T('#arqs')).includes('Confere com o total do PDF'), 'confere com o total do PDF');
    ok((await T('#corpoReg tr:first-child')).startsWith('1012NF 101EMPRESA FICTICIA & CIA05/01/2027-13'), 'colunas no lugar certo');
    await ler(certo); ok(await T('#nReg') === '4' && (await T('#status')).includes('não foi somado de novo'), 'mesmo PDF não entra duas vezes');

    await p.click('[data-tela=cadastro]');
    ok(await T('#qtdPend') === '2', 'nomes sem cadastro, juntando com e sem acento');
    await p.click('#corpoPend tr:first-child [data-tipo=F]'); await p.click('#corpoPend tr:first-child [data-tipo=I]');
    ok(await p.isHidden('#cxPend') && (await T('#qtdCad')) === '1 fornecedor, 1 imposto', 'classifica os pendentes');
    await p.fill('#busca', 'imposto  de TESTE'); await p.click('[data-novo=F]'); ok((await T('#msgCad')).includes('já está cadastrado como imposto'), 'não duplica nome'); await p.fill('#busca', '');
    await p.click('#corpoCad tr:first-child [data-editar]'); await p.fill('#edNome', 'IMPOSTO DE TESTE'); await p.click('#dlgNome [type=submit]'); ok((await T('#edErro')).includes('já está cadastrado'), 'editar não passa por cima de outro nome'); await p.click('#edCancelar');
    const json = path.join(dir, 'c.json'); fs.writeFileSync(json, JSON.stringify({ app: 'central-pagamento', versao: 1, fornecedores: ['NOVO <b>NOME</b>'], impostos: ['Imposto de teste'] }));
    await p.setInputFiles('#arquivoJson', json); await p.waitForFunction(() => /concluída/.test(document.getElementById('msgCad').textContent));
    ok((await T('#msgCad')).includes('1 nome novo') && (await T('#corpoCad')).includes('NOVO <b>NOME</b>'), 'importa o JSON da ferramenta antiga');

    await p.click('[data-tela=conversor]');
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#exportar')]); const x = path.join(dir, 'saida.xlsx'); await d.saveAs(x);
    ok(/^central_pagamento_\d{8}\.xlsx$/.test(d.suggestedFilename()), 'nome do arquivo'); 
    const abas = await p.evaluate(async a => { const z = await JSZip.loadAsync(new Uint8Array(a)); return Promise.all([1, 2, 3].map(n => z.file(`xl/worksheets/sheet${n}.xml`).async('string'))); }, [...fs.readFileSync(x)]);
    ok(abas[0].includes('Total geral (4 registros)') && abas[1].includes('(3 registros)') && abas[2].includes('(1 registros)'), 'Excel com Geral, Fornecedores e Impostos');
    ok(abas[0].indexOf('Empresa 1<') < abas[0].indexOf('Empresa 2<') && abas[0].includes('EMPRESA FICTICIA &amp; CIA') && abas.every(a => !/undefined|NaN/.test(a)), 'empresas em ordem, textos e números íntegros');

    const planilha = async () => { const [d] = await Promise.all([p.waitForEvent('download'), p.click('#exportar')]); await d.saveAs(x); return p.evaluate(async a => (await JSZip.loadAsync(new Uint8Array(a))).file('xl/worksheets/sheet1.xml').async('string'), [...fs.readFileSync(x)]); };
    await p.click('[data-col=forn]'); await p.fill('#fBusca', 'ficticia'); await p.click('#fTodos'); await p.click('[data-fecha]');
    ok(await T('#nReg') === '1' && await T('#nRegDe') === 'de 4 lidos' && await T('#nAberto') === 'R$ 100,10' && (await T('#arqs')).includes('Confere com o total do PDF'), 'filtro tira o fornecedor, com e sem acento, e a conferência não muda');
    ok(!(await planilha()).includes('FICTICIA') && (await T('#status')).includes('3 registros ficaram de fora'), 'o que foi tirado não sai no Excel');
    await p.click('[data-limpa=_tudo]'); await p.click('[data-col=venc]'); await p.fill('#fDe', '2026-12-20'); await p.fill('#fAte', '2026-12-21'); await p.click('[data-fecha]');
    ok(await T('#nReg') === '2', 'vencimento de/até inclui os dois dias'); await p.click('[data-limpa=venc]');
    await p.click('#btnColunas'); await p.click('[data-sai=parc]'); await p.click('[data-sai=dup]'); await p.click('[data-fecha]'); const semDup = await planilha();
    ok(!/Parc\.|Valor da Duplicata/.test(semDup) && semDup.includes('<c r="G5" s="6"><f>SUM(G3:G4)</f><v>1137848.6</v></c>'), 'colunas tiradas não saem e o subtotal acompanha');
    await p.click('#btnColunas'); for (const c of ['conta', 'empresa', 'doc', 'forn', 'venc', 'dias']) await p.click(`[data-sai=${c}]`); const soValor = await planilha();
    ok(soValor.includes('Subtotal empresa 1') && soValor.includes('<c r="A6" s="6"><f>SUM(A3:A4)</f>') && soValor.includes('<f>A6+A12</f><v>1139093.16</v>'), 'só a coluna de valor: rótulo em linha própria e soma certa');
    await p.click('#btnColunas'); await p.click('[data-sai=aberto]'); ok(await p.isDisabled('#exportar'), 'sem nenhuma coluna não exporta'); await p.click('[data-sai=conta]'); await p.click('[data-fecha]');
    await p.click('[data-col=empresa]'); await p.click('[data-so="0"]'); const p2 = await b.newPage(); await p2.goto(url); await p2.setInputFiles('#arquivo', certo); await p2.waitForSelector('#corpoReg tr');
    ok(await T('#nReg') === '2' && await p2.textContent('#nReg') === '4' && (await p2.textContent('#filtrosAtivos')).includes('Colunas fora: Empresa'), 'ao reabrir, as colunas ficam e o filtro de linhas zera'); await p2.close(); await p.click('[data-limpa=_tudo]');

    await ler([falso, errado]);
    ok((await T('#arqs')).includes('Não lido') && (await T('#arqs')).includes('Não confere com o total do PDF') && await T('#nReg') === '5', 'arquivo ruim não derruba os outros; diferença de total é avisada');

    await p.click('[data-tela=configuracoes]'); await p.click('.ap-op:has([value=dark])'); await p.click('.acento:has([value=vinho])');
    const cores = () => p.evaluate(() => ['--bg', '--card', '--infobg', '--okbg', '--warnbg', '--errbg'].map(v => getComputedStyle(document.documentElement).getPropertyValue(v)).join());
    const manual = await cores(); await p.click('.ap-op:has([value=auto])'); await p.emulateMedia({ colorScheme: 'dark' }); ok(manual === await cores(), 'escuro escolhido e escuro do Windows têm as mesmas cores'); await p.emulateMedia({ colorScheme: 'light' }); await p.click('.ap-op:has([value=dark])');
    trocar = true; await p.reload();
    ok(await p.evaluate(() => document.documentElement.dataset.theme === 'dark' && document.documentElement.style.getPropertyValue('--accent') === '#e08a9e'), 'tema e cor continuam depois de recarregar');
    ok(await T('#versao') === 'v9.9.9', 'versão nova entra ao recarregar');
    ok(await p.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { window.pediu = 1; }; dispatchEvent(e); const v = !instalar.hidden; instalar.click(); return v && window.pediu === 1; }), 'botão «Instalar aplicativo»');
    const cdp = await b.newCDPSession(p), pend = (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.map(i => i.errorId).filter(i => i !== 'in-incognito'); ok(!pend.length, 'navegador aceita instalar ' + pend);
    await new Promise(r => { srv.close(r); srv.closeAllConnections(); });
    await p.goto(url); await ler(certo); await p.click('[data-tela=cadastro]');
    ok(await T('#nReg') === '4' && (await T('#qtdCad')).startsWith('2 fornecedores'), 'sem internet: abre, lê PDF e mantém o cadastro');
    ok(!er.length, 'sem erros de script ' + er);
  } catch (e) { falhas++; console.log('✘ ' + e.message); } finally { await b.close(); srv.close(); fs.rmSync(dir, { recursive: true, force: true }); process.exit(falhas ? 1 : 0); }
});
