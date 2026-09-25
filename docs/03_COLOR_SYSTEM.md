# Sistema de Cores — EverMetical

## Primárias
- Ever Green: `#16A34A` — ações principais, crescimento e estados positivos.
- Deep Green: `#15803D` — hover e estados fortes.
- Ever Teal: `#0F766E` — informação, confiança e elementos secundários.
- Deep Teal: `#115E59` — elementos de marca em contextos específicos.

## Neutros
- Background Light: `#F8FAFC`
- Surface: `#FFFFFF`
- Text: `#0F172A`
- Text Secondary: `#475569`
- Border: `#E2E8F0`
- Background Dark: `#0B1220`
- Surface Dark: `#111827`
- Text Dark: `#F8FAFC`

## Estados
- Success: `#16A34A`
- Info: `#2563EB`
- Warning: `#D97706`
- Danger: `#DC2626`

Usar estados com moderação. A interface não deve parecer um semáforo.

## Regra de marca
Verde não deve ser aplicado em tudo. A cor de marca serve para criar hierarquia visual.

## Acessibilidade
Verificar contraste de todas as combinações de texto/fundo antes do lançamento.

## Ajustes aprovados — D43

### Papéis
- **Deep Green `#15803D`** — verde principal de interface: botões principais, texto e valores positivos, estado de sucesso.
- **Ever Green `#16A34A`** — destaque luminoso: ícones e elementos grandes. Não usar em texto pequeno.
- **Lima `#80F062`** (logo) — destaque, celebrações, ilustrações e momentos especiais. **Nunca** texto pequeno nem elementos que exijam alto contraste. Texto sobre lima: Petróleo.
- **Esmeralda `#08C585`** (logo) — ilustrações e elementos gráficos da marca. Não usar como texto sobre fundos claros.
- **Petróleo `#002329`** (fundo do ícone) — branding, splash screen e base do futuro tema escuro (D25).
- **Warning `#B45309`** — substitui `#D97706`, que não passava como cor de texto.

As cores do logo foram medidas em `brand/EverMetical-app-icon-reference.png`. O verde da palavra "Metical" no logo (`#038F4C`) tem 4,17:1 com texto branco e não passa em botões — por isso o Deep Green mantém-se como verde de interface.

### Contraste medido (WCAG)
| Combinação | Rácio | Uso permitido |
|---|---|---|
| Branco sobre Deep Green | 5,02:1 | texto |
| Deep Green sobre branco / fundo | 5,02 / 4,79:1 | texto |
| Warning sobre branco / fundo | 5,02 / 4,80:1 | texto |
| Branco sobre Petróleo | 16,50:1 | texto |
| Petróleo sobre Lima | 11,44:1 | texto |
| Lima sobre Petróleo | 11,44:1 | destaque, gráficos |
| Esmeralda sobre Petróleo | 7,34:1 | gráficos |
| Ever Green sobre branco | 3,30:1 | apenas ícones e elementos grandes |
| Lima sobre branco | 1,44:1 | **não usar** |
| Esmeralda sobre branco | 2,25:1 | **não usar** para texto |

### Acessibilidade
Cor nunca é a única informação: valores positivos com `+`, despesas com `−`, estados com texto e/ou ícone; não depender só de verde/vermelho.
