# EverMetical 2.0 — Decisões

## D01 — Reconstrução
A versão 2 será reconstruída com arquitectura nova. O projecto actual serve como referência.

## D02 — TypeScript
A linguagem da aplicação será TypeScript.

## D03 — React
A UI será construída com React.

## D04 — Vite
Vite será o build tool.

## D05 — Tailwind
Tailwind CSS será usado para styling e tokens.

## D06 — IndexedDB
IndexedDB continua a ser o armazenamento local principal.

## D07 — Dexie
Dexie será a camada de acesso ao IndexedDB.

## D08 — Zustand
Zustand será usado apenas para estado global/UI necessário, não como base de dados.

## D09 — Forms
React Hook Form + Zod.

## D10 — Charts
Recharts para gráficos quando realmente necessários.

## D11 — Icons
Lucide React.

## D12 — PWA
vite-plugin-pwa/Workbox.

## D13 — Backend
Nenhum backend obrigatório na primeira versão.

## D14 — Cloud sync
Fora do escopo inicial.

## D15 — Local context
Suporte a Metical, dinheiro, M-Pesa, e-Mola, bancos, Dívidas e Xitique.

## D16 — Navegação
Bottom navigation no mobile para as áreas mais frequentes.

## D17 — Segurança
PIN local com Web Crypto/derivação segura; não guardar PIN em texto simples.

## D18 — Testes
Vitest + Playwright são a direcção de testes.

## D19 — Documentação
A documentação é fonte de verdade.

## D20 — Design
Não copiar outra aplicação. Usar referências apenas para aprender padrões de UX/UI.

## Decisões ainda necessárias

### D21 — Paleta exacta
Fechar após análise dos screenshots.

### D22 — Modelo de orçamento
**Fechada (2026-09-26):** modelo YNAB-like — dinheiro que já existe, Por distribuir, categorias como envelopes, distribuições mensais, saldo não gasto que transita, cobertura de gastos a mais e metas. Referência de comportamento financeiro, não de identidade nem de UX. Detalhe e regras em `D22_MODELO_ORCAMENTO.md`.

### D23 — Dívidas
**Fechada (2026-09-26).** Base na D22 (§9, DN9). Mais → Dívidas, abas **Devo** e **Devem-me**; registar uma dívida nunca muda saldos sem uma operação real.
- **Devo — recebi o dinheiro:** entra na conta e no Por distribuir como movimento `debt_in`; **não é receita** (D23-a). **Fiado/crédito:** nada entra.
- **Devo — categoria própria** "Dívida: <pessoa>" no grupo de sistema **Dívidas**, com meta "até a data" quando há data (D23-b). **Pagar** = despesa nessa categoria (`source` da dívida).
- **Devem-me — emprestar:** sai da conta e da categoria **"Dinheiro emprestado"** (D23-c). **Receber de volta** = `debt_in` (Por distribuir, não é receita). O que me devem nunca conta como dinheiro disponível.
- **Sem juros na V1** (D23-d): regista-se o total combinado. **Pagamentos parciais** livres, nunca acima do que falta (D23-e).
- **Apagar** só sem pagamentos/devoluções (apaga também a entrada/saída inicial e a categoria própria sem dinheiro); com pagamentos, **arquiva-se** e o histórico fica (D23-f).
- Quanto falta é calculado dos movimentos (não se guarda `remainingAmount`); `DebtPayment` é substituído por movimentos com `source` (D22 §9).
- As categorias das dívidas não aparecem no registo normal de despesas: paga-se pelo ecrã das Dívidas.

### D24 — Xitique
**Fechada (2026-09-26).** Base na D22 (§8, DN10). Mais → Xitique; criar um grupo não mexe em dinheiro.
- Grupo: nome, quota, frequência (**semanal, quinzenal, mensal** — D24-c), número de pessoas (= voltas), data da 1.ª volta, a minha vez (ou "ainda não sei"). Mais do que um grupo é possível (D24-g).
- **Recebo = quota × número de pessoas** (todos pagam em todas as voltas); corrigível ao registar (D24-a).
- Só as **minhas** quotas e a **minha** vez (D24-b).
- Categoria "Xitique: <nome>" no grupo de sistema **Compromissos**, com **meta mensal = quota × voltas por mês** (semanal 4, quinzenal 2, mensal 1 — D24-d).
- **Paguei** = despesa nessa categoria ligada à volta (`source.round`); não se paga a mesma volta duas vezes. Quota atrasada fica "Por pagar" com aviso (D24-e).
- **Recebi** = `xitique_payout` (conta + Por distribuir; não é receita).
- Termina quando todas as quotas estão pagas e já recebi; arquiva-se e o histórico fica. Apagar só sem quotas (D24-f).
- **DN10-b fechada:** nos relatórios, quotas e recebimentos ficam numa secção própria do Xitique, fora dos totais de receitas e despesas.

### D25 — Dark mode
**Fechada (2026-09-26):** aprovado. Nas Configurações → Aparência → Tema: **Automático** (segue o telemóvel; por defeito), **Claro** ou **Escuro**. Implementação: `data-theme` no `<html>` e os mesmos tokens `--em-*` com valores escuros em `:root[data-theme='dark']`; o verde e o vermelho ficam mais claros e o texto sobre eles passa a escuro (`--em-on-accent`); os cartões petróleo usam `--em-on-petrol` (sempre claro). O contraste do tema escuro é testado como o do claro (`tokens.test.ts`). Uma cópia da escolha no localStorage deixa o `index.html` aplicar o tema antes de a app abrir (sem piscar). Acabamento fino na fase de polimento.

### D26 — Saldo
**Fechada (2026-09-26):** saldos derivados dos movimentos na V1, com teste de desempenho (D22 §7).

### D27 — Moeda
**Fechada (2026-09-26):** centavos inteiros internamente (1 MT = 100 centavos). Formato de apresentação por fechar (D27-b em `D22_MODELO_ORCAMENTO.md`).

## Regra
Nenhuma decisão pendente deve ser inventada durante implementação. Deve ser aprovada e adicionada aqui.

## Decisões fechadas em 2026-09-25

### D28 — Repositório
A V2 vive num repositório novo. A V1 permanece intacta e serve apenas como referência de domínio, funcionalidades e regras. A estrutura da V1 não é reutilizada.

### D29 — Nome e slogan
Nome: **EverMetical**. Slogan oficial: **Cada metical com um propósito.**

### D30 — Tom da interface
Português simples e próximo. Preferir construções neutras; quando for necessário tratar directamente o utilizador, usar "tu".

### D31 — Sem conta online na V1
**Revista por D66 (2026-12-21):** a conta online existe mas é opcional. O texto original abaixo fica como histórico.

A V1 não tem conta online nem backend (complementa D13 e D14).

### D32 — Local-first e offline-first
A V1 é local-first e offline-first. A arquitectura fica preparada para backend e sincronização futuros, sem os implementar.

### D33 — Backup cifrado
**Fechada (2026-09-26):** palavra-passe opcional na cópia de segurança (D56).
O backup existe na V1, com possibilidade de backup cifrado.

### D34 — Fonte local
Inter incluída localmente para funcionar offline.

### D35 — Logo em SVG
Logo e ícone recriados em SVG profissional. O material gerado é apenas referência visual.

### D36 — Ícone PWA
Ícone com versões adequadas a diferentes tamanhos e margem de segurança (maskable).

### D37 — Referência ao YNAB
O produto de referência chama-se **YNAB**. É referência de método e qualidade de experiência, não de identidade visual nem de textos.

### D38 — Direcção do orçamento
O modelo de orçamento aproxima-se do YNAB: dinheiro por distribuir, atribuição do dinheiro a envelopes/categorias, saldo que permanece disponível e tratamento de excesso de gastos. A formalização (entidades, regras, migrations) é feita em D22 **antes da Fase 2**. O módulo de orçamento não é implementado antes disso.

### D39 — Guia para o utilizador novo
A aplicação guia o utilizador novo conforme RF23. Detalhes fechados antes da Fase 3.

## Decisões necessárias (acrescentadas em 2026-09-25)

### D40 — Testes E2E
**Fechada (2026-09-26):** os testes E2E correm no GitHub Actions (o Playwright não corre no Termux). O CI (`.github/workflows/ci.yml`) corre `npm run check` em cada envio para `main` e em cada pull request.

### D41 — Visibilidade do repositório
**Fechada (2026-09-26):** repositório **privado** `LidsonPave/EverMetical`. Pode passar a público mais tarde; o inverso não apaga o que já tiver sido visto.

## Decisões técnicas fechadas na Fase 1

### D42 — Versão do TypeScript
Usar TypeScript 6.0 (último compilador baseado em JavaScript). O pacote `typescript` 7.x usa o compilador nativo em Go, que não tem binário para Android (Termux: `@typescript/typescript-android-arm64` inexistente), e o typescript-eslint ainda exige TypeScript < 6.1. Rever quando o TypeScript 7.1+ tiver API estável, suporte do typescript-eslint e binário para Android.

### D43 — Cores de interface, identidade do logo e acessibilidade
1. **Deep Green (`#15803D`)** é o verde principal de interface: botões principais e texto/valores positivos. **Ever Green (`#16A34A`)** fica como destaque luminoso (ícones, elementos grandes), não como texto pequeno.
2. **Cores do logo integradas:** lima `#80F062` (destaque, celebrações, ilustrações e momentos especiais — nunca texto pequeno nem elementos que exijam alto contraste), esmeralda `#08C585` (elementos gráficos da marca), petróleo `#002329` (branding, splash screen e base do futuro tema escuro). Detalhe em `03_COLOR_SYSTEM.md`.
3. **Warning** passa de `#D97706` para `#B45309` (5,02:1 sobre branco).
4. **Cor nunca é a única informação:** `+` em receitas/valores positivos quando apropriado, `−` em despesas, estados com texto e/ou ícone; não depender exclusivamente de verde/vermelho.

Todas as combinações aprovadas são verificadas por teste automático (`src/styles/tokens.test.ts`).

### D44 — Rotas com hash
A navegação usa rotas com hash (`/#/movimentos`) em vez de caminhos normais. Funciona em qualquer alojamento estático sem configuração de servidor e não afecta a PWA instalada (o endereço não fica visível). Pode passar a rotas normais quando o alojamento for escolhido.

### D45 — Ícone e logo mantêm a imagem aprovada
O símbolo e o logo mantêm exactamente a imagem aprovada; não são redesenhados. Isto substitui a recriação em SVG prevista na D35, que fica adiada (por exemplo, para impressão ou quando houver designer). Os ícones foram derivados da imagem original sem alterar o símbolo — apenas o fundo foi prolongado e o enquadramento ajustado:
- `public/icons/icon-192.png` e `icon-512.png` — ícone `any`, igual ao aprovado, com os cantos transparentes (em vez de pretos);
- `public/icons/icon-maskable-192.png` e `icon-maskable-512.png` — quadrado cheio, símbolo dentro da zona de segurança (raio de 38% do quadro, abaixo dos 40% exigidos);
- `public/apple-touch-icon.png` (180 px) — quadrado cheio; o iOS arredonda os cantos;
- `public/favicon.ico` (16, 32, 48 px) e `favicon-32.png` — enquadramento mais apertado, para ler bem em tamanho pequeno;
- `docs/brand/EverMetical-logo.png` — logo completo com o slogan oficial **"Cada metical com um propósito."** em Inter, no lugar do slogan antigo.
Os ficheiros são reproduzíveis com `docs/brand/gerar_icones.py`.

### D46 — Manifest e service worker
- `theme_color` `#F8FAFC` (igual ao fundo da app, para a barra do sistema não destoar); `background_color` `#002329` (ecrã de arranque em verde-petróleo, D43).
- Service worker com vite-plugin-pwa/Workbox em modo `prompt`: uma nova versão só é aplicada quando o utilizador toca em "Actualizar".
- Precache do app shell (JS, CSS, HTML, ícones e Inter latina). Os subconjuntos cirílico, grego e vietnamita da Inter não entram no cache offline.
- Os dados financeiros ficam no IndexedDB; o service worker não guarda dados.

### D47 — Primeiro acesso (onboarding)
Fluxo de 6 ecrãs descrito em `UX_FLOWS.md` — Primeiro acesso.
1. **Categorias:** as sugestões da DN7 aparecem todas **desmarcadas**; o utilizador escolhe, com ✓ explícito (D43); pode desmarcar a qualquer momento; é obrigatório escolher **pelo menos uma** para continuar; pode criar e personalizar categorias depois.
2. **"Ajuda-me a escolher" (opcional):** três perguntas de escolha múltipla, que podem ser saltadas. As respostas só geram **sugestões**; o utilizador confirma ou edita. Perguntas → sugestões → confirmação → configuração final; nunca a app decide sozinha.
   - *De onde costuma vir o teu dinheiro?* Salário · Negócio ou venda · Biscates ou trabalho por conta própria · Ajuda da família ou de outra pessoa · Bolsa ou mesada · Pensão ou reforma · De momento, não tenho entradas regulares (exclusiva). Não cria categorias nem origens: prepara as sugestões de origem.
   - *Com o que costumas gastar dinheiro?* Comida e mercado → Alimentação · Chapa, táxi ou combustível → Transporte · Renda ou prestação da casa → Habitação · Luz e água (Credelec, água) → Energia/Água · Crédito e internet → Comunicação · Saúde e farmácia → Saúde · Escola, propinas e material → Educação · Apoio à família → Apoio à família · Sair, passear, comer fora → Comer fora e Passeios · Roupa, cabelo e cuidados pessoais → Compras pessoais.
   - *Para que gostarias de juntar dinheiro?* Para uma emergência → Fundo de emergência · Para uma compra grande → Grandes compras · Para estudos → Estudos · Para um negócio → Negócio · Só quero poupar, sem objectivo definido → Poupança geral · Ainda não sei (exclusiva, sem sugestão).
   - Perguntas sobre Xitique e Dívidas só entram quando esses módulos existirem. Não acrescentar perguntas nesta fase.
3. **Nova categoria "Apoio à família"** em 🏠 Necessidades (despesa regular/planeada), separada de "Emergências familiares" (despesa inesperada).
4. **Origens de receita sugeridas:** Salário, Negócio, Biscates, Ajuda de familiares, Bolsa/mesada, Pensão. Uma origem só é criada quando o utilizador a escolhe ao registar uma entrada de dinheiro.
5. **Respostas guardadas localmente** (`AppSettings.onboardingAnswers`), sem valores financeiros, para personalização futura; seguem as mesmas regras de privacidade dos restantes dados locais.
6. O nome do utilizador (opcional) fica em `AppSettings.displayName` na V1; a entidade `Profile` do `DATABASE.md` entra quando houver mais dados de perfil.
7. O onboarding grava tudo numa única transacção no fim (contas, saldos iniciais, grupos, categorias, distribuições, respostas e `onboardingCompleted`). Fechar a app a meio não deixa dados parciais.

## Decisões de UX fechadas na Fase 3 (2026-09-26)

### D48 — Orçamentos: acções contextuais
Cada categoria mostra só o nome, o disponível e o estado (com ícone e texto). Ao tocar, aparecem **apenas as acções possíveis naquele momento** (`categoryActions`):
- disponível positivo → **Dar** + **Tirar**;
- disponível a 0 → **Dar**;
- disponível negativo → **Cobrir** (seleccionada) + **Dar**.
"Dar" e "Tirar" pedem só o valor a juntar ou a devolver ao Por distribuir (não o total). "Cobrir" escolhe a origem: o Por distribuir ou outra categoria com dinheiro. Mudar dinheiro entre categorias = Tirar de uma e Dar a outra. O modelo financeiro segue o YNAB (D22); a interface é própria e mais simples para iniciantes.

### D49 — Início: situação actual → próxima acção → informação complementar
1. **Situação actual e acção principal** no cartão do Por distribuir:
   - > 0: "Ainda tens X por distribuir." · "Dá uma missão ao teu dinheiro antes de começares a gastar." · botão **Distribuir dinheiro**;
   - = 0: "Cada metical tem um propósito.";
   - < 0: "Distribuíste X a mais do que tens." · botão **Corrigir nos Orçamentos**.
2. **Primeiros passos · N de 4** (RF23): passos feitos com ✓; só o passo actual em destaque (contorno, "Próximo passo: …" e, quando existe, o botão da acção); a secção desaparece quando os 4 estão feitos.
3. Sem painéis cheios: não se mostra informação só porque existe no sistema.

### D50 — Escala tipográfica e legibilidade
- corpo: `text-base` (16px / 1rem); texto secundário: `text-sm` (14px); metadata: `text-caption` (13px), só quando necessário; `text-xs` (12px) não é usado;
- campos de texto ≥ 16px; valores principais de `text-lg` a `text-4xl` conforme a hierarquia;
- tamanhos em `rem`, definidos como tokens em `src/styles/index.css`; sem tamanhos soltos (`text-[…]`). Garantido por `src/styles/typography.test.ts`;
- contraste WCAG AA (4,5:1 texto normal; 3:1 texto grande), verificado em `src/styles/tokens.test.ts`; estados nunca só por cor (D43).

### D51 — Dar só o dinheiro que existe
Nos Orçamentos, **Dar** aceita no máximo o que está no Por distribuir (e **Tirar** no máximo o disponível da categoria). Para dar mais, tira-se primeiro de outra categoria. O YNAB permite distribuir mais do que se tem (Por distribuir negativo), mas isso confundia quem começa: ao adicionar uma conta, o dinheiro novo "desaparecia" a tapar o buraco. O Por distribuir ainda pode ficar negativo por outras vias (apagar uma receita, corrigir um saldo para baixo, gasto a mais não coberto no mês anterior); nesse caso o Início mostra "Distribuíste X a mais do que tens" e o botão "Corrigir nos Orçamentos".


### D52 — Metas "até uma data" em meticais inteiros
O valor que a meta pede por mês arredonda ao **metical** para cima (ex.: 500 MT até Novembro, a partir de Setembro → 167 MT por mês, e não 166,67 MT). Nunca pede mais do que falta; como o cálculo é refeito todos os meses a partir do que já está junto, o último mês pede o valor exacto (ex.: 166 MT). Substitui o arredondamento ao centavo da D22.

### D53 — Orçamentos mês a mês
No topo dos Orçamentos: **‹ Setembro de 2026 ›** e, fora do mês actual, "Voltar a Setembro". O Por distribuir é sempre o mesmo (é um só, como no YNAB).
- **Meses seguintes** (até 12): para planear; "Dar" guarda dinheiro para esse mês ("Estás a planear Outubro…"). Continua a valer a D51 (só o que existe no Por distribuir).
- **Meses que já passaram** (desde o primeiro mês com dados): só para consultar — as categorias não abrem acções. Simplifica para quem começa; corrigir o passado faz-se nos Movimentos.
- Metas "até uma data" mostram também quanto pedem por mês ("Precisa de 1 667 MT por mês").


## Decisões da Fase 6 (2026-09-26)

### D54 — Configurações
Mais → **Configurações**, em quatro secções:
- **Perfil:** foto e nome. A foto é escolhida da galeria ou da câmara, reduzida e guardada só no telemóvel (nunca é enviada); sem foto, a inicial num círculo verde. Aparece no Início e nas Configurações. O nome (até 40 letras) pode ser editado ou apagado.
- **Aparência:** tema (D25).
- **Segurança e dados:** PIN, cópia de segurança (exportar/importar ficheiro) e **Apagar todos os dados** (só depois de escrever APAGAR numa confirmação; não se desfaz).
- **Ajuda:** **Enviar opinião** e **Sobre a app** (versão, "Os teus dados ficam só neste telemóvel", autor).

**Enviar opinião:** a pessoa escreve o que achou e dá uma nota de 1 a 5; ao tocar em Enviar abre-se a app de e-mail dela já preenchida (para `everymetical.suporte@gmail.com`, assunto "Opinião sobre o EverMetical", com a versão da app) e ela só carrega em enviar. Sem servidor, sem contas externas e sem dados financeiros. Envio directo por um serviço de formulários (ex.: Web3Forms) fica como opção futura.

Ordem: 6.1 ecrã + nome + tema · 6.2 foto · depois, num só passo, opinião, sobre, apagar tudo, PIN e impressão digital, cópia de segurança.

### D55 — PIN e impressão digital
- **Criar PIN** (4 a 6 números, escrito duas vezes) em Configurações → Segurança. O PIN nunca é guardado como está: PBKDF2-SHA-256 com sal aleatório (100 000 iterações). **Mudar** e **Desligar** pedem o PIN actual (ou a impressão digital, em "Esqueci o PIN actual").
- **Desbloquear com impressão digital** (opcional, só com PIN): WebAuthn com o autenticador do telemóvel (`userVerification: required`), sem servidor. A janela é a do sistema, como no WhatsApp: aceita a impressão digital, o rosto ou o código/padrão do telemóvel. Só funciona em endereço seguro (https ou localhost).
- **Ecrã de bloqueio:** ao abrir, aparece logo a janela do telemóvel; tocar fora fecha-a e fica o botão **Desbloquear**; **PIN** em baixo à esquerda abre o teclado do PIN da app; **Esqueci o PIN** em baixo à direita.
- **Quando bloquear:** sempre ao abrir e depois de algum tempo em segundo plano — **Imediatamente**, **Após 1 minuto** (por defeito) ou **Após 5 minutos**. Janelas do sistema abertas pela própria app (galeria, câmara, ficheiros, partilhar) não contam.
- **Tentativas:** 5 erros seguidos → esperar 30 s; depois 60 s, 120 s… até 15 min. Os erros ficam guardados (fechar a app não os apaga).
- **Esqueci o PIN:** com impressão digital ligada, entra-se com ela e cria-se um PIN novo; sem ela, a única saída é apagar os dados desta app (e restaurar uma cópia de segurança).
- O conteúdo por baixo do bloqueio continua montado mas inerte: não se perde o que estava a meio.
- Limite honesto (SECURITY.md §3): impede que outra pessoa abra a app no telemóvel; não protege contra quem tenha acesso técnico total ao aparelho.

### D56 — Cópia de segurança
- **Fazer cópia:** um ficheiro `evermetical-copia-AAAA-MM-DD.json` com todas as tabelas; **Guardar ficheiro** (descarregar) ou **Enviar para…** (partilhar: Drive, e-mail, WhatsApp). Mostra "Última cópia: …".
- **Palavra-passe opcional** (fecha a D33): PBKDF2-SHA-256 (250 000 iterações, sal aleatório) + AES-GCM. Sem ela a cópia não abre; ninguém a recupera.
- **Restaurar:** escolher o ficheiro → (palavra-passe, se tiver) → resumo ("1 conta, 120 movimentos…") → **Restaurar** substitui os dados deste telemóvel. O PIN, a impressão digital e o tempo de bloqueio deste telemóvel mantêm-se; nunca vão na cópia.
- **Importação segura** (SECURITY.md §5): nada é executado; valida-se o tipo, o tamanho (máx. 25 MB), a versão (cópias de versões mais novas da app são recusadas), os campos de cada registo, ids repetidos e as relações (movimentos → contas e categorias, etc.). A mensagem diz onde está o problema.

### D57 — Relatórios
Mais → **Relatórios**, mês a mês (‹ Setembro de 2026 ›, desde o primeiro mês com movimentos até ao actual):
- **Resumo:** **Entrou** (só receitas `income`), **Saiu** (só gastos do dia-a-dia), **Sobrou** / "Gastaste mais do que entrou" e comparação com o mês anterior.
- **Onde gastaste:** categorias do maior para o menor, com barra e percentagem; tocar abre os Movimentos dessa categoria (já filtrados). **De onde veio o dinheiro:** as origens das receitas.
- **Últimos 6 meses:** Entrou e Saiu lado a lado, com os valores escritos.
- **Orçamento do mês:** distribuído, metas cumpridas ("3 de 5") e categorias com gasto a mais.
- **Xitique** (DN10-b) e **Dívidas** (opção A, aprovada por defeito em 2026-09-26) em secções próprias, **fora** do Entrou e do Saiu: quotas pagas e recebido; pagaste, pediste emprestado, emprestaste e devolveram-te. Saldos iniciais, correcções de saldo e movimentos com data futura também não contam.
- Barras feitas com o próprio design system (sem biblioteca de gráficos): leves, offline, com o valor sempre em texto (D43) e nos dois temas.

## Evi e Colar SMS (proposta de 2026-09-28)

### D58 — Evi, a assistente do EverMetical
**Aprovada (2026-09-28)** com DE1–DE12 como recomendado e duas ressalvas (EVI §15). Fase 1 implementada (EVI §16). Especificação: `EVI_PRODUCT_SPEC.md`.
- Na V1 é **determinística e contextual** (regras + estado real + fluxos + preferências locais), não IA generativa; offline, sem backend nem API externa.
- Três funções: **guiar**, **explicar** (um conceito de cada vez), **ajudar a decidir** por perguntas; e dá voz ao resultado do Colar SMS.
- Regras invioláveis: nunca inventa valores; nunca decide nem grava sem confirmação; usa só os serviços de domínio e os cálculos da D22 (nenhuma lógica financeira paralela); uma mensagem por ecrã; não distrai; tudo o que faz também se faz sem ela.
- Aparece nos sítios de ajuda que já existem (cartão do Por distribuir, Primeiros passos, respostas depois de gravar, estados vazios), sem acrescentar uma camada de avisos (compatível com D49).
- Voz: tu, português de Moçambique natural, ≤ 2 frases, números reais; emojis amigáveis com regras (≤ 1 por mensagem, nunca em avisos negativos, erros ou segurança; `aria-hidden`).

### D59 — Colar SMS e Financial SMS Parser
**Aprovada (2026-09-28)** com DE6–DE8, DE10 e DS1–DS6 como recomendado; começa pelo parser genérico, sem formatos inventados. Especificação: `SMS_PARSER_SPEC.md`; testes: `EVI_SMS_TEST_CASES.md`.
- Copiar → colar (depois: partilhar) → interpretar → proposta → revisão → **confirmação** → serviço de domínio. Nunca grava automaticamente; nunca promete ler a caixa de SMS.
- Parser = domínio puro, separado da Evi e da interface, em pipeline de etapas testáveis; operadores como dados (`ProviderDefinition`); templates só a partir de **amostras reais anonimizadas**; parser genérico nunca chega a confiança alta.
- Confiança por campo (origem + certeza) e global (alta/média/baixa/nenhuma) com regras explícitas; na dúvida entre transferência, receita e despesa, pergunta.
- Levantamento e depósito próprio = transferência; entrada de outra pessoa = receita (origem perguntada); empréstimo = Dívidas (D23); taxa = despesa separada opcional.
- Duplicados por hash da referência e por coincidência de valor/conta/dia; transferências vistas dos dois lados não contam duas vezes.
- Correcções aprendidas = tabela simples de preferências locais, visíveis e apagáveis nas Configurações (regra e âmbito na D61).
- Privacidade: o SMS nunca é guardado, registado em logs, posto no URL ou enviado; só os dados financeiros confirmados + hash da referência.

### D60 — A situação do Início não se fecha
Na Fase 1 da Evi (D58), a mensagem do Início é a **situação actual** (D49), não uma dica: não tem "fechar" nem desaparece com "Dicas da Evi" desligadas. As dicas (`once`/`untilChange`) é que se fecham. Enquanto não existir a distribuição guiada, o único botão é o que já existia ("Distribuir dinheiro"), com uma linha a dizer o que acontece ao tocar.

### D61 — Sugestões personalizadas (aprendizagem local do Colar SMS)
**Implementada (2026-09-28), Fase 5.** Detalhe em `SMS_PARSER_SPEC.md` §12 e §17.
- **Não é machine learning.** É uma tabela local de preferências: *padrão reconhecido → escolha da pessoa → sugestão*.
- **O que se aprende (só chaves curtas):** comerciante/contraparte → categoria; serviço (energia, água, crédito, dados, saúde…) → categoria; contraparte → origem da receita; contraparte → resposta à pergunta de tipo (entre contas / recebi / gasto). Nunca o SMS, valores, datas, referências nem telefones (o nome da contraparte já pára no primeiro número).
- **Regra de promoção: 2 confirmações seguidas com a mesma escolha para a mesma chave.** A 1.ª escolha é só uma observação (`streak = 1`) e não muda nada. À 2.ª escolha igual (`streak ≥ 2`) passa a ser sugerida. Se a pessoa escolher outra coisa, a preferência antiga **deixa logo de ser sugerida** e a nova recomeça em 1.
- **Porquê 2 e "seguidas":**
  - uma única escolha pode ser um toque errado ou um caso especial;
  - duas escolhas iguais em dois SMS diferentes já são uma intenção repetida;
  - pedir mais (3, 5…) obrigaria a pessoa a corrigir a mesma coisa muitas vezes, que é exactamente o que irrita;
  - "seguidas" (e não uma contagem total) faz com que a app acompanhe as mudanças de hábito à primeira correcção, em vez de insistir numa sugestão que a pessoa acabou de recusar;
  - o custo de um erro é baixo porque a preferência é sempre só uma sugestão visível e editável antes de confirmar.
- **Prioridade:** preferência do comerciante > preferência do serviço > categoria pela intenção do serviço (D59). Uma preferência que aponta para uma categoria arquivada ou apagada é ignorada.
- **Nunca decide:** só pré-selecciona um campo da revisão (marcado "Com base nas tuas escolhas anteriores.", sem mais mensagens); a pergunta de tipo continua a ser feita (a opção aprendida só vem primeiro e em destaque); nada é gravado sem **Confirmar movimento**; preferências nunca alteram movimentos já gravados.
- **Aprende só ao confirmar** e só com as sugestões ligadas. Preparar/ler um SMS não escreve nada.
- **Configurações → Evi → Sugestões personalizadas:** interruptor (desligar não apaga, só deixa de aprender e de usar), lista das preferências estabelecidas e **Apagar preferências aprendidas** com confirmação. "Apagar todos os dados" também as apaga.
- **Cópia de segurança (DE10):** vão na cópia (`data.smsRules`, opcional). Ao abrir: cada regra é validada; as inválidas, as que apontam para categorias que não estão na cópia e as repetidas são ignoradas **sem fazer falhar a cópia**; uma cópia antiga sem o campo abre sem preferências. O interruptor vai nas configurações; um valor estragado volta ao por defeito (ligado).
- **Privacidade:** tudo local (IndexedDB, tabela `smsRules`); nada vai para servidor, API ou logs.

### D62 — Primeiros templates reais de operadores (Fase 4, início)
**Implementada (2026-09-28)** com as duas primeiras amostras reais enviadas pelo utilizador. A Fase 4 continua aberta: cada novo formato só entra com uma amostra real.
- **Templates:** `mpesa.received.v1` (M-Pesa, dinheiro recebido) e `emola.credelec.v1` (e-Mola, compra de Credelec). Ficam em `src/domain/sms/templates.ts`, com a estrutura exacta da amostra.
- **Tolerância mínima e explícita:** maiúsculas/minúsculas, acentos que alguns telemóveis mostram ("é", "às", "transação") e espaços. Qualquer outra diferença → não casa → parser genérico.
- **Com template,** todos os campos vêm dos grupos do padrão (valor, saldo, taxa, referência, nome, telefone, data d/m/a, hora com AM/PM → 24 h). Os campos ficam `certain` e a confiança pode ser **alta** quando nada fica em dúvida (DS1). Se um valor do template não fizer sentido, vale o genérico.
- **O operador reconhece-se pelo formato** quando o SMS não traz o nome (o e-Mola do Credelec não diz "e-Mola").
- **Dinheiro recebido continua a perguntar** "entre contas tuas ou de outra pessoa?" (P3): o SMS não diz se o remetente és tu noutra conta. A pergunta agora diz o nome ("Recebeste 130 MT de NOME…"), e a resposta aprendida (D61) vem em destaque.
- **O número do contador** (Credelec) é reconhecido pelo padrão, mas nunca é usado nem guardado.
- **Melhorias ao parser genérico tiradas das amostras:**
  - telefone colado ao 258 ("258841234567");
  - referência com pontos (e-Mola "BP260926.0947.X00000": antes ficava só "BP260926", que é a data, e duas compras no mesmo dia seriam tomadas por duplicados);
  - saldo com o nome do operador no meio ("novo saldo M-Pesa e de 131.00MT": antes contava como um segundo valor e baixava a confiança).
- **Privacidade das amostras:** no repositório só entram amostras com os dados pessoais trocados (nome, telefone, referência, contador), mantendo a estrutura.

### D63 — Famílias de SMS por operador (sem amostra de cada tipo)
**Implementada (2026-09-28).** O utilizador não tem SMS de todos os tipos, e os operadores não publicam exemplos em texto (só imagens). Em vez de inventar formatos completos, usa-se a **estrutura** que as amostras reais (D62) mostram.
- **M-Pesa:** "Confirmado REF. …" com, depois da frase, "O teu novo saldo M-Pesa e de X MT" e/ou "Em caso de duvida…".
- **e-Mola:** "ID da transacao: REF. …" com "Saldo: X MT" e "Obrigado!".
- **O que a família dá como certo:**
  - o operador, mesmo sem o nome no texto;
  - a referência inteira (duplicados fiáveis);
  - o saldo separado do valor;
  - data e hora (AM/PM);
  - a estrutura "de/para TELEFONE - NOME".
- **O que continua genérico:** a frase do meio (a operação) é lida pelas palavras-chave, só nessa frase (o rodapé não conta). Foram acrescentadas as formas da 3.ª pessoa ("Enviou", "Transferiu", "Comprou") que o e-Mola usa ("Efetuou").
- **Confiança:** uma família **nunca passa de média**. Só um template exacto (amostra real completa) chega a alta. A pessoa confirma sempre.
- **Operadores sem nenhuma amostra** (mKesh, bancos) ficam no parser genérico. Se o texto nomeia outro operador, a estrutura do M-Pesa/e-Mola não se aplica.
- **Ordem:** template exacto → família → genérico. Quando chegar uma amostra real de um tipo, passa a template exacto (com testes), sem apagar a família.

### D64 — Saldo do SMS e partilhar SMS para a app (DS4, DS5)
**Implementada (2026-09-28).**
- **Saldo diferente (DS4):**
  - Depois de gravar o movimento, se o SMS traz saldo e esse saldo não bate com o da app, a Evi pergunta: "Registado. O SMS diz que ficaste com X em M-Pesa, mas na app tens Y. Queres corrigir o saldo?"
  - **Corrigir para X** usa o "Corrigir saldo" de sempre (ajuste RO-11: não é receita nem despesa). **Deixar assim** não mexe em nada.
  - Só se compara quando o SMS é o movimento mais recente dessa conta (sem movimentos com data posterior) e a data não é futura; caso contrário, a diferença pode ser só o que veio depois.
  - O saldo nunca é corrigido sem a segunda confirmação.
- **Partilhar (DS5):**
  - No manifesto, `share_target` com **POST** para `/partilhar`. O `share-target.js` (carregado pelo service worker) recebe o texto, guarda-o só na memória do service worker e redirecciona para `/#/colar-sms?partilha=1` (o URL tem só a marca, nunca o SMS).
  - O ecrã pede o texto por mensagem (uma vez; esquecido logo e ao fim de 5 minutos), tira a marca do URL e lê o SMS. Ler não grava nada.
  - Sem texto: "Não recebi o SMS partilhado. Copia-o e cola aqui."
  - Só funciona com a app instalada (Android/Chrome). Com PIN, o bloqueio fica por cima e o conteúdo por baixo fica inerte.

### D65 — Desafios de Poupança
**Implementada (2026-12-18).** Módulo em Mais → Poupança.
- **O dinheiro nunca é guardado no desafio.** Cada depósito é uma `Transfer` normal (carteira → conta "Poupança de desafios", criada na primeira utilização). Os saldos continuam a vir dos movimentos e das transferências (D26): não há segunda fonte de verdade, e o total das contas não muda ao depositar.
- **O desafio guarda só o plano:** meta, tipo (A progressivo, B à escolha, C valor fixo), datas e os quadrados (`id`, valor, cor). A cor fica guardada no quadrado, por isso não muda ao reabrir.
- **Quadrados** (funções puras em `src/domain/savings/generateCells.ts`, em centavos inteiros):
  - **A:** 1 MT, 2 MT, 3 MT… enquanto a soma couber; a sobra junta-se ao último quadrado (soma exacta).
  - **C:** o último quadrado leva o que falta.
  - **B:** a soma pode ficar abaixo da meta, nunca acima; sobra "por distribuir".
  - **Máximo de 366 quadrados**; acima disso o modo A (≈ 67 000 MT) e o C pedem outra meta ou outro valor.
- **Concluído é calculado** (poupado = meta), como o Xitique. Só `active` e `archived` são estados guardados. Um estorno num desafio concluído volta a abri-lo.
- **Depósito** (`depositToCell`): uma só transacção Dexie com verificação de saldo (mesma conta do resto da app), transferência e registo do depósito. Sem saldo, nada é gravado.
- **Sem duplicados:** o depósito activo tem `activeCellId = cellId`, com índice **único** (`&activeCellId`). No estorno o campo desaparece e o IndexedDB deixa de o indexar, por isso o quadrado volta a poder ser pago. A transacção serializa pedidos simultâneos e o índice é a rede de segurança.
- **Estorno** (`reverseDeposit`): uma transferência no sentido contrário. Nada se apaga: o depósito fica `reversed` e as duas transferências ficam no Histórico. Falha com mensagem clara se a poupança já não tiver o dinheiro.
- **Transferências protegidas:** `Transfer.source = { module: 'savings', refId, cellId, reversal? }`. O Histórico mostra-as como "Desafio de poupança" e não as deixa editar nem apagar (como as de Dívidas e Xitique).
- **Edição:** nome, descrição e datas, sempre. Meta e tipo só sem depósitos activos. No modo B os pendentes editam-se; os pagos ficam protegidos.
- **Apagar:** só sem depósitos (mesmo estornados); caso contrário, arquivar.
- **Dados:** Dexie v8 acrescenta `savingsChallenges` e `savingsDeposits` (só tabelas novas). Entram na cópia de segurança e na sincronização como campos opcionais; cópias antigas continuam a abrir. `sanitizeSavings` ignora registos estragados ou sem ligação, sem estragar o resto da cópia.
- **Offline:** tudo é IndexedDB local; os ecrãs são carregados à parte e entram no pré-cache do PWA.
- **Seguimento possível:** o `AccountPicker` partilhado (`src/components/ui`) pode substituir a cópia local do ecrã do Xitique.
- **Usabilidade (só interface, sem mexer em modelo, saldos, estornos ou cópias):**
  - Tocar num quadrado pendente abre logo uma janela inferior (`BottomSheet`) com conta, saldo e saldo depois do depósito; o botão de confirmar fica fixo no rodapé da janela, que fecha sozinha ao depositar. Um quadrado pago abre os detalhes e o estorno.
  - O painel mostra os 3 últimos depósitos; o histórico completo é a rota `mais/poupanca/:id/historico`. Nada é limitado na base de dados.
  - Pesquisa por número ou valor ("50 MT") e filtros Todos/Pendentes/Pagos (`cellSearch.ts`, funções puras). Só se deposita nos quadrados do desafio.
  - Grelha: 3 colunas abaixo de 340 px, 4 colunas nos telemóveis, espaço de 8 px, quadrados 10:9 com altura mínima de 4 rem. A referência de 90–105 px só se atinge a partir de ≈ 400 px com 4 colunas; abaixo disso manteve-se as 4 colunas em vez de encolher os quadrados.
  - Corrigido: o texto dos quadrados pagos usava `text-white`, que não existe neste tema; passou a `text-on-petrol`.

### D66 — Conta online opcional (2026-12-21)
O EverMetical usa-se sem conta e sem Internet. Os dados financeiros ficam no dispositivo e abrem sempre, sem depender de sessão nem do Supabase. A conta serve só para a cópia cifrada na nuvem e a sincronização.
- Terminar sessão desliga a ligação à conta e a sincronização; não apaga, oculta nem bloqueia dados locais.
- Os dados activos identificam-se por um marcador local do conjunto de dados (`evermetical` para o modo local; `evermetical-account-<id>` para dados ligados a uma conta). Os nomes das bases existentes não mudam, por isso quem já tem conta não migra nada.
- Nunca se apaga uma base automaticamente, nem se substituem dados sem confirmação explícita, nem se fundem conjuntos de dados automaticamente.
- O onboarding nunca arranca sozinho se existir um conjunto com dados.
- Ligar dados locais a uma conta: cópia verificável antes, uma só transacção, verificação, marcador só depois, base original intacta (ver `docs/DATABASE.md` quando implementado).

### D67 — Só metical na V1 (2026-12-21)
Moeda única: metical (MT). Sem selecção de moeda nem suporte a várias moedas no modelo de dados.

### D68 — Onboarding: apresentação primeiro, categorias opcionais (2026-12-21)
A experiência começa pela apresentação do EverMetical, antes de qualquer pedido de registo. Escolher categorias deixa de ser obrigatório na configuração inicial. Ver `docs/ONBOARDING_SPEC.md`.

### D69 — Evi: especificação actual mantida (2026-12-21)
A Evi continua com regras locais, sem IA generativa, conversação avançada nem API externa. Qualquer evolução nesse sentido exige discussão e aprovação antes da Fase 3.

### D70 — PIN e impressão digital: mantidos; o PIN não é cifragem (2026-12-21)
- Nenhum mecanismo de segurança existente é removido, desactivado ou substituído sem autorização explícita.
- O PIN bloqueia o acesso pela aplicação; não cifra a base de dados. A aplicação e a documentação não prometem o contrário. Cifrar a base é um item futuro opcional ("Protecção reforçada": frase-passe, cópia obrigatória, aviso de perda), só com aprovação.
- PIN, impressão digital, contadores de tentativas e credenciais nunca vão para a nuvem nem entram nas cópias de segurança.
- Ao ligar dados locais a uma conta, o conjunto novo nunca fica com protecção menor do que o original: mantém o PIN actual (confirmado) ou define outro; o PIN é recalculado com sal novo, nunca copiado. A impressão digital reutiliza a credencial do aparelho depois de confirmada pelo sistema e pelo PIN, ou é registada de novo se o endereço, o aparelho ou a credencial mudaram.

### D71 — Impressão de sincronização independente do esquema (2026-12-21)
A impressão (hash) usada para comparar dados locais e da nuvem conta só o conteúdo: não inclui a versão do esquema e omite tabelas vazias. Marcadores guardados pela versão antiga do cálculo decidem-se só pela revisão do servidor e nunca descarregam por cima de dados locais. Uma actualização da app não pode causar conflitos falsos de sincronização.

### D72 — Qualidade antes de funcionalidades (2026-12-21)
Nenhuma etapa se dá por concluída sem tipos, lint, formatação, testes e build. Não se desactivam testes nem regras para obter um CI verde. Cada etapa distingue Implementado, Verificado e Validado (`PADRAO_DESENVOLVIMENTO.md` §15).

### D73 — Conjuntos de dados e ligação segura à conta (2026-12-26)
Implementado em `src/features/dataset` (PR #5; verificado em CI, ainda não validado num telemóvel real).
- Cada identidade tem a sua base de dados: `evermetical` (só neste telemóvel) ou `evermetical-account-<id>`. Os nomes e o esquema (v8) não mudam; nenhuma base é renomeada, copiada ou apagada pela abertura da app.
- Um marcador em `localStorage` diz qual abrir. Sem marcador: sessão guardada → a base dessa conta; sem sessão → a única base com dados; várias → o utilizador escolhe (só nome e se tem PIN); nenhuma → apresentação inicial. A sondagem lista bases com `indexedDB.databases()` e abre só nomes listados, sem versão (nunca cria nem migra).
- Iniciar sessão nunca muda sozinho o dataset activo. Conta diferente da dos dados abertos: não sincroniza nem mistura; oferece abrir os dados da conta ou continuar sem sincronizar. Terminar sessão não esconde dados.
- Ligar dados locais a uma conta (Configurações → Dados neste telemóvel): recusa se a conta ou o cofre já têm dados; confirma o PIN antes de mexer em dados; cópia de segurança verificada (a exportação tem de coincidir com o que a validação aceita) e entregue ao utilizador; cópia numa só transacção; verificação por impressão e contagens, desfazendo só a cópia nova se falhar; o marcador só muda no fim; a base original fica intacta e «Desfazer ligação» volta a abri-la. Um diário (só nomes e passos) reconhece uma cópia nossa interrompida; qualquer outro destino com dados é recusado.
- Ainda por fazer: registo de novo da impressão digital após a ligação, teste em telemóvel real e em modo avião, teste com duas abas, e a reordenação do onboarding (D68).
