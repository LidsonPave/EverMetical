> **Substituído em 2026-12-21.** A visão e os princípios oficiais do produto estão em [`PRODUCT_VISION.md`](PRODUCT_VISION.md) (versão 1.2) e o modo de desenvolver em [`PADRAO_DESENVOLVIMENTO.md`](PADRAO_DESENVOLVIMENTO.md). Onde este texto divergir (por exemplo, conta online), vale o documento oficial. Mantém-se como referência histórica.

# EverMetical 2.0 — Produto

## 1. Visão

EverMetical é uma PWA de finanças pessoais, offline-first e mobile-first, orientada ao contexto de Moçambique.

O produto deve ajudar uma pessoa a responder rapidamente:

- Quanto dinheiro tenho?
- Onde está o meu dinheiro?
- Quanto recebi?
- Quanto gastei?
- Em que gastei?
- Quanto posso gastar?
- O que devo ou tenho a receber?
- Como estão os meus envelopes/orçamentos?

## 2. Público-alvo

Pessoas que querem organizar finanças pessoais sem conhecimentos de contabilidade.

## 3. Contexto

O produto deve lidar naturalmente com:
- Metical;
- dinheiro físico;
- M-Pesa;
- e-Mola;
- contas bancárias;
- outras carteiras;
- Xitique;
- Dívidas.

O EverMetical não é um banco e não executa pagamentos reais.

## 4. Princípios

1. Simples primeiro.
2. Mobile-first.
3. Offline-first.
4. Dados do utilizador em primeiro lugar.
5. Poucos passos para tarefas frequentes.
6. Português simples.
7. Feedback imediato.
8. Consistência visual.
9. Sem funcionalidades apenas por parecerem sofisticadas.
10. A complexidade técnica nunca deve ser transferida para o utilizador.

## 5. Primeira utilização

O primeiro utilizador deve:
1. entender o produto;
2. concluir configuração inicial;
3. criar a primeira conta;
4. informar saldo inicial, se aplicável;
5. chegar ao dashboard;
6. conseguir registar a primeira despesa/receita.

## 6. Diferenciação

Dívidas e Xitique são funcionalidades de contexto local importantes, mas não devem dominar o dashboard.

## 7. Fora do escopo da primeira versão

- processamento real de M-Pesa/e-Mola;
- integração bancária;
- pagamentos;
- crédito;
- contabilidade empresarial;
- multiutilizador;
- servidor obrigatório;
- sincronização cloud obrigatória.

## 8. Critério de produto pronto

O produto só é considerado pronto quando:
- os fluxos críticos funcionam;
- os dados persistem correctamente;
- funciona offline;
- é instalável;
- possui backup/restauro;
- possui estados de erro/vazio/loading;
- funciona bem no telemóvel;
- não existem placeholders;
- não existem erros de consola nos fluxos normais;
- a documentação corresponde ao código.
