import { query } from '../db/pool.js';
import crypto from 'crypto';

export interface ReplayModifications {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}

export interface ReplayResult {
  replayId: string;
  statusCode: number;
  responseHeaders: Record<string, string>;
  responseBody: string;
  duration: number;
  method?: string;
}

export class ReplayService {
  async replayRequest(
    requestId: string,
    destination: string,
    modifications?: ReplayModifications
  ): Promise<ReplayResult> {
    const { rows } = await query('SELECT * FROM requests WHERE id = $1', [requestId]);
    if (rows.length === 0) throw new Error('Request not found');
    const req = rows[0];

    const method = (modifications?.method || req.method || 'POST').toUpperCase();
    const headers: Record<string, string> = { ...(req.headers_json || {}) };
    if (modifications?.headers) {
      Object.assign(headers, modifications.headers);
    }
    // Remove host header to avoid conflicts with destination
    delete headers['host'];
    delete headers['Host'];

    const body = modifications?.body !== undefined
      ? modifications.body
      : (req.body_raw ? req.body_raw.toString('utf8') : '');

    const startTime = Date.now();
    let statusCode = 0;
    let responseHeaders: Record<string, string> = {};
    let responseBody = '';

    try {
      const res = await fetch(destination, {
        method,
        headers,
        body: ['GET', 'HEAD'].includes(method) ? undefined : body,
      });
      statusCode = res.status;
      res.headers.forEach((val, key) => (responseHeaders[key] = val));
      responseBody = await res.text();
    } catch (error: any) {
      responseBody = `Error: ${error.message}`;
    }

    const duration = Date.now() - startTime;

    // Persist replay record
    const insertRes = await query(
      `INSERT INTO replays (id, request_id, destination, status, response_code, response_headers, response_body, sent_at, completed_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, now(), now(), now()) RETURNING id`,
      [
        crypto.randomUUID(), requestId, destination,
        statusCode > 0 ? 'completed' : 'failed',
        statusCode || null,
        JSON.stringify(responseHeaders),
        responseBody,
      ]
    );

    return {
      replayId: insertRes.rows[0].id,
      statusCode,
      responseHeaders,
      responseBody,
      duration,
      method,
    };
  }

  async replayScenario(
    requestIds: string[],
    destination: string,
    intervalMs: number
  ): Promise<ReplayResult[]> {
    const results: ReplayResult[] = [];
    for (let i = 0; i < requestIds.length; i++) {
      const res = await this.replayRequest(requestIds[i], destination);
      results.push(res);
      if (intervalMs > 0 && i < requestIds.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, intervalMs));
      }
    }
    return results;
  }

  async fireTestWebhook(endpointId: string, provider: string): Promise<void> {
    // Look up the path_token for this endpoint
    const { rows } = await query('SELECT path_token FROM endpoints WHERE id = $1', [endpointId]);
    if (rows.length === 0) throw new Error('Endpoint not found');
    const pathToken = rows[0].path_token;

    const targetUrl = `http://localhost:8080/c/${pathToken}`;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    let payload: any;

    switch (provider) {
      case 'stripe':
        payload = {
          id: `evt_test_${Date.now()}`,
          object: 'event',
          type: 'checkout.session.completed',
          data: {
            object: {
              id: `cs_test_${Date.now()}`,
              object: 'checkout.session',
              amount_total: 2000,
              currency: 'usd',
              customer_email: 'test@example.com',
              payment_status: 'paid',
            },
          },
          created: Math.floor(Date.now() / 1000),
        };
        headers['Stripe-Signature'] = `t=${Math.floor(Date.now() / 1000)},v1=test_signature`;
        break;

      case 'github':
        payload = {
          ref: 'refs/heads/main',
          before: '0000000000000000000000000000000000000000',
          after: 'abc123def456',
          repository: {
            id: 12345,
            name: 'test-repo',
            full_name: 'user/test-repo',
          },
          pusher: { name: 'test-user', email: 'test@example.com' },
          commits: [
            {
              id: 'abc123def456',
              message: 'Test commit',
              timestamp: new Date().toISOString(),
              author: { name: 'Test User', email: 'test@example.com' },
            },
          ],
        };
        headers['X-GitHub-Event'] = 'push';
        headers['X-GitHub-Delivery'] = crypto.randomUUID();
        headers['X-Hub-Signature-256'] = 'sha256=test_signature';
        break;

      case 'shopify':
        payload = {
          id: Date.now(),
          email: 'customer@example.com',
          total_price: '49.99',
          currency: 'USD',
          line_items: [
            { title: 'Test Product', quantity: 1, price: '49.99' },
          ],
        };
        headers['X-Shopify-Topic'] = 'orders/create';
        headers['X-Shopify-Shop-Domain'] = 'test-store.myshopify.com';
        headers['X-Shopify-Hmac-SHA256'] = 'test_signature';
        break;

      case 'chargebee':
        payload = {
          id: `ev_${Date.now()}`,
          occurred_at: Math.floor(Date.now() / 1000),
          event_type: 'subscription_created',
          content: {
            subscription: {
              id: `sub_${Date.now()}`,
              status: 'active',
              plan_id: 'pro-monthly',
            },
          },
        };
        headers['X-Chargebee-Webhook-Signature'] = 'test_chargebee_signature';
        break;

      case 'mollie':
        payload = {
          id: `tr_${Date.now()}`,
          status: 'paid',
          amount: { value: '25.00', currency: 'EUR' },
        };
        headers['X-Mollie-Signature'] = 'test_mollie_signature';
        break;

      case 'slack':
        payload = {
          token: 'test_token',
          type: 'event_callback',
          event: {
            type: 'message',
            channel: 'C1234567',
            user: 'U1234567',
            text: 'Hello from HookVault test!',
            ts: `${Date.now() / 1000}`,
          },
          event_id: `Ev${Date.now()}`,
          event_time: Math.floor(Date.now() / 1000),
        };
        break;

      default:
        payload = {
          source: 'hookvault-test',
          message: 'Test webhook payload',
          timestamp: new Date().toISOString(),
        };
    }

    await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
  }
}
