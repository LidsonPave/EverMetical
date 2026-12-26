# EverMetical 2.0 — Dados

## Storage

IndexedDB através de Dexie.

## Conjuntos de dados (D66, D73)

Cada identidade tem a sua base IndexedDB, com o mesmo esquema: `evermetical` (só neste telemóvel, sem conta) e `evermetical-account-<id>` (uma por conta). Um marcador em `localStorage` (`evermetical:dataset:v1`) diz qual abrir. Nenhuma base é renomeada, copiada em segredo, migrada à força ou apagada pela abertura da app. A sondagem só abre nomes listados por `indexedDB.databases()` e sem número de versão (nunca cria nem actualiza). Se o marcador se perder, a sondagem encontra as bases existentes e, havendo várias com dados, o utilizador escolhe. A ligação de dados locais a uma conta copia numa única transacção para uma base vazia, verifica a impressão e as contagens, e só então muda o marcador; o diário da operação (`evermetical:link-journal:v1`) guarda apenas nomes e passos. A versão do esquema continua a ser a mesma (Dexie v8) e as cópias de segurança de versões anteriores continuam a abrir.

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

### Budget — removida pela D22 (ver "Modelo aprovado — D22" no fim)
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

### Debt (D23)
- id
- direction: payable | receivable
- personName
- originalAmount (centavos; total combinado, sem juros)
- dueDate?
- categoryId (devo: categoria própria "Dívida: <pessoa>"; devem-me: "Dinheiro emprestado")
- status: open | settled | archived
- note?
- createdAt
- updatedAt

Quanto falta = originalAmount − movimentos ligados (`source = { module: 'debt', refId }`): despesas (devo) ou `debt_in` (devem-me). Não há `remainingAmount` nem `DebtPayment`: cada pagamento é um movimento.

### XitiqueGroup (D24)
- id
- name
- contributionAmount (centavos, por volta)
- frequency: weekly | biweekly | monthly
- memberCount (= número de voltas)
- startDate (data da 1.ª volta)
- myTurn (1…memberCount, ou null = ainda não sei)
- categoryId ("Xitique: <nome>" no grupo Compromissos)
- status: active | archived
- note?
- createdAt
- updatedAt

As voltas são calculadas (data da 1.ª volta + frequência). Não há tabela `XitiqueContribution`: cada quota paga é um movimento `expense` e o recebimento um `xitique_payout`, ambos com `source = { module: 'xitique', refId, round }`.

### SavingsChallenge e SavingsDeposit (D65, versão 8)
- `savingsChallenges` (`id, status`): nome, descrição, `targetAmount`, `mode`, `fixedAmount?`, datas, `savingsAccountId`, `cells[]` (`id`, `amount`, `color`) e `status` (`active` | `archived`).
- `savingsDeposits` (`id, challengeId, transferId, &activeCellId`): `cellId`, `amount`, `sourceAccountId`, `transferId`, `reversalTransferId?`, `date`, `status` (`active` | `reversed`) e `activeCellId` (igual a `cellId` só enquanto activo; índice único).
- `Transfer.source?` (`module: 'savings'`, `refId`, `cellId`, `reversal?`) liga a transferência ao desafio.
- O estado de cada quadrado e o progresso são calculados dos depósitos activos; nada disso é guardado.

### AppSettings
- id
- theme: system | light | dark (D25; por defeito system = Automático)
- pinEnabled
- pin? { hash, salt, iterations, length } (D55; nunca o PIN em texto)
- biometricCredentialId? (WebAuthn, D55)
- lockAfterSeconds? (0 | 60 | 300)
- pinFailures?, pinLockedUntil? (tentativas erradas)
- lastBackupAt? (D56)
- onboardingCompleted
- displayName? (nome do perfil, até 40 letras)
- avatar? (foto do perfil: JPEG 256×256 em data URL, só neste telemóvel)
- onboardingAnswers?
- preferences
- smsLearning? (D61: sugestões personalizadas; sem valor = ligado)

### SmsRule (D61)
- id
- kind: category | origin | movement
- keyType: counterparty | service
- key (nome normalizado do comerciante/contraparte, ou o serviço)
- label (o que aparece nas Configurações)
- value (categoryId, ou expense | income | transfer)
- streak (confirmações seguidas com o mesmo valor; usada a partir de 2)
- updatedAt
Nunca guarda o SMS, valores, datas, referências nem telefones.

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

Versões: 1 configurações · 2 orçamento (D22) · 3 dívidas (D23) · 4 Xitique (D24) · 5 tema escuro (D25: `theme` "light" guardado por defeito passa a "system") · 6 Colar SMS (D59: índice `imported.refHash` em movimentos e transferências) · 7 sugestões personalizadas (D61: tabela `smsRules`, índice único `[kind+keyType+key]`).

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

## Modelo aprovado — D22
As entidades Account, Category e Transaction foram actualizadas, CategoryGroup e MonthlyAssignment foram acrescentadas e Budget foi removida. A definição completa está em `D22_MODELO_ORCAMENTO.md` §7, que prevalece sobre as secções acima em caso de diferença. Valores em centavos inteiros (D27) e saldos derivados (D26).
