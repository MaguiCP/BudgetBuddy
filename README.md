# BudgetBuddy

[![CI](https://github.com/MaguiCP/BudgetBuddy/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/MaguiCP/BudgetBuddy/actions/workflows/ci.yml)

Aplicação web para gerir finanças pessoais: registar receitas e despesas, organizá-las por categorias, definir orçamentos mensais, acompanhar metas de poupança e automatizar transações recorrentes. A interface está em português e em inglês.

## Funcionalidades

- **Contas:** registo, login com JWT num cookie `httpOnly`, alteração dos dados e da password.
- **Transações:** criar, editar e apagar, com filtros por mês, categoria e tipo, e paginação.
- **Dashboard:** totais de receitas, despesas e saldo do mês, um gráfico da evolução de receitas e despesas nos 12 meses até ao mês escolhido (também em tabela), gastos por categoria e últimas transações.
- **Categorias:** de receita ou de despesa, para cada utilizador.
- **Orçamentos:** um limite mensal por categoria, com aviso quando estás perto do limite ou já o passaste.
- **Metas de poupança:** valor alvo, valor atual e prazo.
- **Transações recorrentes:** mensais e criadas automaticamente na data prevista. Se a app não for aberta durante uns meses, os meses em falta são criados de uma vez, cada um na sua data (no máximo 24 por recorrente de cada vez). "Gerar agora" regista a próxima mais cedo.
- **Idioma:** português (pt-PT) ou inglês (en-GB). Os valores em € e as datas seguem a língua escolhida.

## Tecnologias

| Parte | Tecnologias |
| --- | --- |
| Backend | Node.js 22, Express 5, SQLite (better-sqlite3), Joi, jsonwebtoken, bcryptjs, express-rate-limit |
| Frontend | React 19, Vite, React Router, axios |
| Testes | Jest e Supertest (backend), Vitest e Testing Library (frontend) |
| Qualidade | ESLint, GitHub Actions, CodeQL, Dependabot |

## Começar

### Requisitos

- [Node.js](https://nodejs.org/) 22 (a versão está em [`.nvmrc`](.nvmrc))
- npm

### Instalação

```bash
git clone https://github.com/MaguiCP/BudgetBuddy.git
cd BudgetBuddy

cd backend && npm install
cd ../frontend && npm install
```

### Correr em desenvolvimento

Abre dois terminais.

```bash
# Terminal 1: API em http://localhost:8080
cd backend
npm start
```

```bash
# Terminal 2: interface em http://localhost:5173
cd frontend
npm run dev
```

Abre http://localhost:5173 e cria uma conta em **Criar conta**.

### Correr como uma só aplicação

O backend também serve o frontend já compilado, tudo na mesma porta:

```bash
cd frontend && npm run build
cd ../backend && npm start
```

Abre http://localhost:8080.

### Criar um administrador

O registo cria sempre contas normais. Para tornar administradora uma conta que já existe:

```bash
cd backend && npm run create-admin -- <username>
```

Usa a mesma base de dados que o servidor (`DB_PATH`). A pessoa tem de voltar a entrar para o novo papel contar.

## Variáveis de ambiente

O backend lê um ficheiro `backend/.env` (ver [`backend/.env.example`](backend/.env.example)). Todas são opcionais em desenvolvimento.

| Variável | Onde | Para que serve | Por omissão |
| --- | --- | --- | --- |
| `PORT` | backend | Porta da API | `8080` |
| `JWT_SECRET` | backend | Segredo para assinar os tokens de login. **Obrigatório em produção**, com pelo menos 32 caracteres | um segredo de desenvolvimento |
| `NODE_ENV` | backend | `production` ativa a verificação do `JWT_SECRET` | não definido |
| `DB_PATH` | backend | Ficheiro da base de dados SQLite, relativo à pasta `backend`. `:memory:` não guarda nada | `data/budgetbuddy.db` |
| `FRONTEND_DIST` | backend | Pasta com o frontend compilado | `../frontend/dist` |
| `VITE_API_URL` | frontend | Endereço da API (ver [`frontend/.env.example`](frontend/.env.example)) | `http://localhost:8080/api` |

Para gerar um `JWT_SECRET` forte:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Testes e qualidade

Para correr tudo o que o CI corre, nos dois projetos, a partir da raiz:

```bash
npm run check               # ou só um: npm run check -- backend
```

Faz o ESLint, os testes com cobertura, o `npm audit` das dependências de produção, o build do frontend e um arranque do backend com uma chamada a `/api/health`, e no fim mostra um resumo. Cada passo também se pode correr à parte:

```bash
cd backend && npm test      # Jest, com cobertura
cd frontend && npm test     # Vitest, com cobertura
npx eslint .                # em cada uma das pastas
```

Os testes falham se a cobertura ficar abaixo dos mínimos definidos em `backend/jest.config.js` e `frontend/vite.config.mjs`.

O [CI](.github/workflows/ci.yml) corre em cada pull request para `main` e em cada push para `main`, sempre para o backend e para o frontend:

- **ESLint:** os resultados aparecem também em *Security → Code scanning*.
- **Tests:** os testes com cobertura.
- **Build:** `npm audit` às dependências de produção. Depois, o build do frontend, ou, no backend, um arranque do servidor com uma chamada a `/api/health`.

O `main` está protegido: só aceita alterações por pull request, com todos estes checks verdes.

## Estrutura

```
BudgetBuddy/
├── backend/
│   ├── src/
│   │   ├── routes/          # URLs da API e middlewares de cada uma
│   │   ├── controllers/     # lêem o pedido e devolvem a resposta
│   │   ├── services/        # regras de negócio
│   │   ├── repositories/    # consultas SQL a cada tabela
│   │   ├── db/database.js   # liga ao SQLite e cria ou atualiza as tabelas
│   │   ├── models/          # forma de cada entidade
│   │   ├── validation/      # esquemas Joi
│   │   ├── middlewares/     # autenticação, admin, rate limit, erros
│   │   ├── config/env.js    # leitura e validação do JWT_SECRET
│   │   ├── errors.js        # erros com código HTTP
│   │   ├── server.js        # app Express
│   │   └── startServer.js   # arranque
│   └── tests/
├── frontend/
│   ├── public/flags/        # bandeiras do seletor de língua
│   └── src/
│       ├── pages/           # uma página por secção
│       ├── components/      # Login, Register, LanguagePicker...
│       ├── context/         # sessão (AuthContext) e língua (LanguageContext)
│       ├── i18n/            # traduções pt e en
│       └── services/api.js  # cliente axios
└── .github/workflows/ci.yml
```

## API

Todas as rotas começam por `/api`. Exceto o registo, o login, o logout e `/health`, todas precisam de sessão. O login guarda o token num cookie `httpOnly` (`budgetbuddy_token`) que o browser envia sozinho; para testar com `curl`, o cabeçalho `Authorization: Bearer <token>` também serve. Cada utilizador só vê os seus próprios dados.

| Recurso | Rotas |
| --- | --- |
| Estado | `GET /health` |
| Utilizadores | `POST /user` (registo) · `POST /user/login` · `POST /user/logout` · `GET`/`PUT /user/me` |
| Utilizadores (admin) | `GET /user` · `GET`/`PUT`/`DELETE /user/:id` |
| Categorias | `GET`/`POST /category` · `GET`/`PUT`/`DELETE /category/:id` |
| Transações | `GET`/`POST /transaction` · `GET`/`PUT`/`DELETE /transaction/:id` |
| Resumos | `GET /transaction/summary?month=AAAA-MM` · `GET /transaction/report?months=12&to=AAAA-MM` (receitas, despesas e saldo por mês, do mais antigo para o mais recente, com os meses vazios a zero; `months` vai de 1 a 24) |
| Orçamentos | `GET`/`POST /budget` · `PUT`/`DELETE /budget/:id` |
| Metas de poupança | `GET`/`POST /savings-goal` · `PUT`/`DELETE /savings-goal/:id` |
| Recorrentes | `GET`/`POST /recurring-transaction` · `PUT`/`DELETE /recurring-transaction/:id` · `POST /recurring-transaction/:id/generate` |

`GET /transaction` aceita estes filtros:
- `month` (`AAAA-MM`), `category` e `type` (`income` ou `expense`);
- `sort` (`date` ou `amount`) e `order` (`asc` ou `desc`);
- `page` e `limit` (no máximo 100).

Os erros vêm sempre no formato `{ "error": "mensagem" }`, com o código HTTP adequado (400, 401, 403, 404, 409 ou 500).

## Segurança

- Passwords guardadas com bcrypt. Tokens JWT com o algoritmo fixado em HS256, válidos durante 1 hora.
- O token fica num cookie `httpOnly` (o JavaScript da página não o consegue ler), `SameSite=Strict` (pedidos que começam noutro site não o levam) e `Secure` em produção.
- Em cada pedido, o utilizador e o papel (`user` ou `admin`) são lidos do servidor, não do token. Um token de uma conta apagada deixa de funcionar.
- Limites de pedidos: mais apertados no login e no registo, e gerais no resto da API.
- Validação de todos os dados recebidos com Joi. Campos desconhecidos são rejeitados.
- CORS só permite `http://localhost:5173`.

## Base de dados

Os dados ficam num ficheiro SQLite, `backend/data/budgetbuddy.db`, criado no primeiro arranque do backend. Não é preciso instalar nem gerir nenhum programa: o pacote `better-sqlite3` trata de tudo.

- **Recomeçar do zero:** para o backend e apaga a pasta `backend/data/`.
- **Ver os dados:** abre o ficheiro com uma extensão de SQLite para o VS Code ou com o [DB Browser for SQLite](https://sqlitebrowser.org/).
- **Testes:** usam sempre uma base de dados em memória, por isso nunca tocam nos teus dados. O `npm run check` também.
- **Apagar uma conta** apaga também as categorias, transações, orçamentos, metas e recorrentes dessa conta.
- **Mudar as tabelas:** acrescenta um passo novo à lista `migrations` em `backend/src/db/database.js`. Cada base de dados guarda até que passo já chegou (`PRAGMA user_version`) e só corre os que faltam.

## Limitações conhecidas

- **Sem token CSRF:** a proteção contra pedidos vindos de outros sites é o `SameSite=Strict` do cookie mais o CORS. Chega para uma app local; online valeria a pena juntar um token CSRF.
- **Sem forma de terminar a sessão noutros dispositivos:** o logout apaga o cookie deste browser, mas um token copiado continua válido até expirar (1 hora).
- **Mensagens de erro do servidor só em inglês:** a interface traduz as mensagens genéricas, mas as que vêm da API (por exemplo "Invalid credentials.") aparecem como a API as envia.
- **CORS fixo** em `http://localhost:5173`: para outro endereço, é preciso mudar `backend/src/server.js`.

## Licença

[GPL-3.0](LICENSE)
