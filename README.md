# Contas a Pagar

Transforma o PDF **Relatório Central de Pagamento** (SOULMV) em planilha do Excel, direto no navegador. Pode ser instalado como aplicativo e funciona sem internet.

**Abrir:** https://leoemfs.github.io/contas-a-pagar/

- **Conversor**: solte um ou mais PDFs, confira os totais e exporte. O Excel traz as abas Geral, Fornecedores e Impostos, separadas por empresa. A setinha no título de cada coluna tira linhas da planilha; o botão «Colunas» tira colunas inteiras.
- **Cadastro**: diz quais nomes são fornecedores e quais são impostos. Pode ser exportado e importado em JSON.
- **Configurações**: tema, cor de destaque e instalação.

Os arquivos são lidos no próprio computador; nada é enviado. O cadastro fica guardado só no navegador: exporte o JSON de vez em quando como cópia de segurança.

Teste: `node test/app.js`. Bibliotecas em `lib/`: pdf.js 5.6.205 (Apache 2.0) e JSZip 3.10.1 (MIT).
