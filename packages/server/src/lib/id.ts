import crypto from 'crypto';

const BASE62_CHARSET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

export function encodeBase62(buffer: Buffer): string {
  let value = BigInt(`0x${buffer.toString('hex')}`);
  let result = '';
  const base = BigInt(62);
  
  if (value === 0n) {
    return '0';
  }

  while (value > 0n) {
    const remainder = Number(value % base);
    result = BASE62_CHARSET[remainder] + result;
    value = value / base;
  }
  
  return result;
}

export function decodeBase62(str: string): Buffer {
  let value = 0n;
  const base = BigInt(62);
  
  for (let i = 0; i < str.length; i++) {
    const charIndex = BASE62_CHARSET.indexOf(str[i]);
    if (charIndex === -1) {
      throw new Error(`Invalid Base62 character: ${str[i]}`);
    }
    value = value * base + BigInt(charIndex);
  }
  
  let hex = value.toString(16);
  if (hex.length % 2 !== 0) {
    hex = '0' + hex;
  }
  return Buffer.from(hex, 'hex');
}

export function generatePathToken(): string {
  const buffer = crypto.randomBytes(16); // 128-bit
  const encoded = encodeBase62(buffer);
  return encoded.padStart(22, '0');
}
