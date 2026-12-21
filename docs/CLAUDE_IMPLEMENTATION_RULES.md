# EverMetical — Regras para Implementação com Claude

## Regra 1 — Evoluir a aplicação existente

A aplicação actual é publicada e funcional. Evolui-se de forma progressiva: preservar o que funciona, reutilizar componentes, serviços e lógica, e corrigir o que for necessário. Não se reconstrói do zero. Uma reformulação estrutural só se propõe perante um problema técnico concreto e precisa de aprovação (ver `PADRAO_DESENVOLVIMENTO.md` §2).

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

## Regra 12 — Nunca perder dados

Nunca apagar, substituir ou fundir dados do utilizador sem cópia verificável e confirmação explícita. Operações que alteram várias entidades são atómicas. Alterações de base de dados têm versão numerada e migração que preserva os dados existentes. Nenhum mecanismo de segurança (PIN, impressão digital) é removido, desactivado ou substituído sem autorização explícita.

## Regra 13 — Build obrigatório

Antes de considerar uma etapa concluída:
- typecheck;
- lint;
- formatação (`npm run format:check`);
- testes;
- build.

Nunca se desactivam testes nem regras de lint para obter um CI verde: corrige-se a causa. Distinguir sempre **Implementado**, **Verificado** (verificações executadas) e **Validado** (confirmado no ambiente de utilização real).

## Regra 14 — Mobile obrigatório

Verificar a funcionalidade em viewport móvel.

## Regra 15 — Relatório curto

No final de cada tarefa:
1. feito;
2. testes;
3. pendências;
4. próxima etapa sugerida.

## Regra 16 — Local-first com conta opcional

As funcionalidades financeiras essenciais funcionam sem conta, sem sessão e sem Internet. Nada no arranque depende da autenticação online ou do Supabase para abrir os dados do utilizador (D66).

## Regra 17 — Decisões e documentação no mesmo passo

Cada decisão técnica relevante fica registada em `DECISIONS.md` na mesma entrega que a implementa. Em caso de contradição entre documentos, vale o `PRODUCT_VISION.md`.
