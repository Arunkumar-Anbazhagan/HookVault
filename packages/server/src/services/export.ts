import { query } from '../db/pool.js';

export class ExportService {
  async exportRequests(endpointId: string, format: string): Promise<string> {
    switch (format) {
      case 'csv':
        return this.exportAsCsv(endpointId);
      case 'har':
        return this.exportAsHar(endpointId);
      case 'json':
      default:
        return this.exportAsJson(endpointId);
    }
  }

  async exportAsJson(endpointId: string): Promise<string> {
    const { rows } = await query(
      'SELECT * FROM requests WHERE endpoint_id = $1 ORDER BY received_at ASC',
      [endpointId]
    );
    const data = rows.map((r: any) => ({
      ...r,
      body_raw: r.body_raw ? r.body_raw.toString('base64') : null,
    }));
    return JSON.stringify(data, null, 2);
  }

  async exportAsCsv(endpointId: string): Promise<string> {
    const { rows } = await query(
      'SELECT * FROM requests WHERE endpoint_id = $1 ORDER BY received_at ASC',
      [endpointId]
    );

    const escCsv = (s: string) => `"${s.replace(/"/g, '""')}"`;

    let csv = 'id,method,path,content_type,body_size,source_ip,received_at,body_preview\n';
    for (const r of rows) {
      const ct = r.content_type || '';
      let preview = '';
      if (r.body_raw) {
        preview = r.body_raw.toString('utf8').substring(0, 500);
      }
      csv += [
        escCsv(r.id),
        escCsv(r.method),
        escCsv(r.path),
        escCsv(ct),
        r.body_size,
        escCsv(r.source_ip || ''),
        escCsv(r.received_at.toISOString()),
        escCsv(preview),
      ].join(',') + '\n';
    }
    return csv;
  }

  async exportAsHar(endpointId: string): Promise<string> {
    const { rows } = await query(
      'SELECT * FROM requests WHERE endpoint_id = $1 ORDER BY received_at ASC',
      [endpointId]
    );

    const entries = rows.map((r: any) => {
      const headers = Object.entries(r.headers_json || {}).map(([name, value]) => ({
        name,
        value: String(value),
      }));
      const queryString = Object.entries(r.query_json || {}).map(([name, value]) => ({
        name,
        value: String(value),
      }));

      return {
        startedDateTime: r.received_at.toISOString(),
        time: 0,
        request: {
          method: r.method,
          url: `http://localhost${r.path}`,
          httpVersion: 'HTTP/1.1',
          cookies: [],
          headers,
          queryString,
          postData: r.body_raw
            ? {
                mimeType: r.content_type || 'application/octet-stream',
                text: r.body_raw.toString('utf8'),
              }
            : undefined,
          headersSize: -1,
          bodySize: r.body_size,
        },
        response: {
          status: 200,
          statusText: 'OK',
          httpVersion: 'HTTP/1.1',
          cookies: [],
          headers: [{ name: 'Content-Type', value: 'application/json' }],
          content: {
            size: 19,
            mimeType: 'application/json',
            text: '{"received":true}',
          },
          redirectURL: '',
          headersSize: -1,
          bodySize: 19,
        },
        cache: {},
        timings: { send: 0, wait: 0, receive: 0 },
      };
    });

    const har = {
      log: {
        version: '1.2',
        creator: { name: 'HookVault', version: '1.0.0' },
        entries,
      },
    };
    return JSON.stringify(har, null, 2);
  }
}
