# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Prisma ORM v6
- **Validation**: Zod (`zod/v4`)
- **Build**: esbuild (ESM bundle)
- **AI**: OpenAI via Replit AI Integrations (`gpt-5.2`)

## Applications

### KDP Book Creator (`artifacts/kdp-book-creator`)
An AI-powered web app that helps users create Amazon KDP books from a single idea.

**Frontend Stack:** React + Vite + TypeScript + Tailwind CSS + React Router + Axios

**Features:**
- Step-based wizard: Idea → Outlines → Story → Metadata → Chapters → Cover → Export
- AI generates story outlines (3 options), full story, KDP metadata, chapter breakdown, and cover concepts
- Save projects with progress, edit generated content, download book as markdown

**Routes:** `/` (home/dashboard), `/create/:id` (book workshop with string CUID IDs)

**Backend:** Express 5 with routes at `/api/project/*`, `/api/projects/*`, `/api/generate/*`, `/api/export/*`

## Key Commands

- `pnpm run prisma:generate` — regenerate Prisma client from schema
- `pnpm run prisma:push` — push schema changes to PostgreSQL (dev)
- `pnpm run prisma:migrate` — run Prisma migrate dev (creates migration files)
- `pnpm run prisma:studio` — open Prisma Studio UI
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Database

### Prisma Schema (`/prisma/schema.prisma`)
Models: **User**, **Project**, **Outline**, **Story**, **Metadata**, **CoverConcept**, **Chapter**

Relations:
- User → Projects (one-to-many)
- Project → Outlines (one-to-many)
- Project → Story (one-to-one)
- Project → Metadata (one-to-one)
- Project → Chapters (one-to-many)
- Project → CoverConcepts (one-to-many)

IDs use CUID (`@default(cuid())`) — all IDs are strings.

### Prisma Client Package (`lib/prisma-client`)
- Exports the `prisma` singleton and all Prisma types
- Imported by api-server via `@workspace/prisma-client`
- `@prisma/client` is externalized in esbuild (not bundled, loaded at runtime)

## API Routes

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/projects` | List all projects |
| GET | `/api/projects/stats` | Dashboard stats |
| POST | `/api/project/create` | Create project |
| GET | `/api/project/:id` | Get project with relations |
| PATCH | `/api/project/:id` | Update project step/title |
| DELETE | `/api/project/:id` | Delete project |
| POST | `/api/generate/outlines` | Generate 3 story outlines |
| POST | `/api/generate/story` | Generate full story |
| POST | `/api/generate/metadata` | Generate KDP metadata |
| POST | `/api/generate/chapters` | Generate chapter breakdown |
| POST | `/api/generate/covers` | Generate cover concepts |
| GET | `/api/export/project/:id` | Export book as markdown/txt |

## Backend Architecture (`artifacts/api-server/src/`)

```
src/
  routes/      — Express route handlers (project, generate, export, health)
  services/    — project.service.ts (Prisma CRUD)
  ai/          — openai.ts (generateJson, generateText helpers)
  lib/         — prisma.ts (re-exports prisma singleton)
```
