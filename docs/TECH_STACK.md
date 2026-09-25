# EverMetical 2.0 — Stack Tecnológica

## 1. Decisão

A versão 2 NÃO será JavaScript puro.

A stack escolhida é:

- **TypeScript**
- **React**
- **Vite**
- **Tailwind CSS**
- **Dexie.js**
- **Zustand**
- **React Hook Form**
- **Zod**
- **Recharts**
- **Lucide React**
- **vite-plugin-pwa / Workbox**

## 2. Porquê TypeScript

O EverMetical possui domínio financeiro, várias entidades e regras. TypeScript reduz erros de integração entre módulos e torna o código mais fácil de manter.

## 3. Porquê React

React permite:
- componentes reutilizáveis;
- UI previsível;
- composição;
- estados claros;
- manutenção mais fácil que DOM manual;
- crescimento sem transformar cada ecrã num ficheiro monolítico.

Não utilizar React para criar uma SPA excessivamente complexa. A arquitectura deve permanecer simples.

## 4. Porquê Vite

Vite oferece desenvolvimento rápido, build optimizado e uma base adequada para PWA moderna.

## 5. Porquê Tailwind CSS

Tailwind será usado para construir uma linguagem visual consistente através de tokens e componentes.

Não espalhar valores arbitrários por toda a aplicação. Componentes devem centralizar padrões.

## 6. Porquê Dexie

IndexedDB continua a ser a escolha de armazenamento local.

**IndexedDB é adequado ao EverMetical**, porque:
- funciona no browser;
- é persistente;
- suporta estruturas de dados maiores que localStorage;
- funciona offline;
- não exige servidor;
- é apropriado para uma PWA local-first.

Dexie será a camada de acesso para evitar manipulação directa e repetitiva da API IndexedDB.

## 7. Porquê Zustand

Estado global pequeno e previsível para preferências e estado de UI. A base de dados continua a ser a fonte persistente dos dados financeiros.

Não guardar toda a base de dados no Zustand.

## 8. React Hook Form + Zod

React Hook Form controla formulários sem renderizações desnecessárias.

Zod centraliza validações e tipos derivados quando possível.

## 9. Recharts

Usar gráficos apenas onde ajudam a compreender os dados.

Não transformar o dashboard num painel de BI.

## 10. Lucide

Ícones consistentes, simples e leves.

## 11. PWA

vite-plugin-pwa com Workbox será utilizado para manifest, service worker e estratégias de cache.

## 12. Backend

Não haverá backend obrigatório na primeira versão.

Arquitectura preparada para futura sincronização, mas sem criar API prematuramente.

## 13. Dependências

Antes de adicionar uma biblioteca:
1. verificar se resolve problema real;
2. verificar manutenção e tamanho;
3. verificar compatibilidade com PWA;
4. verificar se a mesma necessidade pode ser resolvida pelo código existente.

## 14. Node

Usar uma versão LTS suportada pelo ecossistema no momento da implementação.

Não fixar uma versão antiga apenas por conveniência.
