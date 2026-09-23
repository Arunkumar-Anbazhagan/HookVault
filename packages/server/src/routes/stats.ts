import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { query } from '../db/pool.js';

const VALID_PERIODS: Record<string, string> = {
  '1h': '1 hour',
  '24h': '24 hours',
  '7d': '7 days',
  '30d': '30 days',
};

export default async function statsRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/api/endpoints/:endpointId/stats',
    async (
      request: FastifyRequest<{
        Params: { endpointId: string };
        Querystring: { period?: string };
      }>,
      reply: FastifyReply
    ) => {
      const { endpointId } = request.params;
      const period = request.query.period || '24h';
      const interval = VALID_PERIODS[period] || '24 hours';

      // Determine bucket size based on period
      const bucket = period === '1h' ? 'minute' : 'hour';

      try {
        // Timeseries data — parameterized interval via a lookup (not interpolated)
        const { rows: timeseries } = await query(
          `SELECT date_trunc($1, received_at) as bucket, COUNT(*)::int as count
           FROM requests
           WHERE endpoint_id = $2 AND received_at > now() - $3::interval
           GROUP BY bucket ORDER BY bucket`,
          [bucket, endpointId, interval]
        );

        // Method distribution
        const { rows: methods } = await query(
          `SELECT method, COUNT(*)::int as count
           FROM requests
           WHERE endpoint_id = $1 AND received_at > now() - $2::interval
           GROUP BY method ORDER BY count DESC`,
          [endpointId, interval]
        );

        // Top source IPs
        const { rows: ips } = await query(
          `SELECT source_ip, COUNT(*)::int as count
           FROM requests
           WHERE endpoint_id = $1 AND received_at > now() - $2::interval
           GROUP BY source_ip ORDER BY count DESC LIMIT 10`,
          [endpointId, interval]
        );

        // Top user agents
        const { rows: userAgents } = await query(
          `SELECT headers_json->>'user-agent' as user_agent, COUNT(*)::int as count
           FROM requests
           WHERE endpoint_id = $1 AND received_at > now() - $2::interval
             AND headers_json->>'user-agent' IS NOT NULL
           GROUP BY user_agent ORDER BY count DESC LIMIT 10`,
          [endpointId, interval]
        );

        // Aggregate stats
        const { rows: agg } = await query(
          `SELECT
             AVG(body_size)::int as avg_size,
             COUNT(*)::int as total_count,
             MAX(received_at) as last_received
           FROM requests
           WHERE endpoint_id = $1 AND received_at > now() - $2::interval`,
          [endpointId, interval]
        );

        return reply.send({
          period,
          timeseries,
          top_methods: methods,
          top_ips: ips,
          top_user_agents: userAgents,
          average_size: agg[0]?.avg_size || 0,
          total_count: agg[0]?.total_count || 0,
          last_received: agg[0]?.last_received || null,
        });
      } catch (err: any) {
        return reply.status(500).send({ error: 'Stats query failed', details: err.message });
      }
    }
  );
}
