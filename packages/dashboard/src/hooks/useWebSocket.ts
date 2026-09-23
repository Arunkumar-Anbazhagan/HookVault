import { useState, useEffect, useRef, useCallback } from 'react';

export function useWebSocket(pathToken: string, onNewRequest?: (req: any) => void) {
  const [isConnected, setIsConnected] = useState(false);
  const [connectionState, setConnectionState] = useState<'connecting' | 'connected' | 'disconnected'>('disconnected');
  const [lastMessage, setLastMessage] = useState<any>(null);
  
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>();
  const backoffRef = useRef(1000);

  const connect = useCallback(() => {
    if (!pathToken) return;
    
    setConnectionState('connecting');
    const wsUrl = (process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8080') + `/ws/endpoints/${pathToken}`;
    const ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
      setIsConnected(true);
      setConnectionState('connected');
      backoffRef.current = 1000;
    };
    
    ws.onclose = () => {
      setIsConnected(false);
      setConnectionState('disconnected');
      
      reconnectTimeoutRef.current = setTimeout(() => {
        backoffRef.current = Math.min(backoffRef.current * 1.5, 30000);
        connect();
      }, backoffRef.current);
    };
    
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setLastMessage(data);
        
        if (data.type === 'new_request' && onNewRequest) {
          onNewRequest(data.data);
        }
      } catch (err) {
        console.error('Failed to parse WS message', err);
      }
    };
    
    wsRef.current = ws;
  }, [pathToken, onNewRequest]);

  useEffect(() => {
    connect();
    
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [connect]);

  return { isConnected, connectionState, lastMessage };
}
