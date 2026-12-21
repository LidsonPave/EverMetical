# EVERMETICAL
## ESPECIFICAÇÃO DA PRIMEIRA EXPERIÊNCIA DO UTILIZADOR (ONBOARDING)

**Versão:** 1.2 (2026-12-21: sem selecção de moeda; conta opcional; categorias opcionais)  
**Produto:** EverMetical  
**Assistente:** Evi  
**Slogan:** Cada metical com um propósito.

### 1. Objectivo

Definir a experiência de um novo utilizador desde a primeira abertura do EverMetical até ao acesso ao painel principal.

A experiência deve transmitir confiança, profissionalismo e simplicidade, explicando o valor da aplicação antes de solicitar o registo.

O utilizador deve conseguir começar a utilizar o EverMetical sem confusão, sem configurações desnecessárias e sem precisar de conhecer previamente todas as funcionalidades.

### 2. Fluxo da primeira experiência

O onboarding deverá seguir cinco etapas, por esta ordem. Nada exige conta, Internet ou o Supabase:

**Etapa 1 — Boas-vindas**

Apresentar:
- Logótipo e nome EverMetical.
- Slogan: «Cada metical com um propósito».
- Mensagem: «O teu dinheiro, mais organizado».
- Breve explicação sobre o controlo de receitas, despesas e saldos.
- Botão «Começar».
- Opção «Já tenho uma conta — Iniciar sessão».

A página deve ser simples, com uma ilustração relacionada com gestão financeira e sem elementos desnecessários.

**Etapa 2 — Apresentação das funcionalidades**

Apresentar três benefícios principais, em ecrãs curtos:

1. **Organiza o teu dinheiro:** regista receitas, despesas e transferências e acompanha os teus saldos.
2. **Planeia melhor:** organiza orçamentos, poupanças e objectivos financeiros.
3. **Conhece a Evi:** compreende os teus registos e recebe ajuda para analisar a tua situação financeira.

Incluir indicadores de progresso, navegação anterior/continuar e opção de saltar a apresentação.

Não sugerir que a Evi conhece os dados financeiros antes de existirem registos suficientes.

**Etapa 3 — Conta (opcional)**

Apresentar as opções «Criar conta», «Iniciar sessão» e «Continuar sem conta», utilizando o sistema de autenticação já existente. A conta serve para a cópia cifrada na nuvem e a sincronização; os dados ficam sempre neste dispositivo e acessíveis sem sessão. Se a autenticação não estiver configurada ou disponível, a opção «Continuar sem conta» é a única apresentada, sem mensagens de erro.

Garantir:
- Formulários claros e simples.
- Validação dos dados e mensagens de erro compreensíveis.
- Indicação de carregamento e confirmação de sucesso.
- Acesso à recuperação de palavra-passe, quando disponível.
- Acesso aos documentos de privacidade e termos de utilização existentes.

Utilizadores que já possuem conta ou dados neste dispositivo não devem repetir o onboarding. O onboarding nunca arranca sozinho se existir um conjunto de dados com informação neste dispositivo.

**Etapa 4 — Configuração financeira inicial**

Orientar o utilizador na criação da primeira carteira ou conta.

Solicitar apenas os dados necessários, respeitando as opções já suportadas pelo projecto:
- Nome.
- Tipo de carteira ou conta.
- A moeda é sempre o metical (MT); não se pergunta.
- Saldo inicial, quando aplicável.

Explicar que o saldo inicial representa dinheiro que já existia e não deve ser contabilizado como rendimento do período.

Permitir começar com saldo zero e saltar configurações opcionais. Nenhuma categoria é obrigatória: o utilizador pode entrar na aplicação sem escolher categorias e acrescentá-las depois. Não bloquear o acesso à aplicação por informações que podem ser preenchidas posteriormente.

As carteiras devem ser apresentadas como registos manuais, sem sugerir ligações automáticas a bancos ou carteiras móveis.

**Etapa 5 — Primeiro acesso ao painel**

Depois da configuração, apresentar:

«Bem-vindo ao EverMetical!»

«Está tudo pronto para começares a organizar o teu dinheiro. Regista o teu primeiro movimento e acompanha a tua evolução.»

O painel deverá destacar:
- Saldo total disponível.
- Resumo de receitas e despesas.
- Acesso rápido para registar movimentos.
- Movimentos recentes.
- Resumo de orçamento ou poupança, quando existirem dados.
- Acesso à Evi.

Se ainda não existirem transacções, apresentar um estado vazio com uma explicação e o botão «Adicionar primeiro movimento».

Não apresentar gráficos vazios, estatísticas inventadas ou informações financeiras fictícias como se fossem reais.

### 3. Orientação depois do onboarding

A aplicação poderá apresentar pequenas explicações quando o utilizador aceder pela primeira vez a funcionalidades como carteiras, orçamentos, poupanças e Evi.

Estas orientações devem ser curtas, dispensáveis e não repetitivas.

Não tentar ensinar toda a aplicação durante o primeiro acesso.

### 4. Regras obrigatórias de UX/UI

- Priorizar smartphones e diferentes tamanhos de ecrã.
- Apresentar apenas a informação necessária em cada etapa.
- Permitir avançar, regressar e saltar apresentações.
- Não obrigar o utilizador a preencher informações opcionais.
- Não repetir o onboarding depois de concluído.
- Manter uma navegação clara e consistente.
- Respeitar a identidade visual já existente no EverMetical.
- Não introduzir funcionalidades que ainda não estejam implementadas.
- Respeitar a estratégia offline-first: a falta de Internet não deve bloquear as operações locais essenciais.

A experiência deve ser moderna e profissional, sem excesso de animações, sombras, cartões ou elementos decorativos.

### 5. Requisitos de implementação

Antes de programar, analisar:
- Arquitectura e estrutura actual do projecto.
- Autenticação e navegação.
- Componentes visuais existentes.
- Persistência dos dados.
- Criação de carteiras e regras de saldo inicial.
- Mecanismos de identificação de utilizadores que já concluíram o onboarding.

Apresentar primeiro um plano de implementação e aguardar aprovação.

Durante o desenvolvimento, reutilizar componentes, evitar duplicação e preservar todas as funcionalidades existentes.

Depois, testar o fluxo completo, autenticação, persistência, estados vazios, navegação, diferentes tamanhos de ecrã e funcionamento offline.

### 6. Critérios de aceitação

O onboarding deverá permitir que:

- Um novo utilizador compreenda o propósito do EverMetical antes de criar conta.
- A apresentação das funcionalidades seja curta e clara.
- O registo e início de sessão funcionem correctamente, e que seja possível continuar sem conta.
- A primeira carteira seja criada correctamente.
- O saldo inicial respeite as regras financeiras.
- As etapas opcionais possam ser ignoradas.
- O utilizador chegue ao painel sem configurações desnecessárias.
- Os dados apresentados sejam reais ou substituídos por estados vazios adequados.
- Um utilizador existente não tenha de repetir o processo.

### 7. Instrução final para Claude

Analisa esta especificação juntamente com o Product Vision & Roadmap e o Padrão de Desenvolvimento, UX/UI e Evolução do Produto.

Compara as orientações com a arquitectura e as funcionalidades existentes no EverMetical.

Apresenta uma proposta clara de implementação, indicando páginas, componentes, fluxo de navegação, alterações necessárias e testes.

**Não comeces a programar antes da aprovação do plano. Não reconstruas funcionalidades existentes nem alteres desnecessariamente a arquitectura.**

O objectivo é proporcionar uma primeira experiência simples, intuitiva e profissional, fazendo com que o utilizador compreenda o valor do EverMetical e consiga começar a utilizá-lo com confiança.

**EVERMETICAL — Cada metical com um propósito.**