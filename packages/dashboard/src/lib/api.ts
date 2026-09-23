export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';

export async function fetchApi(path: string, options: RequestInit = {}) {
  let token;
  if (typeof window !== 'undefined') {
    token = localStorage.getItem('token');
  }

  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_URL}/api${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorMsg = `API Error: ${response.status} ${response.statusText}`;
    try {
      const errJson = await response.json();
      if (errJson?.error) errorMsg = errJson.error;
    } catch {
      // ignore
    }
    throw new Error(errorMsg);
  }

  // Handle empty responses
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export const createEndpoint = (data: any) => fetchApi('/endpoints', { method: 'POST', body: JSON.stringify(data) });
export const listEndpoints = () => fetchApi('/endpoints');
export const getEndpoint = (id: string) => fetchApi(`/endpoints/${id}`);
export const updateEndpoint = (id: string, data: any) => fetchApi(`/endpoints/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const rotateEndpoint = (id: string) => fetchApi(`/endpoints/${id}/rotate`, { method: 'POST' });
export const deleteEndpoint = (id: string) => fetchApi(`/endpoints/${id}`, { method: 'DELETE' });
export const archiveEndpoint = (id: string, archived: boolean) => fetchApi(`/endpoints/${id}/archive`, { method: 'POST', body: JSON.stringify({ archived }) });
export const reverifyEndpoint = (id: string) => fetchApi(`/endpoints/${id}/reverify`, { method: 'POST' });

export const getRequests = (endpointId: string, filters: any = {}) => {
  const query = new URLSearchParams(filters).toString();
  return fetchApi(`/endpoints/${endpointId}/requests${query ? `?${query}` : ''}`);
};
export const getRequest = (id: string) => fetchApi(`/requests/${id}`);
export const getRawBody = (id: string) => fetchApi(`/requests/${id}/raw`);

export const verifySignature = (requestId: string, secret: string, provider?: string) => 
  fetchApi(`/requests/${requestId}/verify-signature`, { method: 'POST', body: JSON.stringify({ secret, provider }) });
  
export const decodePayload = (requestId: string, type?: string) => 
  fetchApi(`/requests/${requestId}/decode`, { method: 'POST', body: JSON.stringify({ type }) });

export const replayRequest = (requestId: string, destination: string, modifications?: any) => 
  fetchApi(`/requests/${requestId}/replay`, { method: 'POST', body: JSON.stringify({ destination, modifications }) });

export const fireTestWebhook = (endpointId: string, provider: string) => 
  fetchApi(`/endpoints/${endpointId}/test-webhook`, { method: 'POST', body: JSON.stringify({ provider }) });

export const getStats = (endpointId: string, period: string) => 
  fetchApi(`/endpoints/${endpointId}/stats?period=${period}`);

export const exportRequests = (endpointId: string, format: string) => 
  fetchApi(`/endpoints/${endpointId}/export?format=${format}`);

export const loginAnonymous = () => fetchApi('/auth/anonymous', { method: 'POST' });
export const loginGithub = (code: string) => fetchApi('/auth/github', { method: 'POST', body: JSON.stringify({ code }) });
export const getMe = () => fetchApi('/auth/me');
