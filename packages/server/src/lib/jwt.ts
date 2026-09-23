function base64urlDecode(str: string): string {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  return Buffer.from(base64, 'base64').toString('utf-8');
}

export function decodeJwt(token: string): { header: any, payload: any, signature: string, expired: boolean } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }

    const header = JSON.parse(base64urlDecode(parts[0]));
    const payload = JSON.parse(base64urlDecode(parts[1]));
    const signature = parts[2];

    let expired = false;
    if (payload.exp) {
      expired = (Date.now() >= payload.exp * 1000);
    }

    return { header, payload, signature, expired };
  } catch {
    return null;
  }
}
