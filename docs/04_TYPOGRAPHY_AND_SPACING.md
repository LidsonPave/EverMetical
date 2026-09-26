# Tipografia, Espaçamento e Forma

## Fonte
**Inter**, incluída localmente na aplicação (sem CDN), para funcionar offline (D34).

- 400 — texto
- 500 — labels
- 600 — títulos e ações
- 700 — números e destaques

## Escala (D50)
| Uso | Classe | Tamanho |
|---|---|---|
| Corpo | `text-base` | 16px (1rem) |
| Texto secundário | `text-sm` | 14px |
| Metadata (só quando necessário) | `text-caption` | 13px |
| Campos de texto | `text-base` ou maior | ≥ 16px |
| Títulos e valores | `text-lg` → `text-4xl` | conforme a hierarquia |

Não usar `text-xs` (12px) nem tamanhos soltos. Texto importante nunca é reduzido para caber mais informação. Contraste WCAG AA: 4,5:1 (texto normal) e 3:1 (texto grande).

## Espaçamento
Escala consistente baseada em múltiplos de 4px: 4, 8, 12, 16, 20, 24, 32, 40, 48.

## Forma
Cantos moderadamente arredondados, sombras leves e superfícies limpas.

## Ícones
Lucide React, mantendo tamanho e stroke consistentes.

## Touch
Alvos interativos confortáveis para utilização em telemóveis.
