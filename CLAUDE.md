# Contas a Pagar — regras de trabalho

Aplicação que roda só no navegador (PWA, GitHub Pages). Hoje faz uma coisa: transforma o PDF «Relatório Central de Pagamento» (SOULMV) em planilha.
O dono, Leonardo, **não é desenvolvedor**: usa, testa e pede melhorias. Responda em **português simples e curto**, com uma recomendação clara.

## Por onde começar (economia)
1. Leia `docs/PENDENCIAS.md`: decisões e o que falta decidir.
2. Procure com `grep` o trecho exato e abra só os arquivos do item.

## Arquivos
- `js/leitura-pdf.js` lê o PDF; `js/planilha.js` monta o Excel; `js/cadastro.js` guarda os nomes; `js/filtro.js` escolhe as linhas e colunas que saem; `js/aparencia.js` tema e cor; `js/app.js` as telas.
- `sw.js`: arquivo novo no app entra na lista `ARQUIVOS`, senão não abre sem internet.
- Versão: `VERSAO` em `js/app.js`.
- Teste: `node test/app.js` (PDF fictício, precisa do Playwright).

## Tamanho do pedido (dizer em uma linha antes de construir)
- **P**: texto, cor, ajuste pontual. Sem prévia.
- **M**: regra, tela pequena. Prévia se mexe na tela. Testes do que mudou + 1 que cubra o caso.
- **G**: tela ou módulo novo. Prévia sempre, em sessão nova.

Prévia: perguntar antes se **navegável** ou **simples**. Só construir depois de aprovada. Ideia nova no meio de outra tarefa: anotar em `docs/PENDENCIAS.md`.

## Identidade visual
- Três ferramentas **independentes** com a **mesma identidade**: Repasse Médico, Central do Faturamento e Contas a Pagar. Sem código ou dados em comum em tempo de uso.
- A referência é o Repasse Médico: `src/styles.css` e `docs/padrao-de-telas.md` de lá (área → tela → aba). Copiar de lá antes de inventar.

## Regras do projeto
- Nada é enviado para fora do navegador; sem CDN.
- **Dados reais nunca vão para o GitHub** (PDFs, planilhas, cadastro exportado). O repositório é público. Testes usam dados fictícios.
- Toda leitura é conferida com o total impresso no PDF. Mudou a leitura: comparar também com um PDF real, fora do Git.
- O endereço `leoemfs.github.io` é dividido com os outros apps: tudo que é guardado começa com `contasPagar.`.
- Não inventar regra financeira: confirmar com o Leonardo e registrar em `docs/PENDENCIAS.md`.

## Git
- PR para `main`. PR só de documentação o Claude pode mesclar. PR com código: só quando o Leonardo pedir.
