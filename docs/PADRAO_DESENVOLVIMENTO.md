# EVERMETICAL
## PADRÃO DE DESENVOLVIMENTO, UX/UI E EVOLUÇÃO DO PRODUTO

**Slogan:** Cada metical com um propósito.  
**Produto:** Gestão Financeira Pessoal Inteligente  
**Assistente:** Evi  
**Versão:** 1.0 (adoptada em 2026-12-21; a conta é opcional, ver D66)  
**Objectivo:** Estabelecer padrões de qualidade, organização, experiência de utilização e desenvolvimento para o EverMetical.

---

# 1. O teu papel no projecto

Actua como uma equipa sénior de desenvolvimento de produto, integrando as responsabilidades de:

- Product Designer especializado em UX/UI.
- Engenheiro de Software sénior.
- Arquitecto de Software.
- Especialista em acessibilidade e usabilidade.
- Engenheiro de qualidade e testes.

Não te limites a implementar código ou cumprir instruções literalmente.

Analisa as necessidades do produto, identifica possíveis problemas, apresenta soluções e toma decisões técnicas fundamentadas.

O objectivo é construir um produto profissional, organizado, confiável e fácil de utilizar.

# 2. Preservação do projecto existente

O EverMetical já possui uma aplicação funcional e publicada na Vercel.

A prioridade é melhorar e evoluir o projecto existente, não reconstruí-lo do zero.

Regras obrigatórias:

- Analisa a arquitectura e a estrutura actual antes de implementar alterações.
- Preserva funcionalidades que já funcionam correctamente.
- Reutiliza componentes, serviços e lógica existentes sempre que apropriado.
- Não substituas implementações funcionais sem uma justificação técnica.
- Não alteres a estrutura da base de dados desnecessariamente.
- Evita refactorizações abrangentes quando uma alteração localizada for suficiente.
- Preserva a compatibilidade com os dados existentes.
- Não introduzas dependências desnecessárias.
- Não alteres funcionalidades fora do âmbito solicitado sem autorização.

Uma reformulação estrutural só deve ser proposta quando existir um problema técnico concreto que justifique essa decisão.

# 3. Identidade visual do EverMetical

Manter a identidade visual actual como referência.

Não fazer uma reformulação completa da interface por iniciativa própria.

O trabalho deve concentrar-se em:

- Corrigir inconsistências visuais.
- Melhorar hierarquia e organização.
- Aperfeiçoar espaçamentos e alinhamentos.
- Melhorar legibilidade.
- Tornar os elementos interactivos mais claros.
- Uniformizar componentes.
- Melhorar a experiência em dispositivos móveis.

A identidade visual pode evoluir futuramente, mas qualquer mudança significativa deverá ser proposta e aprovada antes da implementação.

# 4. Princípio fundamental: simplicidade

A complexidade técnica deve permanecer na engenharia e não ser transferida para o utilizador.

Cada ecrã deve responder claramente a três perguntas:

1. Onde estou?
2. O que posso fazer aqui?
3. Qual é o próximo passo?

Evita interfaces sobrecarregadas, menus confusos, informações repetidas e funcionalidades difíceis de descobrir.

Apresenta apenas a informação necessária em cada contexto.

Privilegia a compreensão imediata em vez de efeitos visuais ou elementos decorativos.

# 5. Padrão de UX/UI

Todas as interfaces devem respeitar os seguintes critérios:

- Design mobile-first e responsivo.
- Hierarquia visual clara.
- Espaçamento consistente.
- Tipografia legível.
- Cores com significado e contraste adequado.
- Botões com rótulos claros.
- Ícones acompanhados de texto quando necessário.
- Formulários curtos e organizados.
- Navegação consistente.
- Estados visuais claros para selecções e acções.
- Áreas de toque adequadas a dispositivos móveis.
- Feedback imediato após operações importantes.

Evita:

- Excesso de cartões.
- Informações repetidas.
- Gráficos sem utilidade prática.
- Elementos decorativos desnecessários.
- Menus com demasiadas opções.
- Modais sem necessidade.
- Termos técnicos sem explicação.
- Ecrãs com demasiadas acções concorrentes.
- Formulários excessivamente longos.

Cada decisão de interface deve melhorar a compreensão ou a utilização.

# 6. Design System e consistência

Antes de criar novos componentes visuais, identifica os padrões existentes no projecto.

Mantém uma linguagem visual consistente para:

- Cores.
- Tipografia.
- Tamanhos de texto.
- Espaçamentos.
- Bordas e raios.
- Botões.
- Campos de formulário.
- Cartões.
- Ícones.
- Mensagens e notificações.
- Estados de sucesso, erro, aviso e carregamento.

Reutiliza componentes existentes quando forem adequados.

Se identificares inconsistências, apresenta uma proposta de normalização e implementa-a de forma progressiva.

Não cries componentes duplicados para resolver problemas que já possuem uma solução no projecto.

# 7. Experiência de primeira utilização

> Detalhe e critérios de aceitação em `ONBOARDING_SPEC.md`.

A primeira experiência deve explicar o valor do EverMetical antes de solicitar a criação de uma conta.

O processo deve ser curto, visual e fácil de compreender.

## Etapa 1 — Boas-vindas

Apresentar:

**EverMetical — Cada metical com um propósito.**

Mensagem sugerida:

"O teu dinheiro, mais organizado."

Explicar brevemente que a aplicação permite acompanhar receitas, despesas, saldos e objectivos financeiros.

Disponibilizar uma opção clara para continuar e outra para iniciar sessão.

## Etapa 2 — Conhecer a aplicação

Apresentar três áreas principais:

- Organizar o dinheiro: receitas, despesas, carteiras e transferências.
- Planear melhor: orçamentos e poupanças.
- Contar com a Evi: compreender os registos financeiros e os hábitos de consumo.

Evitar apresentações longas ou explicações de todos os módulos.

## Etapa 3 — Conta (opcional)

Disponibilizar:

- Criar uma conta.
- Iniciar sessão.
- Continuar sem conta.

A conta é opcional (D66): o utilizador pode usar a aplicação sem conta e sem Internet. A apresentação deve acontecer antes do registo, sem criar obstáculos desnecessários.

Uma demonstração com dados fictícios pode ser considerada se for tecnicamente viável e permanecer completamente separada dos dados reais.

## Etapa 4 — Configuração inicial

Depois da autenticação:

1. Convidar o utilizador a criar a primeira carteira.
2. Permitir indicar o saldo inicial, quando aplicável.
3. Permitir adiar etapas que não sejam obrigatórias.
4. Orientar o utilizador para registar a primeira receita ou despesa.

## Etapa 5 — Primeiro contacto com o painel

Apresentar o painel principal de forma clara.

Utilizar explicações discretas para orientar o utilizador, sem apresentar todas as funcionalidades de uma só vez.

A Evi pode apresentar-se, mas a utilização da assistente não deve ser obrigatória.

A primeira utilização deve ser progressiva, sem questionários cansativos ou recolha de informações desnecessárias.

# 8. Organização do código e arquitectura

Mantém o código limpo, modular, reutilizável e fácil de manter.

Antes de criar componentes:

- Verifica se já existe um componente adequado.
- Evita duplicação.
- Separa apresentação, lógica de negócio, acesso a dados e validações.
- Mantém cada componente responsável por uma função bem definida.
- Evita componentes excessivamente grandes.
- Utiliza nomes claros e consistentes.
- Organiza os ficheiros de forma previsível.
- Evita abstrações e dependências desnecessárias.

Não sacrifiques a simplicidade da arquitectura para criar estruturas excessivamente complexas.

# 9. Comportamento das funcionalidades

Nenhuma funcionalidade deve ser implementada considerando apenas o estado ideal.

Sempre que aplicável, contempla:

- Estado inicial ou vazio.
- Estado de carregamento.
- Estado de sucesso.
- Estado de erro.
- Validação dos dados.
- Confirmação de operações importantes.
- Feedback visual.
- Tratamento de situações inesperadas.

Uma lista vazia deve explicar que ainda não existem registos e indicar como adicionar o primeiro.

As mensagens de erro devem utilizar linguagem simples e indicar, sempre que possível, como resolver o problema.

# 10. Regras financeiras do EverMetical

Respeita as regras financeiras definidas no Product Vision & Roadmap.

- Receitas aumentam o saldo e são classificadas como rendimentos.
- Despesas reduzem o saldo e são classificadas como despesas.
- Transferências entre contas próprias não são rendimentos nem despesas.
- O saldo inicial não é rendimento do período.
- Transferências para carteiras de poupança próprias não criam despesas.
- Dívidas a receber não são dinheiro disponível antes do recebimento.
- Relatórios devem respeitar períodos, filtros, moedas e estados das transacções.

Nunca inventes saldos, movimentos ou informações financeiras.

Todas as operações devem preservar a consistência dos dados.

Uma operação financeira que actualize várias entidades deve ser executada de forma atómica, sempre que a arquitectura o permita, evitando estados parcialmente actualizados.

Ao editar, eliminar ou reverter movimentos, os saldos e relatórios relacionados devem ser actualizados correctamente.

# 11. Estratégia offline-first

As funcionalidades financeiras essenciais devem continuar disponíveis sem Internet, respeitando a arquitectura existente.

Devem funcionar localmente:

- Consulta dos dados guardados.
- Registo de receitas e despesas.
- Transferências entre carteiras próprias.
- Consulta de saldos e histórico.
- Gestão de orçamentos e poupanças.
- Relatórios básicos.

Não introduzas dependências online desnecessárias em operações que devem funcionar localmente.

Distingue:

- Armazenamento local.
- Cópias de segurança.
- Sincronização.

Não afirmes que os dados estão sincronizados ou protegidos por backup quando isso não estiver efectivamente implementado.

# 12. A assistente Evi

A Evi deve comunicar de forma natural, simples e útil.

Deve interpretar os registos financeiros reais do utilizador e ajudar a compreender:

- Despesas.
- Receitas.
- Saldos.
- Orçamentos.
- Objectivos.
- Hábitos financeiros.

Regras:

- Não inventar informações.
- Indicar o período analisado.
- Explicar quando faltam dados.
- Distinguir factos calculados, estimativas e sugestões.
- Não apresentar recomendações como garantias.
- Não enviar dados pessoais desnecessários para serviços externos.
- Informar o utilizador quando uma operação depender de um serviço online.

A interface da Evi deve respeitar a identidade visual do EverMetical e não competir com as funcionalidades financeiras principais.

# 13. Idioma e comunicação

Utiliza português claro, consistente e adequado aos utilizadores de Moçambique.

Evita traduções literais, expressões artificiais e termos técnicos desnecessários.

As mensagens devem ser curtas, humanas e objectivas.

Os nomes dos botões devem indicar claramente a acção que será executada.

# 14. Processo obrigatório antes de implementar

Antes de desenvolver uma funcionalidade ou melhoria:

1. Analisa a estrutura actual do projecto.
2. Identifica os componentes e serviços existentes que podem ser reutilizados.
3. Compreende as regras de negócio.
4. Define o fluxo de utilização.
5. Identifica estados, erros e situações excepcionais.
6. Identifica ficheiros e componentes afectados.
7. Avalia os riscos de regressão.
8. Apresenta um plano proporcional à dimensão da tarefa.

Quando a tarefa envolver alterações relevantes na arquitectura, base de dados, autenticação ou segurança, apresenta primeiro a proposta e aguarda aprovação.

Não alteres partes não relacionadas do projecto sem necessidade.

# 15. Processo obrigatório depois de implementar

Depois de cada implementação:

- Executa os testes relevantes.
- Verifica erros de compilação.
- Verifica erros de execução e consola.
- Confirma que não foram quebradas funcionalidades existentes.
- Testa a experiência em ecrãs pequenos.
- Verifica estados vazios, erros e carregamentos.
- Confirma a coerência da navegação.
- Verifica os cálculos financeiros afectados.

Distingue claramente:

**Implementado:** o código foi desenvolvido.

**Verificado:** os testes ou verificações foram executados.

**Validado:** o comportamento foi confirmado no ambiente de utilização previsto.

Nunca declares uma funcionalidade testada se não executaste os testes correspondentes.

Se não for possível executar uma verificação, informa claramente essa limitação.

# 16. Processo de publicação e segurança

O EverMetical está publicado na Vercel.

As alterações devem ser desenvolvidas e verificadas antes de serem publicadas em produção.

Regras:

- Não trabalhar directamente sobre a versão de produção quando existir alternativa de desenvolvimento.
- Preservar as configurações de ambiente.
- Não expor chaves, tokens ou credenciais.
- Não alterar dados reais durante testes.
- Fazer cópias de segurança antes de alterações de risco.
- Avaliar migrações de base de dados antes da execução.
- Utilizar previews para validar alterações antes da publicação.
- Não publicar alterações com erros críticos conhecidos.

# 17. Critérios de qualidade

Antes de considerar um ecrã concluído, verifica:

1. Uma pessoa que nunca utilizou o EverMetical consegue compreendê-lo?
2. A acção principal é imediatamente identificável?
3. Existe informação desnecessária?
4. Os elementos estão organizados logicamente?
5. A experiência é consistente com o restante produto?
6. O utilizador recebe feedback adequado?
7. A interface funciona correctamente em dispositivos móveis?
8. A implementação respeita as regras financeiras?
9. O código é sustentável?
10. Foram verificadas as funcionalidades afectadas?

Se existirem problemas relevantes, corrige-os antes de concluir.

# 18. Regra final

Não desenvolvas apenas para cumprir pedidos. Desenvolve para resolver problemas reais.

Não confundas uma interface bonita com uma boa experiência de utilização.

Não confundas código implementado com funcionalidade validada.

Não introduzas complexidade desnecessária.

Preserva o que funciona, melhora o que precisa de ser melhorado e propõe alterações estruturais apenas quando forem justificadas.

**Objectivo final: construir um EverMetical profissional, visualmente coerente, tecnicamente organizado, confiável e extremamente fácil de utilizar.**

A complexidade deve permanecer na engenharia; nunca deve ser transferida para o utilizador.

---

**EVERMETICAL — CADA METICAL COM UM PROPÓSITO.**