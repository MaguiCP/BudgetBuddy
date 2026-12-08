# BudgetBuddy

Personal finance app: Express API (`backend/`) and React SPA (`frontend/`), each its own npm project. Personal learning project, not deployed. See `README.md` for features, setup and the API table.

## Working with the owner

- Never run `git commit`, `git push` or merge. When work is ready, give Conventional Commits messages (`feat(i18n): ...`, `fix(backend): ...`, `chore: ...`) with the files to stage per commit. No `Co-Authored-By` or Claude lines.
- The owner uses GitHub Desktop: give its steps (Current Branch, Fetch/Pull origin, Branch → New branch…, Publish branch, Commit to …, Push origin, Create Pull Request), not git commands.
- One short-lived branch per task, created from `main` (`feat/…`, `fix/…`, `chore/…`, `docs/…`). Before editing, check `git status`: the right branch, nothing unexpected.
- Code, comments, commits and repository docs in English. Replies to the owner in European Portuguese, in plain words.
- The `budgetbuddy-task` skill holds the full task cycle.

## Checks

`npm run check` at the repository root runs what CI runs, for both projects: ESLint, tests with coverage, `npm audit --omit=dev --audit-level=high`, the frontend build and a backend start with a call to `/api/health`. Run it before handing over commits. `npm run check -- backend` or `-- frontend` runs one side.

- CI (`.github/workflows/ci.yml`) has 6 required checks on `main`: `ESLint|Tests|Build - Backend|Frontend`. Renaming a job breaks branch protection.
- Coverage minimums: backend in `backend/jest.config.js`, frontend in `frontend/vite.config.mjs` (90% lines, statements and functions; 70% branches).
- Line endings are LF (`.gitattributes`). Node version in `.nvmrc` (22).

## Backend (`backend/`)

- Express 5, ESM (`"type": "module"`, imports with `.js`), Joi, jsonwebtoken (HS256 pinned), bcryptjs. Jest 30 + Babel 8 + supertest.
- Layers: `routes` (URL, rate limiter, `userMiddleware`, `adminMiddleware`) → `controllers` (read `req`, send the response) → `services` (rules, Joi validation) → `repositories` (data) → `models`.
- Data is in memory in the repositories today; a SQLite move is planned.
- Errors: throw the typed errors of `src/errors.js` (`BadRequestError`, `NotFoundError`, `ConflictError`…). `middlewares/errorHandler.js` maps them, Joi errors and bad JSON to `{ error }` with the right status. Express 5 forwards async errors itself: no wrapper.
- Express 5 details: `req.body` is set to `{}` when a request has none (in `server.js`), so validation answers 400; wildcard routes need a name (`'/{*splat}'`).
- Every route except register, login and `/api/health` needs `Authorization: Bearer <token>`; users only see their own records. `req.user` is the stored user, not the token payload.
- A schema with defaults must validate updates with `noDefaults: true`, or a partial update resets fields (see the recurring transaction and savings goal validation).
- Tests: `backend/tests/*.test.js`, through the API with supertest. Each suite registers its own users; there is no reset between suites, so use unique usernames.

## Frontend (`frontend/`)

- React 19, Vite, React Router 7, axios (`src/services/api.js`, which also dispatches `budgetbuddy:auth-expired` on a 401). Vitest + Testing Library.
- i18n: every visible text goes through `t('key')` from `useLanguage()` (`src/context/LanguageContext.jsx`). Keys live in `src/i18n/translations.js` and must exist in both `en` and `pt` (a test checks it). Use `formatCurrency`, `formatDate` and `errorMessage(err, 'errorLoad'|'errorSave'|...)` from the same hook; never format with `Intl` or `toLocaleDateString` in a page.
- Language default is `pt` (pt-PT); `en` is en-GB. Currency is EUR.
- Tests: render with `renderWithLanguage(ui, 'en')` and compare money with `eur(value)` from `src/test/utils.jsx`. Mock the API with
  `vi.mock('../services/api', async (importOriginal) => ({ ...(await importOriginal()), default: { get: vi.fn(), ... } }))`.

## Known limits

No database yet, no way to create an admin, API error messages are English only, CORS is fixed to `http://localhost:5173`. The dev-only `@microsoft/eslint-formatter-sarif` is forced onto ESLint 10 through `overrides` (it loads the project's ESLint); keep that when upgrading.
