# EverMetical 2.0 — Segurança

## 1. Modelo

O EverMetical é local-first. O principal risco inicial é acesso não autorizado ao dispositivo/browser e manipulação de dados locais.

## 2. PIN

Nunca guardar PIN em texto simples.

Usar derivação de chave apropriada com Web Crypto, salt aleatório e parâmetros adequados.

O PIN não deve ser considerado equivalente a autenticação de servidor.

## 3. Limitações

Como aplicação local, não é possível garantir segurança contra alguém que tenha controlo completo do dispositivo ou ambiente do navegador.

A interface deve comunicar isto apenas quando relevante, sem assustar o utilizador.

## 4. Backup

Backups contêm dados financeiros e devem ser tratados como ficheiros privados.

Não enviar automaticamente para qualquer servidor.

A V1 deve oferecer backup cifrado opcional (D33): chave derivada de uma palavra-passe com Web Crypto (PBKDF2 ou equivalente) e cifragem autenticada (AES-GCM). Parâmetros finais definidos na Fase 6.

## 5. Importação

Nunca executar dados importados como código.

Validar:
- tipo;
- tamanho;
- versão;
- schema;
- tipos;
- relações;
- valores.

## 6. XSS

React reduz grande parte dos riscos de inserção directa de HTML.

Evitar dangerouslySetInnerHTML.

## 7. Dependências

Executar auditorias de dependências regularmente.

## 8. Service Worker

Evitar cache de dados financeiros como recursos públicos ou partilháveis.

Cachear apenas recursos da aplicação conforme estratégia definida.

## 9. Privacidade

Não recolher dados pessoais desnecessários.

Não incluir analytics na primeira versão sem decisão explícita.

## 10. Logs

Nunca escrever PIN, dados financeiros completos ou informações sensíveis nos logs.

## 11. Futuro

Se existir cloud sync:
- autenticação;
- encriptação em trânsito;
- controlo de acesso;
- modelo de ameaça;
- política de privacidade;
devem ser definidos antes da implementação.
