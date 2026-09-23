import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import Fastify from 'fastify';

// Mock the db/pool module before importing routes
vi.mock('../db/pool.js', () => ({
  query: vi.fn(),
  pool: { connect: vi.fn(), end: vi.fn() },
}));

// Mock the capture service
vi.mock('../services/capture.js', () => ({
  CaptureService: vi.fn().mockImplementation(() => ({
    captureRequest: vi.fn().mockResolvedValue(undefined),
  })),
  enqueueCapture: vi.fn(),
}));

// Mock the WebSocket manager
vi.mock('../ws/realtime.js', () => ({
  WebSocketManager: vi.fn().mockImplementation(() => ({
    broadcast: vi.fn(),
    registerClient: vi.fn(),
    removeClient: vi.fn(),
  })),
}));

import { query } from '../db/pool.js';
import catchRoutes from '../routes/catch.js';

const mockedQuery = vi.mocked(query);

describe('Catch Route Integration', () => {
  let app: ReturnType<typeof Fastify>;

  beforeAll(async () => {
    app = Fastify({ bodyLimit: 6 * 1024 * 1024 }); // Allow up to 6MB for testing 413 logic

    // Add content type parser to capture raw body
    app.addContentTypeParser('*', { parseAs: 'buffer' }, (_req, body, done) => {
      done(null, body);
    });

    app.register(catchRoutes);
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /c/{token} returns 200 with { received: true }', async () => {
    // Mock endpoint found
    mockedQuery.mockResolvedValueOnce({
      rows: [{ id: 'ep-123', secret: null, path_token: 'valid_token' }],
      rowCount: 1,
      command: 'SELECT',
      oid: 0,
      fields: [],
    });

    const response = await app.inject({
      method: 'POST',
      url: '/c/valid_token',
      payload: JSON.stringify({ hello: 'world' }),
      headers: { 'content-type': 'application/json' },
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.payload);
    expect(body.received).toBe(true);
    expect(body.id).toBeDefined();
  });

  it('GET /c/{token} returns 200', async () => {
    mockedQuery.mockResolvedValueOnce({
      rows: [{ id: 'ep-123', secret: null, path_token: 'valid_token' }],
      rowCount: 1,
      command: 'SELECT',
      oid: 0,
      fields: [],
    });

    const response = await app.inject({
      method: 'GET',
      url: '/c/valid_token',
    });

    expect(response.statusCode).toBe(200);
  });

  it('PUT /c/{token}/subpath returns 200', async () => {
    mockedQuery.mockResolvedValueOnce({
      rows: [{ id: 'ep-123', secret: null, path_token: 'valid_token' }],
      rowCount: 1,
      command: 'SELECT',
      oid: 0,
      fields: [],
    });

    const response = await app.inject({
      method: 'PUT',
      url: '/c/valid_token/webhook/subpath',
    });

    expect(response.statusCode).toBe(200);
  });

  it('returns 404 for invalid token', async () => {
    mockedQuery.mockResolvedValueOnce({
      rows: [],
      rowCount: 0,
      command: 'SELECT',
      oid: 0,
      fields: [],
    });

    const response = await app.inject({
      method: 'POST',
      url: '/c/invalid_token',
      payload: '{}',
      headers: { 'content-type': 'application/json' },
    });

    expect(response.statusCode).toBe(404);
    expect(JSON.parse(response.payload).error).toBe('Endpoint not found');
  });

  it('returns 401 for secret-protected endpoint with wrong secret', async () => {
    mockedQuery.mockResolvedValueOnce({
      rows: [{ id: 'ep-456', secret: 'correct_secret', path_token: 'secret_token' }],
      rowCount: 1,
      command: 'SELECT',
      oid: 0,
      fields: [],
    });

    const response = await app.inject({
      method: 'POST',
      url: '/c/secret_token',
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer wrong_secret',
      },
      payload: '{}',
    });

    expect(response.statusCode).toBe(401);
    expect(JSON.parse(response.payload).error).toBe('Invalid secret');
  });

  it('returns 200 for secret-protected endpoint with correct secret', async () => {
    mockedQuery.mockResolvedValueOnce({
      rows: [{ id: 'ep-456', secret: 'correct_secret', path_token: 'secret_token' }],
      rowCount: 1,
      command: 'SELECT',
      oid: 0,
      fields: [],
    });

    const response = await app.inject({
      method: 'POST',
      url: '/c/secret_token',
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer correct_secret',
      },
      payload: '{"test": true}',
    });

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.payload).received).toBe(true);
  });

  it('responds in under 50ms', async () => {
    mockedQuery.mockResolvedValueOnce({
      rows: [{ id: 'ep-123', secret: null, path_token: 'fast_token' }],
      rowCount: 1,
      command: 'SELECT',
      oid: 0,
      fields: [],
    });

    const start = Date.now();
    await app.inject({
      method: 'POST',
      url: '/c/fast_token',
      payload: '{"speed":"test"}',
      headers: { 'content-type': 'application/json' },
    });
    const elapsed = Date.now() - start;

    // Fastify inject is in-process, should be very fast
    expect(elapsed).toBeLessThan(50);
  });
});
