import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import websocket from '@fastify/websocket';
import multipart from '@fastify/multipart';
import { config } from './config.js';
import { migrate } from './db/migrate.js';
import { startTtlWorker, stopTtlWorker } from './services/ttl.js';

import catchRoutes from './routes/catch.js';
import endpointRoutes from './routes/endpoints.js';
import requestRoutes from './routes/requests.js';
import replayRoutes from './routes/replay.js';
import statsRoutes from './routes/stats.js';
import authRoutes from './routes/auth.js';
import { registerWebSocketRoutes, WebSocketManager } from './ws/realtime.js';

const fastify = Fastify({
  logger: true,
  bodyLimit: config.MAX_BODY_SIZE,
  trustProxy: true, // Crucial behind Cloudflare Tunnel/reverse proxy for correct client IP detection
});

// Capture raw body as Buffer for ALL content types (needed for signature verification)
fastify.addContentTypeParser('*', { parseAs: 'buffer' }, (_req, body, done) => {
  done(null, body);
});

async function bootstrap() {
  try {
    await migrate();

    // Start background TTL cleaner for auto-expiring requests
    startTtlWorker(30000);

    await fastify.register(cors, {
      origin: true,  // Allow all origins — catch server is a public webhook receiver
    });

    await fastify.register(rateLimit, {
      max: config.RATE_LIMIT_MAX,
      timeWindow: config.RATE_LIMIT_WINDOW_MS,
    });

    await fastify.register(websocket);
    await fastify.register(multipart, { limits: { fileSize: config.MAX_BODY_SIZE } });

    // Create shared WebSocket manager
    const wsManager = new WebSocketManager();

    // Root info and health routes
    fastify.get('/', async (_req, reply) => {
      return reply.send({
        name: 'HookVault Catch & API Server',
        status: 'online',
        version: '1.1.0',
        dashboard: config.DASHBOARD_URL,
        endpoints: {
          catch_webhook: 'POST /c/:pathToken',
          api: '/api/endpoints',
          health: '/health'
        },
        features: [
          'Response Mocking',
          'Request Replay with Modifications',
          'Configurable HMAC Signature Verification (Chargebee & Mollie support)',
          'TTL-based Auto-Expiry'
        ],
        message: 'HookVault server is running.'
      });
    });

    fastify.get('/health', async () => ({
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    }));

    // Register routes — each file defines its own full paths (no prefix needed)
    await fastify.register(catchRoutes);
    await fastify.register(endpointRoutes);
    await fastify.register(requestRoutes);
    await fastify.register(replayRoutes);
    await fastify.register(statsRoutes);
    await fastify.register(authRoutes);

    // Register WebSocket routes
    registerWebSocketRoutes(fastify, wsManager);

    // Decorate fastify with wsManager so routes can access it
    fastify.decorate('wsManager', wsManager);

    await fastify.listen({ port: config.PORT, host: '0.0.0.0' });
    fastify.log.info(`HookVault server listening on port ${config.PORT}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

const shutdown = async () => {
  fastify.log.info('Shutting down gracefully...');
  stopTtlWorker();
  await fastify.close();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

bootstrap();
