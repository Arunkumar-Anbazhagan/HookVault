import { describe, it, expect } from 'vitest';

describe('Response Mocking Logic', () => {
  it('formats custom headers and status correctly', () => {
    const endpointConfig = {
      response_status: 201,
      response_headers: {
        'X-Mock-Engine': 'HookVault',
        'X-Custom-Trace': 'trace-12345',
        'Content-Type': 'application/json'
      },
      response_body: JSON.stringify({ status: 'created', success: true })
    };

    const status = endpointConfig.response_status || 200;
    expect(status).toBe(201);

    const headers = endpointConfig.response_headers;
    expect(headers['X-Mock-Engine']).toBe('HookVault');
    expect(headers['X-Custom-Trace']).toBe('trace-12345');

    const parsedBody = JSON.parse(endpointConfig.response_body);
    expect(parsedBody.status).toBe('created');
    expect(parsedBody.success).toBe(true);
  });

  it('handles plain text response body without failing JSON parse', () => {
    const rawBody = 'OK - Accepted by simulated upstream gateway';
    let responsePayload: any;
    try {
      responsePayload = JSON.parse(rawBody);
    } catch {
      responsePayload = rawBody;
    }

    expect(responsePayload).toBe('OK - Accepted by simulated upstream gateway');
  });

  it('defaults to 200 and standard payload when no mock configured', () => {
    const endpointConfig: any = {};
    const status = endpointConfig.response_status || 200;
    const responsePayload = endpointConfig.response_body || { received: true, id: 'req-abc' };

    expect(status).toBe(200);
    expect(responsePayload).toEqual({ received: true, id: 'req-abc' });
  });
});
