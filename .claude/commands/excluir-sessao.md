---
description: Se não houver nada aberto, arquiva esta sessão
disable-model-invocation: true
---
O Leonardo digitou este comando: já é a autorização para arquivar **esta** sessão.

1. Confira em silêncio os 5 pontos do `/encerrar-sessao`.
2. Algo aberto, ou conferência que falhou: **não arquive**. Responda **«Ainda não:»** + o que falta. Pare.
3. Nada aberto: pegue o id e o nome desta sessão com `get_session` (sem `session_id`), escreva **«Arquivando «<nome>»: nada pendente.»** e chame `archive_session` com esse id. É a última ação.

Arquive só esta sessão, nunca outra. Arquivar não apaga: fica só para leitura e pode ser desarquivada.
Se a ferramenta não existir, peça para arquivar pelo menu da sessão no app.
