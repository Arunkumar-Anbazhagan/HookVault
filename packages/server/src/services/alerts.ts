import { query } from '../db/pool.js';
import { RequestRow } from './search.js';

export interface AlertRule {
  id: string;
  endpoint_id: string;
  name: string;
  condition_type: 'header_match' | 'body_contains' | 'error_count';
  condition_value: any;
  notify_type: 'email' | 'webhook';
  notify_target: string;
  enabled: boolean;
}

export class AlertService {
  async evaluateRequest(endpointId: string, request: RequestRow): Promise<void> {
    try {
      const { rows: rules } = await query(
        'SELECT * FROM alert_rules WHERE endpoint_id = $1 AND enabled = true',
        [endpointId]
      );

      for (const rule of rules as AlertRule[]) {
        let triggered = false;

        if (rule.condition_type === 'header_match') {
          const { key, value } = rule.condition_value;
          if (key && request.headers_json) {
            const headerVal = request.headers_json[key.toLowerCase()];
            if (headerVal === value || (!value && headerVal !== undefined)) {
              triggered = true;
            }
          }
        } else if (rule.condition_type === 'body_contains') {
          const { text } = rule.condition_value;
          if (text && request.body_raw) {
            const bodyStr = request.body_raw.toString('utf8');
            if (bodyStr.includes(text)) {
              triggered = true;
            }
          }
        } else if (rule.condition_type === 'error_count') {
          // Check error count over a window
          const { threshold = 5, windowMinutes = 60 } = rule.condition_value;
          const { rows } = await query(
            `SELECT COUNT(*)::int as error_count FROM requests
             WHERE endpoint_id = $1
               AND received_at > now() - ($2 || ' minutes')::interval
               AND headers_json->>'x-error' IS NOT NULL`,
            [endpointId, windowMinutes.toString()]
          );
          if (rows[0]?.error_count >= threshold) {
            triggered = true;
          }
        }

        if (triggered) {
          await this.notify(rule, request);
        }
      }
    } catch (err) {
      console.error(`Error evaluating alerts for endpoint ${endpointId}:`, err);
    }
  }

  async notify(rule: AlertRule, request: RequestRow): Promise<void> {
    try {
      if (rule.notify_type === 'email') {
        // Email sending requires SMTP config — log for v1
        console.log(
          `[ALERT] Email notification to ${rule.notify_target} — ` +
          `Rule "${rule.name}" triggered on endpoint ${rule.endpoint_id} ` +
          `by request ${request.id}`
        );
      } else if (rule.notify_type === 'webhook') {
        await fetch(rule.notify_target, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            alert: {
              id: rule.id,
              name: rule.name,
              condition_type: rule.condition_type,
            },
            request: {
              id: request.id,
              method: request.method,
              path: request.path,
              source_ip: request.source_ip,
              received_at: request.received_at,
            },
            triggered_at: new Date().toISOString(),
          }),
        });
      }
    } catch (error) {
      console.error(`Failed to notify for alert rule ${rule.id}:`, error);
    }
  }
}
