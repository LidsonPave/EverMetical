# EverMetical — Roadmap

> **O roadmap oficial é o do [`PRODUCT_VISION.md`](PRODUCT_VISION.md) §11 (quatro fases).** Esta página regista o estado de execução. O plano de reconstrução 2.0 mais abaixo é histórico.

## Fase 1 — Consolidação e versão beta (em curso)

| Etapa | Estado |
| --- | --- |
| Desafios de Poupança (PR #1) | Integrado |
| Correcção da impressão de sincronização (D71) | Em revisão |
| CI verde: lint, testes desactualizados e formatação (D72) | Em curso (falta o ficheiro de dados fictícios de QA) |
| Documentação consolidada e única (D66 a D72) | Em curso |
| Conjunto de dados activo e modo local sem conta (D66) | Por fazer |
| Apresentação antes do registo e categorias opcionais (D68) | Por fazer |
| Conta opcional nas Configurações e ligação segura de dados locais (D66, D70, D73) | Implementado e verificado em CI (PR #5); por validar em telemóvel real; falta a impressão digital após ligação e o onboarding (D68) |
| Validação no telemóvel: modo avião, cópia e restauro, estados vazios e de erro | Por fazer |

## Fases seguintes

Fase 2 (aprender com utilizadores), Fase 3 (Evi, com aprovação prévia de qualquer IA generativa, D69) e Fase 4 (expansão), como no Vision.

---

# Histórico — Roadmap da reconstrução 2.0

## Fase 0 — Especificação
- aprovar documentação;
- fechar decisões;
- congelar escopo inicial.

## Fase 1 — Fundação técnica
- criar Vite + React + TypeScript;
- configurar Tailwind;
- configurar lint/format;
- configurar Vitest;
- configurar router;
- configurar PWA;
- configurar Dexie;
- migrations;
- tokens;
- shell.

**Saída:** aplicação inicia e navega.

## Fase 2 — Dados e domínio
- repositories;
- entidades;
- regras;
- validações;
- testes unitários.

**Saída:** domínio financeiro confiável.

## Fase 3 — Core financeiro
- onboarding;
- contas;
- categorias;
- receitas;
- despesas;
- transferências;
- histórico.

**Saída:** primeira utilização completa.

## Fase 4 — Dashboard e orçamentos
Feita: Início (D49), Orçamentos (D48, D51–D53), avisos (RF14) e Relatórios (D57, 2026-09-26).
- dashboard;
- envelopes;
- alertas;
- indicadores;
- gráficos essenciais.

## Fase 5 — Dívidas e Xitique
Implementar apenas depois da definição final dos modelos.

## Fase 6 — Segurança e dados
Feita (2026-09-26): Configurações (D54), tema escuro (D25), PIN e impressão digital (D55), cópia de segurança com restauro e importação segura (D56).
- PIN;
- backup;
- restauro;
- importação segura.

## Fase 6B — Evi e Colar SMS (D58, D59)
Primeiro inteligência e produto, depois implementação, depois testes, e só depois polimento visual.
1. Especificação (feita em 2026-09-28, proposta): `EVI_PRODUCT_SPEC.md`, `SMS_PARSER_SPEC.md`, `EVI_SMS_TEST_CASES.md`.
2. Evi Guide Engine + mensagens actuais com a voz da Evi + distribuição guiada.
3. Parser genérico + ecrã Colar SMS + revisão + confirmação.
4. Templates reais por operador, a partir de amostras anonimizadas.
5. Correcções aprendidas.
6. Partilhar SMS para a app (Web Share Target).

## Fase 7 — UX/UI
Notas recolhidas nos testes do Lidson (2026-09-26), para rever no polimento:
- deixar claro que uma meta não move dinheiro: só "Dar" põe dinheiro na categoria, e só o que existe no Por distribuir (D51);
- explicar melhor o Por distribuir negativo e como corrigir;
- rever se "Tirar" numa poupança deve ficar escondido atrás de "Preciso de usar este dinheiro".

- refinamento visual;
- responsividade;
- acessibilidade;
- microinterações;
- dark mode: aprovado e feito (D25); rever o acabamento.

## Fase 8 — PWA/offline
- instalação;
- cache;
- actualizações;
- testes offline.

## Fase 9 — Qualidade
- unit;
- integration;
- E2E;
- performance;
- segurança;
- limpeza.

## Fase 10 — Release
- README;
- versão;
- changelog;
- checklist final;
- build de produção.

## Regra

Claude deve receber tarefas pequenas e verificáveis. Não implementar várias fases simultaneamente.
