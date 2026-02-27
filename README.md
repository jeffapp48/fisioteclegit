# FISIOTECLE — MVP

Aplicação web (React + Vite) + API (Express) para gestão de clínica de fisioterapia: pacientes, agenda, avaliação clínica, anexos, financeiro, relatórios e auditoria.

## Rodar localmente

```bash
npm install
npm run dev
```

- Frontend: Vite
- API: Express
  - Sem `DATABASE_URL`: `sql.js` persistindo em `api/data/fisiotecle.sqlite`
  - Com `DATABASE_URL`: Postgres (ex.: Supabase)

## Variáveis de ambiente

- `JWT_SECRET` (obrigatório em produção)
- `DATABASE_URL` (recomendado) conexão Postgres (ex.: Supabase)
- `DB_FILE_PATH` (opcional) caminho do arquivo SQLite (quando sem `DATABASE_URL`)

`DATABASE_URL` pode ser obtida em Supabase → Project Settings → Database → Connection string.

Em desenvolvimento, se `JWT_SECRET` não existir, o servidor usa `dev-secret-change-me`.

## Deploy na Vercel

Este repo já inclui `vercel.json` e `api/index.ts` para serverless.

Passos:

1) Configure `JWT_SECRET` nas variáveis do projeto (Vercel → Settings → Environment Variables).
2) Faça deploy (via Git Integration ou Vercel CLI).

Observação importante:

- Para produção, use `DATABASE_URL` (Postgres/Supabase). SQLite em serverless pode ser efêmero.
