# Cloudflare Tunnel Setup & Public Access Guide for HookVault

This guide walks you through deploying HookVault publicly at a stable subdomain (e.g. `hooks.mydomain.com`) using Cloudflare Tunnel (`cloudflared`) and Docker Compose, **without exposing any host ports directly to the internet**.

---

## 1. Architecture Overview

```
                      Internet
                         │
           ┌─────────────▼─────────────┐
           │ Cloudflare Edge (Anycast) │
           │   - SSL/TLS Termination   │
           │   - DDoS & Bot Protection │
           └─────────────┬─────────────┘
                         │ Secure outbound QUIC/HTTP2 tunnel
                         │ (No inbound firewall ports needed)
           ┌─────────────▼─────────────┐
           │   cloudflared container   │
           │ (Internal Docker Network) │
           └──────┬─────────────┬──────┘
                  │             │
      /c/*, /api/*, /ws         │ (dashboard UI)
                  ▼             ▼
       ┌──────────────────┐  ┌──────────────────┐
       │ server:8080      │  │ dashboard:3000   │
       │ (Fastify API)    │  │ (Next.js/React)  │
       └────────┬─────────┘  └──────────────────┘
                │
                ▼
       ┌──────────────────┐
       │ postgres:5432    │
       │ (PostgreSQL 16)  │
       └──────────────────┘
```

- **Zero Inbound Ports**: All traffic travels over an encrypted outbound connection established from `cloudflared` to Cloudflare edge nodes. No router port forwarding or public cloud security group ingress rules are required.
- **Micro-segmentation**: PostgreSQL, Fastify Catch/API server, and Next.js Dashboard communicate purely across internal Docker bridge networks.

---

## 2. Docker Compose Service Definition

In `docker-compose.yml`, all host port mappings (`5432:5432`, `8080:8080`, `3000:3000`) are disabled, and the `cloudflared` service is defined as follows:

```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: hookvault
      POSTGRES_USER: hookvault
      POSTGRES_PASSWORD: hookvault_dev
    volumes: ['pgdata:/var/lib/postgresql/data']
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U hookvault']
      interval: 5s
      timeout: 5s
      retries: 5
    restart: unless-stopped

  server:
    build: ./packages/server
    depends_on:
      postgres: { condition: service_healthy }
    environment:
      DATABASE_URL: postgresql://hookvault:hookvault_dev@postgres:5432/hookvault
      PORT: 8080
      JWT_SECRET: ${JWT_SECRET:-dev-secret-change-in-production}
      DASHBOARD_URL: ${PUBLIC_URL:-http://localhost:3000}
    restart: unless-stopped

  dashboard:
    build: ./packages/dashboard
    depends_on: ['server']
    environment:
      NEXT_PUBLIC_API_URL: ${NEXT_PUBLIC_API_URL:-http://localhost:8080}
      NEXT_PUBLIC_WS_URL: ${NEXT_PUBLIC_WS_URL:-ws://localhost:8080}
    restart: unless-stopped

  cloudflared:
    image: cloudflare/cloudflared:latest
    restart: unless-stopped
    command: tunnel --no-autoupdate run
    environment:
      - TUNNEL_TOKEN=${CLOUDFLARE_TUNNEL_TOKEN}
    depends_on:
      - server
      - dashboard
```

---

## 3. Cloudflare-Side Setup

You can configure your tunnel using either the **Cloudflare Zero Trust Dashboard** (Method A, recommended) or the **CLI with credentials file** (Method B).

### Method A: Cloudflare Zero Trust Dashboard (Recommended — Token-based)

1. **Log in**: Open the [Cloudflare Zero Trust Dashboard](https://one.dash.cloudflare.com/).
2. **Create Tunnel**:
   - Navigate to **Networks** -> **Tunnels** -> click **Add a tunnel**.
   - Select **Cloudflare** as the connector type and name your tunnel (e.g. `hookvault-prod`).
   - Click **Save tunnel**.
3. **Copy Token**:
   - Under **Install and run a connector**, select **Docker**.
   - Copy the command. Look for the long base64 string after `--token`:
     ```
     docker run cloudflare/cloudflared:latest tunnel --no-autoupdate run --token eyJhIjoi...
     ```
   - Copy just the token value (`eyJhIjoi...`).
4. **Configure Public Hostname & Routing**:
   - Click the **Public Hostname** tab in your tunnel.
   - Add your public hostname:
     - **Subdomain**: `hooks`
     - **Domain**: `mydomain.com`
     - **Path**: Leave blank for root, or add path-specific routing:
       - Default catch-all Service: `Type: HTTP`, `URL: dashboard:3000`
       - Route for Webhooks & API: Add rule for `Path: c/*` -> `Type: HTTP`, `URL: server:8080`
       - Route for API: Add rule for `Path: api/*` -> `Type: HTTP`, `URL: server:8080`
       - Route for WebSockets: Add rule for `Path: ws` -> `Type: HTTP`, `URL: server:8080` (Enable HTTP/2 and WebSockets under Additional application settings).
   - Alternatively, you can map two distinct subdomains:
     - `hooks.mydomain.com` -> `dashboard:3000`
     - `api-hooks.mydomain.com` -> `server:8080`
5. **DNS Record**:
   - Cloudflare automatically creates the CNAME record for `hooks.mydomain.com` pointing to `<tunnel-uuid>.cfargotunnel.com` with Cloudflare Proxy enabled (Orange Cloud).

---

### Method B: Cloudflare CLI (`cloudflared` CLI & Credentials File)

If you prefer managing tunnels via infrastructure-as-code files:

1. **Install cloudflared CLI**:
   ```bash
   brew install cloudflared       # macOS
   winget install Cloudflare.cloudflared # Windows
   sudo apt install cloudflared   # Linux
   ```
2. **Authenticate with Cloudflare**:
   ```bash
   cloudflared tunnel login
   ```
   This downloads `~/.cloudflared/cert.pem`.
3. **Create the Tunnel**:
   ```bash
   cloudflared tunnel create hookvault-tunnel
   ```
   This generates:
   - A Tunnel ID (UUID)
   - Credentials file at `~/.cloudflared/<tunnel-uuid>.json`
4. **Create DNS Route**:
   ```bash
   cloudflared tunnel route dns hookvault-tunnel hooks.mydomain.com
   ```
5. **Create `config.yml`**:
   ```yaml
   tunnel: <tunnel-uuid>
   credentials-file: /etc/cloudflared/credentials.json

   ingress:
     # Fastify Catch Server & APIs
     - hostname: hooks.mydomain.com
       path: ^/(c|api|health|ws)
       service: http://server:8080
     # Next.js Dashboard UI
     - hostname: hooks.mydomain.com
       service: http://dashboard:3000
     # Fallback
     - service: http_status:404
   ```
6. **Mount in Docker Compose**:
   ```yaml
     cloudflared:
       image: cloudflare/cloudflared:latest
       command: tunnel --config /etc/cloudflared/config.yml run
       volumes:
         - ./cloudflared/config.yml:/etc/cloudflared/config.yml:ro
         - ~/.cloudflared/<tunnel-uuid>.json:/etc/cloudflared/credentials.json:ro
   ```

---

## 4. Keeping Secrets & Credentials Out of Version Control

1. **Environment File (`.env`)**:
   - Real tokens must only reside in `.env` on the host deployment machine:
     ```bash
     CLOUDFLARE_TUNNEL_TOKEN=eyJhIjoi...
     JWT_SECRET=super_secret_production_key_random_64_chars
     ```
2. **Version Control Rules (`.gitignore`)**:
   Verify your `.gitignore` includes:
   ```gitignore
   .env
   .env.local
   .env.*.local
   .cloudflared/
   cert.pem
   credentials.json
   *.cfargotunnel.com.json
   ```
3. **Committed Template (`.env.example`)**:
   Commit only `.env.example` with dummy values:
   ```bash
   CLOUDFLARE_TUNNEL_TOKEN=eyJhIjoi...your-tunnel-token...
   ```

---

## 5. App Changes & Cloudflare Proxy Adaptations

When running behind Cloudflare Tunnel, several HTTP proxy nuances must be handled in HookVault:

### 1. Trusted Proxy Headers (`trustProxy: true`)
- **The Problem**: When webhooks hit the tunnel, `cloudflared` proxies the connection across Docker's bridge network. By default, Fastify's `request.ip` would log `172.x.x.x` (the internal Docker gateway IP) as the sender IP for all webhooks!
- **The Solution**: In `packages/server/src/index.ts`, Fastify is initialized with:
  ```typescript
  const fastify = Fastify({
    logger: true,
    bodyLimit: config.MAX_BODY_SIZE,
    trustProxy: true, // Enables reading CF-Connecting-IP and X-Forwarded-For
  });
  ```
  Fastify now prioritizes `CF-Connecting-IP` provided by Cloudflare edge nodes, accurately logging the genuine webhook sender's IP address (e.g. Stripe, GitHub, Mollie, Chargebee IPs).

### 2. HTTPS & Protocol Assumptions
- Cloudflare terminates SSL/TLS at the edge and proxies HTTP internally to the container.
- Request headers include `X-Forwarded-Proto: https`.
- Twilio signature verification in `packages/server/src/services/signature.ts` inspects `headers['x-forwarded-proto'] || 'https'` to reconstruct the canonical URL correctly.
- Ensure the frontend copy-URL helper copies `https://hooks.mydomain.com/c/<token>` instead of `http://localhost:8080/c/<token>`.

### 3. Cross-Origin Resource Sharing (CORS)
- In `packages/server/src/index.ts`, the catch endpoints (`/c/*`) allow public webhook ingestion from any origin (`origin: true`), while API routes respect the configured `DASHBOARD_URL`.
- If using path-based routing (`hooks.mydomain.com/c/*` and `hooks.mydomain.com/*`), the dashboard and API share the exact same origin, completely eliminating cross-origin preflight requests!

### 4. WebSocket Connectivity (`/ws`)
- Real-time updates rely on WebSockets.
- In Cloudflare Dashboard, verify **Network** -> **WebSockets** is toggled **ON** (enabled by default on all Cloudflare zones).
- Fastify WebSocket server in `packages/server/src/ws/realtime.ts` upgrades connections transparently.
