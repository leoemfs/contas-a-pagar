---
description: Monta a mensagem pronta para abrir uma sessão nova
argument-hint: "[assunto da próxima sessão]"
---
Monte a mensagem para o Leonardo colar numa sessão nova deste repositório, sobre: $ARGUMENTS
(se vier vazio, use o próximo item da fila de `docs/PENDENCIAS.md`).

Antes, confira em silêncio se tudo foi enviado (`git status`, nada sem push), se há PR aberto desta sessão e o que já está decidido.

O app dá nome à sessão pelas primeiras palavras: a primeira linha da mensagem é **só o nome**. Mesmo assunto, mesmo nome; assunto novo, nome novo.

Responda só com:
- **«Mescle antes:»** + link, se houver PR aberto;
- o bloco abaixo, com no máximo 12 linhas e sem histórico da conversa:

```
<nome da sessão>
Projeto: Contas a Pagar. Leia o CLAUDE.md e docs/PENDENCIAS.md e siga o método.
Tarefa: <uma ou duas frases>
Tamanho: <P | M | G> — <motivo>
Já decidido: <decisões, prévia aprovada, PR>
Falta decidir: <perguntas, ou «nada»>
Arquivos: <planilhas a anexar de novo, se precisar>
```

- se a sessão atual já pode ser arquivada ou o que falta (critérios do `/encerrar-sessao`).
