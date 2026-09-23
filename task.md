# HookVault — Implementation Tasks

## Phase 1: Infrastructure & Server Core ✅
- [x] docker-compose.yml
- [x] .env.example
- [x] packages/server/Dockerfile
- [x] packages/server/package.json + tsconfig.json
- [x] packages/server/src/config.ts
- [x] packages/server/src/db/migrations/001_init.sql
- [x] packages/server/src/db/pool.ts
- [x] packages/server/src/db/migrate.ts
- [x] packages/server/src/lib/id.ts
- [x] packages/server/src/lib/hash.ts
- [x] packages/server/src/lib/bodyParser.ts
- [x] packages/server/src/lib/jwt.ts
- [x] packages/server/src/index.ts (bootstrap)

## Phase 2: Server Services ✅
- [x] packages/server/src/services/signature.ts
- [x] packages/server/src/services/capture.ts
- [x] packages/server/src/services/replay.ts
- [x] packages/server/src/services/search.ts
- [x] packages/server/src/services/export.ts
- [x] packages/server/src/services/alerts.ts
- [x] packages/server/src/ws/realtime.ts

## Phase 3: Server Routes ✅
- [x] packages/server/src/routes/catch.ts
- [x] packages/server/src/routes/endpoints.ts
- [x] packages/server/src/routes/requests.ts
- [x] packages/server/src/routes/replay.ts
- [x] packages/server/src/routes/stats.ts
- [x] packages/server/src/routes/auth.ts

## Phase 4: Dashboard ✅
- [x] packages/dashboard/Dockerfile
- [x] packages/dashboard/package.json + configs
- [x] packages/dashboard/src/app/layout.tsx
- [x] packages/dashboard/src/app/page.tsx
- [x] packages/dashboard/src/app/endpoints/[id]/page.tsx
- [x] packages/dashboard/src/app/endpoints/new/page.tsx
- [x] packages/dashboard/src/app/login/page.tsx
- [x] packages/dashboard/src/components/* (all 10 components)
- [x] packages/dashboard/src/hooks/* (3 hooks)
- [x] packages/dashboard/src/lib/api.ts

## Phase 5: Tests & Documentation ✅
- [x] packages/server/src/__tests__/signature.test.ts (15 tests pass)
- [x] packages/server/src/__tests__/dedupe.test.ts (12 tests pass)
- [x] packages/server/src/__tests__/catch.test.ts (7 tests pass)
- [x] packages/server/src/__tests__/id.test.ts (7 tests pass)
- [x] k6/load-test.js
- [x] README.md (with SECURITY AUDIT section)

## Integration Verification ✅
- [x] TypeScript compiles clean (0 errors) — `npx tsc --noEmit`
- [x] All 41 unit tests pass — `npx vitest run`
- [x] Next.js dashboard builds clean (6/6 pages) — `npx next build`
- [x] Cross-module integration fixes (import extensions, field name alignment, SQL column mapping)
