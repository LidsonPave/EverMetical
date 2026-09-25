# EverMetical 2.0 — Testes

## 1. Objectivo

Nenhuma funcionalidade financeira é considerada pronta apenas porque funciona manualmente num cenário.

## 2. Unit tests

Testar:
- cálculos;
- validações;
- regras de orçamento;
- estados de dívida;
- cálculos de saldo;
- filtros;
- formatação.

Ferramenta recomendada: Vitest.

## 3. Component tests

Testar componentes críticos:
- formulários;
- MoneyDisplay;
- TransactionItem;
- BudgetCard;
- AccountCard;
- estados de erro/vazio.

## 4. Integration tests

Testar:
- criar receita → saldo;
- criar despesa → saldo;
- transferência;
- editar movimento;
- eliminar movimento;
- orçamento;
- dívida + pagamento;
- Xitique.

## 5. E2E

Playwright pode ser usado para fluxos críticos:
- onboarding;
- primeira despesa;
- primeira receita;
- transferência;
- backup/restauro;
- instalação/fluxo offline quando o ambiente permitir.

## 6. Casos críticos

### Receita
1000 MT numa conta com 500 MT → saldo 1500 MT.

### Despesa
200 MT → saldo 1300 MT.

### Transferência
500 MT A → B:
- A diminui 500;
- B aumenta 500;
- receitas/despesas não mudam.

### Eliminação
Eliminar despesa deve restaurar correctamente o saldo/indicadores.

### Edição
Alterar 100 para 150 deve aplicar apenas a diferença correcta.

### Backup
Exportar → limpar ambiente de teste → importar → dados equivalentes.

### Offline
Desactivar rede → abrir → criar movimento → fechar/reabrir → dados permanecem.

## 7. Quality gates

Antes de cada release:
- TypeScript sem erros;
- lint sem erros críticos;
- testes passam;
- build passa;
- sem erros de consola em fluxos críticos;
- PWA válida;
- responsividade verificada;
- backup/restauro verificados.

## 8. Teste manual mobile

Testar pelo menos:
- Chrome Android;
- instalação;
- teclado;
- scroll;
- orientação;
- navegação inferior;
- modal/bottom sheet;
- estados vazios;
- mensagens.
