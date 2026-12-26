# EverMetical 2.0 — PWA e Offline

## 1. Objectivo

O EverMetical deve comportar-se como uma aplicação instalada, mesmo quando não há Internet.

## 2. Manifest

Deve definir:
- name;
- short_name;
- start_url;
- display;
- theme_color;
- background_color;
- icons;
- descrição adequada.

## 3. Service Worker

Usar Workbox/vite-plugin-pwa.

Separar:
- assets da aplicação;
- dados locais;
- recursos externos.

Não assumir que cache de recursos significa sincronização de dados.

## 4. Estratégia

App shell:
- precache.

Recursos versionados:
- cache-first apropriado.

Navegação:
- estratégia adequada ao fallback offline.

Dados financeiros:
- IndexedDB; não depender do service worker para persistência.

## 5. Actualizações

Quando existir nova versão:
- detectar;
- informar de forma amigável;
- permitir actualizar;
- evitar perder estado.

## 6. Instalação

A experiência deve explicar de forma discreta quando a aplicação pode ser instalada.

Não mostrar prompts repetitivos.

## 7. Offline

O utilizador deve conseguir:
- abrir;
- consultar dados;
- criar movimentos;
- consultar contas;
- consultar orçamentos;
- usar Dívidas;
- usar Xitique;
- efectuar backup local.

## 8. Internet

A ausência de Internet não deve apresentar mensagens de erro se a operação não precisar de Internet.

## 8.1 Conta opcional e offline (D66)

A app abre os dados do telemóvel sem Internet e sem sessão. A sessão online é validada em segundo plano e só liga ou desliga a sincronização; falhas de rede mostram apenas um aviso discreto («Sem ligação: os dados locais continuam disponíveis»). Uma sessão revogada desliga a conta, nunca esconde dados.

## 9. Sincronização

Não existe sincronização remota na primeira versão.

Não criar falsa promessa de sincronização.
