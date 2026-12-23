import { lerPdf, conferir, centavos } from './leitura-pdf.js';
import { gerarExcel } from './planilha.js';
import * as Cadastro from './cadastro.js';
import { COLUNAS, filtrar, colunaFora, colunasQueSaem, limparLinhas, desenharFiltros, fecharFiltro, iniciarFiltro } from './filtro.js';

const VERSAO = '1.1.0', POR_PAGINA = 100;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reais = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inteiro = n => n.toLocaleString('pt-BR');
const plural = (n, um, varios) => `${inteiro(n)} ${n === 1 ? um : varios}`;
const mensagem = (id, texto, tipo) => { $(id).textContent = texto; $(id).className = 'msg' + (tipo ? ' txt-' + tipo : ''); };
const etiqueta = t => t ? `<span class="tipo ${t}">${Cadastro.TIPOS[t]}</span>` : '';
const lembrar = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('contasPagar.' + k)); localStorage.setItem('contasPagar.' + k, JSON.stringify(v)); } catch (e) { return null; } };
function baixar(blob, nome) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nome; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ---------- Telas: menu lateral e guias do topo ---------- */
const TELAS = { conversor: ['Conversor', 'Central de pagamento'], cadastro: ['Cadastro', 'Central de pagamento'], configuracoes: ['Configurações', 'Controle operacional'] };
let abertas = ['conversor'], tela = '';
function mostrarTela() {
  const k = location.hash.slice(1);
  tela = Object.hasOwn(TELAS, k) ? k : 'conversor';
  if (!abertas.includes(tela)) abertas.push(tela);
  for (const t in TELAS) $('tela-' + t).hidden = t !== tela;
  $('titulo').textContent = TELAS[tela][0]; $('area').textContent = TELAS[tela][1].toUpperCase();
  document.querySelectorAll('.nav a[data-tela]').forEach(a => {
    const on = a.dataset.tela === tela;
    a.classList.toggle(a.classList.contains('nav-sub') ? 'on' : 'ativo', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  desenharGuias();
}
function desenharGuias() {
  $('abasTopo').innerHTML = abertas.map(t => `<span class="aba-topo${t === tela ? ' on' : ''}" data-guia="${t}" role="link" tabindex="0"${t === tela ? ' aria-current="page"' : ''}>${TELAS[t][0]}${t === 'conversor' ? '' : `<button type="button" class="aba-fechar" data-fechar="${t}" aria-label="Fechar ${TELAS[t][0]}">×</button>`}</span>`).join('');
}
$('abasTopo').addEventListener('click', e => {
  const x = e.target.closest('[data-fechar]')?.dataset.fechar, g = e.target.closest('[data-guia]')?.dataset.guia;
  if (x) {
    const i = abertas.indexOf(x); abertas.splice(i, 1);
    if (x === tela) location.hash = abertas[i - 1]; else desenharGuias();
  } else if (g) location.hash = g;
});
$('abasTopo').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.guia) location.hash = e.target.dataset.guia; });
addEventListener('hashchange', mostrarTela);

function recolherMenu(sim) { $('shell').classList.toggle('recolhido', sim); $('btnMenu').setAttribute('aria-expanded', !sim); }
const alternarMenu = () => { const sim = !$('shell').classList.contains('recolhido'); recolherMenu(sim); lembrar('menuRecolhido', sim); };
recolherMenu(lembrar('menuRecolhido') ?? innerWidth < 760);
$('btnMenu').onclick = alternarMenu;
addEventListener('keydown', e => { if (e.ctrlKey && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b') { e.preventDefault(); alternarMenu(); } });
$('navArea').onclick = e => {
  e.preventDefault();
  const abrir = $('navSubs').hidden;
  $('navSubs').hidden = !abrir; $('navArea').setAttribute('aria-expanded', abrir); $('navArea').querySelector('.nav-seta').textContent = abrir ? '▾' : '▸';
};

/* ---------- Conversor ---------- */
// linhas: tudo que foi lido; saem: o que passa pelo filtro e vai para a planilha.
let linhas = [], saem = [], arquivos = [], pagina = 0, lendo = false;
function andamento(texto, parte) {
  $('andamento').hidden = !texto; $('andamentoTxt').textContent = texto || '';
  const p = Math.round((parte || 0) * 100), b = $('andamento').querySelector('.barra');
  b.setAttribute('aria-valuenow', p); b.firstElementChild.style.width = p + '%';
}
async function lerArquivos(escolhidos) {
  if (lendo) return;
  const pdfs = [...escolhidos].filter(f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf');
  if (!pdfs.length) return mensagem('status', 'Escolha arquivos em formato PDF.', 'err');
  fecharFiltro(); lendo = true; $('solta').classList.add('lendo'); $('limpar').disabled = $('exportar').disabled = true; mensagem('status', '');
  const repetidos = [];
  for (const [i, f] of pdfs.entries()) {
    const id = `${f.name}|${f.size}|${f.lastModified}`, de = pdfs.length > 1 ? ` (arquivo ${i + 1} de ${pdfs.length})` : '';
    if (arquivos.some(a => a.id === id && !a.erro)) { repetidos.push(f.name); continue; }
    arquivos = arquivos.filter(a => a.id !== id);
    andamento(`Abrindo ${f.name}${de}…`, 0);
    try {
      const r = await lerPdf(f, (n, t) => andamento(`Lendo ${f.name}${de}: página ${n} de ${t}`, n / t));
      if (!r.linhas.length) throw new Error('Nenhum registro reconhecido. Confirme se é o Relatório Central de Pagamento.');
      linhas = linhas.concat(r.linhas);
      arquivos.push({ id, nome: f.name, qtd: r.linhas.length, ignoradas: r.ignoradas, total: r.total, ...conferir(r) });
    } catch (e) {
      console.error(e);
      arquivos.push({ id, nome: f.name, erro: /^Nenhum registro/.test(e.message) ? e.message : e.name === 'PasswordException' ? 'O PDF tem senha.' : 'Não foi possível ler este arquivo: ' + e.message });
    }
  }
  andamento(''); lendo = false; $('solta').classList.remove('lendo'); $('limpar').disabled = false;
  if (repetidos.length) mensagem('status', `Já estava na lista e não foi somado de novo: ${repetidos.join(', ')}.`, 'warn');
  pagina = 0; desenhar();
}
function desenharArquivos() {
  $('arqs').innerHTML = arquivos.map(a => {
    if (a.erro) return `<li><b>${esc(a.nome)}</b><span class="badge err">Não lido</span><p>${esc(a.erro)}</p></li>`;
    const selo = a.confere === null ? '<span class="badge warn">PDF sem linha de total</span>' : a.confere ? '<span class="badge ok">Confere com o total do PDF</span>' : '<span class="badge err">Não confere com o total do PDF</span>';
    return `<li><span><b>${esc(a.nome)}</b> <span class="muted">${plural(a.qtd, 'registro', 'registros')} · R$ ${reais(a.aberto)} em aberto</span></span>${selo}`
      + (a.confere === false ? `<p>O PDF informa R$ ${reais(a.total.aberto)} em aberto e R$ ${reais(a.total.dup)} em duplicatas; foram lidos R$ ${reais(a.aberto)} e R$ ${reais(a.dup)}.</p>` : '')
      + (a.ignoradas ? `<p>${plural(a.ignoradas, 'linha com formato inesperado ficou', 'linhas com formato inesperado ficaram')} de fora.</p>` : '') + '</li>';
  }).join('');
}
function desenharConversor() {
  desenharArquivos();
  $('resultado').hidden = !linhas.length;
  saem = filtrar(linhas);
  const contar = lista => { const q = { F: 0, I: 0, '': 0, aberto: 0 }; for (const l of lista) { q[Cadastro.tipoDe(l.forn)]++; q.aberto += l.aberto; } q.aberto = centavos(q.aberto); return q; };
  const lidos = contar(linhas), q = saem === linhas ? lidos : contar(saem);
  const numero = (id, n, de, f = inteiro) => { $(id).textContent = f(n); $(id + 'De').textContent = n === de ? '' : `de ${f(de)} lidos`; };
  numero('nReg', saem.length, linhas.length); numero('nF', q.F, lidos.F); numero('nI', q.I, lidos.I); numero('nSem', q[''], lidos['']);
  numero('nAberto', q.aberto, lidos.aberto, n => 'R$ ' + reais(n));
  $('nSemCx').classList.toggle('pend', q[''] > 0);
  liberarExportar(); desenharFiltros(); desenharPagina();
}
const celula = (l, k) => k === 'venc' ? l.vencTxt : k === 'tipo' ? etiqueta(Cadastro.tipoDe(l.forn)) : k === 'dup' || k === 'aberto' ? reais(l[k]) : esc(l[k]);
const liberarExportar = () => { $('exportar').disabled = lendo || !saem.length || !colunasQueSaem().length; };
function desenharPagina() {
  const ini = pagina * POR_PAGINA, parte = saem.slice(ini, ini + POR_PAGINA);
  $('corpoReg').innerHTML = parte.map(l => `<tr>${COLUNAS.map(c => `<td class="${c.n ? 'n' : ''}${colunaFora(c.k) ? ' fora' : ''}">${celula(l, c.k)}</td>`).join('')}</tr>`).join('')
    || `<tr><td colspan="${COLUNAS.length}" class="vazio">Nenhum registro com esses filtros.</td></tr>`;
  $('pagTxt').textContent = parte.length ? `${inteiro(ini + 1)} a ${inteiro(ini + parte.length)} de ${inteiro(saem.length)}` : '';
  $('pagAnt').disabled = pagina === 0; $('pagProx').disabled = ini + POR_PAGINA >= saem.length;
}
const mudarPagina = d => { pagina += d; desenharPagina(); $('corpoReg').closest('.tw').scrollTop = 0; };
$('pagAnt').onclick = () => mudarPagina(-1); $('pagProx').onclick = () => mudarPagina(1);
$('limpar').onclick = () => { limparLinhas(); fecharFiltro(); linhas = []; arquivos = []; pagina = 0; mensagem('status', ''); desenhar(); };
$('exportar').onclick = async () => {
  const abas = [['Geral', saem], ['Fornecedores', saem.filter(l => Cadastro.tipoDe(l.forn) === 'F')], ['Impostos', saem.filter(l => Cadastro.tipoDe(l.forn) === 'I')]], tirados = linhas.length - saem.length;
  $('exportar').disabled = true;
  try {
    const d = new Date(), dia = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    baixar(await gerarExcel(abas, colunasQueSaem()), `central_pagamento_${dia}.xlsx`);
    mensagem('status', `Excel gerado: ${abas.map(([n, l]) => `${n} (${inteiro(l.length)})`).join(', ')}.` + (tirados ? ` ${plural(tirados, 'registro ficou', 'registros ficaram')} de fora pelo filtro.` : ''), 'ok');
  } catch (e) { console.error(e); mensagem('status', 'Não foi possível gerar o Excel: ' + e.message, 'err'); }
  liberarExportar();
};
iniciarFiltro(() => linhas, () => { pagina = 0; desenharConversor(); });
const solta = $('solta');
solta.onclick = () => $('arquivo').click();
solta.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('arquivo').click(); } };
$('arquivo').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) lerArquivos(f); };
// Soltar fora do quadro não pode trocar a página pelo PDF.
for (const ev of ['dragover', 'drop']) addEventListener(ev, e => e.preventDefault());
for (const ev of ['dragenter', 'dragover']) solta.addEventListener(ev, () => solta.classList.add('over'));
for (const ev of ['dragleave', 'drop']) solta.addEventListener(ev, () => solta.classList.remove('over'));
solta.addEventListener('drop', e => lerArquivos(e.dataTransfer.files));

/* ---------- Cadastro ---------- */
let pendentes = [], vistos = [], editando = null;
function desenharCadastro() {
  const k = Cadastro.chave($('busca').value), filtro = $('filtroTipo').value, todos = Cadastro.lista();
  vistos = todos.filter(n => (!filtro || n.tipo === filtro) && (!k || Cadastro.chave(n.nome).includes(k)));
  $('corpoCad').innerHTML = vistos.map((n, i) => `<tr><td>${esc(n.nome)}</td><td>${etiqueta(n.tipo)}</td><td class="act"><button type="button" class="sec mini" data-editar="${i}" aria-label="Editar ${esc(n.nome)}">Editar</button></td></tr>`).join('')
    || `<tr><td colspan="3" class="vazio">${todos.length ? 'Nenhum nome encontrado com esse filtro.' : 'Nenhum nome cadastrado. Cadastre acima ou traga o seu cadastro em «Importar JSON».'}</td></tr>`;
  const nF = todos.filter(n => n.tipo === 'F').length;
  $('qtdCad').textContent = `${plural(nF, 'fornecedor', 'fornecedores')}, ${plural(todos.length - nF, 'imposto', 'impostos')}`;
  const porNome = new Map();
  for (const l of linhas) if (!Cadastro.tipoDe(l.forn)) { const c = Cadastro.chave(l.forn), p = porNome.get(c) || { nome: l.forn, qtd: 0 }; p.qtd++; porNome.set(c, p); }
  pendentes = [...porNome.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  $('cxPend').hidden = $('navPend').hidden = !pendentes.length;
  $('qtdPend').textContent = $('navPend').textContent = inteiro(pendentes.length);
  $('corpoPend').innerHTML = pendentes.map((p, i) => `<tr><td>${esc(p.nome)}</td><td class="n">${inteiro(p.qtd)}</td><td class="act"><button type="button" class="sec mini" data-pend="${i}" data-tipo="F">Fornecedor</button><button type="button" class="sec mini" data-pend="${i}" data-tipo="I">Imposto</button></td></tr>`).join('');
}
function avisarBusca() {
  const v = $('busca').value, ja = Cadastro.buscar(v), k = Cadastro.chave(v);
  if (!k) mensagem('msgCad', '');
  else if (ja) mensagem('msgCad', `Já cadastrado como ${Cadastro.TIPOS[ja.tipo].toLowerCase()}.`, 'warn');
  else {
    const n = Cadastro.lista().filter(x => Cadastro.chave(x.nome).includes(k)).length;
    mensagem('msgCad', n ? `${plural(n, 'nome parecido', 'nomes parecidos')} na lista abaixo. Confira antes de cadastrar.` : 'Não encontrado. Pode cadastrar.', n ? '' : 'ok');
  }
}
function cadastrar(nome, tipo) {
  try { Cadastro.adicionar(nome, tipo); mensagem('msgCad', `«${Cadastro.limpar(nome)}» cadastrado como ${Cadastro.TIPOS[tipo].toLowerCase()}.`, 'ok'); return true; }
  catch (e) { mensagem('msgCad', e.message, 'warn'); return false; }
  finally { desenhar(); }
}
$('busca').oninput = () => { avisarBusca(); desenharCadastro(); };
$('filtroTipo').onchange = desenharCadastro;
document.querySelectorAll('[data-novo]').forEach(b => b.onclick = () => { if (cadastrar($('busca').value, b.dataset.novo)) { $('busca').value = ''; desenharCadastro(); } $('busca').focus(); });
$('corpoPend').onclick = e => { const b = e.target.closest('[data-pend]'); if (b) cadastrar(pendentes[+b.dataset.pend].nome, b.dataset.tipo); };
$('corpoCad').onclick = e => {
  const b = e.target.closest('[data-editar]'); if (!b) return;
  editando = vistos[+b.dataset.editar].nome;
  $('edNome').value = editando; $('edTipo').value = Cadastro.tipoDe(editando); $('edErro').textContent = '';
  $('dlgNome').showModal();
};
$('edCancelar').onclick = () => $('dlgNome').close();
$('dlgNome').querySelector('form').onsubmit = e => {
  e.preventDefault();
  try { Cadastro.alterar(editando, $('edNome').value, $('edTipo').value); $('dlgNome').close(); mensagem('msgCad', 'Alteração salva.', 'ok'); }
  catch (er) { $('edErro').textContent = er.message; }
  desenhar();
};
$('edExcluir').onclick = () => {
  if (!confirm(`Excluir «${editando}» do cadastro?`)) return;
  try { Cadastro.excluir(editando); $('dlgNome').close(); mensagem('msgCad', `«${editando}» excluído do cadastro.`, 'ok'); }
  catch (er) { $('edErro').textContent = er.message; }
  desenhar();
};
$('exportarJson').onclick = () => baixar(new Blob([JSON.stringify(Cadastro.exportar(), null, 2)], { type: 'application/json' }), 'cadastro_central_pagamento.json');
$('importarJson').onclick = () => $('arquivoJson').click();
$('arquivoJson').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    let j; try { j = JSON.parse(await f.text()); } catch (er) { throw new Error('O arquivo não é um JSON válido.'); }
    const r = Cadastro.importar(j);
    mensagem('msgCad', `Importação concluída: ${plural(r.novos, 'nome novo', 'nomes novos')}, ${plural(r.repetidos, 'já existia e ficou como estava', 'já existiam e ficaram como estavam')}.`, 'ok');
  } catch (er) { mensagem('msgCad', er.message, 'err'); }
  e.target.value = ''; desenhar();
};

/* ---------- Configurações ---------- */
function desenharAparencia() {
  const { tema, cor } = Aparencia.atual;
  $('opTema').innerHTML = Object.entries(Aparencia.TEMAS).map(([k, [n, d]]) => `<label class="ap-op"><input type="radio" name="tema" value="${k}"${k === tema ? ' checked' : ''}><span class="ap-mini mini-${k}" aria-hidden="true"><i></i><i></i></span><b>${n}</b><small>${d}</small></label>`).join('');
  $('opCor').innerHTML = Object.entries(Aparencia.CORES).map(([k, c]) => `<label class="acento${k === cor ? ' on' : ''}"><input type="radio" name="cor" value="${k}"${k === cor ? ' checked' : ''}><i style="background:${c.claro[0]}"></i><span class="small">${c.nome}</span></label>`).join('');
}
$('tela-configuracoes').addEventListener('change', e => {
  if (!['tema', 'cor'].includes(e.target.name)) return;
  Aparencia.mudar({ [e.target.name]: e.target.value });
  document.querySelectorAll('.acento').forEach(l => l.classList.toggle('on', l.firstElementChild.checked));
});
$('aparenciaPadrao').onclick = () => { Aparencia.padrao(); desenharAparencia(); };

/* ---------- Instalação (PWA) ---------- */
let pedido = null;
const instalado = matchMedia('(display-mode: standalone)').matches;
$('sobreInst').textContent = instalado ? 'Aberto como aplicativo' : 'Aberto no navegador';
addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedido = e; $('instalar').hidden = false; });
addEventListener('appinstalled', () => { $('instalar').hidden = true; $('sobreInst').textContent = 'Instalado neste computador'; });
$('instalar').onclick = async () => { const p = pedido; pedido = null; $('instalar').hidden = true; await p?.prompt(); };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('Abertura sem internet indisponível:', e));

function desenhar() { desenharConversor(); desenharCadastro(); }
$('versao').textContent = 'v' + VERSAO; $('sobreVersao').textContent = VERSAO;
desenharAparencia(); desenhar(); mostrarTela();
