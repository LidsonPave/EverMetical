# EverMetical 2.0 — Regras para Implementação com Claude

## Regra 1 — Não remendar a versão antiga

A versão actual é referência. A versão 2 deve ser criada com arquitectura limpa.

## Regra 2 — Não implementar sem especificação

Antes de cada módulo, consultar a documentação.

## Regra 3 — Tarefas pequenas

Cada instrução deve produzir uma alteração verificável.

## Regra 4 — Mostrar ficheiros alterados

Após cada tarefa, informar:
- ficheiros criados;
- ficheiros alterados;
- ficheiros removidos;
- testes executados;
- resultado.

## Regra 5 — Não inventar requisitos

Se existir ambiguidade, marcar `[DECISÃO NECESSÁRIA]`.

## Regra 6 — Não criar código morto

Não deixar ficheiros vazios ou funções não utilizadas.

## Regra 7 — Não duplicar lógica financeira

Cálculos devem possuir uma única implementação de domínio.

## Regra 8 — Não alterar schema sem migration

Toda mudança de IndexedDB deve ser versionada.

## Regra 9 — Testar antes de avançar

Uma fase só avança quando os critérios de aceitação passam.

## Regra 10 — Preservar simplicidade

Não introduzir arquitectura enterprise, microfrontends, backend, API ou bibliotecas sem necessidade.

## Regra 11 — UX primeiro

Uma funcionalidade tecnicamente correcta mas confusa não está pronta.

## Regra 12 — Nunca apagar a versão antiga sem backup

Manter o projecto original intacto durante a reconstrução.

## Regra 13 — Build obrigatório

Antes de considerar uma etapa concluída:
- typecheck;
- lint;
- testes;
- build.

## Regra 14 — Mobile obrigatório

Verificar a funcionalidade em viewport móvel.

## Regra 15 — Relatório curto

No final de cada tarefa:
1. feito;
2. testes;
3. pendências;
4. próxima etapa sugerida.
