import crypto from 'crypto';

export function computeDedupeHash(body: any, timestamp: number): string {
  const buf = Buffer.isBuffer(body)
    ? body
    : typeof body === 'string'
    ? Buffer.from(body)
    : Buffer.from(JSON.stringify(body || ''));

  return crypto
    .createHash('sha256')
    .update(buf)
    .update(timestamp.toString())
    .digest('hex');
}

export function extractSenderEventId(headers: Record<string, string | string[] | undefined>): string | null {
  const getHeader = (key: string): string | null => {
    const val = headers[key] || headers[key.toLowerCase()];
    if (Array.isArray(val)) return val[0] || null;
    return val || null;
  };

  const github = getHeader('x-github-delivery');
  if (github) return github;

  const stripeSig = getHeader('stripe-signature');
  if (stripeSig) {
    const match = stripeSig.match(/t=([^,]+)/);
    if (match && match[1]) {
      return match[1];
    }
  }
  const stripeReq = getHeader('stripe-request-id');
  if (stripeReq) return stripeReq;

  const shopify = getHeader('x-shopify-webhook-id');
  if (shopify) return shopify;

  const twilio = getHeader('i-twilio-idempotency-token');
  if (twilio) return twilio;

  const genericReq = getHeader('x-request-id');
  if (genericReq) return genericReq;

  const genericEvent = getHeader('x-event-id');
  if (genericEvent) return genericEvent;

  return null;
}
