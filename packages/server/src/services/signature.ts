import crypto from 'crypto';

export interface HmacConfig {
  secret: string;
  headerName: string;
  algorithm?: string;
  encoding?: 'hex' | 'base64';
  prefix?: string;
}

export interface VerificationResult {
  provider: string;
  valid: boolean;
  expected: string;
  actual: string;
  algorithm: string;
  header: string;
  status: 'pass' | 'fail' | 'missing_header';
  error?: string;
}

export function listProviders(): string[] {
  return ['stripe', 'github', 'shopify', 'twilio', 'chargebee', 'mollie', 'custom'];
}

export function getProviderFromHeaders(headers: Record<string, string>): string | null {
  const lowerHeaders = Object.keys(headers).reduce((acc, key) => {
    acc[key.toLowerCase()] = headers[key];
    return acc;
  }, {} as Record<string, string>);

  if (lowerHeaders['stripe-signature']) return 'stripe';
  if (lowerHeaders['x-hub-signature-256']) return 'github';
  if (lowerHeaders['x-shopify-hmac-sha256']) return 'shopify';
  if (lowerHeaders['x-twilio-signature']) return 'twilio';
  if (lowerHeaders['x-chargebee-webhook-signature'] || lowerHeaders['x-chargebee-signature']) return 'chargebee';
  if (lowerHeaders['x-mollie-signature'] || lowerHeaders['x-mollie-signature-256']) return 'mollie';
  return null;
}

export function safeCompare(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
  } catch {
    return false;
  }
}

/**
 * Verifies configurable HMAC signature against a request.
 */
export function verifyCustomHmac(
  body: Buffer,
  headers: Record<string, string>,
  config: HmacConfig
): VerificationResult {
  const {
    secret,
    headerName,
    algorithm = 'sha256',
    encoding = 'hex',
    prefix = ''
  } = config;

  const lowerHeaders = Object.keys(headers).reduce((acc, key) => {
    acc[key.toLowerCase()] = headers[key];
    return acc;
  }, {} as Record<string, string>);

  const targetHeaderKey = (headerName || '').toLowerCase().trim();
  const rawHeaderVal = lowerHeaders[targetHeaderKey];

  if (!rawHeaderVal) {
    return {
      provider: 'custom',
      valid: false,
      expected: '',
      actual: '',
      algorithm,
      header: headerName,
      status: 'missing_header',
      error: `Header '${headerName}' not found in request`
    };
  }

  let actual = rawHeaderVal.trim();
  if (prefix && actual.startsWith(prefix)) {
    actual = actual.slice(prefix.length).trim();
  }

  try {
    const validAlgorithm = ['sha256', 'sha1', 'sha512', 'md5'].includes(algorithm.toLowerCase())
      ? algorithm.toLowerCase()
      : 'sha256';

    const hmac = crypto.createHmac(validAlgorithm, secret);
    hmac.update(body || Buffer.alloc(0));
    const expected = hmac.digest(encoding === 'base64' ? 'base64' : 'hex');

    const valid = safeCompare(expected, actual);
    return {
      provider: 'custom',
      valid,
      expected,
      actual,
      algorithm: validAlgorithm,
      header: headerName,
      status: valid ? 'pass' : 'fail'
    };
  } catch (err: any) {
    return {
      provider: 'custom',
      valid: false,
      expected: '',
      actual,
      algorithm,
      header: headerName,
      status: 'fail',
      error: err.message
    };
  }
}

export function verifySignature(
  provider: string,
  body: Buffer,
  headers: Record<string, string>,
  secret: string
): VerificationResult {
  const lowerHeaders = Object.keys(headers).reduce((acc, key) => {
    acc[key.toLowerCase()] = headers[key];
    return acc;
  }, {} as Record<string, string>);

  let valid = false;
  let expected = '';
  let actual = '';
  let algorithm = '';
  let header = '';
  let status: 'pass' | 'fail' | 'missing_header' = 'fail';

  try {
    if (provider === 'stripe') {
      algorithm = 'hmac-sha256';
      header = 'stripe-signature';
      const sigHeader = lowerHeaders['stripe-signature'] || '';
      if (!sigHeader) {
        return { provider, valid: false, expected: '', actual: '', algorithm, header, status: 'missing_header' };
      }
      const parts = sigHeader.split(',');
      let timestamp = '';
      let v1 = '';
      for (const part of parts) {
        const [key, value] = part.split('=');
        if (key === 't') timestamp = value;
        if (key === 'v1') v1 = value;
      }
      actual = v1;
      const payload = `${timestamp}.${body.toString('utf8')}`;
      expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
      valid = safeCompare(expected, actual);
      status = valid ? 'pass' : 'fail';

    } else if (provider === 'github') {
      algorithm = 'hmac-sha256';
      header = 'x-hub-signature-256';
      const sigHeader = lowerHeaders['x-hub-signature-256'] || '';
      if (!sigHeader) {
        return { provider, valid: false, expected: '', actual: '', algorithm, header, status: 'missing_header' };
      }
      actual = sigHeader.replace('sha256=', '');
      expected = crypto.createHmac('sha256', secret).update(body).digest('hex');
      valid = safeCompare(expected, actual);
      status = valid ? 'pass' : 'fail';

    } else if (provider === 'shopify') {
      algorithm = 'hmac-sha256';
      header = 'x-shopify-hmac-sha256';
      actual = lowerHeaders['x-shopify-hmac-sha256'] || '';
      if (!actual) {
        return { provider, valid: false, expected: '', actual: '', algorithm, header, status: 'missing_header' };
      }
      expected = crypto.createHmac('sha256', secret).update(body).digest('base64');
      valid = safeCompare(expected, actual);
      status = valid ? 'pass' : 'fail';

    } else if (provider === 'chargebee') {
      algorithm = 'hmac-sha256';
      header = lowerHeaders['x-chargebee-webhook-signature']
        ? 'x-chargebee-webhook-signature'
        : 'x-chargebee-signature';
      actual = lowerHeaders[header] || '';
      if (!actual) {
        return { provider, valid: false, expected: '', actual: '', algorithm, header: 'x-chargebee-webhook-signature', status: 'missing_header' };
      }
      expected = crypto.createHmac('sha256', secret).update(body).digest('hex');
      valid = safeCompare(expected, actual);
      status = valid ? 'pass' : 'fail';

    } else if (provider === 'mollie') {
      algorithm = 'hmac-sha256';
      header = lowerHeaders['x-mollie-signature'] ? 'x-mollie-signature' : 'x-mollie-signature-256';
      actual = lowerHeaders[header] || '';
      if (!actual) {
        return { provider, valid: false, expected: '', actual: '', algorithm, header: 'x-mollie-signature', status: 'missing_header' };
      }
      expected = crypto.createHmac('sha256', secret).update(body).digest('hex');
      valid = safeCompare(expected, actual);
      status = valid ? 'pass' : 'fail';

    } else if (provider === 'twilio') {
      algorithm = 'hmac-sha1';
      header = 'x-twilio-signature';
      actual = lowerHeaders['x-twilio-signature'] || '';
      if (!actual) {
        return { provider, valid: false, expected: '', actual: '', algorithm, header, status: 'missing_header' };
      }
      const host = lowerHeaders['host'] || 'localhost';
      const proto = lowerHeaders['x-forwarded-proto'] || 'https';
      const url = lowerHeaders['x-original-url'] || lowerHeaders['x-rewrite-url'] || '/';
      const validationUrl = `${proto}://${host}${url}`;
      
      const params: Record<string, string> = {};
      if (body.length > 0) {
        const parsed = new URLSearchParams(body.toString('utf8'));
        for (const [k, v] of parsed.entries()) {
          params[k] = v;
        }
      }
      const sortedKeys = Object.keys(params).sort();
      let twilioString = validationUrl;
      for (const k of sortedKeys) {
        twilioString += `${k}${params[k]}`;
      }
      expected = crypto.createHmac('sha1', secret).update(twilioString).digest('base64');
      valid = safeCompare(expected, actual);
      status = valid ? 'pass' : 'fail';
    }
  } catch (error: any) {
    valid = false;
    status = 'fail';
  }

  return { provider, valid, expected, actual, algorithm, header, status };
}
