import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import crypto from 'crypto';
import { query } from '../db/pool.js';
import { config } from '../config.js';

function generateToken(userId: string): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({
    userId,
    exp: Math.floor(Date.now() / 1000) + (7 * 24 * 60 * 60) // 7 days
  })).toString('base64url');

  const signature = crypto
    .createHmac('sha256', config.JWT_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url');

  return `${header}.${payload}.${signature}`;
}

export function verifyToken(token: string): { userId: string } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [header, payload, signature] = parts;

    const expectedSignature = crypto
      .createHmac('sha256', config.JWT_SECRET)
      .update(`${header}.${payload}`)
      .digest('base64url');

    if (signature !== expectedSignature) return null;

    const decodedPayload = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (decodedPayload.exp && decodedPayload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }

    return { userId: decodedPayload.userId };
  } catch {
    return null;
  }
}

export default async function authRoutes(fastify: FastifyInstance) {
  // Anonymous auth — creates or finds user by device_id
  fastify.post('/api/auth/anonymous', async (request: FastifyRequest<{ Body: { device_id?: string } }>, reply: FastifyReply) => {
    const deviceId = request.body?.device_id || crypto.randomUUID();

    let { rows } = await query('SELECT * FROM users WHERE device_id = $1', [deviceId]);

    if (rows.length === 0) {
      const result = await query(
        'INSERT INTO users (id, display_name, device_id, created_at) VALUES ($1, $2, $3, now()) RETURNING *',
        [crypto.randomUUID(), 'Anonymous', deviceId]
      );
      rows = result.rows;
    }

    const user = rows[0];
    const token = generateToken(user.id);

    return reply.send({
      token,
      user: { id: user.id, display_name: user.display_name },
      device_id: deviceId,
    });
  });

  // GitHub OAuth stub
  fastify.post('/api/auth/github', async (request: FastifyRequest<{ Body: { code: string } }>, reply: FastifyReply) => {
    const githubId = `gh_${request.body.code}`;
    let { rows } = await query('SELECT * FROM users WHERE github_id = $1', [githubId]);

    if (rows.length === 0) {
      const result = await query(
        'INSERT INTO users (id, display_name, github_id, created_at) VALUES ($1, $2, $3, now()) RETURNING *',
        [crypto.randomUUID(), 'GitHub User', githubId]
      );
      rows = result.rows;
    }

    const user = rows[0];
    const token = generateToken(user.id);

    return reply.send({
      token,
      user: { id: user.id, display_name: user.display_name },
    });
  });

  // Get current user
  fastify.get('/api/auth/me', async (request: FastifyRequest, reply: FastifyReply) => {
    const authHeader = request.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return reply.status(401).send({ error: 'Unauthorized' });
    }

    const token = authHeader.substring(7);
    const decoded = verifyToken(token);

    if (!decoded) {
      return reply.status(401).send({ error: 'Invalid or expired token' });
    }

    const { rows } = await query('SELECT id, display_name, email FROM users WHERE id = $1', [decoded.userId]);
    if (rows.length === 0) {
      return reply.status(404).send({ error: 'User not found' });
    }

    return reply.send({ user: rows[0] });
  });
}
