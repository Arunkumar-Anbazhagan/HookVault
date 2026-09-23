import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import crypto from 'crypto';
import { query } from '../db/pool.js';
import { config } from '../config.js';
import { CaptureService, enqueueCapture } from '../services/capture.js';
import { WebSocketManager } from '../ws/realtime.js';

export default async function catchRoutes(fastify: FastifyInstance) {
  // The CaptureService will be initialized once the wsManager is available
  let captureService: CaptureService | null = null;

  function getCaptureService(): CaptureService {
    if (!captureService) {
      const wsManager: WebSocketManager = (fastify as any).wsManager || new WebSocketManager();
      captureService = new CaptureService(wsManager);
    }
    return captureService;
  }

  // Catch ALL methods on /c/:pathToken and /c/:pathToken/*
  const handler = async (
    request: FastifyRequest<{ Params: { pathToken: string; '*'?: string } }>,
    reply: FastifyReply
  ) => {
    const { pathToken } = request.params;

    // Look up endpoint with response mock configuration
    const { rows } = await query(
      `SELECT id, secret, path_token, response_status, response_headers, response_body 
       FROM endpoints WHERE path_token = $1 AND deleted_at IS NULL`,
      [pathToken]
    );

    if (rows.length === 0) {
      return reply.status(404).send({ error: 'Endpoint not found' });
    }

    const endpoint = rows[0];

    // Check secret if endpoint has one
    if (endpoint.secret) {
      const authHeader = request.headers['authorization'];
      const querySecret = (request.query as Record<string, string>)?.secret;

      const providedSecret = authHeader?.startsWith('Bearer ')
        ? authHeader.substring(7)
        : querySecret;

      if (providedSecret !== endpoint.secret) {
        return reply.status(401).send({ error: 'Invalid secret' });
      }
    }

    // Ensure body is always a Buffer
    let bodyBuffer: Buffer;
    if (Buffer.isBuffer(request.body)) {
      bodyBuffer = request.body;
    } else if (typeof request.body === 'string') {
      bodyBuffer = Buffer.from(request.body);
    } else if (request.body && typeof request.body === 'object') {
      bodyBuffer = Buffer.from(JSON.stringify(request.body));
    } else {
      bodyBuffer = Buffer.alloc(0);
    }

    // Check body size
    if (bodyBuffer.length > config.MAX_BODY_SIZE) {
      return reply.status(413).send({ error: 'Payload too large', maxSize: config.MAX_BODY_SIZE });
    }

    // Generate request ID
    const requestId = crypto.randomUUID();

    // Configure response mocking
    const status = endpoint.response_status || 200;
    const customHeaders = endpoint.response_headers;

    if (customHeaders && typeof customHeaders === 'object') {
      for (const [key, value] of Object.entries(customHeaders)) {
        if (value !== undefined && value !== null) {
          reply.header(key, String(value));
        }
      }
    }

    let responsePayload: any;
    if (endpoint.response_body !== undefined && endpoint.response_body !== null && endpoint.response_body !== '') {
      try {
        responsePayload = JSON.parse(endpoint.response_body);
      } catch {
        responsePayload = endpoint.response_body;
      }
    } else {
      responsePayload = { received: true, id: requestId };
    }

    // IMMEDIATELY reply with mocked/default response — never block the sender
    reply.status(status).send(responsePayload);

    // Defer the capture asynchronously AFTER the response is sent
    setImmediate(() => {
      enqueueCapture(getCaptureService(), endpoint.id, {
        id: requestId,
        method: request.method,
        path: request.url,
        query: request.query as Record<string, string>,
        headers: request.headers as Record<string, string>,
        body: bodyBuffer,
        sourceIp: request.ip,
      });
    });
  };

  // Register for all HTTP methods
  fastify.all('/c/:pathToken', handler);
  fastify.all('/c/:pathToken/*', handler);
}
