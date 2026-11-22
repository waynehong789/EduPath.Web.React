# EduPath.Web.React — React frontend

This repository contains the EduPath web UI, built with React, TypeScript, and Vite. It is split from the original multi-user MVP. The original static site is retained under `legacy-site/` **for reference only**; new development should use `src/`.

## Local development

1. Install Node.js 20.19+ (or a suitable supported Node.js LTS) and npm.
2. Copy `.env.example` to `.env`, run `npm install`, then `npm run dev`.
3. Visit http://localhost:5173. The Vite development proxy forwards `/api` to http://127.0.0.1:4000, so start **EduPath.Api.Node** in another terminal.
4. Run `npm run build` to build static production assets in `dist/`.

## Authentication and production config

`VITE_DEV_AUTH=true` is for local testing only. Set `VITE_DEV_AUTH=false`, configure Cognito public client settings, and set `VITE_API_BASE=https://YOUR_API_HOST/api` for production. Vite env vars are public: **never put passwords, database secrets, AWS access keys, or AI credentials in them**.

For AWS Amplify Hosting, deploy this repository as a Vite app, build command `npm ci && npm run build`, artifact directory `dist`. Configure SPA route rewrites to `/index.html`; CORS must allow the deployed web origin.

## Repository split

- `EduPath.Web.React`: UI, Vite, static assets and archived legacy site.
- `EduPath.Api.Node`: Express API, Cognito verification, server-side scoring, Prisma schema/migrations, question bank, seed and reviewer Skill.
- `EduPath.DB.PostgreSQL`: PostgreSQL development/AWS infrastructure only.

**The legacy-site archive contains historical copies of question data and review scripts. Do not update those for the active server; use the API repository instead.**

Start PostgreSQL using `EduPath.DB.PostgreSQL/README.md`, then configure the API and run Prisma migrations/seed using `EduPath.Api.Node/README.md`.
