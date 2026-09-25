# EverMetical 2.0 — Dados

## Storage

IndexedDB através de Dexie.

## Entidades

### Profile
- id
- name
- currency
- createdAt
- updatedAt
- preferences

### Account
- id
- name
- type
- initialBalance
- status
- createdAt
- updatedAt

### Category
- id
- name
- type
- icon
- color/token
- status
- isSystem
- createdAt
- updatedAt

### Transaction
- id
- type: income | expense
- amount
- accountId
- categoryId
- date
- note
- createdAt
- updatedAt

### Transfer
- id
- sourceAccountId
- destinationAccountId
- amount
- date
- note
- createdAt

### Budget
- id
- name
- categoryId opcional
- amount
- period
- startDate
- endDate
- status
- createdAt
- updatedAt

### Debt
- id
- direction: payable | receivable
- personName
- originalAmount
- remainingAmount
- dueDate
- status
- note
- createdAt
- updatedAt

### DebtPayment
- id
- debtId
- amount
- accountId
- date
- note
- createdAt

### XitiqueGroup
- id
- name
- contributionAmount
- frequency
- memberCount
- startDate
- status
- note
- createdAt
- updatedAt

### XitiqueContribution
- id
- groupId
- amount
- date
- status
- note
- createdAt

### AppSettings
- id
- theme
- pinEnabled
- onboardingCompleted
- preferences

## Saldos

Não guardar o saldo corrente como única fonte de verdade.

A arquitectura deve escolher entre:
- saldo derivado de operações;
- ou saldo materializado com ledger/transaction log consistente.

Para a primeira versão, a implementação deve privilegiar integridade e simplicidade. Se o volume for pequeno, saldo derivado é aceitável; se performance exigir materialização, ela deve ser actualizada transaccionalmente.

## Índices

Criar índices para consultas frequentes:
- transaction.accountId;
- transaction.categoryId;
- transaction.date;
- budget.categoryId;
- debt.status;
- xitiqueContribution.groupId.

## Migrations

Schema versionado.

Cada versão:
- declara mudança;
- migra dados quando necessário;
- pode ser testada;
- nunca apaga dados silenciosamente.

## Atomicidade

Operações relacionadas devem usar transacções IndexedDB quando aplicável.

Exemplo de transferência:
1. validar;
2. criar transferência;
3. actualizar estruturas necessárias;
4. confirmar operação.

Nunca deixar origem e destino inconsistentes.

## Dinheiro

Representar valores de forma segura. Preferência: unidade inteira mínima quando possível, ou decimal library se houver requisito real de casas decimais.

Para Metical, definir a convenção monetária antes da implementação.

## Backup

Formato:

```json
{
  "app": "EverMetical",
  "formatVersion": 1,
  "exportedAt": "...",
  "data": {}
}
```

Importação deve validar schema e conteúdo.
