<div align="center">

<img src="docs/brand/EverMetical-logo.png" alt="EverMetical" width="280" />

### Cada metical com um propósito.

PWA de finanças pessoais para Moçambique: **local-first**, **offline-first** e **mobile-first**.

[![Abrir a aplicação](https://img.shields.io/badge/%F0%9F%9A%80%20Abrir%20a%20aplica%C3%A7%C3%A3o-evermetical.vercel.app-16A34A?style=for-the-badge)](https://evermetical.vercel.app)

[![Qualidade](https://github.com/LidsonPave/EverMetical/actions/workflows/ci.yml/badge.svg)](https://github.com/LidsonPave/EverMetical/actions/workflows/ci.yml)
![Versão](https://img.shields.io/badge/vers%C3%A3o-2.9.1-16A34A?style=flat)
![Node](https://img.shields.io/badge/Node-%E2%89%A5%2024-5FA04E?style=flat&logo=nodedotjs&logoColor=white)

![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-offline-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-conta-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)

</div>

---

## 📖 Sobre

O **EverMetical** ajuda qualquer pessoa a organizar o seu dinheiro, sem precisar de conhecimentos de contabilidade. Responde, de forma simples, às perguntas de todos os dias:

- 💰 Quanto dinheiro tenho e onde está?
- 📥 Quanto recebi e quanto gastei?
- 🧾 Em que gastei e quanto ainda posso gastar?
- 🤝 O que devo e o que tenho a receber?

O modelo de orçamento segue a ideia dos **envelopes**: só se distribui dinheiro que já existe, e cada metical recebe uma categoria até o valor **Por distribuir** chegar a zero. O que não se gasta continua disponível no mês seguinte.

Foi pensado para o contexto moçambicano: **Metical (MT)**, dinheiro físico, **M-Pesa**, **e-Mola**, contas bancárias, **Xitique** e dívidas.

> ℹ️ O EverMetical não é um banco e não executa pagamentos reais.

## ✨ Funcionalidades

| | Funcionalidade | Descrição |
| --- | --- | --- |
| 🚀 | **Primeira utilização guiada** | Configuração inicial, criação da primeira conta e saldo inicial |
| 👛 | **Contas** | Carteira, M-Pesa, e-Mola, bancos e outras carteiras |
| 🔁 | **Movimentos** | Receitas, despesas e transferências, com histórico |
| ✉️ | **Orçamentos por envelopes** | Grupos, categorias, metas, "Por distribuir" e avisos |
| 📊 | **Relatórios** | Indicadores e gráficos para perceber para onde vai o dinheiro |
| 🧾 | **Dívidas** | O que deves e o que tens a receber |
| 👥 | **Xitique** | Acompanhamento do xitique |
| 🐷 | **Desafios de Poupança** | Grelha de quadrados: cada um que enches passa dinheiro da carteira para a poupança, com estorno e histórico |
| 🤖 | **Evi, a assistente** | Guia o próximo passo, explica conceitos e ajuda a decidir |
| 📋 | **Colar SMS** | Cola ou partilha um SMS de M-Pesa, e-Mola ou banco e a app propõe o registo, que confirmas antes de gravar |
| 🔐 | **Segurança** | Bloqueio por PIN e impressão digital |
| 💾 | **Cópias de segurança** | Backup com restauro e importação segura, com cifragem opcional |
| ☁️ | **Conta e cofre online** | Conta com Supabase e cofre online cifrado para levar os dados entre dispositivos |
| 🌙 | **Tema escuro** | Interface clara e escura |
| 📲 | **Instalável** | Instala-se no telemóvel e funciona sem Internet |

## 🔒 Privacidade e segurança

- 📱 **Local-first:** os dados ficam no dispositivo (IndexedDB), e cada conta tem a sua própria base de dados local.
- 🔑 **PIN:** nunca é guardado em texto simples (PBKDF2-SHA-256 com sal aleatório, via Web Crypto).
- 🗄️ **Backups cifrados:** AES-GCM de 256 bits, com chave derivada por PBKDF2-SHA-256.
- ☁️ **Cofre online:** só recebe uma cópia **já cifrada** no dispositivo. O orçamento nunca é enviado em claro, e o acesso é protegido por políticas RLS por utilizador.
- 📥 **Importação segura:** os ficheiros importados são validados (tipo, tamanho, versão e esquema) e nunca executados como código.

## 🧰 Tecnologias

| Área | Tecnologias |
| --- | --- |
| Interface | React 19, React Router 8, Tailwind CSS 4, Lucide Icons, fonte Inter |
| Linguagem | TypeScript 6 |
| Dados locais | Dexie (IndexedDB) |
| Conta e cofre | Supabase (autenticação e API REST) |
| PWA | vite-plugin-pwa (Workbox) |
| Build | Vite 8 |
| Qualidade | Vitest, Testing Library, ESLint, Prettier |
| Integração contínua | GitHub Actions |
| Alojamento | Vercel |

## ✅ Pré-requisitos

- 🟢 [Node.js](https://nodejs.org) **24 ou superior**
- 📦 npm (já vem com o Node.js)
- 🔧 [Git](https://git-scm.com)
- ☁️ Um projecto [Supabase](https://supabase.com) gratuito, para a conta de utilizador (ver passo 3)

## 🚀 Clonar e executar

**1. Clonar o repositório**

```bash
git clone https://github.com/LidsonPave/EverMetical.git
cd EverMetical
```

**2. Instalar as dependências**

```bash
npm ci
```

**3. Configurar o Supabase**

A aplicação pede uma conta ao iniciar. Crie um projecto em [supabase.com](https://supabase.com), ative a autenticação por email e copie o **URL** do projecto e a **chave pública (publishable key)**. Depois crie o ficheiro `.env.local` na raiz do projecto:

```bash
VITE_SUPABASE_URL=https://o-seu-projecto.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxxxxxxxxxx
```

> ⚠️ Use apenas a chave **pública**. A aplicação recusa chaves `secret` e `service_role`, que nunca devem estar no código do navegador.
>
> ☁️ Para usar o cofre online (opcional), abra o **SQL Editor** do Supabase e execute o ficheiro [`supabase/schema.sql`](supabase/schema.sql). Cria a tabela `user_vaults` e a função `cas_update_vault`, com segurança ao nível da linha.

**4. Iniciar o servidor de desenvolvimento**

```bash
npm run dev
```

Abra o endereço mostrado no terminal (normalmente `http://localhost:5173`).

## 📜 Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Verifica os tipos e gera o build de produção em `dist/` |
| `npm run preview` | Pré-visualiza o build de produção |
| `npm run typecheck` | Verificação de tipos (TypeScript) |
| `npm run lint` | Análise estática com ESLint |
| `npm run format` | Formata o código com Prettier |
| `npm run test` | Corre os testes (Vitest) |
| `npm run test:watch` | Testes em modo contínuo |
| `npm run check` | Tipos, lint, formatação, testes e build, tudo de uma vez |

## 🗂️ Estrutura do projecto

```text
src/
├── app/          # Arranque, rotas, navegação e tema
├── components/   # Componentes de interface reutilizáveis
├── data/         # Base de dados local (Dexie) e repositórios
├── domain/       # Regras de negócio: dinheiro, orçamento, dívidas, SMS, Evi, backup, segurança
├── features/     # Ecrãs por funcionalidade: contas, orçamentos, relatórios, dívidas, Xitique, SMS...
└── styles/       # Tokens de design e estilos globais
docs/             # Especificação, decisões e documentação do produto
```

## ⏸️ Manter o Supabase activo

No plano gratuito, o Supabase **pausa o projecto após 7 dias sem actividade**, e a aplicação deixa de iniciar sessão até o projecto ser reactivado no painel. O workflow [`supabase-activo.yml`](.github/workflows/supabase-activo.yml) faz um pedido leve de 3 em 3 dias para o evitar. Para o activar, no GitHub vá a **Settings → Secrets and variables → Actions** e crie:

| Tipo | Nome | Valor |
| --- | --- | --- |
| Variable | `SUPABASE_URL` | O URL do projecto (`https://....supabase.co`) |
| Secret | `SUPABASE_PUBLISHABLE_KEY` | A chave pública (publishable key) |

Se o projecto já estiver pausado, o workflow falha e o GitHub avisa por email.

## 🧪 Qualidade

O comando `npm run check` corre tipos, lint, formatação, testes e build. Corre também no **GitHub Actions** em cada envio para `main` e em cada pull request.

## 🌐 Publicação

O projecto está pronto para a [Vercel](https://vercel.com): o ficheiro `vercel.json` já define o build, os cabeçalhos de segurança e a cache do service worker. Defina as variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` nas definições do projecto na Vercel.

## 📚 Documentação

A pasta [`docs/`](docs) é a fonte de verdade do produto. Ordem de leitura em [`docs/00_README.md`](docs/00_README.md).

| Documento | Conteúdo |
| --- | --- |
| [`PRODUCT_VISION.md`](docs/PRODUCT_VISION.md) | Visão oficial, roadmap e decisões vigentes |
| [`PADRAO_DESENVOLVIMENTO.md`](docs/PADRAO_DESENVOLVIMENTO.md) | Como se desenvolve, UX/UI e qualidade |
| [`ONBOARDING_SPEC.md`](docs/ONBOARDING_SPEC.md) | Primeira experiência do utilizador |
| [`D22_MODELO_ORCAMENTO.md`](docs/D22_MODELO_ORCAMENTO.md) | Modelo de orçamento por envelopes |
| [`ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Arquitectura |
| [`SECURITY.md`](docs/SECURITY.md) | Modelo de segurança |
| [`EVI_PRODUCT_SPEC.md`](docs/EVI_PRODUCT_SPEC.md) | Especificação da assistente Evi |
| [`SMS_PARSER_SPEC.md`](docs/SMS_PARSER_SPEC.md) | Leitura de SMS de operadores |
| [`DECISIONS.md`](docs/DECISIONS.md) | Registo de decisões |
| [`ROADMAP.md`](docs/ROADMAP.md) | Plano de fases |

## 👨‍💻 Autor

**Lidson Pave**

[![GitHub](https://img.shields.io/badge/GitHub-LidsonPave-181717?style=flat&logo=github)](https://github.com/LidsonPave)
