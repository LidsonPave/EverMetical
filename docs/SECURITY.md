# EverMetical 2.0 — Segurança

## 1. Modelo

O EverMetical é local-first. O principal risco inicial é acesso não autorizado ao dispositivo/browser e manipulação de dados locais.

## 2. PIN

Nunca guardar PIN em texto simples.

Usar derivação de chave apropriada com Web Crypto, salt aleatório e parâmetros adequados.

O PIN não deve ser considerado equivalente a autenticação de servidor.

Implementado (D55): PBKDF2-SHA-256, 100 000 iterações, sal de 16 bytes; comparação sem saída antecipada. Como um PIN de 4–6 números tem poucas combinações, a protecção principal é o limite de tentativas guardado na base de dados (5 livres, depois 30 s a 15 min). Impressão digital via WebAuthn (autenticador do telemóvel, verificação obrigatória da pessoa, sem servidor); a credencial nunca sai do telemóvel e não vai na cópia de segurança.

### Conta opcional, PIN e conjuntos de dados (D66, D70, D73)

- O PIN e a impressão digital são um bloqueio da aplicação. Não cifram a base de dados (IndexedDB não está cifrada em repouso); a cifragem forte só existe na cópia de segurança e no cofre da nuvem (AES-GCM, PBKDF2 com 250 000 iterações). Cifrar a base local é um item futuro opcional, só com aprovação.
- PIN, impressão digital, contadores de tentativas e credenciais nunca vão para a nuvem nem entram nas cópias de segurança.
- Os dados abrem sem conta e sem Internet. Nem o início de sessão online nem a disponibilidade do Supabase decidem o acesso aos dados financeiros do próprio utilizador; só o PIN local decide.
- Terminar sessão só desliga a conta e a sincronização. Os dados locais continuam acessíveis, protegidos pelo PIN.
- Ao ligar dados locais a uma conta, o conjunto novo nunca fica com protecção menor: o PIN é confirmado (ou define-se outro) antes de qualquer alteração e recalculado com sal novo (nunca copiado); a impressão digital só é reutilizada depois de o sistema a confirmar, senão volta a registar-se, com o PIN a proteger entretanto.
- Uma conta diferente da dos dados abertos nunca sincroniza nem mistura dados.

## 3. Limitações

Como aplicação local, não é possível garantir segurança contra alguém que tenha controlo completo do dispositivo ou ambiente do navegador.

A interface deve comunicar isto apenas quando relevante, sem assustar o utilizador.

## 4. Backup

Backups contêm dados financeiros e devem ser tratados como ficheiros privados.

Não enviar automaticamente para qualquer servidor.

A V1 oferece backup cifrado opcional (D33, D56): PBKDF2-SHA-256 com 250 000 iterações e sal de 16 bytes, AES-GCM de 256 bits com IV de 12 bytes. O ficheiro guarda os parâmetros (para os poder aumentar no futuro) e nunca a palavra-passe.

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

## 10. SMS financeiros (D59)

O texto de um SMS colado vive só na memória do ecrã de revisão: nunca é guardado (IndexedDB, localStorage, cópia de segurança), nunca vai para o URL, logs, consola ou serviços externos. Guardam-se apenas os dados financeiros confirmados pela pessoa e o hash (SHA-256) da referência da transacção, para detectar duplicados. As preferências aprendidas (D61) guardam só chaves curtas — nome do comerciante/contraparte ou o serviço — e a escolha da pessoa; nunca telefones, valores, datas, referências ou o texto do SMS. Ficam só neste telemóvel, podem ser desligadas e apagadas, e vão na cópia de segurança validadas uma a uma. Detalhe em `SMS_PARSER_SPEC.md` §15. Um SMS **partilhado** para a app chega por POST (nunca no URL), fica só na memória do service worker até o ecrã o pedir (uma vez, no máximo 5 minutos) e não é gravado (D64).
