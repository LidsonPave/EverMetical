# EverMetical 2.0 — Requisitos

## RF01 — Onboarding
Apresentar propósito, benefícios e configuração inicial de forma curta.

## RF02 — Perfil
Nome e preferências essenciais, sem recolha desnecessária.

## RF03 — PIN
Permitir activar/desactivar PIN e proteger o acesso local.

## RF04 — Contas
Criar, editar, arquivar e consultar contas/carteiras.

Campos mínimos:
- nome;
- tipo;
- saldo inicial;
- estado.

Tipos sugeridos:
- Dinheiro;
- M-Pesa;
- e-Mola;
- Banco;
- Outra.

## RF05 — Receitas
Registar:
- valor;
- categoria;
- conta;
- data;
- nota opcional.

## RF06 — Despesas
Registar:
- valor;
- categoria;
- conta;
- data;
- nota opcional.

## RF07 — Transferências
Transferir entre contas sem contar como receita/despesa.

## RF08 — Histórico
Pesquisar/filtrar por período, tipo, conta e categoria.

## RF09 — Edição
Editar movimentos mantendo integridade dos saldos.

## RF10 — Eliminação
Eliminar com confirmação e actualização consistente.

## RF11 — Categorias
Categorias padrão + categorias personalizadas.

## RF12 — Dashboard
Mostrar:
- saldo total;
- receitas;
- despesas;
- distribuição por contas;
- orçamento relevante;
- actividade recente;
- alertas importantes.

## RF13 — Orçamentos/Envelopes
Categorias como envelopes (modelo YNAB-like, D22): distribuir o dinheiro que já existe pelas categorias, por mês, até o Por distribuir chegar a zero; acompanhar distribuído, gasto e disponível; cobrir categorias que ultrapassaram o disponível; metas por mês e até uma data. Ver `D22_MODELO_ORCAMENTO.md`.

## RF14 — Alertas
Alertas para:
- orçamento próximo do limite;
- orçamento excedido;
- contas relevantes;
- eventos de Dívidas/Xitique quando aplicável.

## RF15 — Dívidas
Gerir dívidas a pagar e a receber, com estado, pessoa, valor, datas e pagamentos.

## RF16 — Xitique
Gerir grupos/participações conforme o modelo definido em DATABASE.md.

## RF17 — Relatórios
Indicadores e gráficos simples para:
- receitas;
- despesas;
- categorias;
- evolução;
- orçamentos.

## RF18 — Backup
Exportar dados para ficheiro local, com opção de backup cifrado (D33).

## RF19 — Restauro
Validar e importar backup com confirmação.

## RF20 — Offline
Fluxos essenciais funcionam sem Internet.

## RF21 — PWA
Instalação, ícones, manifest, splash/launch apropriado e actualização do service worker.

## RF22 — Configurações
Segurança, dados, aparência, preferências e informações da aplicação.

## RF23 — Guia para o utilizador novo
A aplicação deve guiar quem nunca usou uma aplicação de orçamento, sem explicações externas (D39). Elementos acordados como direção:
- início rápido: perceber o produto, dizer quanto dinheiro tem agora e onde, e chegar à primeira acção;
- configuração completa introduzida aos poucos nos dias seguintes, em vez de tudo no primeiro acesso;
- um indicador permanente do "próximo passo" enquanto a configuração não estiver completa;
- o valor "por distribuir" e os estados visuais como guia contínuo do que fazer a seguir (depende de D22);
- dicas curtas e contextuais na primeira vez que o utilizador entra numa área (ex.: Xitique, Dívidas);
- começar a meio do mês sem obrigar a registar o passado.

[DECISÃO NECESSÁRIA] Conteúdo exacto dos ecrãs, perguntas iniciais e ordem dos passos — fechar antes da Fase 3.

## RNF01 — Performance
Carregamento rápido e componentes sem trabalho desnecessário.

## RNF02 — Responsividade
Optimizado para telemóveis; adaptado a tablets/desktop.

## RNF03 — Acessibilidade
Contraste, foco, labels, touch targets e mensagens claras.

## RNF04 — Integridade financeira
Operações financeiras devem ser atómicas no contexto da base de dados local.

## RNF05 — Manutenibilidade
Código modular, tipado e sem duplicação de regras.

## RNF06 — Segurança
PIN e dados sensíveis não devem ser tratados de forma insegura.

## Regras de negócio

1. Receita aumenta saldo da conta.
2. Despesa reduz saldo da conta.
3. Transferência move valor entre duas contas.
4. Transferência não altera totais de receita/despesa.
5. Valor monetário deve evitar erros de precisão.
6. Valores negativos não são aceites onde não fizerem sentido.
7. Conta arquivada não deve ser escolhida para novos movimentos.
8. Categoria arquivada não deve ser escolhida para novos movimentos.
9. Eliminação requer confirmação.
10. Backup inválido nunca substitui dados locais.
11. Restauro deve validar schema/versionamento.
12. Dívidas não devem alterar saldo automaticamente sem uma operação financeira explicitamente registada.
13. Xitique não deve alterar saldos automaticamente sem regra explícita definida.
14. Todas as operações críticas devem ser reversíveis ou possuir confirmação clara quando destrutivas.
