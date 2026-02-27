# Deploy na Vercel (Git Integration)

Este guia descreve o caminho recomendado para publicar o MVP usando **Git Integration** (evita rate limit de upload via CLI/API).

## 1) Pré-requisitos

- Um repositório Git (GitHub/GitLab/Bitbucket) com o código do projeto.
- Um projeto criado na Vercel a partir desse repositório.

## 2) Publicar via Git Integration (passo a passo)

### 2.1 Subir o código para o Git

1. Inicialize o repositório (se ainda não existir):

```bash
git init
git add .
git commit -m "MVP: hardening + deploy vercel"
```

2. Crie um repositório remoto (ex.: GitHub) e faça push:

```bash
git remote add origin <URL_DO_REPO>
git branch -M main
git push -u origin main
```

### 2.2 Conectar na Vercel

1. Vercel → **Add New… → Project**.
2. Selecione o repositório.
3. Confirme as configurações de build:

- Build Command: `npm run build`
- Output Directory: `dist`

### 2.3 Configurar variáveis de ambiente

Vercel → Project → **Settings → Environment Variables**

- `JWT_SECRET` (obrigatório em produção)
- `DATABASE_URL` (recomendado: Postgres/Supabase)
- `DB_FILE_PATH` (opcional, apenas se usar SQLite)

Recomendação para `JWT_SECRET`:

- Use uma string forte (mínimo 32 caracteres) e não reutilize senhas.

### 2.4 Deploy

1. Clique em **Deploy** (primeiro deploy) ou faça push no `main`.
2. A cada push no `main`, um novo deploy é gerado.

## 3) Validação pós-deploy

1. Healthcheck:

- `https://<seu-app>.vercel.app/api/health`

2. App:

- `https://<seu-app>.vercel.app/`

3. Fluxos mínimos:

- Login
- Cadastro e listagem de pacientes
- Agenda (dia/semana), reagendar/cancelar
- Financeiro e relatórios (admin/gestor)
- Auditoria (admin/gestor)

## 4) Observações importantes (SQLite em serverless)

- Em serverless, o armazenamento local pode ser efêmero. O projeto tenta usar `/tmp` quando `process.env.VERCEL` está presente.
- Para produção com persistência e múltiplos usuários simultâneos, use `DATABASE_URL` apontando para Postgres/Supabase.
