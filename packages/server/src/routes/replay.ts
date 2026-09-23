import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { query } from '../db/pool.js';
import { ReplayService } from '../services/replay.js';

export default async function replayRoutes(fastify: FastifyInstance) {
  const replayService = new ReplayService();

  fastify.post('/api/requests/:id/replay', async (request: FastifyRequest<{ Params: { id: string }, Body: { destination: string, modifications?: any, count?: number, delayMs?: number } }>, reply: FastifyReply) => {
    const { id } = request.params;
    const { destination, modifications, count = 1, delayMs = 0 } = request.body;
    
    if (!destination || !destination.startsWith('http')) {
      return reply.status(400).send({ error: 'Invalid destination URL' });
    }

    try {
      const replays = [];
      for (let i = 0; i < count; i++) {
        if (i > 0 && delayMs > 0) {
          await new Promise(res => setTimeout(res, delayMs));
        }
        const result = await replayService.replayRequest(id, destination, modifications);
        replays.push(result);
      }
      return reply.send({ replays });
    } catch (err: any) {
      return reply.status(500).send({ error: 'Replay failed', details: err.message });
    }
  });

  fastify.post('/api/replay/scenario', async (request: FastifyRequest<{ Body: { requestIds: string[], destination: string, intervalMs: number } }>, reply: FastifyReply) => {
    const { requestIds, destination, intervalMs } = request.body;
    
    try {
      const results = await replayService.replayScenario(requestIds, destination, intervalMs);
      return reply.send(results);
    } catch (err: any) {
      return reply.status(500).send({ error: 'Scenario replay failed', details: err.message });
    }
  });

  fastify.post('/api/endpoints/:endpointId/test-webhook', async (request: FastifyRequest<{ Params: { endpointId: string }, Body: { provider: string } }>, reply: FastifyReply) => {
    const { endpointId } = request.params;
    const { provider } = request.body;
    
    try {
      await replayService.fireTestWebhook(endpointId, provider);
      return reply.send({ sent: true, provider });
    } catch (err: any) {
      return reply.status(500).send({ error: 'Test webhook failed', details: err.message });
    }
  });

  fastify.get('/api/requests/:requestId/replays', async (request: FastifyRequest<{ Params: { requestId: string } }>, reply: FastifyReply) => {
    const { requestId } = request.params;
    const { rows } = await query('SELECT * FROM replays WHERE request_id = $1 ORDER BY created_at DESC', [requestId]);
    return reply.send(rows);
  });
}
