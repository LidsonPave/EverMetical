# Evi e Colar SMS — Casos de teste

> Estado: **proposta (2026-09-28)**. Base: `EVI_PRODUCT_SPEC.md`, `SMS_PARSER_SPEC.md`.
> Os textos marcados **[sintético]** são inventados para testar o **parser genérico** (palavras-chave). **Não representam o formato real de nenhum operador.** Os testes de templates reais (§4) só se escrevem com amostras reais anonimizadas.

Contexto comum dos testes (salvo indicação): hoje = 2026-09-28; contas activas **Carteira** (numerário), **M-Pesa**, **BCI** (banco); categorias Alimentação, Transporte, Energia/Água, Comunicação, Saúde; origens Salário e Biscates.

## 1. Parser e revisão — os 20 casos

Formato: **Entrada** → **Esperado do parser** → **Evi / interface** → **Regras verificadas**.

### C1 — Dinheiro recebido de outra pessoa
- **Entrada [sintético]:** "M-Pesa: Recebeste 2.000,00MT de NOME 84XXXXXXX em 27/09/2026. Ref REF123."
- **Parser:** `received`, `in`, 200000 centavos (`likely`), provider mpesa, conta M-Pesa (`likely`), data 2026-09-27, contraparte NOME, refHash definido. Confiança **medium** (genérico + "própria ou de outra pessoa?" por decidir) → com a resposta "Recebi dinheiro", sobe para a revisão.
- **Evi:** "Encontrei uma entrada de 2 000 MT 📩 Foi entre duas contas tuas ou recebeste dinheiro de outra pessoa?" → [Recebi dinheiro] → "De onde veio?" (Salário, Biscates, Outra).
- **Regras:** P3, DE8 (não cria origem sozinha), P1.

### C2 — Pagamento
- **Entrada [sintético]:** "M-Pesa: Pagaste 500,00MT a NOME em 27/09/2026. Ref REF124."
- **Parser:** `payment`, `out`, 50000, conta M-Pesa, categoria nenhuma. **medium**.
- **Evi:** "Parece ser um pagamento de 500 MT. Queres registar?" + escolher categoria.
- **Regras:** categoria sugerida, não imposta.

### C3 — Transferência entre contas próprias (M-Pesa → banco)
- **Entrada [sintético]:** "M-Pesa: Transferiste 1.000,00MT para conta bancaria BCI 0000XXXX. Ref REF125."
- **Parser:** `own_transfer` (`likely`: "conta bancaria" + banco que a pessoa tem), origem M-Pesa, destino BCI. **medium** (sem template real).
- **Evi:** "Passaste 1 000 MT do M-Pesa para o BCI? É uma transferência: não é receita nem despesa." [Sim, entre as minhas contas] [Não]
- **Resultado ao confirmar:** `recordTransfer` (sem categoria); Por distribuir inalterado.
- **Regras:** D22 (transferência ≠ receita/despesa), P3.

### C4 — Transferência para outra pessoa
- **Entrada [sintético]:** "e-Mola: Enviaste 300,00MT para NOME 86XXXXXXX. Ref REF126."
- **Parser:** `sent`, `out`, conta e-Mola (se existir; senão pergunta), **medium**.
- **Evi:** "Enviaste 300 MT a NOME. Foi um gasto ou dinheiro para uma conta tua?" [Foi um gasto] [Conta minha] [Foi um empréstimo]
- **Regras:** P3; "empréstimo" encaminha para Dívidas (D23), não cria despesa.

### C5 — Levantamento
- **Entrada [sintético]:** "M-Pesa: Levantamento de 1.500,00MT no agente NOME. Taxa 30,00MT. Ref REF127."
- **Parser:** `withdrawal`, principal 150000, `fee` 3000, origem M-Pesa, destino Carteira (conta `cash`).
- **Evi:** "Levantaste 1 500 MT: o dinheiro passou do M-Pesa para a Carteira." + "Registar também a taxa de 30 MT" (ligado).
- **Resultado:** transferência 1 500 MT + despesa 30 MT (categoria escolhida). Saldo total desce só 30 MT.
- **Regras:** DS3, DE7.

### C6 — Compra de Credelec
- **Entrada [sintético]:** "M-Pesa: Compra de Credelec 500,00MT. Contador 0000XXXX. Token XXXX. Ref REF128."
- **Parser:** `utility_electricity`, 50000, serviço `electricity`, categoria sugerida **Energia/Água** (`likely`).
- **Evi:** "Parece que compraste energia no valor de 500 MT." [Registar em Energia/Água] [Alterar categoria]
- **Regras:** o token/contador não vai para a descrição por defeito (dados desnecessários).

### C7 — Pagamento de água
- **Entrada [sintético]:** "M-Pesa: Pagamento de agua 300,00MT a FORNECEDOR. Ref REF129."
- **Parser:** `utility_water`, 30000, Energia/Água sugerida.
- **Variante:** a pessoa não tem Energia/Água → "Não tens a categoria Energia/Água. Escolhe outra ou cria-a." (nada criado em silêncio).

### C8 — Compra de crédito
- **Entrada [sintético]:** "M-Pesa: Compraste credito de 100,00MT para 84XXXXXXX. Ref REF130."
- **Parser:** `airtime`, 10000, Comunicação sugerida.

### C9 — Compra de dados
- **Entrada [sintético]:** "e-Mola: Pacote de dados 1GB 200,00MT activado. Ref REF131."
- **Parser:** `data`, 20000, Comunicação sugerida. "1GB" **não** é lido como valor (sem marca de moeda).
- **Regras:** extracção de valores só com marca de moeda ou papel claro.

### C10 — Pagamento a comerciante
- **Entrada [sintético]:** "M-Pesa: Pagaste 750,00MT a FARMACIA X. Ref REF132."
- **Parser:** `merchant_payment`, 75000, `merchantName` "FARMACIA X", Saúde sugerida (termo "farmacia").
- **Com regra aprendida** "Farmácia X → Alimentação": sugere Alimentação ("Como da última vez"), não Saúde.
- **Regras:** §8 ordem de sugestão (aprendida > serviço).

### C11 — SMS incompleto
- **Entrada [sintético]:** "Transacao confirmada. 450,00MT."
- **Parser:** valor 45000, operação `unknown`, direcção desconhecida, conta desconhecida → **low**.
- **Evi:** "Consegui identificar algumas informações, mas não tenho certeza do que aconteceu. Vamos conferir?" → formulário manual com 450 MT preenchido.

### C12 — SMS desconhecido / não financeiro
- **Entradas [sintético]:** "O teu codigo de verificacao e 123456." / "Promocao: ganha bonus!"
- **Parser:** `non_financial` / **none**. "123456" não é valor.
- **Evi:** "Este SMS não é um movimento." / "Ainda não consigo reconhecer este SMS. Podes registá-lo manualmente."

### C13 — Valor ambíguo
- **Entradas [sintético]:** "Pagaste 1.500MT…" (1 500 MT — 3 dígitos depois do ponto); "Pagaste 1.5MT…" (ambíguo); SMS com "500,00MT" e "Saldo 2.300,00MT" sem papel claro.
- **Parser:** 1.º → 150000; 2.º → ambíguo, **low**; 3.º → principal 50000, `balance` 230000 (pelas palavras "Saldo").
- **Regras:** §9 separadores; saldo nunca vira valor da operação.

### C14 — Data ausente
- **Entrada [sintético]:** "M-Pesa: Pagaste 200,00MT a NOME. Ref REF133." (sem data)
- **Parser:** data = hoje, `source: default`, `certainty: guess`; no máximo **medium**.
- **Evi:** a revisão mostra "Data: Hoje (sugerido)" em destaque para confirmar.
- **Variante:** data futura → pergunta e confiança ≤ medium; data com mais de 60 dias → aviso.

### C15 — Conta não identificada
- **Casos:** (a) a pessoa não tem conta M-Pesa; (b) tem duas contas M-Pesa; (c) SMS sem operador reconhecido.
- **Evi:** (a) "Não tens uma conta M-Pesa. Em que conta foi?" + [Criar conta M-Pesa]; (b) "Em que conta M-Pesa foi?"; (c) lista de contas.
- **Regras:** nunca criar contas sozinho.

### C16 — Operação duplicada
- **Casos:** (a) mesmo SMS colado duas vezes (mesmo refHash); (b) sem referência, mesmo valor/conta/dia; (c) transferência já registada a partir do SMS do outro lado.
- **Esperado:** (a) "Já registaste este movimento em 27 de Setembro." sem botão de confirmar; (b) "Parece repetido. Registar mesmo assim?"; (c) "Esta transferência já está registada."

### C17 — Utilizador corrige a categoria
- **Passos:** C10 sugere Saúde → a pessoa escolhe Alimentação → confirma.
- **Esperado:** despesa em Alimentação; `SmsRule{kind:'category', key:'farmacia x', value: Alimentação, confirmations:1}`. No próximo SMS da Farmácia X, sugere Alimentação.
- **Variante:** apagar a regra nas Configurações → volta a sugerir Saúde.

### C18 — Utilizador rejeita a proposta
- **Esperado:** nada gravado (movimentos, regras, estado da Evi); o texto do SMS é descartado; volta ao ecrã anterior.

### C19 — Utilizador altera o valor
- **Passos:** parser propõe 500 MT → a pessoa muda para 450 MT → confirma.
- **Esperado:** grava 450 MT; o campo passa a `source: 'user'`; sem regra aprendida sobre valores (valores nunca se aprendem).

### C20 — Utilizador confirma
- **Esperado:** um movimento pelo serviço de domínio certo (+ taxa, se ligada), `imported.via = 'sms'`, refHash guardado; a Evi responde com a consequência ("Registado 👍 Energia/Água ficou com 300 MT disponíveis."); o invariante da D22 continua verdadeiro; **nenhum registo contém o texto do SMS**.

## 2. Invariantes (testes em todos os casos acima)

1. Parser puro: mesmo texto + mesmo estado → mesmo resultado; nunca escreve na base.
2. Nada é gravado antes de [Confirmar movimento].
3. Nenhum registo de IndexedDB, nem a cópia de segurança, contém o texto original do SMS.
4. Nenhum `console.*` no código de `src/` (lint).
5. Depois de confirmar: `checkBudgetInvariant` verdadeiro (D22).
6. Transferências próprias nunca mexem no Por distribuir; receitas entram no Por distribuir; despesas saem de uma categoria.
7. Valores sempre em centavos inteiros.

## 3. Evi Guide Engine

| # | Estado | Esperado |
|---|---|---|
| G1 | Por distribuir 2 300 MT, ecrã Início | `rta.positive` com 230000 centavos nos dados da mensagem |
| G2 | Fechar `rta.positive` com 2 300 MT; depois o Por distribuir passa a 3 000 MT | não volta com 2 300; volta com 3 000 (`untilChange`) |
| G3 | Por distribuir 0 e sem categorias negativas | nenhuma mensagem de guia (não fala por falar) |
| G4 | Duas regras aplicáveis no mesmo ecrã | só a de maior prioridade |
| G5 | 1.ª despesa gravada | `first.expense` uma vez; na 2.ª, `after.expense` |
| G6 | Despesa deixa Alimentação em −200 MT | "…ficou 200 MT abaixo de zero." + acção Cobrir; sem emoji |
| G7 | Distribuição guiada: faltam 1 200 MT e a pessoa escreve 1 500 | pergunta "Só faltam 1 200 MT…"; nada gravado |
| G8 | Distribuição guiada: categoria com meta 2 000 MT | propõe 2 000 MT (vem da meta); sem meta, nunca propõe valor |
| G9 | Distribuição guiada: "Parar aqui" antes do fim | resumo com o que foi respondido; confirmar grava só isso |
| G10 | Distribuição guiada confirmada | chama `changeAssigned`/onboarding; nada é gravado antes do resumo |
| G11 | Dicas da Evi desligadas | sem cartões de dica; respostas a acções continuam |
| G12 | Mensagens | nenhum valor no texto que não venha do ledger ou da pessoa; ≤ 1 emoji; nenhum emoji em avisos negativos/segurança |
| G13 | Mesmo erro de validação duas vezes | a Evi explica o campo |
| G14 | Apagar todos os dados | estado da Evi limpo; boas-vindas voltam a aparecer |

## 4. Templates reais

Para cada template (`mpesa.sent.v1`, …): a amostra anonimizada, o resultado esperado de cada campo e um caso "quase igual" que **não** deve casar. Nenhum template entra sem estes três testes.

### R1 — `mpesa.received.v1` (amostra real, anonimizada)
`Confirmado ABC1DEF23G4. Recebeste 130.00MT de 258840000000 - NOME aos 28/9/26 as 11:09 AM. O teu novo saldo M-Pesa e de 131.00MT. Em caso de duvida, liga 100. M-Pesa e facil!`
- **Esperado:**
  - valor 130 MT; saldo 131 MT (não é um segundo valor);
  - nome NOME; telefone 840000000 (só na memória); referência ABC1DEF23G4;
  - data 2026-09-28, 11:09 (PM → 23:09; 12 AM → 00:05);
  - conta M-Pesa; pergunta "entre contas tuas ou de outra pessoa?" com o nome; confiança média.
- **Quase igual que não casa:** "Transferiste … para …" → parser genérico.

### R2 — `emola.credelec.v1` (amostra real, anonimizada)
`ID da transacao: BP260926.0947.X00000. Efetuou o pagamento Credelec com um valor de 10 MT para o contador 00000000000 as 09:47:48 26/09/2026. Saldo: 0.50 MT. Obrigado!`
- **Esperado:**
  - operador e-Mola (pelo formato); despesa de energia 10 MT; saldo 0,50 MT;
  - referência inteira BP260926.0947.X00000 (duas compras no mesmo dia não são duplicados);
  - data 2026-09-26, 09:47; contador nunca guardado;
  - com conta e-Mola e categoria de energia: confiança **alta**; sem conta e-Mola: pergunta a conta, confiança média.
- **Quase igual que não casa:** "FIPAG" em vez de "Credelec", ou SMS cortado → parser genérico, nunca alta.

### Famílias (D63) — estrutura real, frase do meio [hipotética]
`families.test.ts`: envio, levantamento, Credelec e crédito pelo M-Pesa; recebido, dados e transferência pelo e-Mola.
- **Esperado em todos:** operador, referência, saldo e hora certos; operação pelas palavras; confiança **nunca alta**.
- **Outro operador nomeado no texto:** a família não se aplica.

