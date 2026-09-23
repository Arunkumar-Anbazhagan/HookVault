import { describe, it, expect } from 'vitest';
import crypto from 'crypto';
import { generatePathToken, encodeBase62, decodeBase62 } from '../lib/id.js';

describe('ID Generation', () => {
  it('generatePathToken() returns a string of exactly 22 characters', () => {
    const token = generatePathToken();
    expect(typeof token).toBe('string');
    expect(token.length).toBe(22);
  });

  it('generatePathToken() returns different values each call (100 unique)', () => {
    const tokens = new Set<string>();
    for (let i = 0; i < 100; i++) {
      tokens.add(generatePathToken());
    }
    expect(tokens.size).toBe(100);
  });

  it('encodeBase62/decodeBase62 roundtrip preserves data', () => {
    const buf = crypto.randomBytes(16);
    const encoded = encodeBase62(buf);
    const decoded = decodeBase62(encoded);
    expect(Buffer.from(decoded).equals(buf)).toBe(true);
  });

  it('all characters in output are from base62 charset [0-9A-Za-z]', () => {
    for (let i = 0; i < 20; i++) {
      const token = generatePathToken();
      expect(/^[0-9A-Za-z]+$/.test(token)).toBe(true);
    }
  });

  it('generated tokens have sufficient entropy (128-bit = 22 base62 chars)', () => {
    const token = generatePathToken();
    // 128-bit random should produce ~21.5 base62 chars, padded to 22
    expect(token.length).toBeGreaterThanOrEqual(21);
  });

  it('encodeBase62 of zero buffer returns padded zeros', () => {
    const buf = Buffer.alloc(1, 0);
    const encoded = encodeBase62(buf);
    expect(encoded).toBe('0');
  });

  it('decodeBase62 throws on invalid characters', () => {
    expect(() => decodeBase62('invalid!chars')).toThrow();
  });
});
