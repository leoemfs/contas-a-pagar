/* Tema e cor de destaque. Carregado no <head>, antes de desenhar a tela, para não piscar a cor errada.
   As cinco cores são as mesmas do Repasse Médico. Cada pessoa escolhe a sua: fica só neste navegador. */
(function () {
  const CHAVE = 'contasPagar.aparencia', PADRAO = { tema: 'auto', cor: 'azul' };
  const CORES = {
    azul: { nome: 'Azul institucional', claro: ['#1f5f99', '#2b74b8'], escuro: ['#5fa3e3', '#7db7ee'] },
    petroleo: { nome: 'Petróleo', claro: ['#0e6670', '#13808b'], escuro: ['#4fb3bd', '#72c7cf'] },
    verde: { nome: 'Verde', claro: ['#2d6a3e', '#388450'], escuro: ['#6cc28a', '#8fd3a6'] },
    grafite: { nome: 'Grafite', claro: ['#44505f', '#56657a'], escuro: ['#a3b1c2', '#bcc8d6'] },
    vinho: { nome: 'Vinho', claro: ['#8c2f45', '#a63b55'], escuro: ['#e08a9e', '#eaa5b5'] }
  };
  const TEMAS = { auto: ['Automático', 'Segue o Windows'], light: ['Claro', 'Fundo branco'], dark: ['Escuro', 'Cansa menos a vista'] };
  const sistema = matchMedia('(prefers-color-scheme: dark)');
  let atual = { ...PADRAO };
  try {
    const g = JSON.parse(localStorage.getItem(CHAVE)) || {};
    if (Object.hasOwn(TEMAS, g.tema)) atual.tema = g.tema;
    if (Object.hasOwn(CORES, g.cor)) atual.cor = g.cor;
  } catch (e) { /* sem escolha guardada: fica o padrão */ }
  function aplicar() {
    const el = document.documentElement, cor = CORES[atual.cor];
    if (atual.tema === 'auto') el.removeAttribute('data-theme'); else el.setAttribute('data-theme', atual.tema);
    const escuro = atual.tema === 'dark' || (atual.tema === 'auto' && sistema.matches), [c1, c2] = escuro ? cor.escuro : cor.claro;
    el.style.setProperty('--accent', c1); el.style.setProperty('--accent2', c2); el.style.setProperty('--info', c1);
    el.style.setProperty('--nav-ativo', cor.claro[0]);
  }
  sistema.addEventListener('change', aplicar);
  aplicar();
  window.Aparencia = {
    CORES, TEMAS,
    get atual() { return { ...atual }; },
    mudar(novo) { atual = { ...atual, ...novo }; aplicar(); try { localStorage.setItem(CHAVE, JSON.stringify(atual)); } catch (e) { /* vale até fechar */ } },
    padrao() { this.mudar(PADRAO); }
  };
})();
