import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import crypto from 'crypto';
import { query } from '../db/pool.js';
import { generatePathToken } from '../lib/id.js';
import { verifyToken } from './auth.js';
import { verifyCustomHmac } from '../services/signature.js';

interface EndpointConfigBody {
  name?: string;
  description?: string;
  secret?: string;
  response_status?: number;
  response_headers?: Record<string, string>;
  response_body?: string;
  hmac_secret?: string;
  hmac_header?: string;
  hmac_algorithm?: string;
  hmac_encoding?: string;
  hmac_prefix?: string;
  requests_ttl_seconds?: number | null;
}

export default async function endpointRoutes(fastify: FastifyInstance) {
  fastify.post('/api/endpoints', async (request: FastifyRequest<{ Body: EndpointConfigBody }>, reply: FastifyReply) => {
    const {
      name,
      description,
      secret,
      response_status = 200,
      response_headers = {},
      response_body = '{"received":true}',
      hmac_secret,
      hmac_header,
      hmac_algorithm = 'sha256',
      hmac_encoding = 'hex',
      hmac_prefix = '',
      requests_ttl_seconds = null
    } = request.body || {};

    const pathToken = generatePathToken();
    const endpointId = crypto.randomUUID();

    let ownerId: string | null = null;
    const authHeader = request.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const decoded = verifyToken(authHeader.substring(7));
      if (decoded) {
        ownerId = decoded.userId;
      }
    }
    
    const { rows } = await query(
      `INSERT INTO endpoints (
        id, owner_id, path_token, name, description, secret,
        response_status, response_headers, response_body,
        hmac_secret, hmac_header, hmac_algorithm, hmac_encoding, hmac_prefix,
        requests_ttl_seconds, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, now()) 
      RETURNING *`,
      [
        endpointId,
        ownerId,
        pathToken,
        name || null,
        description || null,
        secret || null,
        response_status,
        JSON.stringify(response_headers || {}),
        response_body,
        hmac_secret || null,
        hmac_header || null,
        hmac_algorithm,
        hmac_encoding,
        hmac_prefix,
        requests_ttl_seconds
      ]
    );

    const endpoint = rows[0];
    return reply.status(201).send({
      ...endpoint,
      url: `/c/${endpoint.path_token}`
    });
  });

  fastify.get('/api/endpoints', async (request: FastifyRequest<{ Querystring: { include_archived?: string } }>, reply: FastifyReply) => {
    const includeArchived = request.query.include_archived === 'true';
    
    let sql = 'SELECT id, path_token, name, response_status, hmac_header, requests_ttl_seconds, created_at, archived_at, (SELECT COUNT(*) FROM requests WHERE endpoint_id = endpoints.id AND (expires_at IS NULL OR expires_at > now())) as request_count FROM endpoints WHERE deleted_at IS NULL';
    if (!includeArchived) {
      sql += ' AND archived_at IS NULL';
    }
    sql += ' ORDER BY created_at DESC';

    const { rows } = await query(sql);
    return reply.send(rows);
  });

  fastify.get('/api/endpoints/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const { id } = request.params;
    const { rows } = await query(
      'SELECT *, (SELECT COUNT(*) FROM requests WHERE endpoint_id = endpoints.id AND (expires_at IS NULL OR expires_at > now())) as request_count FROM endpoints WHERE id = $1 AND deleted_at IS NULL',
      [id]
    );

    if (rows.length === 0) {
      return reply.status(404).send({ error: 'Endpoint not found' });
    }

    return reply.send(rows[0]);
  });

  fastify.patch('/api/endpoints/:id', async (request: FastifyRequest<{ Params: { id: string }, Body: EndpointConfigBody }>, reply: FastifyReply) => {
    const { id } = request.params;
    const {
      name,
      description,
      secret,
      response_status,
      response_headers,
      response_body,
      hmac_secret,
      hmac_header,
      hmac_algorithm,
      hmac_encoding,
      hmac_prefix,
      requests_ttl_seconds
    } = request.body;
    
    const { rows } = await query(
      `UPDATE endpoints 
       SET name = COALESCE($1, name),
           description = COALESCE($2, description),
           secret = COALESCE($3, secret),
           response_status = COALESCE($4, response_status),
           response_headers = CASE WHEN $5::jsonb IS NOT NULL THEN $5::jsonb ELSE response_headers END,
           response_body = COALESCE($6, response_body),
           hmac_secret = CASE WHEN $7::text IS NOT NULL THEN $7::text ELSE hmac_secret END,
           hmac_header = CASE WHEN $8::text IS NOT NULL THEN $8::text ELSE hmac_header END,
           hmac_algorithm = COALESCE($9, hmac_algorithm),
           hmac_encoding = COALESCE($10, hmac_encoding),
           hmac_prefix = COALESCE($11, hmac_prefix),
           requests_ttl_seconds = CASE WHEN $12::int IS NOT NULL THEN $12::int ELSE requests_ttl_seconds END
       WHERE id = $13 AND deleted_at IS NULL 
       RETURNING *`,
      [
        name,
        description,
        secret,
        response_status,
        response_headers ? JSON.stringify(response_headers) : null,
        response_body,
        hmac_secret !== undefined ? hmac_secret : null,
        hmac_header !== undefined ? hmac_header : null,
        hmac_algorithm,
        hmac_encoding,
        hmac_prefix,
        requests_ttl_seconds !== undefined ? requests_ttl_seconds : null,
        id
      ]
    );

    if (rows.length === 0) {
      return reply.status(404).send({ error: 'Endpoint not found' });
    }

    return reply.send(rows[0]);
  });

  fastify.post('/api/endpoints/:id/reverify', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const { id } = request.params;

    const { rows: endpointRows } = await query(
      `SELECT hmac_secret, hmac_header, hmac_algorithm, hmac_encoding, hmac_prefix 
       FROM endpoints WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    );

    if (endpointRows.length === 0) {
      return reply.status(404).send({ error: 'Endpoint not found' });
    }

    const endpoint = endpointRows[0];
    if (!endpoint.hmac_secret || !endpoint.hmac_header) {
      return reply.status(400).send({ error: 'HMAC secret and header must be configured for this endpoint' });
    }

    const { rows: requests } = await query(
      `SELECT id, body_raw, headers_json FROM requests WHERE endpoint_id = $1`,
      [id]
    );

    let updatedCount = 0;
    for (const req of requests) {
      const result = verifyCustomHmac(req.body_raw, req.headers_json, {
        secret: endpoint.hmac_secret,
        headerName: endpoint.hmac_header,
        algorithm: endpoint.hmac_algorithm || 'sha256',
        encoding: (endpoint.hmac_encoding as 'hex' | 'base64') || 'hex',
        prefix: endpoint.hmac_prefix || ''
      });

      await query(
        `UPDATE requests 
         SET signature_status = $1, signature_details = $2 
         WHERE id = $3`,
        [result.status, JSON.stringify(result), req.id]
      );
      updatedCount++;
    }

    return reply.send({ success: true, verifiedCount: updatedCount });
  });

  fastify.post('/api/endpoints/:id/rotate', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const { id } = request.params;
    const newPathToken = generatePathToken();
    
    const { rows } = await query(
      'UPDATE endpoints SET path_token = $1 WHERE id = $2 AND deleted_at IS NULL RETURNING id, path_token',
      [newPathToken, id]
    );

    if (rows.length === 0) {
      return reply.status(404).send({ error: 'Endpoint not found' });
    }

    return reply.send({
      id: rows[0].id,
      new_path_token: rows[0].path_token,
      url: `/c/${rows[0].path_token}`
    });
  });

  fastify.delete('/api/endpoints/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const { id } = request.params;
    const { rowCount } = await query('UPDATE endpoints SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL', [id]);
    
    if (rowCount === 0) {
      return reply.status(404).send({ error: 'Endpoint not found' });
    }
    
    return reply.status(204).send();
  });

  fastify.post('/api/endpoints/:id/archive', async (request: FastifyRequest<{ Params: { id: string }, Body: { archived: boolean } }>, reply: FastifyReply) => {
    const { id } = request.params;
    const { archived } = request.body;
    
    const { rows } = await query(
      'UPDATE endpoints SET archived_at = $1 WHERE id = $2 AND deleted_at IS NULL RETURNING *',
      [archived ? new Date() : null, id]
    );

    if (rows.length === 0) {
      return reply.status(404).send({ error: 'Endpoint not found' });
    }

    return reply.send(rows[0]);
  });
}
