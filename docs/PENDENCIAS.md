# Pendências e decisões

## Decidido (23/12/2026)
- Menu: área **Central de pagamento** (telas Conversor e Cadastro) e, abaixo, **Configurações** (tema e cor de destaque). Nome da área confirmado pelo Leonardo.
- O Excel mantém o formato da ferramenta antiga: abas Geral, Fornecedores e Impostos, por empresa, com subtotais.
- Corrigido em relação à ferramenta antiga: valores a partir de R$ 100 mil saíam com «Valor da Duplicata» zerado.
- Filtro no Conversor (1.1.0): setinha no título tira linhas e «Colunas» tira colunas. As colunas escolhidas ficam guardadas; o filtro de linhas zera ao limpar ou reabrir, para nenhuma conta sumir por filtro esquecido. A conferência com o total do PDF é sempre sobre tudo o que foi lido.

## Falta decidir
- (nada no momento)

## Ideias
- **Entrar no Flow, o sistema da empresa** (pedido em 30/12/2026, plano futuro): documento para a TI em `docs/integracao-flow.md`. Por ser a ferramenta mais simples, serve de piloto.
- Versão nova: apertar F5 várias vezes na mesma aba pode manter a versão antiga (o navegador reaproveita o `app.js`); abrir em outra aba resolve. Já acontecia na 1.0.0. Ver se vale um aviso «Há versão nova».
