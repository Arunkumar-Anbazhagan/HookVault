import { query } from '../db/pool.js';

export interface SearchFilters {
  method?: string;
  path?: string;
  fromDate?: string;
  toDate?: string;
  headerKey?: string;
  headerValue?: string;
  query?: string;
  signature_status?: string;
  page?: number;
  limit?: number;
}

export interface RequestRow {
  id: string;
  endpoint_id: string;
  method: string;
  path: string;
  query_params: any;
  headers_json: any;
  body_raw: Buffer;
  source_ip: string;
  received_at: Date;
  signature_status?: string | null;
  signature_details?: any;
  expires_at?: Date | null;
}

export class SearchService {
  async searchRequests(endpointId: string, filters: SearchFilters): Promise<{ requests: RequestRow[], total: number }> {
    let sql = `SELECT * FROM requests WHERE endpoint_id = $1 AND (expires_at IS NULL OR expires_at > now())`;
    let countSql = `SELECT COUNT(*) as total FROM requests WHERE endpoint_id = $1 AND (expires_at IS NULL OR expires_at > now())`;
    const params: any[] = [endpointId];
    let paramIndex = 2;

    if (filters.method) {
      sql += ` AND method = $${paramIndex}`;
      countSql += ` AND method = $${paramIndex}`;
      params.push(filters.method.toUpperCase());
      paramIndex++;
    }
    if (filters.signature_status) {
      sql += ` AND signature_status = $${paramIndex}`;
      countSql += ` AND signature_status = $${paramIndex}`;
      params.push(filters.signature_status.toLowerCase());
      paramIndex++;
    }
    if (filters.path) {
      sql += ` AND path ILIKE $${paramIndex}`;
      countSql += ` AND path ILIKE $${paramIndex}`;
      params.push(`%${filters.path}%`);
      paramIndex++;
    }
    if (filters.fromDate) {
      sql += ` AND received_at >= $${paramIndex}`;
      countSql += ` AND received_at >= $${paramIndex}`;
      params.push(new Date(filters.fromDate));
      paramIndex++;
    }
    if (filters.toDate) {
      sql += ` AND received_at <= $${paramIndex}`;
      countSql += ` AND received_at <= $${paramIndex}`;
      params.push(new Date(filters.toDate));
      paramIndex++;
    }
    if (filters.headerKey && filters.headerValue) {
      sql += ` AND headers_json ? $${paramIndex} AND headers_json->>$${paramIndex} = $${paramIndex + 1}`;
      countSql += ` AND headers_json ? $${paramIndex} AND headers_json->>$${paramIndex} = $${paramIndex + 1}`;
      params.push(filters.headerKey, filters.headerValue);
      paramIndex += 2;
    } else if (filters.headerKey) {
      sql += ` AND headers_json ? $${paramIndex}`;
      countSql += ` AND headers_json ? $${paramIndex}`;
      params.push(filters.headerKey);
      paramIndex++;
    }
    if (filters.query) {
      sql += ` AND body_tsvector @@ plainto_tsquery('english', $${paramIndex})`;
      countSql += ` AND body_tsvector @@ plainto_tsquery('english', $${paramIndex})`;
      params.push(filters.query);
      paramIndex++;
    }

    const limit = filters.limit || 50;
    const page = filters.page || 1;
    const offset = (page - 1) * limit;

    sql += ` ORDER BY received_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    const queryParams = [...params, limit, offset];

    const [requestsRes, countRes] = await Promise.all([
      query(sql, queryParams),
      query(countSql, params)
    ]);

    return {
      requests: requestsRes.rows,
      total: parseInt(countRes.rows[0].total, 10)
    };
  }
}
