import { describe, it, expect } from 'vitest';
import crypto from 'crypto';
import { verifySignature, verifyCustomHmac, getProviderFromHeaders } from '../services/signature.js';

describe('Signature Verification', () => {
  describe('Stripe', () => {
    it('verifies a valid stripe signature', () => {
      const secret = 'whsec_test_secret';
      const payload = '{"id":"evt_test"}';
      const body = Buffer.from(payload);
      const timestamp = Math.floor(Date.now() / 1000).toString();

      const signaturePayload = `${timestamp}.${payload}`;
      const signature = crypto.createHmac('sha256', secret).update(signaturePayload).digest('hex');
      const header = `t=${timestamp},v1=${signature}`;

      const result = verifySignature('stripe', body, { 'stripe-signature': header }, secret);
      expect(result.valid).toBe(true);
      expect(result.provider).toBe('stripe');
      expect(result.algorithm).toBe('hmac-sha256');
      expect(result.status).toBe('pass');
    });

    it('rejects with wrong secret', () => {
      const payload = '{"id":"evt_test"}';
      const body = Buffer.from(payload);
      const timestamp = Math.floor(Date.now() / 1000).toString();

      const signaturePayload = `${timestamp}.${payload}`;
      const signature = crypto.createHmac('sha256', 'whsec_real_secret').update(signaturePayload).digest('hex');
      const header = `t=${timestamp},v1=${signature}`;

      const result = verifySignature('stripe', body, { 'stripe-signature': header }, 'whsec_wrong_secret');
      expect(result.valid).toBe(false);
      expect(result.status).toBe('fail');
    });

    it('rejects tampered payload', () => {
      const secret = 'whsec_test_secret';
      const timestamp = Math.floor(Date.now() / 1000).toString();

      const signaturePayload = `${timestamp}.{"id":"evt_test"}`;
      const signature = crypto.createHmac('sha256', secret).update(signaturePayload).digest('hex');
      const header = `t=${timestamp},v1=${signature}`;

      const result = verifySignature('stripe', Buffer.from('{"id":"evt_tampered"}'), { 'stripe-signature': header }, secret);
      expect(result.valid).toBe(false);
    });

    it('handles missing header gracefully', () => {
      const result = verifySignature('stripe', Buffer.from('{}'), {}, 'whsec_test_secret');
      expect(result.valid).toBe(false);
      expect(result.status).toBe('missing_header');
    });
  });

  describe('GitHub', () => {
    it('verifies a valid github SHA-256 signature', () => {
      const secret = 'gh_test_secret';
      const payload = '{"action":"opened"}';
      const body = Buffer.from(payload);

      const signature = crypto.createHmac('sha256', secret).update(body).digest('hex');
      const header = `sha256=${signature}`;

      const result = verifySignature('github', body, { 'x-hub-signature-256': header }, secret);
      expect(result.valid).toBe(true);
      expect(result.provider).toBe('github');
      expect(result.algorithm).toBe('hmac-sha256');
    });

    it('rejects with wrong secret', () => {
      const payload = '{"action":"opened"}';
      const body = Buffer.from(payload);
      const signature = crypto.createHmac('sha256', 'gh_test_secret').update(body).digest('hex');
      const header = `sha256=${signature}`;

      const result = verifySignature('github', body, { 'x-hub-signature-256': header }, 'wrong_secret');
      expect(result.valid).toBe(false);
    });
  });

  describe('Shopify', () => {
    it('verifies a valid shopify signature', () => {
      const secret = 'shppy_test_secret';
      const payload = '{"id":123456}';
      const body = Buffer.from(payload);

      const signature = crypto.createHmac('sha256', secret).update(body).digest('base64');

      const result = verifySignature('shopify', body, { 'x-shopify-hmac-sha256': signature }, secret);
      expect(result.valid).toBe(true);
      expect(result.provider).toBe('shopify');
      expect(result.algorithm).toBe('hmac-sha256');
    });

    it('rejects with wrong secret', () => {
      const payload = '{"id":123456}';
      const body = Buffer.from(payload);
      const signature = crypto.createHmac('sha256', 'shppy_test_secret').update(body).digest('base64');

      const result = verifySignature('shopify', body, { 'x-shopify-hmac-sha256': signature }, 'wrong_secret');
      expect(result.valid).toBe(false);
    });
  });

  describe('Chargebee', () => {
    it('verifies a valid Chargebee webhook signature', () => {
      const secret = 'chargebee_test_secret';
      const payload = '{"event_type":"payment_succeeded","content":{"id":"inv_101"}}';
      const body = Buffer.from(payload);
      const signature = crypto.createHmac('sha256', secret).update(body).digest('hex');

      const result = verifySignature('chargebee', body, { 'x-chargebee-webhook-signature': signature }, secret);
      expect(result.valid).toBe(true);
      expect(result.provider).toBe('chargebee');
      expect(result.status).toBe('pass');
    });

    it('rejects an invalid Chargebee signature', () => {
      const secret = 'chargebee_test_secret';
      const body = Buffer.from('{"event_type":"subscription_created"}');
      const result = verifySignature('chargebee', body, { 'x-chargebee-webhook-signature': 'invalid_sig' }, secret);
      expect(result.valid).toBe(false);
      expect(result.status).toBe('fail');
    });
  });

  describe('Mollie', () => {
    it('verifies a valid Mollie webhook signature', () => {
      const secret = 'mollie_shared_secret';
      const payload = 'id=tr_728fka92';
      const body = Buffer.from(payload);
      const signature = crypto.createHmac('sha256', secret).update(body).digest('hex');

      const result = verifySignature('mollie', body, { 'x-mollie-signature': signature }, secret);
      expect(result.valid).toBe(true);
      expect(result.provider).toBe('mollie');
      expect(result.status).toBe('pass');
    });
  });

  describe('Configurable Custom HMAC (Bin Level)', () => {
    it('verifies custom HMAC with configurable header and sha256 hex', () => {
      const secret = 'custom_secret_key';
      const payload = '{"user_id":"123","event":"order.completed"}';
      const body = Buffer.from(payload);
      const expectedHex = crypto.createHmac('sha256', secret).update(body).digest('hex');

      const result = verifyCustomHmac(body, { 'x-my-signature': expectedHex }, {
        secret,
        headerName: 'X-My-Signature',
        algorithm: 'sha256',
        encoding: 'hex'
      });

      expect(result.valid).toBe(true);
      expect(result.status).toBe('pass');
      expect(result.expected).toBe(expectedHex);
    });

    it('verifies custom HMAC with prefix (e.g., sha256=) and base64 encoding', () => {
      const secret = 'secret_key_base64';
      const payload = 'payload_content';
      const body = Buffer.from(payload);
      const sigBase64 = crypto.createHmac('sha256', secret).update(body).digest('base64');

      const result = verifyCustomHmac(body, { 'authorization': `sha256=${sigBase64}` }, {
        secret,
        headerName: 'Authorization',
        algorithm: 'sha256',
        encoding: 'base64',
        prefix: 'sha256='
      });

      expect(result.valid).toBe(true);
      expect(result.status).toBe('pass');
    });

    it('returns missing_header status if configured header is not present', () => {
      const result = verifyCustomHmac(Buffer.from('test'), {}, {
        secret: 'any_secret',
        headerName: 'X-Required-Sig'
      });

      expect(result.valid).toBe(false);
      expect(result.status).toBe('missing_header');
    });

    it('returns fail status if signature does not match', () => {
      const result = verifyCustomHmac(Buffer.from('test'), { 'x-sig': 'bad_sig' }, {
        secret: 'real_secret',
        headerName: 'X-Sig'
      });

      expect(result.valid).toBe(false);
      expect(result.status).toBe('fail');
    });
  });

  describe('Twilio', () => {
    it('verifies a valid twilio signature', () => {
      const authToken = 'twilio_auth_token';
      const bodyStr = 'To=%2B1234567890&From=%2B0987654321&CallStatus=completed';
      const body = Buffer.from(bodyStr);

      const url = 'https://my.webhook.com/c/token123';
      const params: Record<string, string> = {};
      new URLSearchParams(bodyStr).forEach((v, k) => { params[k] = v; });
      const sortedKeys = Object.keys(params).sort();
      let validationString = url;
      for (const key of sortedKeys) {
        validationString += key + params[key];
      }
      const signature = crypto.createHmac('sha1', authToken).update(validationString).digest('base64');

      const result = verifySignature('twilio', body, {
        'x-twilio-signature': signature,
        'host': 'my.webhook.com',
        'x-forwarded-proto': 'https',
        'x-original-url': '/c/token123',
      }, authToken);

      expect(result.valid).toBe(true);
      expect(result.provider).toBe('twilio');
      expect(result.algorithm).toBe('hmac-sha1');
    });

    it('rejects with wrong token', () => {
      const bodyStr = 'To=%2B1234567890';
      const body = Buffer.from(bodyStr);
      const url = 'https://my.webhook.com/c/token123';

      const params: Record<string, string> = {};
      new URLSearchParams(bodyStr).forEach((v, k) => { params[k] = v; });
      let validationString = url + 'To' + params['To'];
      const signature = crypto.createHmac('sha1', 'twilio_auth_token').update(validationString).digest('base64');

      const result = verifySignature('twilio', body, {
        'x-twilio-signature': signature,
        'host': 'my.webhook.com',
        'x-forwarded-proto': 'https',
        'x-original-url': '/c/token123',
      }, 'wrong_token');
      expect(result.valid).toBe(false);
    });
  });

  describe('Auto-detection', () => {
    it('detects stripe from Stripe-Signature header', () => {
      expect(getProviderFromHeaders({ 'stripe-signature': 't=123,v1=abc' })).toBe('stripe');
    });

    it('detects github from X-Hub-Signature-256 header', () => {
      expect(getProviderFromHeaders({ 'x-hub-signature-256': 'sha256=abc' })).toBe('github');
    });

    it('detects shopify from X-Shopify-Hmac-SHA256 header', () => {
      expect(getProviderFromHeaders({ 'x-shopify-hmac-sha256': 'abc' })).toBe('shopify');
    });

    it('detects twilio from X-Twilio-Signature header', () => {
      expect(getProviderFromHeaders({ 'x-twilio-signature': 'abc' })).toBe('twilio');
    });

    it('detects chargebee from X-Chargebee-Webhook-Signature header', () => {
      expect(getProviderFromHeaders({ 'x-chargebee-webhook-signature': 'abc' })).toBe('chargebee');
    });

    it('detects mollie from X-Mollie-Signature header', () => {
      expect(getProviderFromHeaders({ 'x-mollie-signature': 'abc' })).toBe('mollie');
    });

    it('returns null for unknown headers', () => {
      expect(getProviderFromHeaders({ 'x-custom-header': 'abc' })).toBeNull();
    });
  });
});
