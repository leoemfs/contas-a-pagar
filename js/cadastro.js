/* Cadastro de nomes: cada nome da coluna Fornecedor é um fornecedor (F) ou um imposto (I). Fica só neste navegador.
   O arquivo de exportação tem o mesmo formato da ferramenta antiga (HTML), para trazer o cadastro de lá. */
const CHAVE = 'contasPagar.cadastro';
export const TIPOS = { F: 'Fornecedor', I: 'Imposto' };
export const limpar = n => String(n).replace(/\s+/g, ' ').trim();
/** Mesmo nome com ou sem acento, maiúsculas ou espaços a mais. */
export const chave = n => limpar(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

const nomes = new Map();   // chave → { nome, tipo }
try { for (const { nome, tipo } of JSON.parse(localStorage.getItem(CHAVE)) || []) if (TIPOS[tipo]) nomes.set(chave(nome), { nome, tipo }); } catch (e) { console.warn('Cadastro guardado ilegível:', e); }

function guardar() {
  try { localStorage.setItem(CHAVE, JSON.stringify([...nomes.values()])); }
  catch (e) { throw new Error('O navegador não deixou guardar o cadastro. Exporte o JSON antes de fechar.'); }
}
export const lista = () => [...nomes.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
export const buscar = n => nomes.get(chave(n)) || null;
export const tipoDe = n => nomes.get(chave(n))?.tipo || '';

export function adicionar(nome, tipo) {
  const n = limpar(nome), ja = buscar(n);
  if (!n) throw new Error('Digite um nome antes de cadastrar.');
  if (ja) throw new Error(`«${ja.nome}» já está cadastrado como ${TIPOS[ja.tipo].toLowerCase()}.`);
  nomes.set(chave(n), { nome: n, tipo }); guardar();
}
export function alterar(antigo, nome, tipo) {
  const n = limpar(nome), k0 = chave(antigo), k = chave(n);
  if (!n) throw new Error('O nome não pode ficar vazio.');
  if (k !== k0 && nomes.has(k)) throw new Error(`«${nomes.get(k).nome}» já está cadastrado.`);
  nomes.delete(k0); nomes.set(k, { nome: n, tipo }); guardar();
}
export function excluir(nome) { nomes.delete(chave(nome)); guardar(); }

export function exportar() {
  const de = t => lista().filter(n => n.tipo === t).map(n => n.nome);
  return { app: 'central-pagamento', versao: 1, exportadoEm: new Date().toISOString(), fornecedores: de('F'), impostos: de('I') };
}
/** Só acrescenta: nome que já existe fica como está. */
export function importar(j) {
  if (!Array.isArray(j?.fornecedores) || !Array.isArray(j?.impostos)) throw new Error('Este arquivo não é um cadastro exportado por esta ferramenta.');
  let novos = 0, repetidos = 0;
  for (const [l, tipo] of [[j.fornecedores, 'F'], [j.impostos, 'I']]) for (const x of l) {
    const nome = limpar(x); if (!nome) continue;
    if (buscar(nome)) repetidos++; else { nomes.set(chave(nome), { nome, tipo }); novos++; }
  }
  guardar();
  return { novos, repetidos };
}
