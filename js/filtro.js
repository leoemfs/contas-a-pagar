/* O que sai na planilha: filtro de linhas (setinha no título da coluna) e escolha das colunas.
   As colunas tiradas ficam guardadas no navegador. O filtro de linhas não: um filtro esquecido esconderia contas. */
import * as Cadastro from './cadastro.js';
const CHAVE = 'contasPagar.colunasFora', MAX_LISTA = 200;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const chaves = new Map(), nomes = new Map();   // nome do PDF → chave do cadastro; chave → primeiro nome visto
const chaveDe = n => { let k = chaves.get(n); if (k === undefined) { k = Cadastro.chave(n); chaves.set(n, k); if (!nomes.has(k)) nomes.set(k, n); } return k; };
const mes = t => { const d = new Date(t); return d.getUTCFullYear() * 100 + d.getUTCMonth(); };

// lista: marca e desmarca valores; faixa: «De» e «Até»; soTela: não existe na planilha.
export const COLUNAS = [
  { k: 'conta', t: 'Conta', n: true, lista: true },
  { k: 'empresa', t: 'Empresa', n: true, lista: true, rot: v => 'Empresa ' + v },
  { k: 'doc', t: 'Nr.Doc.', lista: true },
  { k: 'parc', t: 'Parc.', n: true, lista: true },
  { k: 'forn', t: 'Fornecedor', lista: true, val: l => chaveDe(l.forn), rot: v => nomes.get(v) ?? v },
  { k: 'venc', t: 'Vencimento', lista: true, faixa: 'date', val: l => mes(l.venc), rot: v => MESES[v % 100] + '/' + Math.floor(v / 100) },
  { k: 'dias', t: 'Dias em atraso', n: true, faixa: 'number' },
  { k: 'dup', t: 'Valor da duplicata', n: true, faixa: 'number' },
  { k: 'aberto', t: 'Valor em aberto', n: true, faixa: 'number' },
  { k: 'tipo', t: 'Tipo', lista: true, soTela: true, val: l => Cadastro.tipoDe(l.forn), rot: v => Cadastro.TIPOS[v] || 'Sem cadastro' }
];
for (const c of COLUNAS) { c.val ??= l => l[c.k]; c.rot ??= String; }
const daPlanilha = COLUNAS.filter(c => !c.soTela), coluna = k => COLUNAS.find(c => c.k === k), rotulo = (c, v) => c.rot(v) || '(vazio)';

const vazio = () => ({ tirados: new Set(), de: '', ate: '' }), filtros = {}, fora = new Set();
for (const c of COLUNAS) filtros[c.k] = vazio();
try { for (const k of JSON.parse(localStorage.getItem(CHAVE)) || []) if (daPlanilha.some(c => c.k === k)) fora.add(k); } catch (e) { /* sem escolha guardada: saem todas */ }
const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify([...fora])); } catch (e) { /* vale até fechar */ } };

const ativo = k => filtros[k].tirados.size > 0 || filtros[k].de !== '' || filtros[k].ate !== '';
const limite = (c, v) => c.faixa === 'date' ? Date.parse(v) : +v;
/** Linhas que passam pelos filtros; «exceto» ignora o filtro de uma coluna. */
export function filtrar(linhas, exceto) {
  const testes = COLUNAS.filter(c => c.k !== exceto && ativo(c.k)).map(c => {
    const f = filtros[c.k], de = f.de === '' ? -Infinity : limite(c, f.de), ate = f.ate === '' ? Infinity : limite(c, f.ate);
    return l => !(f.tirados.size && f.tirados.has(c.val(l))) && (!c.faixa || (l[c.k] >= de && l[c.k] <= ate));
  });
  return testes.length ? linhas.filter(l => testes.every(t => t(l))) : linhas;
}
export const colunaFora = k => fora.has(k);
export const colunasQueSaem = () => daPlanilha.filter(c => !fora.has(c.k)).map(c => c.k);
export const limparLinhas = () => { for (const c of COLUNAS) filtros[c.k] = vazio(); };

/* ---------- Tela ---------- */
let linhasDe = () => [], aoMudar = () => { }, aberta = null, busca = '', visiveis = [];
export function desenharFiltros() {
  $('cabecReg').innerHTML = COLUNAS.map(c => `<th class="${c.n ? 'n' : ''}${fora.has(c.k) ? ' fora' : ''}"><button type="button" class="th${ativo(c.k) ? ' com' : ''}" data-col="${c.k}" aria-haspopup="dialog" title="Filtrar ${c.t}"><span>${c.t}</span><i aria-hidden="true">▼</i></button></th>`).join('');
  const data = v => v.split('-').reverse().join('/'), numero = v => (+v).toLocaleString('pt-BR');
  const etiquetas = COLUNAS.filter(c => ativo(c.k)).map(c => {
    const f = filtros[c.k], r = c.faixa === 'date' ? data : numero, p = [];
    if (f.tirados.size) p.push(f.tirados.size <= 2 ? 'sem ' + [...f.tirados].map(v => rotulo(c, v)).join(' e ') : `${f.tirados.size.toLocaleString('pt-BR')} itens tirados`);
    if (f.de !== '') p.push('de ' + r(f.de)); if (f.ate !== '') p.push('até ' + r(f.ate));
    return `<span class="chip">${c.t}: ${esc(p.join(', '))}<button type="button" data-limpa="${c.k}" aria-label="Limpar filtro de ${c.t}">×</button></span>`;
  });
  if (fora.size) etiquetas.push(`<span class="chip">Colunas fora: ${daPlanilha.filter(c => fora.has(c.k)).map(c => c.t).join(', ')}<button type="button" data-limpa="_col" aria-label="Voltar todas as colunas">×</button></span>`);
  $('filtrosAtivos').innerHTML = etiquetas.length ? etiquetas.join('') + '<button type="button" class="sec mini" data-limpa="_tudo">Limpar tudo</button>' : '<span class="muted">Clique no título de uma coluna para escolher o que sai na planilha.</span>';
}
const caixaColuna = (k, texto) => `<input type="checkbox" data-sai="${k}"${fora.has(k) ? '' : ' checked'}><span>${texto}</span>`;
function abrir(k, alvo) {
  aberta = k; busca = '';
  const p = $('popFiltro'), c = coluna(k), f = filtros[k];
  const campo = (id, t, v) => `<label class="campo">${t}<input type="${c.faixa}" step="any" id="${id}" value="${v}"></label>`;
  p.innerHTML = (c ? `<h3>${c.t}</h3>`
    + (c.faixa ? `<div class="dupla">${campo('fDe', 'De', f.de)}${campo('fAte', 'Até', f.ate)}</div>` : '')
    + (c.lista ? `${c.faixa ? '' : '<input type="search" id="fBusca" autocomplete="off" placeholder="Pesquisar" aria-label="Pesquisar nesta coluna">'}<div class="lista" id="fLista"></div>` : '')
    + (c.soTela ? '' : `<label class="sai">${caixaColuna(k, 'Esta coluna sai na planilha')}</label>`)
    : `<h3>Colunas que saem na planilha</h3><div class="lista">${daPlanilha.map(x => `<div class="op"><label>${caixaColuna(x.k, x.t)}</label></div>`).join('')}</div>`)
    + `<div class="dlg-botoes"><button type="button" class="sec mini" data-limpa="${k}">${c ? 'Limpar filtro' : 'Marcar todas'}</button><button type="button" class="mini" data-fecha>Pronto</button></div>`;
  p.setAttribute('aria-label', c ? 'Filtro de ' + c.t : 'Colunas que saem na planilha');
  if (c?.lista) desenharLista();
  p.hidden = false;
  const r = alvo.getBoundingClientRect(), b = p.getBoundingClientRect();
  p.style.left = Math.max(8, Math.min(r.left, innerWidth - b.width - 8)) + 'px';
  p.style.top = Math.max(8, Math.min(r.bottom + 4, innerHeight - b.height - 8)) + 'px';
  p.querySelector('input').focus({ preventScroll: true });
}
function desenharLista() {
  const c = coluna(aberta), f = filtros[aberta], qtd = new Map(), k = Cadastro.chave(busca);
  for (const l of filtrar(linhasDe(), aberta)) { const v = c.val(l); qtd.set(v, (qtd.get(v) || 0) + 1); }
  for (const v of f.tirados) if (!qtd.has(v)) qtd.set(v, 0);   // tirado aqui e escondido por outro filtro: continua à vista
  visiveis = [...qtd].filter(([v]) => !k || Cadastro.chave(rotulo(c, v)).includes(k))
    .sort(([a], [b]) => typeof a === 'number' && typeof b === 'number' ? a - b : rotulo(c, a).localeCompare(rotulo(c, b), 'pt-BR', { numeric: true }));
  const marcados = visiveis.filter(([v]) => !f.tirados.has(v)).length, topo = $('fLista').scrollTop, resto = visiveis.length - MAX_LISTA;
  $('fLista').innerHTML = visiveis.length ? `<div class="op todos"><label><input type="checkbox" id="fTodos"${marcados === visiveis.length ? ' checked' : ''}><span>${k ? 'Todos os encontrados' : 'Todos'}</span></label></div>`
    + visiveis.slice(0, MAX_LISTA).map(([v, n], i) => `<div class="op"><label><input type="checkbox" data-op="${i}"${f.tirados.has(v) ? '' : ' checked'}><span>${esc(rotulo(c, v))}</span></label><small>${n.toLocaleString('pt-BR')}</small><button type="button" class="sec" data-so="${i}">só este</button></div>`).join('')
    + (resto > 0 ? `<div class="op muted">Mais ${resto.toLocaleString('pt-BR')}. Pesquise para encontrar.</div>` : '') : '<div class="op muted">Nada encontrado.</div>';
  if ($('fTodos')) $('fTodos').indeterminate = marcados > 0 && marcados < visiveis.length;
  $('fLista').scrollTop = topo;
}
export function fecharFiltro(devolverFoco) {
  const k = aberta; if (!k) return;
  aberta = null; $('popFiltro').hidden = true;
  if (devolverFoco) (k === '_col' ? $('btnColunas') : document.querySelector(`[data-col="${k}"]`))?.focus({ preventScroll: true });
}
function limpar(k) {
  if (k === '_col' || k === '_tudo') { fora.clear(); guardar(); }
  if (k === '_tudo') limparLinhas(); else if (coluna(k)) filtros[k] = vazio();
  fecharFiltro(true); aoMudar();
}
/** linhas: função que devolve as linhas lidas; mudou: chamada a cada mudança no filtro. */
export function iniciarFiltro(linhas, mudou) {
  linhasDe = linhas; aoMudar = mudou;
  const p = $('popFiltro'), marcar = (v, sim) => filtros[aberta].tirados[sim ? 'delete' : 'add'](v);
  p.addEventListener('input', ({ target: t }) => {
    if (t.id === 'fBusca') { busca = t.value; desenharLista(); }
    else if (t.id === 'fDe' || t.id === 'fAte') { filtros[aberta][t.id === 'fDe' ? 'de' : 'ate'] = t.value; aoMudar(); }
  });
  p.addEventListener('change', ({ target: t }) => {
    if (t.dataset.sai) { fora[t.checked ? 'delete' : 'add'](t.dataset.sai); guardar(); return aoMudar(); }
    const i = t.dataset.op;
    if (t.id === 'fTodos') for (const [v] of visiveis) marcar(v, t.checked);
    else if (i) marcar(visiveis[+i][0], t.checked);
    else return;
    aoMudar(); desenharLista(); (i ? p.querySelector(`[data-op="${i}"]`) : $('fTodos'))?.focus({ preventScroll: true });
  });
  p.addEventListener('click', ({ target: t }) => {
    if ('fecha' in t.dataset) fecharFiltro(true);
    else if (t.dataset.limpa) limpar(t.dataset.limpa);
    else if (t.dataset.so) {
      const c = coluna(aberta), i = t.dataset.so, v = visiveis[+i][0];
      filtros[aberta].tirados = new Set(linhasDe().map(c.val).filter(x => x !== v));
      aoMudar(); desenharLista(); p.querySelector(`[data-so="${i}"]`)?.focus({ preventScroll: true });
    }
  });
  const alternar = (k, alvo) => aberta === k ? fecharFiltro() : abrir(k, alvo);
  $('cabecReg').onclick = e => { const b = e.target.closest('[data-col]'); if (b) alternar(b.dataset.col, b); };
  $('btnColunas').onclick = () => alternar('_col', $('btnColunas'));
  $('filtrosAtivos').onclick = e => { if (e.target.dataset.limpa) limpar(e.target.dataset.limpa); };
  document.addEventListener('pointerdown', e => { if (aberta && !e.target.closest('#popFiltro,[data-col],#btnColunas')) fecharFiltro(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharFiltro(true); });
  $('cabecReg').closest('.tw').addEventListener('scroll', () => fecharFiltro());
  for (const ev of ['resize', 'hashchange']) addEventListener(ev, () => fecharFiltro());
}
