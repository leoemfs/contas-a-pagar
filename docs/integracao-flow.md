# Contas a Pagar dentro do Flow — documento para a TI

> Registrado em 30/12/2026, a pedido do Leonardo. **Plano futuro: nada disto foi construído.** O que está em «Como é hoje» foi conferido no código; o que está em «Proposta» depende da TI e do Flow, que não foi analisado aqui.

**Objetivo:** abrir a ferramenta por dentro do Flow, o sistema da empresa, com o login do Flow e os dados em um backend nos servidores da empresa, sem depender do GitHub para funcionar.

O mesmo plano vale para três ferramentas **independentes** (Central do Faturamento, Repasse Médico e Contas a Pagar). Cada uma tem o seu documento e pode entrar no Flow em momento diferente.

## Como é hoje
- Só front-end: `index.html`, `css/`, `js/`, `lib/` (pdf.js 5.6.205 e JSZip 3.10.1), `icones/`, `sw.js` e `manifest.webmanifest`. **Não tem etapa de montagem**: publicar é copiar esses arquivos.
- Entrada: PDF «Relatório Central de Pagamento» (SOULMV). Saída: Excel e cadastro em JSON.
- Os PDFs e os valores lidos ficam só na memória e somem ao fechar.

### Onde ficam os dados
Só no `localStorage`:

| Chave | Conteúdo | Vai para o servidor? |
|---|---|---|
| `contasPagar.cadastro` | Nomes marcados como fornecedor ou imposto | **Sim**: é a única base que vale compartilhar |
| `contasPagar.colunasFora` | Colunas retiradas da planilha | Não, é preferência |
| `contasPagar.aparencia` | Tema e cor | Não, é preferência |

### Onde trocar para o backend
`js/cadastro.js` é o único que grava o cadastro. A leitura do PDF (`js/leitura-pdf.js`) e a montagem do Excel (`js/planilha.js`) não mudam. É a ferramenta mais simples das três e **serve de piloto** para testar login, publicação e API do Flow com pouco risco.

## Proposta: três fases
| Fase | O que muda | O que a TI faz | O que muda no app |
|---|---|---|---|
| **1. Hospedar** | O app abre em um endereço interno, por um item de menu do Flow. Os dados continuam onde estão hoje | Publica os arquivos estáticos com https e coloca o acesso atrás do login do Flow | Nada ou quase nada |
| **2. Backend** | Os dados saem do navegador e vão para o banco da empresa; todos veem o mesmo, na hora | API, banco, perfis, backup | Troca só a camada que grava e lê; telas e regras ficam |
| **3. Integração** | O app busca direto do MV o que hoje vem de arquivo | Consultas ou serviço de leitura do MV | Importação automática no lugar do arquivo |

Cada fase funciona sozinha. Recomendação: começar pela 1 e só passar à 2 com o login do Flow definido.

## Fase 1: requisitos do servidor
- Servidor de arquivos estáticos (IIS, Nginx, Apache ou o próprio Flow). Não precisa de Node, PHP ou banco.
- **https com certificado aceito pelos computadores da empresa.** Em http comum (fora de `localhost`) o navegador desliga recursos que o app usa ou vai usar: instalação como aplicativo, abertura sem internet e acesso a pastas.
- Tipos de arquivo: `.html` text/html, `.js` e `.mjs` text/javascript, `.webmanifest` application/manifest+json, todos em UTF-8. O IIS costuma não conhecer `.mjs` e `.webmanifest`: cadastrar.
- `index.html`, `sw.js` e `versao.json` (quando existirem) com `Cache-Control: no-cache`, para a versão nova chegar.
- Cada ferramenta em uma pasta própria (ex.: `/apps/contas-a-pagar/`). Os caminhos do app são relativos; não precisa de regra de reescrita.
- Navegador: Edge ou Chrome atualizado. O app não chama nenhum endereço externo; o servidor pode ficar sem saída para a internet.
- **Abrir em aba própria ou no mesmo endereço do Flow.** Dentro de um quadro (iframe) de outro endereço, o navegador bloqueia a escolha de pastas e separa os dados guardados.
- Se houver política de segurança (CSP): há um único estilo e script próprios em arquivos separados; o pdf.js usa um worker da mesma pasta. Permitir `'self'` em `script-src` e `worker-src`, e `blob:` e `data:` para downloads e fontes do PDF; conferir em homologação.
- **O endereço definitivo deve ser decidido antes.** O navegador guarda os dados por endereço: ao mudar, cada pessoa faz backup no antigo e restaura no novo.

## Fase 2: backend (ponto de partida para a TI)
Pode ser feito na tecnologia que o Flow já usa. O app precisa de poucas operações, em JSON:

| Operação | Para quê |
|---|---|
| `GET /api/contas-a-pagar/eu` | Usuário do Flow, perfil e unidades permitidas |
| `GET /api/contas-a-pagar/{base}?desde=N` | Ler uma base inteira ou só o que mudou depois da versão N |
| `POST /api/contas-a-pagar/lote` | Gravar ou excluir vários registros de uma vez, **em uma transação** (tudo ou nada) |
| `GET /api/contas-a-pagar/{base}/{chave}/historico` | Quem mudou, quando, antes e depois |

Regras que o app espera:
- **Controle de versão por registro.** Cada gravação informa a versão que leu; se outra pessoa mudou no meio, a API responde 409 com a versão atual e o app deixa escolher. Nunca sobrescrever em silêncio.
- **O usuário vem do login do Flow**, nunca de um nome digitado. Permissão conferida no servidor, em toda chamada.
- Exclusão lógica (marcar como excluído) e histórico que não pode ser editado.
- Datas em `AAAA-MM-DD`, competência em `AAAA-MM`, valores decimais (nunca texto).

Banco, para começar simples e sem prender o app a um banco específico:
```
registro  (app, base, chave, conteudo_json, versao, excluido, atualizado_por, atualizado_em)   chave única: app + base + chave
historico (id, app, base, chave, acao, antes_json, depois_json, usuario, data_hora)
acesso    (usuario_flow, app, perfil, unidade)
```
Bases que precisarem de relatório ou consulta pesada podem virar tabelas próprias depois.

## Segurança e LGPD
- Trata nomes de fornecedores e valores a pagar. O cadastro guarda só nome e tipo; nome de fornecedor pode ser de pessoa física. O PDF não deve ser enviado ao servidor sem necessidade.
- Só rede interna ou VPN, https, backup diário com teste de restauração e registro de acesso.
- Separar homologação e produção. Testar com dados fictícios.
- Os repositórios no GitHub são **públicos**: têm só código e documentação. Endereços internos, senhas, chaves e dados reais ficam com a TI, fora deles. Com a hospedagem na empresa, avaliar deixar os repositórios privados ou levar o código para o servidor de código da empresa.

## Migração
1. Cada pessoa exporta o backup no endereço antigo.
2. Exportar o cadastro em JSON na tela Cadastro e importar no endereço novo (fase 1) ou no banco (fase 2). Se mais de uma pessoa tiver cadastro, juntar antes e decidir os nomes com tipos diferentes.
3. Conferir as quantidades e totais dos dois lados antes de liberar.
4. Deixar o endereço antigo só com um aviso do endereço novo.

## Atualização de versão
Copiar os arquivos da pasta do projeto (versão em `VERSAO`, no `js/app.js`). Sugestão: publicar primeiro em homologação, o Leonardo confere, a TI copia para produção e guarda a versão anterior para poder voltar.

## O que a TI precisa responder
- O Flow é feito em quê, e como ele abre outro sistema: item de menu, aba nova ou quadro (iframe)?
- Como o app recebe o usuário logado (sessão, token, AD/SSO)? O Flow já tem perfis e unidades por usuário?
- Qual servidor, banco e endereço interno? Já existe certificado?
- Quem publica versões novas, e como: cópia de pasta ou processo automático?
- O acesso é só na rede interna ou também por VPN?
- Qual a política de backup, retenção e registro de acesso?
- Na fase 3: dá para ler o MV por consulta ou serviço, e quem autoriza?

## Regra para o que for construído daqui em diante
- Não escrever o endereço do site fixo no código.
- Manter gravação e leitura em um lugar só do código, para trocar pelo backend sem mexer nas telas.
- Todo registro novo com chave estável, quem mudou e quando.
