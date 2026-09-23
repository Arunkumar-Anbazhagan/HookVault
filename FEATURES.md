# HookVault — Complete Features & Capabilities Guide

HookVault is an enterprise-ready, developer-first webhook testing, inspection, and debugging platform. It allows engineers to capture HTTP webhooks with sub-millisecond acknowledgment, inspect encrypted payloads in real time via WebSockets, mock responses back to webhook senders, replay modified requests to internal microservices, verify cryptographic HMAC signatures, and publish endpoints securely to the internet without opening firewall ports.

---

## Table of Contents
1. [Core Architecture](#core-architecture)
2. [Newly Developed Features](#newly-developed-features)
   - [1. Public Access via Cloudflare Tunnel](#1-public-access-via-cloudflare-tunnel)
   - [2. Synchronous Response Mocking](#2-synchronous-response-mocking)
   - [3. Request Replay with In-Flight Modifications](#3-request-replay-with-in-flight-modifications)
   - [4. Configurable HMAC Signature Verification (Chargebee & Mollie)](#4-configurable-hmac-signature-verification-chargebee--mollie)
   - [5. TTL-based Auto-Expiry & Background Cleanup](#5-ttl-based-auto-expiry--background-cleanup)
3. [Existing Platform Features](#existing-platform-features)
4. [Step-by-Step Guide to Run HookVault](#step-by-step-guide-to-run-hookvault)
5. [API Reference for New Features](#api-reference-for-new-features)
6. [Security & Production Hardening](#security--production-hardening)

---

## Core Architecture

```mermaid
flowchart TD
    Sender["Webhook Sender\n(Stripe, Chargebee, Mollie, GitHub)"] 
    Tunnel["Cloudflare Edge + cloudflared\n(Zero Inbound Ports)"]
    Server["Fastify Catch Server (:8080)"]
    Queue["In-Memory Async Queue\n(10 Concurrent Workers)"]
    DB[("PostgreSQL 16\n(JSONB, tsvector, TTL index)")]
    Cleaner["TTL Background Worker\n(Scheduled Purge)"]
    WS["WebSocket Gateway\n(:8080/ws)"]
    UI["Next.js 14 Dashboard (:3000)"]
    TargetAPI["Local / Remote App\n(e.g. localhost:5000)"]

    Sender -->|"HTTPS POST /c/:token"| Tunnel
    Tunnel --> Server
    Server -->|"1. Immediate Mock Response (200, 201, 404, etc.)"| Sender
    Server -->|"2. setImmediate"| Queue
    Queue -->|"3. Compute HMAC & Hash"| Queue
    Queue -->|"4. INSERT request"| DB
    Queue -->|"5. Broadcast Event"| WS
    WS -->|"6. Real-time Push"| UI
    Cleaner -->|"Purge expired requests"| DB
    UI -->|"Replay with overrides"| Server
    Server -->|"Replay POST/PUT"| TargetAPI
```

---

## Newly Developed Features

### 1. Public Access via Cloudflare Tunnel
Publish your HookVault instance to a permanent, public internet address (e.g. `https://hooks.yourdomain.com`) without opening any inbound ports on your router, firewall, or cloud security groups.

- **Zero Host Port Exposure**: All inbound internet traffic is handled over outbound QUIC/HTTP2 tunnels established by the lightweight `cloudflared` daemon container to Cloudflare's Anycast edge network.
- **Docker Compose Integration**: The `cloudflared` service is fully integrated into [docker-compose.yml](file:///d:/Workspace/webhook/docker-compose.yml) under the `tunnel` profile.
- **Trusted Reverse Proxy Support**: Fastify is configured with `trustProxy: true` to accurately read `CF-Connecting-IP`, `X-Forwarded-For`, and `X-Forwarded-Proto` for all captured webhooks.
- **Micro-segmentation**: PostgreSQL and internal server ports remain strictly bounded to the isolated Docker network.
- **Comprehensive Documentation**: Complete step-by-step zero-trust setup instructions are documented in [docs/cloudflare-tunnel-setup.md](file:///d:/Workspace/webhook/docs/cloudflare-tunnel-setup.md).

---

### 2. Synchronous Response Mocking
Allows bin owners to customize exactly how HookVault responds to webhook senders. This is essential for testing webhook provider retry loops, error handling, failure alerting, and custom handshake protocols.

- **Custom HTTP Status Code**: Configure any HTTP status (e.g., `200 OK`, `201 Created`, `204 No Content`, `400 Bad Request`, `404 Not Found`, `429 Too Many Requests`, `500 Internal Server Error`).
- **Custom Response Headers**: Set headers such as `Content-Type: application/json`, `X-Custom-ACK: true`, or provider-specific challenge verification tokens.
- **Custom Response Body**: Provide custom JSON (`{"received": true}`), plain text, or XML responses.
- **Sub-Millisecond Synchronous Response**: The mock response is returned to the webhook sender immediately upon connection, while the full request payload, headers, and metadata are queued and persisted asynchronously in the background.

---

### 3. Request Replay with In-Flight Modifications
Effortlessly test local webhooks, debug downstream services, or simulate edge-case bugs by replaying any previously captured request.

- **Target Destination Editing**: Replay to any local or remote URL (e.g., `http://host.docker.internal:4000/api/webhooks`, `http://localhost:5000/webhook`, or a staging server).
- **HTTP Method Override**: Switch the request method on the fly (`POST`, `GET`, `PUT`, `PATCH`, `DELETE`).
- **Header Modification**: Add new headers (e.g., test auth tokens), modify existing headers, or delete problematic headers before sending.
- **Body & Payload Editor**: Edit JSON or text payloads directly in the browser before re-dispatching.
- **Execution History & Response Inspection**: Records the replay execution time, round-trip latency, returned status code, and target server response body in the UI.

---

### 4. Configurable HMAC Signature Verification (Chargebee & Mollie)
Validate incoming webhook authenticity and protect against spoofed payloads.

- **One-Click Presets**:
  - **Chargebee**: Validates against the `X-Chargebee-Webhook-Signature` header using HMAC-SHA256.
  - **Mollie**: Validates against the `X-Mollie-Signature` header using HMAC-SHA256.
  - **GitHub**: Validates against `X-Hub-Signature-256` (`sha256=...`).
  - **Stripe**: Validates against `Stripe-Signature` (`t=...,v1=...`).
- **Custom HMAC Engine**:
  - Custom header selection (e.g., `X-Signature`, `X-Webhook-Token`).
  - Cryptographic algorithms: `SHA-256`, `SHA-512`, `SHA-1`.
  - Encoding support: `Hexadecimal` or `Base64`.
  - Optional header prefix stripping (e.g., `sha256=`).
- **Timing-Safe Evaluation**: Employs `crypto.timingSafeEqual` to prevent side-channel timing attacks.
- **Visual Status Badges**:
  - <span style="color:#22c55e;font-weight:bold;">✓ PASS</span>: Signature matched secret.
  - <span style="color:#ef4444;font-weight:bold;">✗ FAIL</span>: Signature mismatched or payload tampered.
  - <span style="color:#94a3b8;font-weight:bold;">NO SIG</span>: Signature header was absent in request.
- **Re-Verification API**: Re-evaluates all historical captures when you rotate or update your webhook secret without requiring webhooks to be resent.

---

### 5. TTL-based Auto-Expiry & Background Cleanup
Keep your database clean and comply with privacy/data retention policies by automatically expiring ephemeral webhook requests.

- **Configurable Retention**: Choose retention per endpoint:
  - `1 Hour` (Ephemerality for rapid debugging)
  - `24 Hours` (Default recommended)
  - `7 Days`
  - `30 Days`
  - `Never` (Permanent retention)
- **Background Purge Worker**: A scheduled background worker cleans up expired requests using an indexed `expires_at` column.
- **Live Countdown Display**: The dashboard displays live expiration timers and visual indicators for requests nearing expiry.

---

## Existing Platform Features

- **High-Throughput Capture Engine**: Built on Fastify with in-process worker queues capable of handling thousands of requests per second.
- **Sub-50ms ACK**: Immediate acknowledgment ensures webhook senders never time out or mark your endpoint as degraded.
- **Real-Time WebSocket Stream**: Live request feed powered by persistent WebSocket connections without manual page refreshes.
- **Multi-Tab Payload Inspector**:
  - **Formatted JSON View**: Expandable/collapsible syntax-highlighted tree.
  - **Raw View**: Exact unformatted payload.
  - **Hex View**: Byte-level inspector for binary and non-printable characters.
  - **Headers & Query Parameters**: Clean searchable tabular display.
- **Full-Text Search (FTS)**: Built on PostgreSQL `tsvector` and GIN indexing to search across millions of request bodies and headers.
- **Exporting Tools**: Download captured webhooks in JSON, CSV, or HAR 1.2 format for import into Postman, Insomnia, or browser dev tools.
- **Scenario Replay & Load Simulation**: Trigger simulated retry storms and test idempotency keys against your backend applications.
- **Test Webhook Generator**: Generates realistic mock webhooks for Stripe, GitHub, Shopify, and Slack with a single click.

---

## Step-by-Step Guide to Run HookVault

### Prerequisites
- [Docker](https://docs.docker.com/get-docker/) & Docker Compose installed and running.
- (Optional for public tunnel) A free Cloudflare account with a domain.

---

### Step 1: Clone and Enter the Repository
```bash
git clone <your-repo-url>
cd webhook
```

---

### Step 2: Configure Environment Variables
Copy the example environment file:
```bash
cp .env.example .env
```

Default contents of `.env`:
```ini
PORT=8080
PUBLIC_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_WS_URL=ws://localhost:8080
JWT_SECRET=dev-secret-change-in-production
# Optional Cloudflare Tunnel Token for public access:
CLOUDFLARE_TUNNEL_TOKEN=
```

---

### Step 3: Start HookVault

#### Option A: Local Development (Default)
Run all services with local port bindings:
```bash
docker compose up -d
```

Check container status:
```bash
docker compose ps
```
You should see:
- `webhook-dashboard-1`: Up on port `3000`
- `webhook-server-1`: Up on port `8080`
- `webhook-postgres-1`: Up (healthy) on port `5432`

---

#### Option B: Public Internet Access via Cloudflare Tunnel
1. Follow [docs/cloudflare-tunnel-setup.md](file:///d:/Workspace/webhook/docs/cloudflare-tunnel-setup.md) to create a tunnel in the Cloudflare Zero Trust Dashboard and obtain your Tunnel Token.
2. In your `.env` file, set:
   ```ini
   CLOUDFLARE_TUNNEL_TOKEN=eyJhIjoi...your_token_here...
   ```
3. Start Docker Compose with the `tunnel` profile:
   ```bash
   docker compose --profile tunnel up -d
   ```
Now HookVault will be publicly reachable at your configured domain (e.g. `https://hooks.yourdomain.com`) with zero open ports on your host machine.

---

### Step 4: Access HookVault

Once running, access the services:

| Service | Access URL | Description |
|---|---|---|
| **Web Dashboard** | [http://localhost:3000](http://localhost:3000) | Interactive UI to create bins, view live requests, edit replay payloads, and configure settings. |
| **API & Healthcheck** | [http://localhost:8080/health](http://localhost:8080/health) | Verifies server and database connection health. |
| **Webhook Receiver** | `http://localhost:8080/c/<your-bin-token>` | Endpoint URL where webhook providers send requests. |
| **WebSocket Feed** | `ws://localhost:8080/ws` | Real-time event subscription channel. |

---

### Step 5: Verify Your First Webhook

1. Open [http://localhost:3000](http://localhost:3000) in your web browser.
2. Click **Create Bin** or select the default bin. Copy the provided Webhook URL (e.g., `http://localhost:8080/c/abc123xyz`).
3. Send a test webhook using `curl`:

```bash
curl -X POST http://localhost:8080/c/abc123xyz \
  -H "Content-Type: application/json" \
  -H "X-Custom-Header: TestEvent" \
  -d '{"event": "payment.succeeded", "amount": 4900, "currency": "usd"}'
```

4. The request will immediately appear in real time on your dashboard!

---

### Step 6: Testing New Features

#### A. Configure Response Mocking & HMAC Verification
1. On your endpoint page, click the **Settings & Rules** button.
2. Under **Response Mocking**:
   - Status: Change from `200` to `201` or `404`.
   - Headers: Add `{"X-Webhook-Ack": "true"}`.
   - Body: Enter `{"status": "captured_successfully"}`.
3. Under **HMAC Signature Verification**:
   - Choose a preset (e.g. **Chargebee** or **Mollie**) or enter your custom secret and header name.
4. Under **Data Retention (TTL)**:
   - Select `24 hours` or `1 hour`.
5. Click **Save Settings**.
6. Send another webhook to verify that the sender receives your custom status and body, and the dashboard tags the signature with <span style="color:#22c55e;">✓ PASS</span> or <span style="color:#ef4444;">✗ FAIL</span>.

#### B. Replay a Captured Webhook
1. In the dashboard, click on any captured webhook in the left-hand list.
2. Click the **Replay** button at the top right of the request detail.
3. Edit the **Target URL**, modify the **Method**, adjust headers, or edit the JSON payload.
4. Click **Send Replay** and observe the live response status and latency.

---

### Step 7: Stopping and Managing HookVault

- **Stop services**:
  ```bash
  docker compose down
  ```
- **Stop services and remove stored database volume**:
  ```bash
  docker compose down -v
  ```
- **View live server logs**:
  ```bash
  docker compose logs -f server
  ```
- **Rebuild containers after code modifications**:
  ```bash
  docker compose up -d --build
  ```

---

## API Reference for New Features

### Endpoint Configuration Schema
`PATCH /api/endpoints/:id`

```json
{
  "responseStatus": 201,
  "responseHeaders": {
    "Content-Type": "application/json",
    "X-Acknowledged-By": "HookVault"
  },
  "responseBody": "{\"status\":\"ok\"}",
  "hmacSecret": "whsec_your_secret_key",
  "hmacHeader": "X-Chargebee-Webhook-Signature",
  "hmacAlgorithm": "sha256",
  "hmacEncoding": "hex",
  "hmacPrefix": "",
  "requestsTtlSeconds": 86400
}
```

### Re-Verify Signatures for a Bin
`POST /api/endpoints/:id/reverify`

Re-evaluates the signature verification status for all existing captured requests in the bin against the currently configured secret and header rules.

Response:
```json
{
  "reverified": 14
}
```

### Replay Request with Overrides
`POST /api/requests/:id/replay`

```json
{
  "targetUrl": "http://localhost:5000/webhook",
  "method": "POST",
  "headers": {
    "Content-Type": "application/json",
    "Authorization": "Bearer test-token"
  },
  "body": "{\"modified\": true}"
}
```

Response:
```json
{
  "id": "rep_...",
  "targetUrl": "http://localhost:5000/webhook",
  "responseStatus": 200,
  "latencyMs": 42,
  "createdAt": "2026-09-23T07:15:00.000Z"
}
```

---

## Security & Production Hardening

1. **Unguessable Tokens**: Endpoints use 128-bit random tokens encoded to 22 Base62 characters. Brute-force discovery across the URL namespace is practically impossible.
2. **Timing Attack Protection**: Cryptographic HMAC comparison uses `crypto.timingSafeEqual` with matched buffer lengths to prevent timing attacks.
3. **Internal Micro-segmentation**: PostgreSQL is bound exclusively to `127.0.0.1` locally, and internal database credentials are not exposed to the public internet.
4. **Trusted Proxy Headers**: When deployed behind Cloudflare Tunnel or an external load balancer, HookVault respects `CF-Connecting-IP` and prevents IP spoofing.
5. **Payload Size Caps**: Protects the server and database by enforcing a default 5 MB limit on incoming payloads (`MAX_BODY_SIZE`).
