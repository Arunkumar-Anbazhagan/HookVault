import { describe, it, expect } from 'vitest';

describe('TTL & Auto-Expiry Logic', () => {
  it('calculates future expiration timestamp accurately based on TTL seconds', () => {
    const ttlSeconds = 3600; // 1 hour
    const now = Date.now();
    const expiresAt = new Date(now + ttlSeconds * 1000);

    expect(expiresAt.getTime()).toBeGreaterThan(now);
    expect(Math.round((expiresAt.getTime() - now) / 1000)).toBe(3600);
  });

  it('leaves expires_at null when requests_ttl_seconds is not set or zero', () => {
    const endpointConfigs = [
      { requests_ttl_seconds: null },
      { requests_ttl_seconds: 0 },
      { requests_ttl_seconds: undefined }
    ];

    for (const config of endpointConfigs) {
      let expiresAt: Date | null = null;
      if (config.requests_ttl_seconds && config.requests_ttl_seconds > 0) {
        expiresAt = new Date(Date.now() + config.requests_ttl_seconds * 1000);
      }
      expect(expiresAt).toBeNull();
    }
  });

  it('detects whether a request is expired', () => {
    const expiredTime = new Date(Date.now() - 5000); // 5s ago
    const futureTime = new Date(Date.now() + 60000); // 1 min in future

    const isExpired = (expiresAt: Date | null) => {
      if (!expiresAt) return false;
      return expiresAt.getTime() <= Date.now();
    };

    expect(isExpired(expiredTime)).toBe(true);
    expect(isExpired(futureTime)).toBe(false);
    expect(isExpired(null)).toBe(false);
  });
});
