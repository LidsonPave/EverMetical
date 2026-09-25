# EverMetical 2.0 — Arquitectura

## 1. Modelo

Frontend PWA local-first.

```text
React UI
   ↓
Screens / Components
   ↓
Application hooks / state
   ↓
Domain services
   ↓
Repositories
   ↓
Dexie
   ↓
IndexedDB
```

## 2. Estrutura

```text
src/
├── app/
│   ├── App.tsx
│   ├── router.tsx
│   └── providers/
├── components/
│   ├── ui/
│   ├── finance/
│   └── feedback/
├── features/
│   ├── dashboard/
│   ├── transactions/
│   ├── accounts/
│   ├── budgets/
│   ├── debts/
│   ├── xitique/
│   ├── reports/
│   ├── onboarding/
│   └── settings/
├── domain/
│   ├── models/
│   ├── services/
│   └── rules/
├── data/
│   ├── db/
│   ├── repositories/
│   └── migrations/
├── stores/
├── hooks/
├── lib/
│   ├── currency/
│   ├── dates/
│   ├── security/
│   └── validation/
├── styles/
└── types/
```

## 3. Feature-first

Cada funcionalidade deve concentrar UI, hooks e lógica específica próximos uns dos outros.

Regras financeiras compartilhadas ficam em domain/services.

## 4. Repositories

Os ecrãs nunca chamam Dexie directamente.

Exemplo conceptual:

```text
TransactionScreen
 → useTransactions()
 → transactionService
 → transactionRepository
 → Dexie
```

## 5. Estado

Zustand:
- preferências;
- estado de UI;
- sessão local;
- filtros temporários.

IndexedDB:
- contas;
- movimentos;
- categorias;
- orçamentos;
- dívidas;
- Xitique;
- perfil;
- dados persistentes.

## 6. React Query

Não é necessária inicialmente porque não existe backend remoto.

Se sincronização cloud for adicionada no futuro, avaliar TanStack Query nessa fase.

## 7. Router

React Router pode ser utilizado para navegação e rotas protegidas.

## 8. Formulários

React Hook Form + Zod.

## 9. Erros

DomainError / ValidationError / StorageError / SecurityError, ou equivalente.

A UI transforma erros em mensagens amigáveis.

## 10. Princípio de dependência

UI depende de serviços.
Serviços dependem de repositories/interfaces.
Repositories dependem de Dexie.

Domain não deve depender de React.

## 11. Performance

- lazy loading para funcionalidades secundárias;
- memoização apenas quando medida necessária;
- listas virtualizadas somente se o volume justificar;
- imagens optimizadas;
- bundle analisado no build.

## 12. Código

Não criar ficheiros vazios.

Não criar abstrações antes de existir necessidade.

Não duplicar regras de cálculo entre dashboard, relatórios e histórico.
