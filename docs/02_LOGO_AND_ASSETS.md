# Logo e Assets

## Referência visual
A pasta `brand/` contém as imagens geradas como referência visual aprovada para a direção da marca.

## Logo principal
Deve existir em versões:
- horizontal;
- empilhada, quando necessário;
- fundo claro;
- fundo escuro;
- símbolo isolado.

## Regras
- Não distorcer.
- Não alterar proporções.
- Não aplicar sombras arbitrárias.
- Não trocar cores fora da paleta.
- Manter área de proteção.
- Não adicionar slogan ao ícone.

## App icon
O símbolo isolado é usado para PWA, favicon, atalhos, splash e redes sociais.

## Implementação final
Antes do lançamento público, recriar o símbolo em SVG vetorial limpo a partir da referência visual. Os PNGs servem como referência, não como substituto de assets vetoriais profissionais.

## Referências existentes
- `brand/EverMetical-logo-reference.png` — marca completa. **Contém um slogan antigo** ("O seu dinheiro, sempre consigo."), que é substituído pelo slogan oficial **"Cada metical com um propósito."** (D29).
- `brand/EverMetical-icon-reference.png` e `brand/EverMetical-app-icon-reference.png` — símbolo/ícone.

## Requisitos do ícone PWA
- Recriar o símbolo em SVG vetorial limpo (D35).
- Versão `any` com fundo quadrado completo (sem cantos pretos nem sombras "desenhadas").
- Versão `maskable` com o símbolo dentro da zona de segurança central (80% do quadro).
- Verificar legibilidade em tamanhos pequenos (16–48 px); criar variante simplificada do símbolo se necessário.
- Gerar os tamanhos exigidos pelo manifest, favicon e apple-touch-icon a partir do SVG (D36).

## Ficheiros oficiais (D45)
A imagem aprovada mantém-se; a recriação em SVG fica adiada (ver D45 em `DECISIONS.md`).
- Logo completo com o slogan oficial: `brand/EverMetical-logo.png`.
- Ícones da aplicação: `public/icons/` (any e maskable, 192 e 512 px), `public/apple-touch-icon.png`, `public/favicon.ico`, `public/favicon-32.png`.
- As imagens `*-reference.png` ficam como referência histórica; o slogan da referência do logo está desactualizado.
