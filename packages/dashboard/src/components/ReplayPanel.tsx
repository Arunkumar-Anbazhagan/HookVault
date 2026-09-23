'use client';

import { useState, useEffect } from 'react';
import { replayRequest } from '@/lib/api';

export default function ReplayPanel({ request }: { request: any }) {
  const [destination, setDestination] = useState('http://localhost:3000/api/webhook');
  const [method, setMethod] = useState(request?.method || 'POST');
  const [body, setBody] = useState('');
  const [headers, setHeaders] = useState<Array<{ key: string; value: string }>>([]);
  const [newHeaderKey, setNewHeaderKey] = useState('');
  const [newHeaderVal, setNewHeaderVal] = useState('');

  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<any>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('hookvault_last_replay_url');
      if (saved) setDestination(saved);
    }
  }, []);

  useEffect(() => {
    if (request) {
      setMethod(request.method || 'POST');
      const rawBody = request.body_parsed || request.body_raw || '';
      if (typeof rawBody === 'object') {
        setBody(JSON.stringify(rawBody, null, 2));
      } else {
        setBody(rawBody);
      }

      // Populate headers
      if (request.headers_json) {
        const headerList = Object.entries(request.headers_json)
          .filter(([k]) => k.toLowerCase() !== 'host')
          .map(([key, value]) => ({ key, value: String(value) }));
        setHeaders(headerList);
      }
    }
  }, [request]);

  const addHeader = () => {
    if (!newHeaderKey.trim()) return;
    setHeaders([...headers, { key: newHeaderKey.trim(), value: newHeaderVal.trim() }]);
    setNewHeaderKey('');
    setNewHeaderVal('');
  };

  const removeHeader = (index: number) => {
    setHeaders(headers.filter((_, i) => i !== index));
  };

  const updateHeader = (index: number, val: string) => {
    const updated = [...headers];
    updated[index].value = val;
    setHeaders(updated);
  };

  const formatJsonBody = () => {
    try {
      const parsed = JSON.parse(body);
      setBody(JSON.stringify(parsed, null, 2));
    } catch {
      // not json, do nothing
    }
  };

  const handleReplay = async () => {
    if (!destination) return;
    if (typeof window !== 'undefined') {
      localStorage.setItem('hookvault_last_replay_url', destination);
    }

    setLoading(true);
    setResponse(null);

    // Convert headers array back to Record
    const headersRecord: Record<string, string> = {};
    for (const h of headers) {
      headersRecord[h.key] = h.value;
    }

    try {
      const modifications = {
        method,
        headers: headersRecord,
        body
      };

      const data = await replayRequest(request.id, destination, modifications);
      const replay = data.replays?.[0] || data;
      setResponse({
        status: replay.statusCode,
        headers: replay.responseHeaders,
        body: replay.responseBody,
        timeMs: replay.duration,
      });
    } catch (err: any) {
      setResponse({ error: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Target Destination & Method */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-1">
            <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1">Method</label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-200 focus:outline-none focus:border-emerald-500 font-mono"
            >
              {['POST', 'GET', 'PUT', 'PATCH', 'DELETE'].map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1">Destination URL</label>
            <input
              type="url"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 font-mono text-zinc-200"
              placeholder="https://example.com/api/webhook"
            />
          </div>
        </div>

        {/* Editable Headers */}
        <div>
          <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1">
            Request Headers ({headers.length})
          </label>
          <div className="bg-zinc-950 border border-zinc-800 rounded-md p-3 space-y-2 max-h-48 overflow-y-auto scrollbar-thin">
            {headers.map((h, i) => (
              <div key={i} className="flex items-center gap-2 text-xs font-mono">
                <span className="text-sky-400 w-1/3 truncate" title={h.key}>{h.key}</span>
                <input
                  type="text"
                  value={h.value}
                  onChange={(e) => updateHeader(i, e.target.value)}
                  className="flex-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-200 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => removeHeader(i)}
                  className="text-zinc-500 hover:text-rose-400 p-1"
                  title="Remove header"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            ))}

            {/* Add new header row */}
            <div className="flex items-center gap-2 pt-2 border-t border-zinc-800/80 text-xs">
              <input
                type="text"
                placeholder="New Header Name"
                value={newHeaderKey}
                onChange={(e) => setNewHeaderKey(e.target.value)}
                className="w-1/3 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300 font-mono placeholder:text-zinc-600"
              />
              <input
                type="text"
                placeholder="Value"
                value={newHeaderVal}
                onChange={(e) => setNewHeaderVal(e.target.value)}
                className="flex-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300 font-mono placeholder:text-zinc-600"
              />
              <button
                type="button"
                onClick={addHeader}
                className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded font-medium transition-colors"
              >
                Add
              </button>
            </div>
          </div>
        </div>

        {/* Editable Body */}
        {['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && (
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                Request Body (Payload)
              </label>
              <button
                type="button"
                onClick={formatJsonBody}
                className="text-xs text-emerald-400 hover:text-emerald-300"
              >
                Format JSON
              </button>
            </div>
            <textarea
              rows={8}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md p-3 text-xs font-mono text-zinc-300 focus:outline-none focus:border-emerald-500"
              placeholder="Request body payload"
            />
          </div>
        )}

        <button
          onClick={handleReplay}
          disabled={loading || !destination}
          className="bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-zinc-950 px-6 py-2.5 rounded-lg font-bold transition-colors flex items-center gap-2 shadow-lg"
        >
          {loading ? (
            'Sending Replay...'
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Resend Request
            </>
          )}
        </button>
      </div>

      {/* Response Preview */}
      {response && (
        <div className="mt-8 space-y-4">
          <h3 className="font-semibold border-b border-zinc-800 pb-2 flex items-center justify-between">
            <span>Replay Response</span>
            {response.timeMs !== undefined && (
              <span className="text-xs font-mono text-zinc-500">{response.timeMs}ms latency</span>
            )}
          </h3>
          
          {response.error ? (
            <div className="bg-rose-500/10 text-rose-500 p-4 rounded-md border border-rose-500/20 font-mono text-sm">
              {response.error}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className={`px-2.5 py-1 rounded text-xs font-bold font-mono ${
                  response.status >= 200 && response.status < 300
                    ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                    : response.status >= 400
                    ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                    : 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                }`}>
                  HTTP {response.status}
                </span>
              </div>

              {response.headers && Object.keys(response.headers).length > 0 && (
                <div className="bg-zinc-950 rounded-md border border-zinc-800 overflow-hidden">
                  <div className="px-3 py-2 bg-zinc-900 border-b border-zinc-800 text-xs font-medium text-zinc-400 uppercase tracking-wider">
                    Response Headers
                  </div>
                  <div className="p-3 text-xs font-mono max-h-48 overflow-y-auto scrollbar-thin space-y-1">
                    {Object.entries(response.headers).map(([key, value]) => (
                      <div key={key} className="flex gap-4">
                        <span className="text-sky-400 min-w-[140px] truncate">{key}:</span>
                        <span className="text-zinc-300 break-all">{value as string}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {response.body && (
                <div className="bg-zinc-950 rounded-md border border-zinc-800 overflow-hidden">
                  <div className="px-3 py-2 bg-zinc-900 border-b border-zinc-800 text-xs font-medium text-zinc-400 uppercase tracking-wider">
                    Response Body
                  </div>
                  <pre className="p-3 text-xs font-mono text-zinc-300 max-h-80 overflow-auto whitespace-pre-wrap scrollbar-thin">
                    {typeof response.body === 'string' ? response.body : JSON.stringify(response.body, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
