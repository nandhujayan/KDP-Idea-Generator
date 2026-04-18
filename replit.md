# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **AI**: OpenAI via Replit AI Integrations (`gpt-5.2`)

## Applications

### KDP Book Creator (`artifacts/kdp-book-creator`)
An AI-powered web app that helps users create Amazon KDP books from a single idea.

**Features:**
- Step-based wizard: Idea → Outlines → Story → Metadata → Cover → Chapters → Export
- AI generates story outlines (3 options), full story content, KDP metadata (titles, keywords, description, subtitle), cover design concepts, chapter breakdowns
- Save projects with progress, edit generated content, download book as markdown

**Routes:** `/` (home/dashboard), `/projects/:id` (book workshop)
**Frontend:** React + Vite with Playfair Display + Plus Jakarta Sans fonts, warm amber/cream color palette
**Backend:** Express 5 with routes at `/api/projects/*` and `/api/generate/*`

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Database Schema

- `projects` — book projects with idea, step progress, generated content fields

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
