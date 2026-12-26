# EverMetical 2.0 — UX

## Navegação principal proposta

No mobile, usar navegação inferior para as áreas mais frequentes:

1. Início
2. Movimentos
3. Orçamentos
4. Contas
5. Mais

O botão de adicionar movimento deve ser facilmente acessível.

Dívidas, Xitique, Relatórios e Configurações ficam em "Mais", sem sobrecarregar a navegação.

## Primeira abertura (D68, D73)

Nada exige conta, Internet ou o Supabase. Num telemóvel sem dados: Boas-vindas («O teu dinheiro, mais organizado», sem valores inventados; «Começar» e «Já tenho uma conta — Iniciar sessão») → três benefícios (Organiza, Planeia, Conhece a Evi) com «Seguinte», «Anterior» e «Saltar» → «Como queres começar?» com «Continuar sem conta», «Criar conta» e «Já tenho conta» (sem conta configurada, só «Continuar sem conta») → configuração inicial, sem repetir as boas-vindas. Com dados no telemóvel a app abre-os directamente; havendo vários conjuntos de dados, mostra a escolha (só nome e se tem PIN). Nenhuma categoria é obrigatória («Concluir sem categorias»). Em Configurações → «Dados neste telemóvel»: abrir outros conjuntos, «Ligar os meus dados à conta» (verifica conta e cofre vazios, PIN, mostra a cópia de segurança antes de avançar) e «Desfazer ligação».

## Primeiro acesso

Aprovado na D47 (desenho de referência: canvas "EverMetical — Primeiro acesso").

1. Boas-vindas — slogan e três frases curtas; botão "Começar".
2. Como te chamas? — opcional, com "Saltar".
3. Quanto dinheiro tens agora? — Carteira, M-Pesa, e-Mola, Banco e "Outra conta"; só o dinheiro que já existe; total visível; sem registar gastos antigos.
4. Para que serve o teu dinheiro? — categorias sugeridas (DN7) todas desmarcadas; tocar selecciona com ✓, tocar outra vez desmarca; pelo menos uma para continuar; botão opcional "Ajuda-me a escolher".
5. Dá uma missão ao teu dinheiro — "Por distribuir" em destaque e um valor por categoria; é possível concluir sem distribuir tudo.
6. Início — "Por distribuir" com acção "Distribuir" e a lista "Primeiros passos" com o próximo passo.

"Ajuda-me a escolher" (opcional, a partir do passo 4): três perguntas, uma por ecrã (1 de 3 → 3 de 3), escolha múltipla, cada uma pode ser saltada; termina em "Estas são as categorias que parecem fazer sentido para ti", com as sugestões marcadas e totalmente editáveis.

## Guia para o utilizador novo

Ver RF23 e D39. A pessoa deve saber sempre qual é o próximo passo, sem precisar de tutoriais longos.

## Registar despesa

Adicionar
→ Despesa
→ valor
→ categoria
→ conta
→ data opcional
→ nota opcional
→ confirmar
→ toast
→ dashboard/histórico actualizado.

O campo valor deve receber foco prioritário.

## Registar receita

Adicionar
→ Receita
→ valor
→ categoria
→ conta
→ data
→ nota
→ confirmar.

## Transferência

Adicionar
→ Transferir
→ origem
→ destino
→ valor
→ confirmar.

## Início (D49)

1. Situação actual e acção principal: "Ainda tens X por distribuir." + **Distribuir dinheiro**.
2. Primeiros passos · N de 4, só o passo actual em destaque.
3. **Precisa de atenção** (RF14, no máximo 3): categoria que passou do disponível ("Alimentação: gastaste 200 MT a mais" → Cobrir), conta negativa (→ Corrigir saldo), metas com falta este mês (→ Ver metas). Só aparece quando há algo.
4. Primeiros passos (enquanto não estiverem feitos).
5. Informação complementar: "Tens no total" (→ Contas) e os 3 últimos movimentos (→ Ver todos).

## Procurar e filtrar movimentos (RF08)

Em Movimentos: campo **Procurar** sempre à vista (nome, conta ou nota, sem ligar a maiúsculas nem acentos) e o botão **Filtros** que abre: Tipo (Todos · Despesas · Receitas · Transferências), Período (Tudo · Este mês · Mês passado), Conta e Categoria ou origem. Com filtros: "N movimentos" e **Limpar filtros**.

## Corrigir e apagar movimentos (RF09, RF10)

Movimentos → tocar numa despesa, receita ou transferência → o mesmo ecrã do registo, já preenchido (sem mudar o tipo) → **Guardar correcção**. **Apagar movimento** pede confirmação ("Apagar este movimento?" · Não apagar / Sim, apagar). Saldos e orçamento recalculam-se sozinhos. O saldo inicial não se edita aqui: corrige-se com um ajuste de saldo nas Contas (RO-11).

## Dashboard

A ordem visual deve responder às perguntas mais importantes:

1. Quanto tenho?
2. O que aconteceu recentemente?
3. Como estou no orçamento?
4. Onde está o dinheiro?
5. Há algo que precisa da minha atenção?

## Contas

Total ("Tens no total"), lista de contas com saldo, **Adicionar conta** (tipo, nome, saldo actual → Por distribuir) e **Transferir entre contas** (com 2+ contas). Tocar numa conta → **Corrigir saldo**: "Quanto tens realmente?" → ajuste com a diferença (RO-11), visível nos movimentos como "Ajuste de saldo"; aumenta ou diminui o Por distribuir; não conta como receita nem despesa.

Lista:
- nome;
- tipo;
- saldo.

Detalhe:
- saldo;
- movimentos;
- filtros;
- acções.

## Orçamentos

Aprovado na D48. Cartão do Por distribuir no topo; categorias por grupo com:
- nome;
- disponível;
- estado escrito com ícone (Disponível · Sem dinheiro · Faltam X — gastaste a mais · Faltam X para a meta).

Ao tocar numa categoria: "Setembro: distribuído X · gasto Y" e só as acções possíveis — positiva: Dar + Tirar; a 0: Dar; negativa: Cobrir + Dar.

Metas (DN6), dentro da categoria aberta: "Meta: 600 MT por mês · Este mês faltam X" ou "Sem meta" → **Definir meta / Mudar meta**: *Todos os meses* (quanto precisa por mês) ou *Juntar até uma data* (quanto juntar e até que mês, numa lista). **Remover meta** no mesmo sítio. Categorias com meta mostram uma **barra de progresso** com o número escrito ("2 000 MT de 5 000 MT · 40%"; "Meta atingida"): até uma data conta o que já está junto; mensal conta o distribuído no mês. Numa meta "juntar até uma data", **Tirar** continua possível (o dinheiro é da pessoa, pode haver uma emergência), mas mostra o impacto ("Se tirares, ficas com X") e o botão passa a "Tirar mesmo assim". Em **Dar**, quando falta dinheiro para a meta, um toque em "Dar o que falta para a meta (X)" preenche o valor.

Gerir categorias (sem ecrã à parte): no fim de cada grupo, **Nova categoria em …** (começa a 0 MT); no fim da lista, **Novo grupo** (nome do grupo + primeira categoria, para nunca haver grupos vazios); dentro da categoria aberta, o botão discreto **Mudar nome ou arquivar**. Nomes não se repetem (maiúsculas e acentos contam como iguais). Só se arquiva uma categoria a 0 MT e sem distribuições em meses futuros, com confirmação; o histórico mantém-se.

Cores devem ser complementares ao texto, nunca a única forma de comunicar estado.

## Dívidas (D23)

Mais → **Dívidas**, abas **Devo** / **Devem-me**, total ("Deves no total"; "Devem-te no total — não conta como teu até te devolverem"). Cartões por ordem de data: pessoa, "Faltam pagar X de Y", barra, "Vence em 3 dias" / "Atrasada". **Registar**: pessoa, valor, data opcional; devo: "Recebi o dinheiro" (conta) ou "Comprei fiado"; devem-me: de que conta saiu. Tocar num cartão: pagar / registar devolução (parte ou tudo) e, sem pagamentos, "Apagar (registei por engano)". Pagas/recebidas à parte, com Arquivar. Início avisa dívidas a vencer em até 3 dias ou atrasadas.

## Xitique (D24)

A entrada deve explicar os conceitos de forma simples. Evitar jargão não explicado.

Mais → **Xitique**: explicação curta no topo ("todos põem a mesma quantia e, em cada volta, uma pessoa recebe tudo"). Cartão por grupo: nome, "1 000 MT por mês · 10 pessoas · pagaste 3 de 10", "Recebes 10 000 MT na 5.ª volta — 26 de Janeiro" (ou "Ainda não sabes a tua vez"), quotas atrasadas ou a próxima quota. **Novo grupo**: nome, quota, frequência (Semanal / Quinzenal / Mensal), pessoas (= voltas), data da 1.ª volta, a tua vez (pode ficar "Ainda não sei"), com pré-visualização de quanto recebes e quando; criar não mexe em dinheiro. Tocar no cartão: lista de voltas com **Paguei** (escolher a conta), **Recebi os X da minha vez** (valor corrigível; entra no Por distribuir e não é receita), escolher a vez se ainda não sabia, **Apagar (criei por engano)** sem movimentos e **Terminado ✓ · Arquivar** no fim. O Início avisa quotas atrasadas ou a vencer em até 3 dias e quando a tua vez está a 3 dias ou chegou ("Já recebeste?" → Registar).

## Colar SMS (D59)

📩 **Colar SMS** (Adicionar e Movimentos) → campo para colar + **Colar** + **Ler SMS** → frase da Evi → (pergunta, se for preciso) → **Confirma os dados** (tipo, valor, conta, destino, categoria/origem, data, descrição, taxa; cada campo marcado "do SMS", "sugerido" ou "confirma") → **Confirmar movimento** / **Rejeitar**. Nada é gravado antes de confirmar; o SMS não é guardado.

## Relatórios (D57)

Mais → **Relatórios**: ‹ mês › no topo; cartões **Resumo de Setembro** (Entrou, Saiu, Sobrou, comparação com Agosto), **Onde gastaste** (tocar → Movimentos filtrados), **De onde veio o dinheiro**, **Últimos 6 meses**, **Orçamento de Setembro**, e, quando há, **Xitique** e **Dívidas** (fora dos totais). Sem movimentos no mês: "Ainda não há movimentos em Setembro…".

## Configurações (D54)

Mais → **Configurações**:
- **Perfil:** foto ou inicial, nome; Escolher/Mudar/Remover foto, Editar nome. A foto também aparece no Início (toca para abrir as Configurações).
- **Aparência:** Tema — Automático / Claro / Escuro (D25).
- **Segurança (D55):** Criar PIN → Mudar PIN / Desligar; interruptor "Desbloquear com impressão digital"; "Bloquear quando sais da app": Imediatamente / Após 1 minuto / Após 5 minutos.
- **Os teus dados (D56):** "Última cópia: …"; Fazer cópia (palavra-passe opcional) → Guardar ficheiro / Enviar para…; Restaurar (ficheiro → palavra-passe → resumo → Restaurar). Apagar todos os dados (escrever APAGAR).
- **Ajuda:** Enviar opinião (nota 1–5 + texto → abre o e-mail já preenchido para everymetical.suporte@gmail.com); Sobre a app (versão, privacidade, autor).

**Ecrã de bloqueio (D55):** fundo petróleo, cadeado, "EverMetical". Com impressão digital: abre logo a janela do telemóvel; se a pessoa tocar fora, fica **Desbloquear**; **PIN** em baixo à esquerda. Com PIN: pontos + teclado numérico; "PIN errado. Tenta outra vez."; depois de 5 erros, contagem decrescente; **Esqueci o PIN** em baixo à direita.

## Estados vazios

Cada vazio deve ter:
- explicação;
- benefício;
- acção principal.

## Loading

Usar skeleton/spinner apenas quando necessário. Evitar flashes visuais.

## Erros

Mensagem:
- o que aconteceu;
- o que o utilizador pode fazer;
- botão de tentar novamente quando aplicável.

## Microinterações

Usar para:
- confirmação;
- navegação;
- expansão;
- progresso.

Não usar animações decorativas em excesso.

## Princípio

O utilizador deve sempre saber:
- onde está;
- o que aconteceu;
- o que pode fazer a seguir.
