import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

// Custom metrics
const requestsFailed = new Counter('requests_failed');
const requestSuccess = new Rate('request_success');
const requestDuration = new Trend('request_duration');

// Test configuration
export const options = {
  scenarios: {
    sustained_load: {
      executor: 'constant-arrival-rate',
      rate: 1000,           // 1000 requests per second
      timeUnit: '1s',
      duration: '30s',
      preAllocatedVUs: 100,
      maxVUs: 200,
    },
    burst: {
      executor: 'shared-iterations',
      vus: 100,
      iterations: 1000,
      startTime: '35s',     // After sustained load
      maxDuration: '10s',
    },
  },
  thresholds: {
    http_req_duration: ['p(99)<100'],  // 99th percentile < 100ms
    request_success: ['rate>0.999'],   // 99.9% success rate
    requests_failed: ['count<5'],      // Max 5 failures allowed
  },
};

// The endpoint token - set via environment variable
const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';
const TOKEN = __ENV.ENDPOINT_TOKEN || 'test-token';

export default function () {
  // Varied payloads to simulate real webhooks
  const payloads = [
    { type: 'stripe', event: 'checkout.session.completed', data: { id: `cs_${Date.now()}`, amount: 2000 } },
    { type: 'github', event: 'push', ref: 'refs/heads/main', commits: [{ id: `${Date.now()}`, message: 'test' }] },
    { type: 'shopify', topic: 'orders/create', order: { id: Date.now(), total: '49.99' } },
  ];
  
  const payload = JSON.stringify(payloads[Math.floor(Math.random() * payloads.length)]);
  
  const params = {
    headers: {
      'Content-Type': 'application/json',
      'X-Request-Id': `k6-${__VU}-${__ITER}-${Date.now()}`,
    },
  };

  const res = http.post(`${BASE_URL}/c/${TOKEN}`, payload, params);
  
  const success = check(res, {
    'status is 200': (r) => r.status === 200,
    'response has received': (r) => r.json('received') === true,
    'response time < 50ms': (r) => r.timings.duration < 50,
  });

  if (!success) {
    requestsFailed.add(1);
  }
  requestSuccess.add(success ? 1 : 0);
  requestDuration.add(res.timings.duration);
}

export function handleSummary(data) {
  const totalRequests = data.metrics.http_reqs.values.count;
  const failedRequests = data.metrics.requests_failed ? data.metrics.requests_failed.values.count : 0;
  const p99 = data.metrics.http_req_duration.values['p(99)'];
  
  console.log(`\n========== HOOKVAULT LOAD TEST RESULTS ==========`);
  console.log(`Total Requests: ${totalRequests}`);
  console.log(`Failed Requests: ${failedRequests}`);
  console.log(`Success Rate: ${((totalRequests - failedRequests) / totalRequests * 100).toFixed(2)}%`);
  console.log(`p99 Latency: ${p99.toFixed(2)}ms`);
  console.log(`Lost Requests: ${failedRequests}`);
  console.log(`================================================\n`);
  
  return {
    stdout: JSON.stringify(data, null, 2),
  };
}
