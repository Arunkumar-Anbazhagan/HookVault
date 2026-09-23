export interface ContentTypeResult {
  type: 'json' | 'xml' | 'form' | 'multipart' | 'text' | 'binary';
  parsed: any | null;
  isText: boolean;
}

export function detectContentType(
  contentType: string | undefined,
  body: Buffer
): ContentTypeResult {
  if (!body || body.length === 0) {
    return { type: 'text', parsed: null, isText: true };
  }

  const ct = contentType?.toLowerCase() || '';
  const bodyStr = body.toString('utf-8').trim();

  if (ct.includes('application/json') || bodyStr.startsWith('{') || bodyStr.startsWith('[')) {
    try {
      const parsed = JSON.parse(bodyStr);
      return { type: 'json', parsed, isText: true };
    } catch {
      // Ignore parse error, try next
    }
  }

  if (ct.includes('xml') || (bodyStr.startsWith('<') && ct.includes('xml'))) {
    return { type: 'xml', parsed: bodyStr, isText: true };
  }

  if (ct.includes('application/x-www-form-urlencoded')) {
    const parsed = Object.fromEntries(new URLSearchParams(bodyStr));
    return { type: 'form', parsed, isText: true };
  }

  if (ct.includes('multipart/form-data')) {
    return { type: 'multipart', parsed: null, isText: false };
  }

  if (ct.includes('text/')) {
    return { type: 'text', parsed: bodyStr, isText: true };
  }

  // Check if the body is valid UTF-8 text
  try {
    const decoded = body.toString('utf-8');
    const isValidText = !decoded.includes('\ufffd') && /^[\x20-\x7e\s]*$/.test(decoded.substring(0, 1000));
    if (isValidText) {
      return { type: 'text', parsed: decoded, isText: true };
    }
  } catch {
    // not valid text
  }

  return { type: 'binary', parsed: null, isText: false };
}

export function generateSearchText(body: Buffer, contentType: string | undefined): string {
  if (!body || body.length === 0) return '';

  const { type, parsed } = detectContentType(contentType, body);

  if (type === 'json' && parsed) {
    return JSON.stringify(parsed);
  }
  if (type === 'form' && parsed) {
    return Object.entries(parsed).map(([k, v]) => `${k} ${v}`).join(' ');
  }
  if (type === 'xml' || type === 'text') {
    return body.toString('utf-8');
  }
  return '';
}
