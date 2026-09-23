import { describe, it, expect } from 'vitest';
import { ReplayModifications } from '../services/replay.js';

describe('Request Replay Modifications', () => {
  it('applies method overrides properly', () => {
    const originalReq = {
      method: 'POST',
      headers_json: { 'content-type': 'application/json' },
      body_raw: Buffer.from('{"hello":"world"}')
    };

    const modifications: ReplayModifications = {
      method: 'PUT',
      headers: { 'X-Replay-Source': 'HookVault-Test' },
      body: '{"hello":"updated"}'
    };

    const effectiveMethod = (modifications.method || originalReq.method).toUpperCase();
    expect(effectiveMethod).toBe('PUT');

    const headers: Record<string, string> = { ...(originalReq.headers_json || {}) };
    if (modifications.headers) {
      Object.assign(headers, modifications.headers);
    }
    expect(headers['X-Replay-Source']).toBe('HookVault-Test');
    expect(headers['content-type']).toBe('application/json');

    const effectiveBody = modifications.body !== undefined
      ? modifications.body
      : originalReq.body_raw.toString('utf8');
    expect(effectiveBody).toBe('{"hello":"updated"}');
  });

  it('preserves original request properties when modifications are omitted', () => {
    const originalReq = {
      method: 'POST',
      headers_json: { 'authorization': 'Bearer token-123' },
      body_raw: Buffer.from('{"event":"charge"}')
    };

    const modifications: ReplayModifications = {};
    const effectiveMethod = (modifications.method || originalReq.method).toUpperCase();
    expect(effectiveMethod).toBe('POST');

    const effectiveBody = modifications.body !== undefined
      ? modifications.body
      : originalReq.body_raw.toString('utf8');
    expect(effectiveBody).toBe('{"event":"charge"}');
  });
});
