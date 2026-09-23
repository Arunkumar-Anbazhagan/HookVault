import { query } from '../db/pool.js';
import crypto from 'crypto';
import { extractSenderEventId, computeDedupeHash } from '../lib/hash.js';
import { generateSearchText } from '../lib/bodyParser.js';
import { WebSocketManager } from '../ws/realtime.js';
import { verifyCustomHmac } from './signature.js';

export interface CaptureData {
  id?: string;
  method: string;
  path: string;
  query: Record<string, any>;
  headers: Record<string, string>;
  body: Buffer;
  sourceIp: string;
  tlsVersion?: string;
  tlsCipher?: string;
}

export class CaptureService {
  constructor(private wsManager: WebSocketManager) {}

  async captureRequest(endpointId: string, data: CaptureData): Promise<void> {
    try {
      // 1. Fetch endpoint configuration (path_token, HMAC settings, and TTL)
      const endpointRes = await query(
        `SELECT path_token, hmac_secret, hmac_header, hmac_algorithm, hmac_encoding, hmac_prefix, requests_ttl_seconds 
         FROM endpoints WHERE id = $1`,
        [endpointId]
      );

      if (endpointRes.rows.length === 0) {
        return;
      }
      const endpoint = endpointRes.rows[0];

      // Ensure body is a Buffer
      const rawBody = data.body;
      const bodyBuffer = Buffer.isBuffer(rawBody)
        ? rawBody
        : typeof rawBody === 'string'
        ? Buffer.from(rawBody)
        : Buffer.from(JSON.stringify(rawBody || ''));

      // 2. Perform HMAC signature verification if configured for this bin
      let signatureStatus: string | null = null;
      let signatureDetails: any = null;

      if (endpoint.hmac_secret && endpoint.hmac_header) {
        const result = verifyCustomHmac(bodyBuffer, data.headers, {
          secret: endpoint.hmac_secret,
          headerName: endpoint.hmac_header,
          algorithm: endpoint.hmac_algorithm || 'sha256',
          encoding: (endpoint.hmac_encoding as 'hex' | 'base64') || 'hex',
          prefix: endpoint.hmac_prefix || '',
        });
        signatureStatus = result.status;
        signatureDetails = result;
      }

      // 3. Compute TTL expiry if configured
      let expiresAt: Date | null = null;
      if (endpoint.requests_ttl_seconds && endpoint.requests_ttl_seconds > 0) {
        expiresAt = new Date(Date.now() + endpoint.requests_ttl_seconds * 1000);
      }

      const senderEventId = extractSenderEventId(data.headers);
      const timestamp = Date.now();

      const dedupeHash = senderEventId
        ? crypto.createHash('sha256').update(senderEventId).digest('hex')
        : computeDedupeHash(bodyBuffer, timestamp);

      const searchText = generateSearchText(bodyBuffer, data.headers['content-type'] || '');
      const bodySize = bodyBuffer.length;
      const contentType = data.headers['content-type'] || null;
      const requestId = data.id || crypto.randomUUID();

      const res = await query(
        `INSERT INTO requests (
          id, endpoint_id, method, path, query_json, headers_json, body_raw,
          body_size, content_type, source_ip, tls_version, tls_cipher,
          dedupe_hash, sender_event_id, body_tsvector, received_at,
          signature_status, signature_details, expires_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7,
          $8, $9, $10, $11, $12,
          $13, $14, to_tsvector('english', $15), now(),
          $16, $17, $18
        ) ON CONFLICT (endpoint_id, dedupe_hash) DO NOTHING RETURNING *`,
        [
          requestId, endpointId, data.method, data.path,
          JSON.stringify(data.query || {}),
          JSON.stringify(data.headers),
          bodyBuffer,
          bodySize, contentType, data.sourceIp,
          data.tlsVersion || null, data.tlsCipher || null,
          dedupeHash, senderEventId,
          searchText,
          signatureStatus,
          signatureDetails ? JSON.stringify(signatureDetails) : null,
          expiresAt,
        ]
      );

      if (res.rowCount && res.rowCount > 0) {
        const row = res.rows[0];

        if (endpoint.path_token) {
          this.wsManager.broadcast(endpoint.path_token, {
            type: 'new_request',
            data: {
              id: row.id,
              endpoint_id: endpointId,
              method: data.method,
              path: data.path,
              content_type: contentType,
              body_size: bodySize,
              source_ip: data.sourceIp,
              received_at: row.received_at,
              headers_json: data.headers,
              signature_status: signatureStatus,
              expires_at: expiresAt,
            },
          });
        }
      }
    } catch (error) {
      console.error(`Error capturing request for endpoint ${endpointId}:`, error);
    }
  }
}

// In-process async capture queue
interface QueueItem {
  captureService: CaptureService;
  endpointId: string;
  data: CaptureData;
}

const captureQueue: QueueItem[] = [];
let activeWorkers = 0;
const MAX_WORKERS = 10;

async function processQueue(): Promise<void> {
  if (activeWorkers >= MAX_WORKERS || captureQueue.length === 0) {
    return;
  }

  activeWorkers++;
  const item = captureQueue.shift();

  if (item) {
    try {
      await item.captureService.captureRequest(item.endpointId, item.data);
    } catch (err) {
      console.error('Error processing queued capture:', err);
    }
  }

  activeWorkers--;

  if (captureQueue.length > 0) {
    setImmediate(processQueue);
  }
}

export function enqueueCapture(
  captureService: CaptureService,
  endpointId: string,
  data: CaptureData
): void {
  captureQueue.push({ captureService, endpointId, data });
  setImmediate(processQueue);
}
