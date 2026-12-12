# Tindin · dinheiro a dois, deu match nas finanças

App de finanças do casal com uma IA que faz o meio de campo: conselho **privado** para cada um, caixinhas do acordo do mês (Essencial · Guardar · Viver) e leitura de nota fiscal pela câmera.

## Rodar no PC (Laragon)
1. Deixe o MySQL do Laragon ligado.
2. Nesta pasta: `npm start`
3. Abra http://localhost:3100

O banco `meiotermo` é criado sozinho na primeira vez.

## Ligar a IA (GPT)
No arquivo `.env`, coloque a sua chave:
```
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
```
Sem a chave, o app funciona com dicas prontas, mas **não lê notas fiscais**.

## Colocar no ar (Hetzner + EasyPanel)
1. No EasyPanel, crie um serviço **MySQL** e um **App** (a partir desta pasta, que já tem `Dockerfile`).
2. Variáveis do App:
   - `DATABASE_URL=mysql://usuario:senha@host-do-mysql:3306/meiotermo`
   - `SESSION_SECRET=` uma frase longa e aleatória
   - `OPENAI_API_KEY=` sua chave
   - `APP_URL=https://seu-dominio`
3. Porta do app: **3100**. Ligue o HTTPS no domínio (os avisos no celular precisam de HTTPS).

### Nota pelo QR Code (repassador no Brasil)
A Fazenda de SP corta conexões de servidores fora do Brasil (a Hetzner dá `ECONNRESET`). Por isso a consulta sai por uma máquina no Brasil:
1. Numa máquina no Brasil (VPS em São Paulo, por exemplo), com Node 18+: copie `nfce.js` e `relay.js` e rode
   `NFCE_RELAY_KEY=um-segredo-longo PORT=3200 node relay.js` (de preferência atrás de HTTPS).
2. No App do EasyPanel, adicione `NFCE_RELAY=https://endereco-do-repassador` e `NFCE_RELAY_KEY=` o mesmo segredo.
Sem essas variáveis, o app consulta a Fazenda direto (funciona quando o servidor está no Brasil). A foto da nota funciona sempre.

## Como usar
- **Bruno** cria a família (aba "Criar família") e, em **Eu**, envia o código de convite.
- **Carol** entra pela aba "Tenho código".
- Quem lança, recebe um conselho só seu. O outro recebe um aviso na hora.
- Em **Eu → Conte um pouco de você**, cada um escreve como é. A IA usa isso para falar do jeito certo com cada um.

## Arquivos
| Arquivo | O que faz |
|---|---|
| `server.js` | servidor: login, lançamentos, mês, avisos |
| `ai.js` | IA: conselhos e leitura da nota (regras de tom ficam aqui) |
| `db.js` | tabelas do banco e categorias padrão |
| `public/js/app.js` | telas do app |
| `public/js/sound.js` | sons (plim de entrada, fiu de saída, sininho) |
| `public/css/app.css` | visual pastel |
