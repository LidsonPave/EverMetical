# Colar SMS — Especificação do Financial SMS Parser

> Estado: **aprovada (2026-09-28)** — D59, DE6–DE8, DE10 e DS1–DS6 como recomendado. Implementação a seguir à Fase 2 da Evi.
> Produto: `EVI_PRODUCT_SPEC.md`. Casos de teste: `EVI_SMS_TEST_CASES.md`.
> **Não inventamos formatos reais de SMS.** Os padrões por operador (M-Pesa, e-Mola, mKesh, bancos) entram a partir de **amostras reais anonimizadas** (§14). Até lá existe só o parser genérico, com confiança limitada.

## 1. Objectivo

> "Colei o SMS. O EverMetical entendeu o que aconteceu. Eu confirmei. Está registado."

A pessoa copia um SMS financeiro, cola no EverMetical e recebe uma **proposta de movimento** para rever e confirmar. O parser é uma peça de domínio pura: recebe texto, devolve uma estrutura. Não fala com a pessoa (isso é a Evi), não grava (isso são os serviços de domínio, depois da confirmação).

## 2. Princípios

| # | Princípio |
|---|---|
| P1 | **Nunca grava automaticamente:** SMS → interpretação → proposta → revisão → confirmação → movimento. |
| P2 | **Nunca inventa:** o que não está no SMS fica vazio ou marcado como sugestão; a confiança desce. |
| P3 | **Nunca classifica mal em silêncio:** na dúvida entre transferência, receita e despesa, pergunta. |
| P4 | **Local e offline:** tudo no telemóvel. O SMS nunca vai para servidor, logs, consola, URL, analytics nem base de dados. |
| P5 | **Respeita a D22:** entradas → Por distribuir; despesas → categoria; transferências entre contas próprias não são receita nem despesa; datas futuras não contam antes do dia. |
| P6 | **Extensível por dados:** um operador novo = um ficheiro de definição + casos de teste, sem reescrever o pipeline. |
| P7 | **Determinístico e testável:** o mesmo texto e o mesmo estado dão sempre o mesmo resultado. |

## 3. Entrada

| Forma | V1? | Notas |
|---|---|---|
| **Colar** num campo de texto (ecrã "Colar SMS") | **Sim** | Forma principal. Botão "Colar" usa `navigator.clipboard.readText()` só quando a pessoa toca (pede permissão); se falhar, a pessoa cola à mão. |
| **Partilhar** SMS → EverMetical (Web Share Target) | Depois (DE12) | Só com a app instalada (Android/Chrome). Usar **POST** tratado pelo service worker, para o texto nunca aparecer no URL nem no histórico. Com PIN ligado, o bloqueio aparece primeiro e só depois a revisão (o SMS nunca fica visível por baixo do bloqueio). |
| Ler a caixa de SMS automaticamente | **Não** | Uma PWA não tem acesso aos SMS do Android. Nunca prometer isto. |

Limites: um SMS de cada vez na V1 (se o texto parecer ter vários, a Evi avisa: "Parece que colaste mais do que um SMS. Cola um de cada vez."); máximo 2 000 caracteres.

## 4. Pipeline

Cada etapa é uma função pura em `src/domain/sms/`, com testes próprios:

```
texto colado
  ▼ 1. normalize          → NormalizedSms { original, text (NFC, espaços), folded (minúsculas, sem acentos) }
  ▼ 2. detectProvider     → ProviderMatch { providerId | 'unknown', evidence[] }
  ▼ 3. matchTemplate      → TemplateMatch | null   (padrões reais do operador, §13)
  ▼ 4. extractAmounts     → AmountCandidate[] { value, role: main|fee|balance|unknown, evidence }
  ▼ 5. extractDateTime    → { date?, time?, evidence }
  ▼ 6. extractParties     → { counterpartyName?, counterpartyPhone?, reference? }
  ▼ 7. detectOperation    → OperationGuess { type, direction: in|out|none, evidence }
  ▼ 8. detectService      → ServiceMatch { service?: 'electricity'|'water'|'airtime'|'data'|'merchant'|…, merchantName? }
  ▼ 9. resolveAccounts    → contas da pessoa (usa as contas reais, §7)
  ▼ 10. suggestCategory   → categoria/origem (regras aprendidas → serviço → nada, §8)
  ▼ 11. checkDuplicates   → movimento já existente? (§10)
  ▼ 12. scoreConfidence   → high | medium | low | none + perguntas em falta (§6)
  ▼
ParseResult (proposta)  ──►  Evi Presenter  ──►  revisão  ──►  confirmação  ──►  smsImportService  ──►  serviços de domínio  ──►  IndexedDB
```

As etapas 1–8 dependem só do texto (e das definições de operadores). As etapas 9–11 recebem também o estado da pessoa (contas, categorias, regras aprendidas, movimentos recentes) como parâmetro — o parser nunca lê a base de dados directamente.

## 5. Tipos de operação e ligação ao modelo D22

| Operação (`type`) | Exemplo | Movimento no EverMetical | Precisa de |
|---|---|---|---|
| `payment` | pagar a uma pessoa/comerciante | **Despesa** (`recordExpense`) | conta, categoria |
| `merchant_payment` | pagamento numa loja | **Despesa** | conta, categoria (sugerida pelo comerciante) |
| `utility_electricity` | Credelec / energia | **Despesa** → sugere Energia/Água | conta |
| `utility_water` | água | **Despesa** → sugere Energia/Água | conta |
| `airtime` | crédito / recarga | **Despesa** → sugere Comunicação | conta |
| `data` | dados / internet / megas | **Despesa** → sugere Comunicação | conta |
| `received` | recebeste de outra pessoa | **Receita** (`recordIncome`) **ou** transferência própria (pergunta) | conta, origem |
| `sent` | enviaste a outra pessoa | **Despesa** **ou** transferência própria (pergunta) | conta, categoria |
| `own_transfer` | M-Pesa → banco teu | **Transferência** (`recordTransfer`) | conta de origem e destino |
| `withdrawal` | levantamento num agente/ATM | **Transferência** conta → **Numerário/Carteira** (não é despesa) | conta, conta de numerário |
| `deposit` | depósito de numerário | **Transferência** Numerário → conta (se foste tu) **ou** Receita (se foi outra pessoa) — pergunta | contas |
| `fee` | taxa/comissão (linha própria ou dentro de outro SMS) | **Despesa separada**, opcional (§9) | categoria |
| `non_financial` | saldo consultado, código, promoção | Nenhum: "Este SMS não é um movimento." | — |
| `unknown` | não reconhecido | Nenhum: registo manual | — |

Regras rigorosas:
- **Entrada ≠ receita.** Dinheiro que entra só é receita se veio de outra pessoa/entidade; de uma conta tua é transferência; empréstimo recebido é dívida (D23, `debt_in`) — neste caso a Evi pergunta "É um empréstimo?" e encaminha para Dívidas.
- **Saída ≠ despesa.** Para uma conta tua é transferência; levantamento é transferência para numerário.
- **Na dúvida, pergunta** (P3): "Encontrei uma transferência de 1 000 MT. Foi entre duas contas tuas ou recebeste dinheiro de outra pessoa?" [Entre as minhas contas] [Recebi dinheiro] [Outra situação].

## 6. Modelo de confiança

### 6.1 Por campo

Cada campo da proposta traz a sua origem e certeza:

```ts
interface Field<T> {
  value: T | null
  source: 'sms' | 'template' | 'learned' | 'service' | 'default' | 'user'
  certainty: 'certain' | 'likely' | 'guess'
}
```

- `certain`: extraído por um padrão real do operador, ou escolhido pela pessoa;
- `likely`: palavras-chave claras no SMS ou regra aprendida confirmada;
- `guess`: valor por defeito (ex.: data = hoje) ou inferência fraca.

Na revisão, campos `likely`/`guess` aparecem marcados ("sugerido") e os que faltam aparecem primeiro, como perguntas.

### 6.2 Nível global

Regras (sem pesos mágicos, fáceis de testar):

| Nível | Condições | O que a pessoa vê |
|---|---|---|
| **high** | template real do operador + valor principal `certain` + operação e direcção `certain` + conta resolvida (uma só) + não é duplicado | Proposta pronta: "Parece que compraste 500 MT de energia." → [Confirmar movimento] [Editar] |
| **medium** | valor principal claro, mas pelo menos um de: operação sem template (palavras-chave), direcção/destino ambíguos (própria vs outra pessoa), várias contas possíveis, data em falta | A Evi faz 1–3 perguntas antes do botão de confirmar |
| **low** | valor encontrado mas operação incerta, ou vários valores sem papel claro | "Consegui identificar algumas informações, mas não tenho certeza do que aconteceu. Vamos conferir?" → formulário manual pré-preenchido com o que foi encontrado |
| **none** | sem valor, texto não financeiro ou irreconhecível | "Ainda não consigo reconhecer este SMS. Podes registá-lo manualmente." [Registar manualmente] |

Regras de descida (aplicadas depois): data futura → no máximo `medium` (e pergunta); data com mais de 60 dias → aviso; mais de um candidato a valor principal → no máximo `low`; duplicado provável → bloqueia o botão até a pessoa decidir.

**Mesmo em `high` a pessoa confirma** (P1). A confiança só muda quantas perguntas se fazem.

## 7. Contas

1. Operador → tipo de conta: M-Pesa → `mpesa`, e-Mola → `emola`, mKesh → **`mkesh` (novo tipo, DE6)**, banco → `bank`.
2. Procura nas contas **activas da pessoa** desse tipo:
   - uma → proposta (`likely`; `certain` se o SMS tiver um identificador que a pessoa já associou a essa conta);
   - várias → pergunta "Em que conta foi?";
   - nenhuma → pergunta com as contas existentes + "Criar conta M-Pesa" (só com confirmação; nunca criar sozinho).
3. Levantamento/depósito precisa da conta de **numerário** (`cash`); se não existir, a Evi oferece criá-la.
4. Transferência própria: o destino/origem é identificado por (a) palavras do SMS ("para conta bancária", nome do banco) e (b) associações aprendidas ("este número/nome é meu" → conta X). Sem isso, pergunta.
5. Número de telefone da contraparte: o prefixo moçambicano pode indicar o operador, mas é só uma pista fraca (`guess`).

## 8. Categoria e origem

Ordem de sugestão:
1. **Regra aprendida** para esta contraparte/comerciante/serviço (§12) → "Como da última vez".
2. **Serviço reconhecido** → intenção: `electricity`/`water` → Energia/Água; `airtime`/`data` → Comunicação; farmácia → Saúde; escola/propina → Educação; transporte (chapa, txopela) → Transporte; supermercado/rancho → Alimentação. Só entram termos que aparecem de facto em SMS reais; a lista cresce com as amostras (não se cria um dicionário artificial).
3. **Nada** → a pessoa escolhe.

A intenção é resolvida para **as categorias que a pessoa tem** (nome do catálogo da D47 ou nome parecido, sem acentos/maiúsculas). Se a pessoa não tiver essa categoria: "Não tens a categoria Energia/Água. Escolhe outra ou cria-a." — nunca se cria em silêncio.

Receitas: a **origem** (Salário, Negócio, Biscates…) só é sugerida por regra aprendida ("este remetente = Salário"); caso contrário pergunta-se "De onde veio?" com as origens da pessoa + "Outra" (D47 §4; DE8). O nome da contraparte vai para a descrição, não vira origem automaticamente.

## 9. Valores, taxas e saldo

- **Formatos de valor:** `500MT`, `500,00 MT`, `1.500,00MT`, `1,500.00 MT`, `MT 1 500`, `1500 MZN`, `Mt`. Regra de separadores: com os dois separadores, o último é o decimal; com um só, seguido de exactamente 2 dígitos é decimal, de exactamente 3 é milhar; outros casos → ambíguo (confiança desce). Resultado em centavos inteiros (D27), reutilizando a lógica de `parseMoneyInput` onde servir.
- **Papéis:** `main` (valor da operação), `fee` (taxa/comissão/custo), `balance` (saldo/novo saldo). O papel vem das palavras junto ao valor ou do template.
- **Taxa (DE7):** proposta como **despesa separada e opcional** — "Registar também a taxa de 10 MT" (ligado por defeito), na mesma conta, categoria sugerida por regra aprendida ou escolhida. Numa transferência própria, a taxa é a única despesa (a transferência não tem categoria).
- **Saldo do SMS:** guardado só na proposta. Depois de confirmar, se o saldo da conta na app for diferente, a Evi pode dizer "O SMS diz que ficaste com 3 200 MT, mas na app a M-Pesa tem 3 150 MT. Queres corrigir o saldo?" → fluxo de **Corrigir saldo** existente (ajuste, RO-11), sempre com confirmação (DS4).

## 10. Duplicados

- **Referência da transacção** (código do SMS): guarda-se só o **hash SHA-256** (nunca o código). Se já existir um movimento com o mesmo hash → "Já registaste este movimento em 12 de Setembro." [Ver movimento] (o botão de confirmar desaparece).
- **Sem referência:** mesmo tipo + mesma conta + mesmo valor no mesmo dia → "Parece repetido. Registar mesmo assim?".
- **Transferência vista dos dois lados:** o SMS do M-Pesa ("enviaste para o banco") e o do banco ("recebeste do M-Pesa") descrevem o mesmo dinheiro. Se já existir uma transferência entre essas contas com o mesmo valor (±1 dia) → "Esta transferência já está registada." Evita contar duas vezes.

## 11. Revisão e confirmação (com a Evi)

Ecrã "Colar SMS" (ecrã inteiro, como Adicionar):
1. Campo para colar + botão **Colar** + "O SMS fica só no teu telemóvel e não é guardado."
2. **[Ler SMS]** → parser.
3. Resposta da Evi conforme a confiança (§6.2), por exemplo:
   - high: "Parece que compraste **500 MT** de energia 📩 Posso registar em **Energia/Água**." [Registar em Energia/Água] [Alterar categoria]
   - medium: pergunta(s), uma de cada vez.
   - low/none: frases da §6.2.
4. **Proposta visível** (sempre): tipo, valor, conta(s), data, categoria/origem, contraparte (se houver), descrição, taxa (se houver) — campos inferidos marcados "sugerido"; tudo editável.
5. **[Confirmar movimento]** → `smsImportService.confirm(proposal)`:
   - valida de novo, verifica duplicados, chama `recordExpense` / `recordIncome` / `recordTransfer` (+ taxa), numa transacção;
   - grava no movimento `imported: { via: 'sms', provider, refHash? }` (sem texto do SMS);
   - actualiza as regras aprendidas (§12) com o que a pessoa confirmou/mudou;
   - descarta o texto do SMS da memória.
6. Evi: "Registado 👍 Energia/Água ficou com 300 MT disponíveis." (EVI §7.3). **[Rejeitar]** em qualquer momento limpa tudo sem gravar.

## 12. Correcções aprendidas (local, simples)

Não é machine learning: é uma tabela de preferências explícitas (D61, implementada na Fase 5).

```ts
interface SmsRule {
  id: string
  kind: 'category' | 'origin' | 'movement'
  keyType: 'counterparty' | 'service'
  key: string      // "farmacia x" (nome sem acentos, minúsculas) ou "electricity", "health"…
  label: string    // o que se mostra nas Configurações: "FARMACIA X", "Energia"
  value: string    // categoryId, ou 'expense' | 'income' | 'transfer' (kind = movement)
  streak: number   // confirmações seguidas com o mesmo valor
  updatedAt: string
}
// Dexie v7: smsRules: 'id, &[kind+keyType+key]'  (uma regra por chave)
```

- **Regra:** criada/actualizada **só ao confirmar** um movimento, com o que a pessoa escolheu. Mesmo valor → `streak + 1`; outro valor → passa a ser o novo com `streak = 1`. Só é usada com `streak ≥ 2` (`PROMOTE_AT`). Justificação na D61.
- **Chaves:** comerciante/contraparte → categoria; serviço → categoria; contraparte → origem; contraparte → tipo (só quando a pessoa respondeu à pergunta de tipo). Não se aprende a conta própria nem nada por telefone na V1: o nome da contraparte nunca inclui números.
- **Uso:** sugestão `likely` com origem `learned` ("Com base nas tuas escolhas anteriores."), nunca decisão. Comerciante antes do serviço, e ambos antes da intenção do serviço. Categoria arquivada/apagada → a regra é ignorada. O tipo aprendido não responde à pergunta: só põe essa opção primeiro e em destaque.
- **Configurações → Evi → Sugestões personalizadas:** ligar/desligar, lista do que está estabelecido, apagar todas (com confirmação). Apagar todos os dados apaga-as. Vão na cópia de segurança (DE10), validadas uma a uma.

## 13. Extensibilidade: definição de operador

```ts
interface ProviderDefinition {
  id: 'mpesa' | 'emola' | 'mkesh' | string
  name: string
  accountType: AccountType
  detect: { keywords: string[] }          // presença no texto normalizado
  templates: SmsTemplate[]                 // só de amostras reais
  services?: Record<string, string[]>      // termos de serviço vistos neste operador
}

interface SmsTemplate {
  id: string                               // ex.: 'mpesa.sent.v1'
  operation: OperationType
  pattern: RegExp                          // grupos nomeados: amount, fee, balance, name, phone, ref, date, time
  sample: string                           // amostra anonimizada que o originou (só em testes)
}
```

- Um ficheiro por operador em `src/domain/sms/providers/`; o **parser genérico** (`generic.ts`) usa só palavras-chave e nunca chega a `high`.
- Cada template novo traz, obrigatoriamente, casos de teste com amostras anonimizadas (`EVI_SMS_TEST_CASES.md` §4).
- Templates têm versão (`.v1`, `.v2`): se o operador mudar o formato, acrescenta-se, não se apaga.

## 14. Recolha de amostras reais (para os templates)

Antes de escrever templates, precisamos de SMS reais **anonimizados**. Para cada operador (M-Pesa, e-Mola, mKesh, bancos que usas), idealmente: enviado, recebido, pagamento a comerciante, Credelec, água, crédito, dados, levantamento, depósito, transferência para banco, e um com taxa.

Como anonimizar antes de partilhar: trocar nomes por `NOME`, números de telefone por `84XXXXXXX`, códigos de transacção por `REF123`, e manter **exactamente** o resto (pontuação, maiúsculas, ordem, "MT"/"MZN", datas). Os valores podem ficar ou ser trocados por outros com o mesmo formato.

## 15. Segurança e privacidade

- O texto do SMS vive só na memória do ecrã de revisão; **nunca** é guardado em IndexedDB, localStorage, URL, estado do router, logs ou cópia de segurança.
- O movimento guarda só os dados financeiros confirmados + `imported.refHash` (hash, não o código) + descrição editável.
- Regra de lint `no-console` (erro) em `src/`, e teste que confirma que, depois de confirmar um SMS, nenhum registo da base contém o texto original.
- Sem serviços externos. Funciona em modo avião.
- Com PIN ligado, o conteúdo do SMS nunca aparece antes do desbloqueio.

## 16. Mudanças técnicas necessárias (quando se implementar)

| Mudança | Onde | Nota |
|---|---|---|
| Tipo de conta `mkesh` | `AccountType`, validação da cópia (D56), ícone | DE6 |
| `Transaction.imported?: { via: 'sms'; provider: string; refHash?: string }` | modelo + Dexie v6 (índice `imported.refHash`) | duplicados |
| Tabela `smsRules` | Dexie v7 (feito na Fase 5) | §12 |
| `AppSettings.evi` | modelo | EVI §8 |
| Cópia de segurança aceita `smsRules` e `imported` | `backupFormat` (formato 1, campos opcionais) | D56 |
| `no-console` | ESLint | §15 |

### Decisões específicas do parser

| # | Pergunta | Recomendação |
|---|---|---|
| DS1 | Começar só com o parser genérico e acrescentar operadores com amostras reais? | **Sim.** |
| DS2 | Referência da transacção guardada só como hash? | **Sim.** |
| DS3 | Levantamento = transferência para numerário (não despesa)? | **Sim** (coerente com D22). |
| DS4 | Oferecer "Corrigir saldo" quando o saldo do SMS difere? | **Sim, depois de confirmar o movimento** e com confirmação própria. |
| DS5 | Partilhar SMS para a app (Web Share Target) | **Depois do colar**, com POST. |
| DS6 | Um SMS de cada vez na V1? | **Sim.** |

## 17. Implementação

### Fase 3 — Colar SMS genérico (2026-09-28)

- **Domínio** (`src/domain/sms/`): `types.ts`, `normalize.ts`, `amounts.ts` (valores com moeda e papéis main/fee/balance; regra dos separadores), `dates.ts`, `parties.ts` (telefone, referência, contraparte), `keywords.ts` (operação e serviço por palavras), `providers.ts` (M-Pesa, e-Mola, mKesh, banco — **sem templates**), `extract.ts` (etapas 1–8), `proposal.ts` (etapas 9–12: contas, categoria por intenção, data, parecidos, confiança) e `present.ts` (voz da Evi e perguntas).
- **Serviço** (`smsImportService`): `prepareSms` (proposta + hash SHA-256 da referência + duplicado; não grava) e `confirmSmsImport` (numa transacção: recusa duplicado, grava pelos serviços de sempre — `recordExpense`/`recordIncome`/`recordTransfer` — e a taxa como despesa separada).
- **Modelo:** `AccountType` ganha `mkesh` (DE6); `Transaction.imported` e `Transfer.imported` = `{ via: 'sms', provider, refHash? }`; base de dados v6 com índice `imported.refHash`; a cópia de segurança valida o campo.
- **Interface:** rota `/colar-sms` (ecrã inteiro). Entradas: **📩 Colar SMS** no ecrã Adicionar e nos Movimentos. Colar (botão ou à mão) → **Ler SMS** → frase da Evi → pergunta de escolha quando é preciso (recebido/enviado/depósito; "empréstimo" leva a Dívidas) → **Confirma os dados** com todos os campos editáveis e marcados ("do SMS", "sugerido", "confirma") → **Confirmar movimento** ou **Rejeitar**. Duplicado por referência bloqueia; parecido sem referência avisa. Depois de confirmar, a resposta da Evi aparece nos Movimentos (DE3).
- **Confiança:** sem templates reais, nada passa de **média** (DS1); ambíguo ou operação desconhecida → **baixa**; sem valor ou não financeiro → **nenhuma** (registo manual).
- **Diferenças em relação ao desenho:** a revisão não cria contas nem categorias (pede para escolher uma existente e diz qual falta) — criar a partir da revisão fica para depois; a taxa pede sempre a categoria (a aprendizagem da Fase 5 vai sugerir).
- **Privacidade:** o texto só existe no estado do ecrã; não vai para a base, URL, consola (`no-console` no ESLint) nem cópia de segurança — há um teste que procura o texto e a referência em todas as tabelas.

### Fase 5 — Aprendizagem local (2026-09-28)

- **Domínio** (`src/domain/sms/learning.ts`): `nameKey`, `nextRule` (a regra da D61), `isEstablished`/`findEstablished`, `observationsFor` (o que se pode aprender de uma confirmação — só chaves curtas) e `isValidRule` (para a cópia). `proposal.ts` recebe `rules` e usa-as como sugestão (`categoryId`, `originId`, `suggestedKind`).
- **Modelo:** `SmsRule` (`src/domain/models/smsRule.ts`); base de dados **v7** com a tabela `smsRules` e índice único `[kind+keyType+key]`; `AppSettings.smsLearning?: boolean` (sem valor = ligado).
- **Serviço** (`smsLearningService`): `isSmsLearningOn`, `recordObservations` (dentro da transacção de `confirmSmsImport`), `setSmsLearning`, `deleteSmsRules`, `loadSmsPreferences`. `prepareSms` só lê as regras com as sugestões ligadas; `confirmSmsImport` só aprende depois de gravar e com as sugestões ligadas.
- **Cópia de segurança:** `exportBackup` inclui `smsRules`; `parseBackup` usa `sanitizeSmsRules` (válidas, com categoria existente, uma por chave, ids únicos); `restoreBackup` repõe-nas.
- **Interface:** na revisão, a categoria aprendida vem escolhida com "Com base nas tuas escolhas anteriores." (desaparece quando a pessoa muda); a pergunta de tipo mostra a opção aprendida primeiro, em destaque, com a mesma linha. Configurações → Evi → **Sugestões personalizadas**.
- **Testes:** `learning.test.ts` (puro), `smsLearning.test.ts` (serviço, cópia, privacidade, sem rede, sem alterar movimentos), `sms.test.tsx` (sugestão aprendida editável) e `settings.test.tsx` (interruptor, lista, apagar).

### Fase 4 — Templates reais (em curso, 2026-09-28)

Ver D62. Formatos com template (amostra real):

| Template | Operador | Operação | Campos |
|---|---|---|---|
| `mpesa.received.v1` | M-Pesa | dinheiro recebido | valor, saldo, referência, nome, telefone, data (d/m/aa), hora (AM/PM) |
| `emola.credelec.v1` | e-Mola | Credelec | valor, saldo, referência (com pontos), data, hora; contador ignorado |

Famílias (D63): para os tipos sem amostra, a estrutura do operador reconhece-se na mesma (`mpesa.confirmado`, `emola.id-transacao`). O operador, a referência, o saldo, a data/hora e o nome ficam certos; a operação é lida pelas palavras-chave na frase do meio; confiança no máximo média.

Ainda sem template exacto:
- M-Pesa: enviado, pagamento, Credelec, água, crédito, dados, levantamento, depósito, transferência para banco;
- e-Mola: tudo o que não é Credelec;
- mKesh e bancos: todos.

Implementação: `templates.ts` (padrões), `families.ts` (estruturas, D63), `providers.ts` (`detectTemplate`: o template reconhece o operador), `extract.ts` (`fromTemplate`: campos a partir dos grupos), `dates.ts` (`dateFromDmy`, `to24h`), `parties.ts` (`normalizePhone`). Testes: `templates.test.ts`.

### DS4 e DS5 — Saldo do SMS e partilhar (2026-09-28)

Ver D64. `checkSmsBalance` (smsImportService) + passo "Saldo do SMS" na revisão; `public/share-target.js` + `share_target` no manifesto + `sharedSms.ts` (pede o texto ao service worker). Testes em `smsImport.test.ts` e `sms.test.tsx`.

