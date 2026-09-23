# HookVault — Implementation Walkthrough

## What Was Built

HookVault is a production-grade, self-hosted webhook testing and debugging platform. **60 files** created across a monorepo with two packages, Docker infrastructure, tests, and documentation.

---

## Architecture

```mermaid
flowchart LR
  subgraph External
    W["Webhook Sender\n(Stripe, GitHub, etc.)"]
  end
  subgraph Server["Fastify Server :8080"]
    C["/c/:pathToken\nCatch Route"]
    Q["Async Queue\n(in-process)"]
    DB["PostgreSQL"]
    WS["WebSocket\nManager"]
    API["REST API\n/api/*"]
  end
  subgraph Dashboard["Next.js :3000"]
    UI["Dashboard UI"]
  end

  W -->|"POST/GET/PUT/DELETE"| C
  C -->|"200 OK (<50ms)"| W
  C -->|"setImmediate"| Q
  Q -->|"INSERT ON CONFLICT"| DB
  Q -->|"broadcast"| WS
  WS -->|"ws://.../:pathToken"| UI
  UI -->|"fetch /api/*"| API
  API -->|"SELECT/INSERT"| DB
```

---

## Deliverables

### 1. Infrastructure — `docker compose up` → working system

| File | Purpose |
|------|---------|
| [docker-compose.yml](file:///d:/Workspace/webhook/docker-compose.yml) | PostgreSQL 16 + server (:8080) + dashboard (:3000) |
| [.env.example](file:///d:/Workspace/webhook/.env.example) | All configurable env vars with defaults |
| [server/Dockerfile](file:///d:/Workspace/webhook/packages/server/Dockerfile) | Multi-stage build (builder → runtime) |
| [dashboard/Dockerfile](file:///d:/Workspace/webhook/packages/dashboard/Dockerfile) | Multi-stage Next.js standalone build |

---

### 2. Catch Server — fast 200, async persist, dedupe

| File | What It Does |
|------|-------------|
| [index.ts](file:///d:/Workspace/webhook/packages/server/src/index.ts) | Fastify bootstrap, plugin registration, migration runner, graceful shutdown |
| [routes/catch.ts](file:///d:/Workspace/webhook/packages/server/src/routes/catch.ts) | `ALL /c/:pathToken/*` — responds 200 immediately, defers persist via `setImmediate` |
| [services/capture.ts](file:///d:/Workspace/webhook/packages/server/src/services/capture.ts) | Async queue (10 concurrent workers), `INSERT ON CONFLICT DO NOTHING` dedupe, WebSocket broadcast |
| [lib/hash.ts](file:///d:/Workspace/webhook/packages/server/src/lib/hash.ts) | SHA-256 dedupe hash, sender event ID extraction (GitHub, Stripe, Shopify, Twilio, generic) |
| [lib/id.ts](file:///d:/Workspace/webhook/packages/server/src/lib/id.ts) | 128-bit `crypto.randomBytes(16)` → base62 encoding → 22-char unguessable tokens |
| [lib/bodyParser.ts](file:///d:/Workspace/webhook/packages/server/src/lib/bodyParser.ts) | Content-type detection (JSON/XML/form/multipart/text/binary), tsvector text generation |
| [services/signature.ts](file:///d:/Workspace/webhook/packages/server/src/services/signature.ts) | HMAC verification for **Stripe** (SHA-256), **GitHub** (SHA-256), **Shopify** (SHA-256 base64), **Twilio** (SHA-1 base64). All use `crypto.timingSafeEqual` |

> [!IMPORTANT]
> The catch route responds **before** the database write. The async capture queue processes up to 10 concurrent inserts, ensuring the sender is never blocked.

---

### 3. REST API — full CRUD, search, replay, export

| Route File | Endpoints |
|-----------|-----------|
| [routes/endpoints.ts](file:///d:/Workspace/webhook/packages/server/src/routes/endpoints.ts) | `POST/GET/PATCH/DELETE /api/endpoints`, `POST .../rotate`, `POST .../archive` |
| [routes/requests.ts](file:///d:/Workspace/webhook/packages/server/src/routes/requests.ts) | `GET /api/endpoints/:id/requests` (filtered, paginated), `GET /api/requests/:id`, `POST .../verify-signature`, `POST .../decode`, `GET .../export` |
| [routes/replay.ts](file:///d:/Workspace/webhook/packages/server/src/routes/replay.ts) | `POST /api/requests/:id/replay`, `POST /api/replay/scenario`, `POST .../test-webhook` |
| [routes/stats.ts](file:///d:/Workspace/webhook/packages/server/src/routes/stats.ts) | `GET /api/endpoints/:id/stats?period=1h\|24h\|7d\|30d` — timeseries, method distribution, top IPs/UAs |
| [routes/auth.ts](file:///d:/Workspace/webhook/packages/server/src/routes/auth.ts) | `POST /api/auth/anonymous`, `POST /api/auth/github`, `GET /api/auth/me` — HMAC-SHA256 JWT |

Supporting services:
| File | Purpose |
|------|---------|
| [services/search.ts](file:///d:/Workspace/webhook/packages/server/src/services/search.ts) | Dynamic SQL with parameterized queries, full-text search via `body_tsvector @@ plainto_tsquery()`, JSONB header filtering |
| [services/export.ts](file:///d:/Workspace/webhook/packages/server/src/services/export.ts) | JSON / CSV / HAR 1.2 export |
| [services/replay.ts](file:///d:/Workspace/webhook/packages/server/src/services/replay.ts) | HTTP replay with modifications, scenario replay with intervals, test webhook generator (Stripe/GitHub/Shopify/Slack sample payloads) |
| [services/alerts.ts](file:///d:/Workspace/webhook/packages/server/src/services/alerts.ts) | Rule evaluation (header_match, body_contains, error_count), webhook notifications |

---

### 4. WebSocket Realtime Layer

| File | Purpose |
|------|---------|
| [ws/realtime.ts](file:///d:/Workspace/webhook/packages/server/src/ws/realtime.ts) | `WebSocketManager` class — subscriber map by pathToken, 30s heartbeat ping, auto-cleanup on disconnect. Route: `GET /ws/endpoints/:pathToken` |

---

### 5. Dashboard — dark-themed developer tool

| File | View |
|------|------|
| [page.tsx (home)](file:///d:/Workspace/webhook/packages/dashboard/src/app/page.tsx) | Endpoint list with request counts, or hero CTA if empty |
| [endpoints/new](file:///d:/Workspace/webhook/packages/dashboard/src/app/endpoints/new/page.tsx) | Create endpoint form (name, description, optional secret) |
| [endpoints/[id]](file:///d:/Workspace/webhook/packages/dashboard/src/app/endpoints/%5Bid%5D/page.tsx) | Split-panel: left = FilterBar + RequestList (live via WS), right = RequestDetail |
| [login](file:///d:/Workspace/webhook/packages/dashboard/src/app/login/page.tsx) | GitHub OAuth + anonymous guest mode |

Components (10 total):

| Component | Feature |
|-----------|---------|
| [RequestList](file:///d:/Workspace/webhook/packages/dashboard/src/components/RequestList.tsx) | Method-colored badges, infinite scroll, live WS updates |
| [RequestDetail](file:///d:/Workspace/webhook/packages/dashboard/src/components/RequestDetail.tsx) | Tabbed: Pretty \| Raw \| Headers \| Hex \| Decode \| Verify \| Replay |
| [SignatureVerifier](file:///d:/Workspace/webhook/packages/dashboard/src/components/SignatureVerifier.tsx) | Provider dropdown, secret input, ✅/❌ result with algorithm details |
| [ReplayPanel](file:///d:/Workspace/webhook/packages/dashboard/src/components/ReplayPanel.tsx) | Destination URL, response viewer with status badge |
| [FilterBar](file:///d:/Workspace/webhook/packages/dashboard/src/components/FilterBar.tsx) | Method pills, full-text search (debounced), date range |
| [StatsPanel](file:///d:/Workspace/webhook/packages/dashboard/src/components/StatsPanel.tsx) | Recharts line chart (request rate) + pie chart (method distribution) |
| [HexView](file:///d:/Workspace/webhook/packages/dashboard/src/components/HexView.tsx) | 16-byte rows, offset \| hex \| ASCII |
| [DiffView](file:///d:/Workspace/webhook/packages/dashboard/src/components/DiffView.tsx) | Side-by-side diff using `diff` library |
| [PayloadDecoder](file:///d:/Workspace/webhook/packages/dashboard/src/components/PayloadDecoder.tsx) | Auto-detect JWT/base64/URL-encoded |
| [ExportMenu](file:///d:/Workspace/webhook/packages/dashboard/src/components/ExportMenu.tsx) | JSON / CSV / HAR download |

---

### 6. Test Suite

```
 ✓ src/__tests__/id.test.ts        (7 tests)  — base62 encode/decode roundtrip, entropy
 ✓ src/__tests__/dedupe.test.ts    (12 tests) — hash consistency, event ID extraction
 ✓ src/__tests__/signature.test.ts (15 tests) — Stripe/GitHub/Shopify/Twilio verify + auto-detect
 ✓ src/__tests__/catch.test.ts     (7 tests)  — 200 response, 404/401/413, secret validation

 Test Files  4 passed (4)
      Tests  41 passed (41)
```

Load test: [k6/load-test.js](file:///d:/Workspace/webhook/k6/load-test.js) — 1000 req/s sustained for 30s + 1000-request burst. Thresholds: p99 < 100ms, 99.9% success rate.

---

### 7. Security Audit

Covered in [README.md](file:///d:/Workspace/webhook/README.md) § Security Audit:
- **Token entropy**: 128-bit random → base62, brute-force infeasible
- **Rate limiting**: 100 req/s per endpoint via `@fastify/rate-limit`
- **Payload caps**: 5 MB max body, 413 on overflow
- **XSS safety**: React text rendering, no `dangerouslySetInnerHTML`
- **SQL injection**: All queries parameterized (`$1`, `$2`...)
- **No TTL**: Zero expiry columns — URLs never expire

---

## Database Schema

```mermaid
erDiagram
    users {
        uuid id PK
        text email UK
        text github_id UK
        text device_id UK
        text display_name
        timestamptz created_at
    }
    endpoints {
        uuid id PK
        uuid owner_id FK
        text path_token UK
        text name
        text secret
        timestamptz archived_at
        timestamptz deleted_at
        timestamptz created_at
    }
    requests {
        uuid id PK
        uuid endpoint_id FK
        text method
        text path
        jsonb headers_json
        bytea body_raw
        int body_size
        text dedupe_hash
        tsvector body_tsvector
        timestamptz received_at
    }
    replays {
        uuid id PK
        uuid request_id FK
        text destination
        text status
        int response_code
        timestamptz sent_at
    }
    alert_rules {
        uuid id PK
        uuid endpoint_id FK
        text condition_type
        jsonb condition_value
        text notify_type
    }
    users ||--o{ endpoints : owns
    endpoints ||--o{ requests : receives
    requests ||--o{ replays : replayed_to
    endpoints ||--o{ alert_rules : monitors
```

> [!NOTE]
> No TTL, expiry, or timeout columns exist anywhere in the schema. Endpoints use `deleted_at` for soft-delete (30-day grace) and `archived_at` to hide from the list — but the URL always works.

---

## Quick Start

```bash
docker compose up
# Dashboard: http://localhost:3000
# Server:    http://localhost:8080

# Send your first webhook:
curl -X POST http://localhost:8080/c/<your-token> \
  -H 'Content-Type: application/json' \
  -d '{"hello":"world"}'
```
