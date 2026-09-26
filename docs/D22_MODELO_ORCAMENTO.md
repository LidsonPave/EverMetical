# D22 — Modelo de orçamento

> Estado: **aprovado em 2026-09-26**, com os ajustes do responsável do projecto (DN1, DN1-b, DN3, DN7, DN10).
> Este documento é a fonte de verdade do modelo de orçamento. Actualiza `DATABASE.md` (entidades), `REQUIREMENTS.md` (RF13) e fecha as decisões D22, D26 e D27 em `DECISIONS.md`.
> Pontos ainda em aberto estão marcados `[DECISÃO NECESSÁRIA]`.

---

## 1. Referência e identidade

O **YNAB** é a referência para o **comportamento financeiro** do orçamento: dinheiro que já existe, "Por distribuir", cada metical com uma categoria, categorias como envelopes, saldo não gasto que permanece disponível, cobertura de categorias que ultrapassaram o disponível, metas e atribuição mensal, tudo calculado a partir de dinheiro real.

O EverMetical **não copia** o YNAB: nem a identidade visual, nem os textos, nem a UX. Tem identidade própria (D29, D43, D45), UX própria e contexto moçambicano — MT, M-Pesa, e-Mola, Xitique, Dívidas e funcionamento offline.

## 2. A ideia em uma frase

**Só se distribui dinheiro que já existe. Cada metical recebe uma categoria até o "Por distribuir" chegar a zero; o que não se gasta continua disponível no mês seguinte.**

## 3. Conceitos (termos da interface)

| Conceito | Na interface | O que é |
|---|---|---|
| Conta | **Contas** | *Onde* está o dinheiro: Carteira, M-Pesa, e-Mola, banco. |
| Categoria | **Categoria** (o envelope) | *Para que* serve o dinheiro. Um gasto sai sempre de uma categoria. |
| Grupo | **Grupo** | Organiza categorias: 🏠 Necessidades, 🚨 Emergência, 💰 Economias, 🎮 Lazer. |
| Por distribuir | **Por distribuir** | Dinheiro que já entrou mas ainda não tem missão. O objectivo é chegar a **0 MT**. |
| Distribuído | **Distribuído** | Quanto foi posto numa categoria num mês. |
| Gasto | **Gasto** | Soma dos gastos da categoria no mês. |
| Disponível | **Disponível** | Quanto ainda se pode gastar na categoria. Passa para o mês seguinte. |
| Meta | **Meta** | Quanto a categoria precisa (por mês, ou até uma data). |

A categoria **é** o envelope. A entidade `Budget` deixa de existir (§7).

## 4. Fórmulas

"Hoje" é sempre um parâmetro dos cálculos (nunca lido directamente do relógio dentro do domínio), para os cálculos serem testáveis.

Só contam movimentos com **data ≤ hoje** (DN3). Para cada categoria `c` e mês `m`:

```
gasto(c, m)       = soma dos movimentos da categoria c com data no mês m e data ≤ hoje
                    (gastos negativos, reembolsos positivos)
transitado(c, m)  = máx( disponível(c, m−1), 0 )
disponível(c, m)  = transitado(c, m) + distribuído(c, m) + gasto(c, m)
```

```
Por distribuir = entradas com data ≤ hoje (receitas, saldos iniciais, ajustes, recebimentos de Xitique)
               − tudo o que foi distribuído (em qualquer mês, incluindo meses futuros)
               + negativos de categorias que ficaram por cobrir em meses anteriores (valor ≤ 0; DN1-b)
```

### Invariante financeiro (teste obrigatório)

```
Σ saldos das contas (movimentos com data ≤ hoje)
  = Por distribuir + Σ disponível no mês actual + Σ distribuído em meses futuros
```

Verificado por teste depois de cada operação. Transferências entre contas não mudam nenhum destes números.

## 5. Exemplo (em meticais)

**Setembro**
- Carteira 2 000 e M-Pesa 3 000 (saldos iniciais) → **Por distribuir: 5 000**.
- Distribuir: Alimentação 2 500, Transporte 1 000, Energia/Água 500, Fundo de emergência 1 000 → **Por distribuir: 0**.
- Gastos: Alimentação 2 700 → disponível **−200** ("Gastaste mais 200 MT"); Transporte 800 → disponível **200**.
- Cobrir: mover 200 do Fundo de emergência → Alimentação **0**, Fundo de emergência **800**.
- Invariante: contas 5 000 − 2 700 − 800 = **1 500** = 0 + (0 + 200 + 500 + 800) ✓

**Outubro**
- Salário de 8 000 → **Por distribuir: 8 000**. Transporte começa com **200** (transitou).

**Movimento futuro (DN3)**
- A 26 de Setembro regista-se a renda de 3 000 com data 5 de Outubro. Até 5 de Outubro não altera contas, disponível nem Por distribuir, e aparece marcada como **futura**. A 5 de Outubro passa a contar no mês de Outubro.

## 6. Regras de negócio

| ID | Regra |
|---|---|
| RO-01 | Uma receita entra numa conta e aumenta o **Por distribuir**. Nunca entra directamente numa categoria. |
| RO-02 | Um gasto sai de uma conta **e** de uma categoria de gasto. Não existem gastos sem categoria. |
| RO-03 | Um gasto pode deixar a categoria negativa temporariamente; não é bloqueado. A categoria mostra "Gastaste mais" com cor **e** texto (D43) e oferece **Cobrir**. |
| RO-04 | Distribuir altera o *distribuído* de uma categoria num mês. O valor pode ser editado a qualquer momento. |
| RO-05 | Cobrir ou mover dinheiro entre categorias = diminuir o distribuído de uma e aumentar o da outra, no mesmo mês, numa única transacção. O total não muda. |
| RO-06 | O disponível positivo passa para o mês seguinte. O negativo **nunca** passa para o mês seguinte: se não for coberto até ao fim do mês, a categoria começa o mês seguinte a 0 e o valor é descontado do Por distribuir, com mensagem visível (DN1, DN1-b). |
| RO-07 | Pode distribuir-se para meses futuros; esse dinheiro sai já do Por distribuir. |
| RO-08 | Movimentos com data futura são permitidos, identificados visualmente como futuros e **não contam** em saldos, disponível nem Por distribuir antes da data (DN3). |
| RO-09 | Transferências entre contas não alteram Por distribuir, distribuído, gasto nem disponível. |
| RO-10 | O saldo inicial de uma conta é um movimento próprio (`opening_balance`): aumenta o Por distribuir e **não** conta como receita nos indicadores. |
| RO-11 | Corrigir o saldo de uma conta cria um movimento de **ajuste** (`adjustment`), visível no histórico, que aumenta ou diminui o Por distribuir. Não conta como receita nem despesa. |
| RO-12 | Editar ou eliminar um movimento antigo recalcula os meses seguintes (os números são derivados). |
| RO-13 | Uma categoria com disponível diferente de zero não pode ser eliminada: primeiro move-se o dinheiro. Uma categoria com movimentos é **arquivada**, não apagada. |
| RO-14 | O invariante da §4 é verdadeiro depois de qualquer operação. |
| RO-15 | Se o Por distribuir ficar negativo, a app mostra-o em destaque com a acção para corrigir. |
| RO-16 | O recebimento do Xitique é uma operação própria (`xitique_payout`): aumenta a conta e o Por distribuir, **não** conta como receita nos indicadores (DN10). |
| RO-17 | O pagamento de uma quota de Xitique é um gasto na categoria do grupo de Xitique, registado quando efectivamente pago; a quota só fica paga se o movimento existir (DN10). |

### Estados de uma categoria (cor + texto + ícone)

Prioridade: Gastaste mais → Falta para a meta → Vazia → Em dia (`src/domain/budget/categoryState.ts`).

| Estado | Condição | Texto (exemplo) |
|---|---|---|
| Gastaste mais | disponível < 0 | "Gastaste mais 200 MT" |
| Falta para a meta | tem meta e o distribuído do mês é menor do que o necessário | "Setembro: faltam 300 MT para a meta" (com a barra "No total: X de Y") |
| Em dia | meta cumprida (mesmo com o disponível a 0, se o dinheiro foi gasto como planeado), ou disponível > 0 sem meta | "Disponível" |
| Vazia | disponível = 0 e sem meta | — |

### Metas

| Tipo | Exemplo | Quanto é preciso este mês |
|---|---|---|
| Por mês (`monthly`) | "Energia/Água: 500 MT por mês" | 500 − distribuído(mês) |
| Até uma data (`by_date`) | "Estudos: 6 000 MT até Janeiro" | (6 000 − transitado) ÷ meses que faltam, incluindo o actual, arredondado ao metical para cima (D52; nunca mais do que falta), menos o já distribuído no mês. Depois do mês da meta, pede tudo o que falta. |

## 7. Entidades

### Convenções
- **Dinheiro (D27):** inteiros em **centavos** (1 MT = 100 centavos). Nunca decimais na base de dados.
- **Datas de movimentos:** `'AAAA-MM-DD'` em hora local. **Mês:** `'AAAA-MM'`. Carimbos técnicos (`createdAt`, `updatedAt`) em ISO 8601.
- **Saldos e números do orçamento (D26):** **derivados** dos movimentos e distribuições. Se um teste de desempenho o exigir (referência: 5 anos × 150 movimentos por mês), criar um resumo mensal actualizado na mesma transacção.

### Account
`id`, `name`, `type` (`cash | mpesa | emola | bank | other`), `status` (`active | archived`), `sortOrder`, `createdAt`, `updatedAt`.
O antigo `initialBalance` é substituído por um movimento `opening_balance` (RO-10).

### CategoryGroup (nova)
`id`, `name`, `icon`, `sortOrder`, `isSystem`, `status` (`active | archived`), `createdAt`, `updatedAt`.

### Category
`id`, `groupId` (obrigatório em `expense`; `null` em `income`), `name`, `type` (`expense | income`), `icon`, `status` (`active | archived`), `isSystem`, `sortOrder`, meta opcional (`targetType?` `monthly | by_date`, `targetAmount?`, `targetMonth?`), `createdAt`, `updatedAt`.
- `expense` = categoria de gasto (envelope; recebe distribuições).
- `income` = origem da receita (Salário, Biscate, Venda…), só para relatórios; nunca recebe distribuições.

### Transaction
`id`, `type`, `amount` (centavos **com sinal**: entradas positivas, saídas negativas), `accountId`, `categoryId` (obrigatório em `income` e `expense`; `null` nos restantes), `date` (`'AAAA-MM-DD'`), `note?`, `source?` (`{ module: 'debt' | 'xitique', refId }`), `createdAt`, `updatedAt`.

| `type` | Sinal | Categoria | Por distribuir | Indicadores de receitas/despesas |
|---|---|---|---|---|
| `income` | + | origem (`income`) | aumenta | receita |
| `expense` | − (ou + se reembolso) | gasto (`expense`) | — (sai da categoria) | despesa |
| `opening_balance` | + | — | aumenta | não conta |
| `adjustment` | ± | — | aumenta/diminui | não conta |
| `xitique_payout` | + | — | aumenta | não conta como receita (DN10) |

Movimentos com `source` só se editam no módulo que os criou.

### Transfer
Mantém-se como no `DATABASE.md`: não afecta o orçamento.

### MonthlyAssignment (nova — distribuição)
`id`, `categoryId`, `month` (`'AAAA-MM'`), `amount` (centavos; pode ser negativo para retirar dinheiro), `createdAt`, `updatedAt`. Índice único `[categoryId+month]`.

### Budget — removida
Substituída por Category + MonthlyAssignment + metas.

### Índices
`transactions`: `date`, `accountId`, `categoryId`, `[categoryId+date]`, `[accountId+date]`. `transfers`: `date`, `sourceAccountId`, `destinationAccountId`. `monthlyAssignments`: `month`, `&[categoryId+month]`. `categories`: `groupId`, `type`.

## 8. Xitique no modelo (DN10)

A implementação completa do Xitique fica para a sua fase. O que fica já definido:

- Cada grupo de Xitique tem uma categoria de gasto própria (grupo de sistema "Compromissos"), com meta mensal ligada à quota.
- **Pagar a quota** = movimento `expense` nessa categoria, com `source = { module: 'xitique', refId }`, criado quando a quota é efectivamente paga. `XitiqueContribution` guarda o `transactionId`; sem movimento, a quota não fica paga.
- **Receber a vez** = movimento `xitique_payout` numa conta, com `source` do grupo. Aumenta o Por distribuir ("Recebeste 15 000 MT do Xitique. Dá-lhe uma missão.") e não entra nos indicadores de receitas.

Testes obrigatórios antes da implementação completa:
1. Um `xitique_payout` aumenta o saldo da conta e o Por distribuir no valor recebido.
2. Um `xitique_payout` não aparece no total de receitas.
3. Um `xitique_payout` com data futura não conta antes da data.
4. Pagar uma quota diminui o disponível da categoria do grupo.
5. O invariante mantém-se depois de pagamentos e recebimentos.

**DN10-b** (fechada na D24: secção própria, fora dos totais) — Nos indicadores de despesas, as quotas pagas contam como despesa normal ou aparecem separadas (ex.: "Xitique: pago X, recebido Y")? Se contarem como despesa e o recebimento não contar como receita, os indicadores mostram mais despesa do que consumo real. Recomendação: mostrar as quotas e os recebimentos numa secção própria do Xitique, fora dos totais de receitas e despesas. Fechar antes da fase de relatórios.

## 9. Dívidas no modelo (base para a D23)

- **Devo:** cada dívida tem uma categoria de gasto própria (grupo de sistema "Dívidas") com meta "até a data". Pagar = `expense` nessa categoria com `source`. Registar a dívida não move dinheiro.
- **Devem-me:** emprestar dinheiro = `expense` numa categoria "Dinheiro emprestado"; o valor em falta nunca conta como dinheiro disponível.
- A classificação dos recebimentos e dos empréstimos recebidos nos indicadores fecha-se na D23 (mesma questão de DN10-b).

## 10. Grupos e categorias sugeridos (DN7)

Sugeridos no primeiro acesso (RF23). O utilizador pode criar, editar, mover e eliminar categorias.

| Grupo | Categorias sugeridas |
|---|---|
| 🏠 Necessidades | Alimentação, Transporte, Habitação, Energia/Água, Comunicação, Saúde, Educação, Apoio à família |
| 🚨 Emergência | Fundo de emergência, Saúde inesperada, Reparações, Emergências familiares |
| 💰 Economias | Objetivos, Grandes compras, Estudos, Negócio, Poupança geral |
| 🎮 Lazer | Entretenimento, Comer fora, Passeios, Compras pessoais |

Grupos de sistema, criados só quando necessários: **Compromissos** (Xitique) e **Dívidas**.

## 11. Decisões

| ID | Decisão |
|---|---|
| DN1 | **Aprovado com ajuste.** Uma categoria nunca carrega saldo negativo para o mês seguinte. Fica negativa temporariamente e pede cobertura por outra categoria (ex.: Alimentação −200 → cobrir com 200 do Fundo de emergência → Alimentação 0, Fundo de emergência −200 em relação ao que tinha). Objectivo: não começar o mês com uma dívida escondida numa categoria. |
| DN1-b | **Aprovado (2026-09-26), como no YNAB.** Se a categoria não for coberta até ao fim do mês, começa o mês seguinte a 0 e o valor em falta é descontado do **Por distribuir**, com uma mensagem visível (ex.: "Alimentação ultrapassou 200 MT em Setembro; esse valor saiu do Por distribuir"). A dívida fica à vista no número principal, nunca escondida na categoria. |
| DN2 | Por distribuir negativo: permitido com aviso em destaque e acção para corrigir. |
| DN3 | **Aprovado com ajuste.** Movimentos com data futura são permitidos; não contam antes da data; ficam identificados como futuros; sem recorrências automáticas nem agendamento na V1. |
| DN4 | Saldo inicial como movimento `opening_balance`. |
| DN5 | Receitas com categoria de origem (`income`), que nunca recebem distribuições. |
| DN6 | Metas "por mês" e "até uma data" no MVP. |
| DN7 | **Aprovado** com a lista da §10. |
| DN8 | Distribuído negativo permitido, apresentado como "Retirar". |
| DN9 | Encaixe das Dívidas (§9) como base da D23. |
| DN10 | **Aprovado.** Quota = gasto quando efectivamente paga; recebimento = operação própria `xitique_payout`, fora dos indicadores de receitas. Detalhe em §8. |
| DN10-b | `[DECISÃO NECESSÁRIA]` Classificação das quotas nos indicadores de despesas (§8). |
| D26 | Saldos derivados na V1, com teste de desempenho. |
| D27 | Centavos inteiros internamente. `[DECISÃO NECESSÁRIA]` **D27-b** — formato de apresentação (ex.: `1 234,50 MT`; centavos sempre ou só quando existem). |
