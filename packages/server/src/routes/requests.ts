import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { query } from '../db/pool.js';
import { SearchService } from '../services/search.js';
import { ExportService } from '../services/export.js';
import { verifySignature } from '../services/signature.js';
import { decodeJwt } from '../lib/jwt.js';
import { detectContentType } from '../lib/bodyParser.js';

export default async function requestRoutes(fastify: FastifyInstance) {
  const searchService = new SearchService();
  const exportService = new ExportService();

  fastify.get('/api/endpoints/:endpointId/requests', async (request: FastifyRequest<{ Params: { endpointId: string }, Querystring: Record<string, string> }>, reply: FastifyReply) => {
    const { endpointId } = request.params;
    const filters = request.query as any;
    
    try {
      const result = await searchService.searchRequests(endpointId, filters);
      return reply.send(result);
    } catch (err: any) {
      return reply.status(500).send({ error: 'Search failed', details: err.message });
    }
  });

  fastify.get('/api/requests/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const { id } = request.params;
    const { rows } = await query('SELECT * FROM requests WHERE id = $1', [id]);
    
    if (rows.length === 0) {
      return reply.status(404).send({ error: 'Request not found' });
    }
    
    const reqData = rows[0];
    const ct = reqData.content_type;
    const bodyBuffer = reqData.body_raw;
    const typeInfo = detectContentType(ct, bodyBuffer);
    
    let parsedBody = null;
    let base64Body = null;
    
    if (typeInfo.isText) {
      parsedBody = bodyBuffer ? bodyBuffer.toString('utf8') : null;
    } else {
      base64Body = bodyBuffer ? bodyBuffer.toString('base64') : null;
    }

    return reply.send({
      ...reqData,
      body_raw: base64Body || parsedBody,
      body_parsed: parsedBody,
      is_binary: !typeInfo.isText
    });
  });

  fastify.get('/api/requests/:id/raw', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const { id } = request.params;
    const { rows } = await query('SELECT body_raw, content_type FROM requests WHERE id = $1', [id]);
    
    if (rows.length === 0) {
      return reply.status(404).send({ error: 'Request not found' });
    }
    
    reply.header('Content-Type', rows[0].content_type || 'application/octet-stream');
    reply.header('Content-Disposition', 'inline');
    return reply.send(rows[0].body_raw);
  });

  fastify.post('/api/requests/:id/verify-signature', async (request: FastifyRequest<{ Params: { id: string }, Body: { secret: string, provider?: string } }>, reply: FastifyReply) => {
    const { id } = request.params;
    const { secret, provider } = request.body;
    
    const { rows } = await query('SELECT body_raw, headers_json FROM requests WHERE id = $1', [id]);
    if (rows.length === 0) {
      return reply.status(404).send({ error: 'Request not found' });
    }
    
    try {
      const result = verifySignature(provider || '', rows[0].body_raw, rows[0].headers_json, secret);
      return reply.send(result);
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  });

  fastify.post('/api/requests/:id/decode', async (request: FastifyRequest<{ Params: { id: string }, Body: { type?: 'base64' | 'jwt' | 'url' } }>, reply: FastifyReply) => {
    const { id } = request.params;
    const { type } = request.body;
    
    const { rows } = await query('SELECT body_raw FROM requests WHERE id = $1', [id]);
    if (rows.length === 0) {
      return reply.status(404).send({ error: 'Request not found' });
    }
    
    const body = rows[0].body_raw?.toString('utf8') || '';
    
    if (type === 'base64') {
      try {
        const decoded = Buffer.from(body, 'base64').toString('utf8');
        return reply.send({ decoded, type: 'base64' });
      } catch (e) {
        return reply.status(400).send({ error: 'Invalid base64' });
      }
    }
    
    if (type === 'jwt') {
      try {
        const decoded = decodeJwt(body);
        return reply.send({ decoded, type: 'jwt' });
      } catch (e) {
        return reply.status(400).send({ error: 'Invalid jwt' });
      }
    }
    
    if (type === 'url') {
      try {
        const decoded = decodeURIComponent(body);
        return reply.send({ decoded, type: 'url' });
      } catch (e) {
        return reply.status(400).send({ error: 'Invalid url encoding' });
      }
    }
    
    return reply.status(400).send({ error: 'Unsupported decode type' });
  });

  fastify.get('/api/endpoints/:endpointId/export', async (request: FastifyRequest<{ Params: { endpointId: string }, Querystring: { format?: string } }>, reply: FastifyReply) => {
    const { endpointId } = request.params;
    const format = request.query.format || 'json';
    
    reply.header('Content-Type', 'application/octet-stream');
    reply.header('Content-Disposition', `attachment; filename="export-${endpointId}.${format}"`);
    
    // In a real implementation this would stream the DB results
    const stream = await exportService.exportRequests(endpointId, format);
    return reply.send(stream);
  });
}
