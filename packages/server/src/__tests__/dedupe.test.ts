import { describe, it, expect } from 'vitest';
import { computeDedupeHash, extractSenderEventId } from '../lib/hash.js';

describe('Deduplication', () => {
  describe('computeDedupeHash', () => {
    it('produces consistent hashes for same input', () => {
      const body = Buffer.from('test body');
      const timestamp = 1000;
      const hash1 = computeDedupeHash(body, timestamp);
      const hash2 = computeDedupeHash(body, timestamp);
      expect(hash1).toBe(hash2);
    });

    it('different bodies produce different hashes', () => {
      const timestamp = 1000;
      const hash1 = computeDedupeHash(Buffer.from('body1'), timestamp);
      const hash2 = computeDedupeHash(Buffer.from('body2'), timestamp);
      expect(hash1).not.toBe(hash2);
    });

    it('same body + different timestamp produces different hashes', () => {
      const body = Buffer.from('same body');
      const hash1 = computeDedupeHash(body, 1000);
      const hash2 = computeDedupeHash(body, 2000);
      expect(hash1).not.toBe(hash2);
    });

    it('returns hex string', () => {
      const hash = computeDedupeHash(Buffer.from('test'), 1000);
      expect(/^[0-9a-f]{64}$/.test(hash)).toBe(true); // SHA-256 hex is 64 chars
    });
  });

  describe('extractSenderEventId', () => {
    it('extracts from X-GitHub-Delivery header', () => {
      expect(extractSenderEventId({ 'x-github-delivery': 'gh-123' })).toBe('gh-123');
    });

    it('extracts timestamp from Stripe-Signature header', () => {
      const result = extractSenderEventId({ 'stripe-signature': 't=1234567890,v1=abcdef' });
      expect(result).toBe('1234567890');
    });

    it('extracts from Stripe-Request-Id header when present', () => {
      const result = extractSenderEventId({ 'stripe-request-id': 'req_abc123' });
      expect(result).toBe('req_abc123');
    });

    it('extracts from X-Shopify-Webhook-Id header', () => {
      expect(extractSenderEventId({ 'x-shopify-webhook-id': 'shp-456' })).toBe('shp-456');
    });

    it('extracts from X-Request-Id header (generic fallback)', () => {
      expect(extractSenderEventId({ 'x-request-id': 'req-789' })).toBe('req-789');
    });

    it('extracts from X-Event-Id header', () => {
      expect(extractSenderEventId({ 'x-event-id': 'evt-999' })).toBe('evt-999');
    });

    it('returns null when no event ID headers present', () => {
      expect(extractSenderEventId({ 'content-type': 'application/json' })).toBeNull();
    });

    it('prioritizes GitHub delivery over generic X-Request-Id', () => {
      const result = extractSenderEventId({
        'x-github-delivery': 'gh-specific',
        'x-request-id': 'generic-id',
      });
      expect(result).toBe('gh-specific');
    });
  });
});
