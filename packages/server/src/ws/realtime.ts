import { FastifyInstance } from 'fastify';
import { WebSocket } from 'ws';

export class WebSocketManager {
  private subscribers: Map<string, Set<WebSocket>> = new Map();

  registerClient(pathToken: string, ws: WebSocket): void {
    if (!this.subscribers.has(pathToken)) {
      this.subscribers.set(pathToken, new Set());
    }
    this.subscribers.get(pathToken)!.add(ws);
  }

  removeClient(pathToken: string, ws: WebSocket): void {
    const subs = this.subscribers.get(pathToken);
    if (subs) {
      subs.delete(ws);
      if (subs.size === 0) {
        this.subscribers.delete(pathToken);
      }
    }
  }

  broadcast(pathToken: string, request: any): void {
    const subs = this.subscribers.get(pathToken);
    if (subs) {
      const payload = JSON.stringify({ type: 'new_request', data: request });
      for (const ws of subs) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(payload);
        }
      }
    }
  }

  handleConnection(ws: WebSocket, pathToken: string): void {
    this.registerClient(pathToken, ws);
    
    ws.send(JSON.stringify({ type: 'connected', endpointId: pathToken }));

    const pingInterval = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping();
      }
    }, 30000);

    ws.on('close', () => {
      clearInterval(pingInterval);
      this.removeClient(pathToken, ws);
    });

    ws.on('error', (err) => {
      console.error(`WebSocket error for ${pathToken}:`, err);
      clearInterval(pingInterval);
      this.removeClient(pathToken, ws);
    });
  }
}

export function registerWebSocketRoutes(fastify: FastifyInstance, wsManager: WebSocketManager): void {
  // @ts-ignore - Assuming @fastify/websocket is registered on the fastify instance
  fastify.get('/ws/endpoints/:pathToken', { websocket: true }, (connection, req) => {
    const { pathToken } = req.params as { pathToken: string };
    // The connection object from @fastify/websocket has a socket property
    wsManager.handleConnection(connection.socket, pathToken);
  });
}
