# Evi — Especificação de produto

> Estado: **aprovada (2026-09-28)** — DE1–DE12 como recomendado, com as ressalvas da §15. Fase 1 implementada (§16).
> Decisões relacionadas: D58 (Evi), D59 (Colar SMS). Parser: `SMS_PARSER_SPEC.md`. Casos de teste: `EVI_SMS_TEST_CASES.md`.
> Este documento define **o que** se constrói. O estado da implementação está na §16.

## 1. Propósito

A Evi é a assistente do EverMetical. Serve para que a pessoa sinta:

> "Alguém está a ajudar-me a perceber o que fazer."

e nunca:

> "Estou a conversar com um robô."

Tem três funções de guia e uma de apresentação:

| Função | O que faz | Exemplo |
|---|---|---|
| **Guiar** | Mostra o próximo passo certo, no momento certo. | "Tens 2 300 MT por distribuir. Antes de começares a gastar, podemos decidir para que esse dinheiro vai servir." |
| **Explicar** | Explica um conceito da app de cada vez, em 1–2 frases. | "Por distribuir é o dinheiro que tens, mas que ainda não recebeu uma missão." |
| **Ajudar a decidir** | Faz perguntas para a pessoa decidir, e mostra a consequência. | "Quanto precisas para alimentação até receberes dinheiro outra vez?" |
| **Apresentar o SMS** | Dá voz humana ao resultado do parser de SMS. | "Parece que compraste 500 MT de energia. Posso registar em Energia/Água." |

## 2. O que a Evi é e não é (V1)

**É** uma assistente **determinística e contextual**: regras escritas no código + o estado real da app (IndexedDB) + fluxos definidos + correcções guardadas no telemóvel. Parece inteligente porque **conhece os números reais da pessoa**, não porque inventa.

**Não é**, na V1:
- IA generativa, nem modelo de linguagem, nem API externa;
- um chat de texto livre ("pergunta o que quiseres");
- uma bolha flutuante permanente em todos os ecrãs;
- um sistema de notificações push;
- conselheira de investimentos, crédito ou previsões;
- uma segunda lógica financeira: todos os números vêm dos cálculos da D22 e todas as acções passam pelos serviços de domínio existentes.

IA generativa pode ser estudada numa fase posterior, com utilizadores reais e infraestrutura que a justifique. A arquitectura da §6 permite trocar o "texto das mensagens" sem mexer nas regras.

## 3. Regras invioláveis

| # | Regra |
|---|---|
| R1 | **Nunca inventa valores financeiros.** Um valor só aparece se vier (a) dos dados reais, (b) de uma resposta da pessoa, ou (c) de algo que a pessoa definiu (ex.: a meta dela). "Põe 1 500 MT em Alimentação" sem base é proibido. |
| R2 | **Nunca decide pela pessoa.** Sugere, explica, pergunta, orienta e mostra consequências; a pessoa confirma, altera, rejeita ou escolhe. |
| R3 | **Nunca grava sem confirmação explícita.** Cada botão que mexe em dinheiro diz o efeito ("Reservar 1 500 MT para Alimentação", "Confirmar movimento"). |
| R4 | **Usa só os serviços de domínio existentes** (`changeAssigned`, `recordExpense`, `recordIncome`, `recordTransfer`…) e os cálculos da D22 (`calculateBudgetMonth`, saldos). Nenhum cálculo financeiro próprio. |
| R5 | **Mostra a consequência** depois de cada acção ("Faltam 2 000 MT por distribuir"). |
| R6 | **Uma coisa de cada vez:** no máximo uma mensagem da Evi por ecrã; uma ideia por mensagem; explicações com 1–2 frases. |
| R7 | **Não distrai:** nunca tapa conteúdo nem botões, pode sempre ser fechada, não repete a mesma mensagem (§8), sem pop-ups, sem animações insistentes, sem frases motivacionais vazias, sem gamificação. |
| R8 | **Tudo o que a Evi faz também se faz sem ela.** Há sempre "Faço sozinho" / "Prefiro fazer sozinho". |
| R9 | **Tom neutro sobre dinheiro:** não moraliza nem culpa ("gastaste demais!" é proibido; "Alimentação ficou 200 MT abaixo de zero" é o tom). |
| R10 | **Privacidade:** tudo acontece no telemóvel, offline. Nada da Evi ou do SMS sai do aparelho. |

## 4. Personalidade e voz

Humana, acolhedora, simples, clara, paciente e prática. Nunca arrogante, infantil ou demasiado informal.

- Trata por **tu**, em português de Moçambique natural; termos locais só quando ajudam a perceber (M-Pesa, Credelec, chapa, rancho), nunca gírias forçadas nem caricatura.
- Frases curtas: no máximo **2 frases** por mensagem (~160 caracteres como referência).
- Números sempre reais e formatados como no resto da app (`5 000 MT`).
- Fala do dinheiro da pessoa com o vocabulário da app: **Por distribuir**, **missão**, **disponível**, **conta**, **categoria**.
- Evita o genérico: nunca "Olá! Como posso ajudar?". A primeira frase refere o contexto real.

### 4.1 Emojis

A Evi usa emojis amigáveis, com critério:

- no máximo **1 emoji por mensagem**, no início (saudação) ou no fim;
- conjunto curto e consistente: 👋 saudação · 👍 confirmação · 🎉 conquista real (meta cumprida, tudo distribuído) · 💡 dica · 🙂 tom leve · 📩 SMS;
- **nunca** em avisos de dinheiro negativo, erros, segurança (PIN, apagar dados, cópias) ou perguntas sobre dinheiro que a pessoa ainda não decidiu;
- nunca substitui palavras nem fica dentro de valores ("💰500 MT" não);
- na interface, o emoji fica em `<span aria-hidden="true">` para os leitores de ecrã não lerem "polegar para cima" a meio da frase (D43: o significado nunca depende só do emoji).

## 5. Onde a Evi aparece

A Evi é **contextual**. Aparece como:
- **cartão da Evi** (um por ecrã, no sítio da "próxima acção");
- **linha de ajuda dentro de um fluxo** (onboarding, distribuição guiada, revisão de SMS);
- **resposta a uma acção** (depois de gravar);
- **explicação** a pedido (ⓘ ao lado de um termo);
- **estado vazio** com voz da Evi.

### 5.1 Relação com o que já existe (D49, RF14)

A Evi **não acrescenta uma camada nova de avisos**: dá voz às ajudas que já existem.
- No Início, o cartão do Por distribuir e os "Primeiros passos" (D49, RF23) passam a ser mensagens da Evi. Não aparece um cartão extra.
- Os **avisos** (gasto a mais, conta negativa, dívidas, Xitique) continuam avisos; a Evi pode oferecer o "como resolver" quando se toca num aviso.
- Nos Orçamentos, a mensagem da Evi ocupa o lugar do texto de ajuda do Por distribuir.

### 5.2 Catálogo inicial de momentos

Prioridade: a regra mais alta que se aplica ganha; só uma por ecrã.

| ID | Ecrã | Quando | Mensagem (exemplo com dados reais) | Acções | Frequência |
|---|---|---|---|---|---|
| `onb.welcome` | Primeiro acesso | Ecrã de boas-vindas | "Olá! Eu sou a Evi 👋 Vou ajudar-te a organizar o teu dinheiro sem complicar." | Começar | uma vez |
| `onb.money` | Primeiro acesso | Depois de indicar o dinheiro (>0) | "Já temos 5 000 MT. Agora precisamos decidir para que esse dinheiro serve." | Quero ajuda · Prefiro fazer sozinho | uma vez |
| `rta.positive` | Início, Orçamentos | Por distribuir > 0 | "Tens 2 300 MT à espera de uma missão." | Ajuda-me a distribuir · Faço sozinho | até o valor mudar |
| `rta.negative` | Início, Orçamentos | Por distribuir < 0 | "Distribuíste 300 MT a mais do que tens. Vamos ver de onde tirar?" | Mostrar como | até resolver |
| `cat.overspent` | Orçamentos (ao tocar) | Categoria negativa | "Alimentação ficou 200 MT abaixo de zero. Queres ver como podes cobrir este valor?" | Cobrir | por categoria/mês |
| `first.income` | Depois de gravar | 1.ª receita | "O dinheiro entrou na tua conta. Agora podes decidir para que ele vai servir." | Distribuir agora · Depois | uma vez |
| `first.expense` | Depois de gravar | 1.ª despesa | "Esta é a tua primeira despesa 👍 Alimentação ficou com 700 MT disponíveis." | Ver orçamento | uma vez |
| `after.expense` | Depois de gravar | Qualquer despesa | "Registado. Alimentação ficou com 700 MT disponíveis." / "…ficou 200 MT abaixo de zero." | — (Cobrir, se negativo) | sempre (substitui o aviso actual) |
| `after.income` | Depois de gravar | Receita | "Entraram 2 000 MT. Tens 2 300 MT por distribuir." | Distribuir | sempre |
| `empty.categories` | Orçamentos | Sem categorias de gasto | "Ainda não tens categorias. Cada categoria é uma missão para o teu dinheiro." | Criar categoria | até existir |
| `screen.movements` | Movimentos (vazio) | Sem movimentos | "Aqui vais ver para onde o teu dinheiro foi." | Adicionar | até existir |
| `first.feature.*` | Dívidas, Xitique, Relatórios, Colar SMS | 1.ª visita | 1 frase sobre para que serve o ecrã | Entendi | uma vez |
| `sms.*` | Colar SMS | Resultado do parser | ver `SMS_PARSER_SPEC.md` §11 | Confirmar · Editar | sempre |

Mensagens "estou preso" (a pessoa parece perdida): na V1 só com sinais explícitos e verificáveis — o mesmo erro de validação duas vezes seguidas no mesmo formulário → a Evi explica o campo ("O valor escreve-se só com números, ex.: 1500"). Heurísticas mais ambiciosas ficam para depois (DE11).

## 6. Arquitectura

Três peças separadas; nenhuma mistura regras com componentes React.

```
                ┌──────────────────────── domínio (puro, testável, sem React) ───────────────────────┐
 Ledger (D22) ─►│  Evi Guide Engine            Financial SMS Parser          Evi Presenter           │
 Settings    ─► │  estado → EviMessage | null   texto → ParseResult          ParseResult → EviMessage │
 Ecrã/evento ─► │  (regras ordenadas)           (pipeline, confiança)        (voz, emojis, acções)    │
                └──────────────┬───────────────────────────┬──────────────────────────┬──────────────┘
                               ▼                           ▼                          ▼
                ┌──────────── interface (features/evi) ────────────────────────────────────────────┐
                │ EviCard · EviExplain · GuidedDistribution · PasteSms · SmsReview                   │
                └──────────────┬───────────────────────────────────────────────────────────────────┘
                               ▼  só depois de a pessoa confirmar
                Serviços de domínio existentes (changeAssigned, recordExpense, recordIncome, recordTransfer…)
                               ▼
                IndexedDB (Dexie)
```

- **Evi Guide Engine** (`src/domain/evi/`): funções puras. Entrada: `EviContext` (ledger, cálculos da D22, ecrã actual, último evento, mensagens já vistas). Saída: a mensagem de maior prioridade ou `null`. Cada regra é um objecto `{ id, screens, priority, applies(ctx), build(ctx) }` num ficheiro próprio.
- **Financial SMS Parser** (`src/domain/sms/`): texto → `ParseResult` estruturado (sem texto para a pessoa). Ver `SMS_PARSER_SPEC.md`.
- **Evi Presenter** (`src/domain/evi/present*.ts`): transforma estruturas (ParseResult, eventos) em `EviMessage` com a voz da Evi. É o único sítio com frases da Evi, num catálogo (`messages.ts`), o que facilita rever o tom e, no futuro, trocar por texto gerado.
- **Interface** (`src/features/evi/`): só mostra mensagens e envia intenções.

### 6.1 Tipos (esboço)

```ts
type EviText = Array<string | { money: Centavos } | { category: string } | { account: string }>

interface EviMessage {
  id: string                         // ex.: 'rta.positive'
  kind: 'guide' | 'explain' | 'feedback' | 'sms'
  tone: 'neutral' | 'positive' | 'attention'
  text: EviText                      // valores sempre como { money }, formatados pela UI
  emoji?: '👋' | '👍' | '🎉' | '💡' | '🙂' | '📩'
  actions: EviAction[]               // no máximo 2 + fechar
  repeat: 'once' | 'untilChange' | 'always'
  changeKey?: string                 // ex.: valor do Por distribuir; muda → pode voltar a aparecer
}

type EviAction =
  | { label: string; intent: { type: 'navigate'; to: string; state?: unknown } }
  | { label: string; intent: { type: 'startFlow'; flow: 'guidedDistribution' | 'cover'; categoryId?: string } }
  | { label: string; intent: { type: 'explain'; concept: ConceptId } }
  | { label: string; intent: { type: 'dismiss' } }
```

Uma `EviAction` **nunca** grava dinheiro directamente: abre um fluxo ou formulário onde a pessoa vê o efeito e confirma (R3).

## 7. Fluxos

### 7.1 Distribuição guiada (onboarding e Orçamentos)

Objectivo: ajudar a dar missão ao dinheiro **sem inventar valores** (R1).

1. **Início:** "Vamos por partes. Tens 5 000 MT para distribuir."
2. **Ordem das perguntas:** categorias do grupo Necessidades primeiro, depois as restantes, pela ordem da lista; categorias com meta primeiro dentro do grupo.
3. **Pergunta por categoria:**
   - sem meta: "Quanto precisas para **Alimentação** até receberes dinheiro outra vez?"
   - com meta (definida pela pessoa): "Alimentação tem meta de 2 000 MT por mês. Queres reservar 2 000 MT?" [Sim, 2 000 MT] [Outro valor] — o valor vem da meta dela, não é inventado.
   - respostas: um valor, **Nada agora** ou **Parar aqui**.
4. **Limite (D51):** se o valor passa do que falta, a Evi não aceita em silêncio: "Só faltam 1 200 MT por distribuir. Queres reservar 1 200 MT?" [Sim] [Outro valor].
5. **Depois de cada resposta:** "Certo. 1 500 MT para Alimentação 👍 Faltam 3 500 MT por distribuir." (R5)
6. **Resumo e confirmação:** lista do plano + "Fica por distribuir: 500 MT" → **[Confirmar distribuição]** · [Voltar a mudar]. Só aqui se grava (DE1): no onboarding numa única transacção (D47 §7); nos Orçamentos com `changeAssigned` por categoria, numa transacção.
7. **Fim:** se tudo foi distribuído, "Cada metical tem uma missão 🎉"; senão "Ficaram 500 MT por distribuir. Podes decidir depois."

A distribuição guiada é **uma alternativa**, não um substituto: o ecrã visual de distribuir continua igual para quem escolhe "Prefiro fazer sozinho".

### 7.2 Explicar um conceito

- Ponto de entrada: ⓘ ao lado de termos-chave (Por distribuir, Disponível, Conta vs Orçamento, Meta, Cobrir, Transferência, Dívidas, Xitique) e a acção `explain` das mensagens.
- Formato: título + 1–2 frases + (opcional) uma frase com o número real: "Agora tens **2 300 MT** por distribuir."
- Um conceito de cada vez; no fim, no máximo um "Saber mais sobre…" para o conceito seguinte.
- Glossário inicial (`glossary.ts`):

| Conceito | Explicação |
|---|---|
| Por distribuir | "É o dinheiro que tens, mas que ainda não recebeu uma missão." |
| Contas vs Orçamentos | "Contas mostram onde o dinheiro está. Orçamentos mostram para que o dinheiro serve." |
| Disponível | "É o que ainda podes gastar nesta categoria este mês." |
| Meta | "É quanto queres juntar ou gastar numa categoria. A meta não move dinheiro: só tu o fazes, com Dar." |
| Cobrir | "Quando gastas mais do que tinhas, tiras dinheiro de outro sítio para voltar a zero." |
| Transferência | "Mudar dinheiro entre contas tuas. Não é receita nem despesa." |
| Dívidas | "O que pedes emprestado não é receita, e o que emprestas não é gasto do dia-a-dia." |
| Xitique | "Poupança em grupo: pagas a tua quota e, na tua vez, recebes o total." |

### 7.3 Resposta depois de gravar

Substitui o aviso genérico actual ("Despesa registada") por uma frase com a consequência real, calculada com `calculateBudgetMonth` depois de gravar:
- despesa: "Registado. **Alimentação** ficou com **700 MT** disponíveis." / "…ficou **200 MT** abaixo de zero." + [Cobrir];
- receita: "Entraram **2 000 MT**. Tens **2 300 MT** por distribuir." + [Distribuir];
- transferência: "Passaram **1 000 MT** de M-Pesa para Carteira."

### 7.4 Colar SMS

Fluxo completo em `SMS_PARSER_SPEC.md` §11. A Evi apresenta a proposta, faz as perguntas que faltam e confirma: "Registado 👍 Energia/Água ficou com 300 MT disponíveis."

## 8. Estado guardado da Evi

Em `AppSettings.evi` (sem dados financeiros):

```ts
evi?: {
  seen: Record<string, string>        // id da mensagem → data em que foi vista/fechada
  dismissedUntilChange: Record<string, string>  // id → changeKey no momento em que foi fechada
  tips: boolean                        // "Dicas da Evi" ligadas (por defeito true) — DE9
}
```

- `once`: não volta depois de vista ou fechada.
- `untilChange`: volta só quando o `changeKey` muda (ex.: o Por distribuir passa de 2 300 para 3 000 MT).
- `always`: respostas a acções (não se fecham, desaparecem sozinhas ao sair do ecrã).
- Apagar todos os dados ou restaurar uma cópia limpa este estado. Em Configurações: **Dicas da Evi** (ligar/desligar) e **Mostrar outra vez as dicas**.

## 9. Evi no primeiro acesso

O primeiro acesso continua **visual, simples e rápido** (D47). A Evi só acrescenta:
1. **Boas-vindas:** uma linha da Evi no ecrã actual ("Olá! Eu sou a Evi 👋…") — o botão continua "Começar".
2. **Depois do dinheiro:** "Já temos 5 000 MT…" com [Quero ajuda] [Prefiro fazer sozinho].
3. **Distribuir:** "Quero ajuda" → distribuição guiada (§7.1); "Prefiro fazer sozinho" → o ecrã actual de distribuir.
4. Se o total for 0 MT, o passo 2 muda: "Quando o dinheiro entrar, eu ajudo-te a dar-lhe uma missão." e segue.

## 10. Acessibilidade

- Cartão da Evi: região com nome ("Evi") e `role="status"` para mensagens que surgem depois de uma acção.
- Emojis `aria-hidden` (§4.1); botões com o efeito escrito; fechar com nome "Fechar dica".
- Nunca só cor, ícone ou emoji para transmitir o estado (D43).
- As perguntas da distribuição guiada são campos com rótulo; o valor escreve-se como em todo o lado (`parseMoneyInput`).

## 11. Identidade visual (para a fase de polimento)

Um avatar pequeno e simples da Evi (marca própria, não uma mascote de terceiros), cor de destaque da marca, sem animações insistentes. O nome "Evi" aparece no cartão ("Evi · dica"). Definido na Fase 7.

## 12. Fora da V1

Texto livre/chat; IA generativa; leitura automática da caixa de SMS; notificações push; previsões ("vais ficar sem dinheiro dia 20") — ficam para depois, porque exigem modelo de rendimentos que ainda não existe; conselhos de crédito/investimento; comparação com outras pessoas.

## 13. Critérios de aceitação da Evi

1. Todas as mensagens com valores são geradas a partir do ledger (testes com dados conhecidos).
2. Nenhuma `EviAction` grava dinheiro sem um passo de confirmação.
3. Nunca há mais de uma mensagem da Evi visível por ecrã.
4. Mensagens `once` não reaparecem; `untilChange` só com novo valor.
5. Tudo o que a Evi oferece também é possível sem ela.
6. Com "Dicas da Evi" desligadas, as respostas a acções continuam (são informação), os cartões de dica não.

## 14. Decisões pendentes

| # | Pergunta | Recomendação |
|---|---|---|
| DE1 | Distribuição guiada grava a cada resposta ou só no fim? | **No fim, com resumo** ("Confirmar distribuição"). Permite voltar atrás e respeita D47 §7. |
| DE2 | A Evi substitui o cartão do Por distribuir e os Primeiros passos no Início (sem cartão extra)? | **Sim** (§5.1). |
| DE3 | A resposta depois de gravar (§7.3) substitui o aviso actual? | **Sim.** |
| DE4 | ⓘ de explicação nos termos-chave desde a V1? | **Sim**, só nos 8 conceitos do glossário. |
| DE5 | Emojis: conjunto e regras da §4.1? | **Sim.** |
| DE6 | Tipo de conta **mKesh** (hoje só existem Numerário, M-Pesa, e-Mola, Banco, Outra)? | **Acrescentar `mkesh`** (ver SMS §7). |
| DE7 | Taxas/comissões do SMS: movimento separado? | **Sim**, despesa separada e opcional (SMS §9). |
| DE8 | Origem de uma receita vinda de SMS quando não se sabe | **Perguntar** (lista das origens da pessoa); nunca criar "Transferência recebida" sozinha (SMS §8). |
| DE9 | "Dicas da Evi" desligáveis nas Configurações? | **Sim.** |
| DE10 | Correcções aprendidas vão na cópia de segurança? | **Sim** (são preferências da pessoa; não contêm SMS). |
| DE11 | Detecção de "estou preso" | **Só sinais explícitos na V1** (§5.2). |
| DE12 | Ordem de implementação | **1)** Guide Engine + mensagens actuais com voz da Evi; **2)** parser genérico + revisão + confirmação; **3)** providers reais com amostras anonimizadas; **4)** aprendizagem local; **5)** partilhar SMS para a app. |

## 15. Ressalvas da aprovação (2026-09-28)

1. **DE2 — a Evi no Início não pode perder clareza.** Ao substituir o cartão do Por distribuir e os Primeiros passos, a pessoa tem de continuar a perceber de imediato: o que está a acontecer, o que falta fazer, qual é o próximo passo, porque importa e o que acontece ao tocar. Não basta uma frase conversacional. O progresso dos Primeiros passos mantém-se, discreto, enquanto ajudar.
2. **SMS reais:** começar pelo parser genérico, pela arquitectura e pelos testes. Nenhum formato de operador inventado; sem amostras, confiança baixa/média.

## 16. Implementação

### Fase 1 — Evi nas ajudas existentes (2026-09-28)

- **Domínio** (`src/domain/evi/`): `types.ts`, `glossary.ts` (8 conceitos) e `guideEngine.ts` — `homeSituation`, `firstStepsProgress`, `budgetsSituation`, `screenTip`, `isVisible`, `emptyMessage`, `recordedFeedback`, `plainText`. Tudo puro; valores sempre de `calculateBudgetMonth` e dos movimentos.
- **Estado:** `AppSettings.evi` + `eviService` (`dismissEviMessage`, `setEviTips`, `resetEviTips`). Vai na cópia de segurança e é validado ao restaurar.
- **Interface** (`src/features/evi/`): `EviSituationCard` (Início), `EviCard` (dicas, respostas, estados vazios), `ExplainToggle` (ⓘ), `EviText`/`EviEmoji`, `useEvi`, `EviSettings`.
- **Início (DE2 + ressalva 1):** o cartão petróleo passa a ser a situação da Evi, com **título** (o que acontece), **próximo passo**, **porquê**, **botão com a explicação do que faz** por baixo, ⓘ "O que é Por distribuir?" e **Primeiros passos: N de 4** com uma barra discreta (só enquanto faltam passos). A situação **não se fecha**: é o estado actual (D49), não uma dica.
- **Orçamentos:** frase da Evi no Por distribuir + ⓘ; dica de gasto a mais (a categoria com mais em falta, `untilChange`); "Cobrir" com a voz da Evi e ⓘ; estado vazio sem categorias.
- **Depois de gravar (DE3):** despesa, 1.ª despesa, despesa que fica abaixo de zero (com Cobrir, sem emoji), receita, 1.ª receita, transferência, agendado, passado, corrigido, apagado.
- **Primeira visita (dicas `once`):** Contas, Dívidas, Xitique (substitui a caixa de explicação antiga) e Relatórios. ⓘ com texto visível no cabeçalho de Contas, Dívidas e Xitique; ⓘ "Transferência" ao transferir.
- **Estados vazios:** Movimentos e Orçamentos.
- **Primeiro acesso:** "Olá! Eu sou a Evi 👋…" nas boas-vindas.
- **DE11:** o valor fica inválido duas vezes → a Evi explica como escrever.
- **Configurações:** secção "Evi, a tua assistente" com **Dicas da Evi** e **Mostrar outra vez as dicas**.
- **Ainda não:** avatar próprio da Evi (polimento; por agora um ícone ✦ e o nome).

### Fase 2 — Distribuição guiada (2026-09-28)

- **Domínio** (`src/domain/evi/guidedDistribution.ts`): máquina de estados pura — `startGuided`, `currentItem`, `answer` (recusa mais do que falta: `tooMuch` com o máximo — D51), `skip` ("Nada agora"), `stop` ("Parar aqui"), `back`, `plan`, `remaining`; `guidedItemsForBudget` (grupos pela ordem, metas por cumprir primeiro, sem categorias de sistema); e a voz da Evi (`guidedIntro`, `guidedQuestion`, `guidedReaction`, `guidedTooMuch`, `guidedSummary`).
- **Sugestões sem inventar (R1):** a única sugestão de valor é o que a **meta da própria pessoa** ainda pede este mês ("Alimentação tem uma meta: faltam 2 000 MT este mês. Queres reservar esse valor?"). Se a categoria já tem dinheiro: "…já tem 500 MT este mês. Precisas de juntar mais?". Sem meta: "Quanto precisas para Transporte até receberes dinheiro outra vez?".
- **Gravação atómica (DE1):** `applyDistribution` (budgetService) grava tudo numa transacção, recalcula o Por distribuir lá dentro e recusa se passar (D51); uma categoria inválida desfaz tudo. No primeiro acesso, a confirmação conclui o onboarding com `completeOnboarding` (D47 §7).
- **Interface:** `GuidedDistribution` (conversa: balões da Evi à esquerda, respostas à direita; cartão fixo "Já com missão X de Y · Falta distribuir Z"; uma pergunta de cada vez; Reservar / Nada agora / Parar aqui / Voltar à anterior / Sair sem gravar; resumo "Vou reservar:" + Confirmar) e `GuidedDistributionScreen` (rota `/distribuir`, ecrã inteiro).
- **Entradas:** Início → **Guiar-me** / **Faço sozinho** (cada um com o que faz escrito por baixo); Orçamentos → **Guiar-me a distribuir** no cartão do Por distribuir (mês actual, com dinheiro); primeiro acesso → cartão da Evi "Já temos 5 000 MT…" com **Quero ajuda** / **Prefiro fazer sozinho**.
- **ⓘ** "O que é o disponível?" no painel da categoria e "O que é uma meta?" na meta.


### Fase 3 — Colar SMS genérico (2026-09-28)

Ver `SMS_PARSER_SPEC.md` §17. A Evi apresenta o resultado ("Parece que compraste energia no valor de 500 MT. 📩"), faz a pergunta que falta (uma de cada vez) e, depois de confirmar, responde com a consequência nos Movimentos.

### Fase 5 — Aprendizagem local (2026-09-28)

Ver D61 e `SMS_PARSER_SPEC.md` §12/§17. A Evi aprende em silêncio: não anuncia "aprendi". Quando uma sugestão vem de escolhas anteriores, a revisão mostra só "Com base nas tuas escolhas anteriores." e a pessoa continua a poder mudar tudo antes de confirmar. Controlo em Configurações → Evi → **Sugestões personalizadas**.

