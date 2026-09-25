# EverMetical 2.0 — Design System

## Direcção visual

Profissional, limpa, moderna, financeira e amigável.

Não copiar visualmente outra aplicação. Referências podem orientar princípios, não reproduzir identidade.

## Tokens

Criar tokens para:
- primary;
- secondary;
- success;
- warning;
- danger;
- background;
- surface;
- text;
- muted;
- border;
- spacing;
- radius;
- shadow;
- typography.

## Paleta

A paleta deve ter uma cor primária associada à identidade EverMetical e cores semânticas separadas.

[DECISÃO DE DESIGN] A tonalidade exacta deve ser escolhida após análise dos screenshots e teste de contraste.

## Tipografia

Usar uma fonte sans-serif moderna e legível.

Escala:
- display financeiro;
- heading;
- title;
- body;
- caption;
- label.

## Componentes

Criar:
- AppShell;
- BottomNavigation;
- Header;
- Button;
- IconButton;
- Card;
- MoneyDisplay;
- Input;
- Select;
- DatePicker;
- BottomSheet;
- Modal;
- Toast;
- Badge;
- Progress;
- EmptyState;
- Skeleton;
- ErrorState;
- TransactionItem;
- AccountCard;
- BudgetCard;
- ChartCard.

## Regras

1. Touch target mínimo adequado a mobile.
2. Não depender apenas de cor para indicar estado.
3. Acções destrutivas visualmente distintas.
4. Botão primário único por contexto quando possível.
5. Espaçamento consistente.
6. Bordas, sombras e raios com tokens.

## Dark mode

Implementar depois do tema claro, mas preparar tokens para suportá-lo.

A preferência deve ser persistida localmente.

## Responsividade

Breakpoints apenas quando necessários.

Mobile:
- navegação inferior;
- cards empilhados;
- formulários verticais.

Desktop:
- maior aproveitamento horizontal;
- navegação adaptada;
- grid para dashboards.

## Acessibilidade

- contraste WCAG adequado;
- focus visible;
- labels explícitos;
- aria quando necessário;
- movimento reduzido quando solicitado pelo sistema.
