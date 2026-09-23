# HookVault
**Webhook Testing & Debugging Platform — Capture, Inspect, Replay, Debug**

[![Docker](https://img.shields.io/badge/docker-%230db7ed.svg?style=for-the-badge&logo=docker&logoColor=white)](#)
[![TypeScript](https://img.shields.io/badge/typescript-%23007ACC.svg?style=for-the-badge&logo=typescript&logoColor=white)](#)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](#)

## Quick Start
```bash
git clone <repo>
cd hookvault
docker compose up
```

- Dashboard: http://localhost:3000
- Catch Server: http://localhost:8080
- First webhook: `curl -X POST http://localhost:8080/c/<your-token> -H 'Content-Type: application/json' -d '{"hello":"world"}'`

## Features
- **Public Access via Cloudflare Tunnel**: Zero open host ports, secure outbound QUIC/HTTP2 tunnel ([Guide](docs/cloudflare-tunnel-setup.md))
- **Synchronous Response Mocking**: Custom status code, headers, and body returned immediately to senders
- **Request Replay with Modifications**: In-flight edits to HTTP method, target URL, headers, and body
- **Configurable HMAC Signature Verification**: Built-in presets for Chargebee, Mollie, GitHub, Stripe, plus custom HMAC algorithms and timing-safe checks
- **TTL-Based Auto-Expiry**: Ephemeral webhook retention (1h, 24h, 7d, 30d, Never) with automated background purge worker
- **Real-Time WebSocket Feed**: Live streaming captures directly into the dashboard
- **Full HTTP Capture**: Complete headers, raw/parsed bodies, query parameters, client IP, and TLS metadata
- **Full-Text Search (FTS)**: PostgreSQL tsvector search over headers and bodies
- **Exporting Tools**: JSON, CSV, and HAR 1.2 export
- **Test Webhook Generator & Scenario Replay**: Simulate retry storms and idempotency tests

👉 **For complete details, architecture, and guides, see [FEATURES.md](FEATURES.md).**

## Architecture
```mermaid
flowchart LR
    Client[Webhook Sender] --> CatchServer[Catch Server (Fastify)]
    CatchServer --> AsyncQueue[Async Queue]
    AsyncQueue --> Postgres[(PostgreSQL)]
    CatchServer --> WebSocket --> Dashboard[Dashboard (React)]
```

## API Reference
- **Endpoints CRUD**: `GET /api/endpoints`, `POST /api/endpoints`, `DELETE /api/endpoints/:id`
- **Request listing and filtering**: `GET /api/endpoints/:id/requests`
- **Signature verification**: Automated verification via Headers.
- **Replay**: `POST /api/requests/:id/replay`
- **Stats**: `GET /api/stats`
- **Export**: `GET /api/endpoints/:id/export`
- **Auth**: Protected via JWT tokens.

*Example:* `curl -X GET http://localhost:8080/api/endpoints -H "Authorization: Bearer <token>"`

## Configuration
| Variable | Default | Description |
|---|---|---|
| `PORT` | `8080` | Port for the catch server |
| `DATABASE_URL` | - | PostgreSQL connection string |
| `RATE_LIMIT_MAX` | `100` | Max requests per second |
| `MAX_BODY_SIZE` | `5242880` | Max payload size (5MB) |

## Development
- Local setup without Docker
- Running tests: `cd packages/server && npm test`
- Load testing: `k6 run k6/load-test.js`

## Data Model
- `endpoints`: Stores webhook URLs.
- `requests`: Stores incoming HTTP captures.
- `users`: User metadata.

## SECURITY AUDIT
1. **Token Entropy**: 128-bit random (crypto.randomBytes(16)), base62-encoded to 22 chars. Brute-force infeasible (2^128 combinations). Compare: UUID v4 is 122 bits.

2. **Rate Limiting**: Per-endpoint rate limit (100 req/s default) via @fastify/rate-limit. Prevents abuse of public catch URLs. Configurable via RATE_LIMIT_MAX env var. Per-IP global rate limiting also applied.

3. **Payload Size Caps**: 5 MB maximum body size. Server returns 413 Payload Too Large for oversized requests. Configurable via MAX_BODY_SIZE. Prevents storage exhaustion attacks.

4. **XSS Safety in Body Rendering**: 
   - All webhook bodies rendered in dashboard use text content (not innerHTML)
   - React's default escaping prevents XSS in all rendered content  
   - Raw view uses <pre> with textContent, not dangerouslySetInnerHTML
   - Hex view renders only hex characters and ASCII printable chars
   - Content-Security-Policy headers set on dashboard
   - JSON pretty-printer renders tokens as text nodes, not HTML

5. **SQL Injection Prevention**: All database queries use parameterized queries ($1, $2...). No string interpolation in SQL. pg library handles escaping.

6. **Secret Management**: Endpoint secrets stored as-is in DB (v1). Recommendation for v2: bcrypt hash the secret, compare on catch. JWT secrets should be strong random values in production.

7. **CORS Policy**: Catch server (/c/*) allows all origins (necessary for webhook senders). API endpoints restrict to DASHBOARD_URL origin.

8. **Request Deduplication**: SHA-256 hash prevents duplicate storage. Sender event IDs (X-GitHub-Delivery etc.) used when available for idempotent handling.

9. **Soft Delete**: Endpoints are soft-deleted with 30-day grace period. No permanent data loss on accidental deletion.

10. **No TTL/Expiry**: URLs never expire. No cron jobs that delete endpoints. No request count limits.

## License
MIT
