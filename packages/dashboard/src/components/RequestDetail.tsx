'use client';

import { useState } from 'react';
import HexView from './HexView';
import PayloadDecoder from './PayloadDecoder';
import SignatureVerifier from './SignatureVerifier';
import ReplayPanel from './ReplayPanel';

export default function RequestDetail({ request, rawBody }: { request: any, rawBody: string | null }) {
  const [activeTab, setActiveTab] = useState('pretty');

  if (!request) return null;

  const tabs = [
    { id: 'pretty', label: 'Pretty' },
    { id: 'raw', label: 'Raw' },
    { id: 'headers', label: 'Headers' },
    { id: 'hex', label: 'Hex' },
    { id: 'decode', label: 'Decode' },
    { id: 'verify', label: 'Verify' },
    { id: 'replay', label: 'Replay' },
  ];

  const renderPrettyBody = () => {
    const body = request.body_parsed || request.body_raw;
    if (!body) return <div className="text-zinc-500 italic">Empty body</div>;
    
    // Try to parse as JSON for pretty printing
    if (typeof body === 'string') {
      try {
        const parsed = JSON.parse(body);
        return (
          <pre className="font-mono text-sm text-zinc-300">
            {JSON.stringify(parsed, null, 2)}
          </pre>
        );
      } catch {
        // Not JSON, render as plain text
      }
    }
    
    if (typeof body === 'object') {
      return (
        <pre className="font-mono text-sm text-zinc-300">
          {JSON.stringify(body, null, 2)}
        </pre>
      );
    }
    
    return <pre className="font-mono text-sm text-zinc-300 whitespace-pre-wrap">{body}</pre>;
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  return (
    <div className="flex flex-col h-full bg-zinc-950">
      <div className="border-b border-zinc-800 p-4">
        <div className="flex justify-between items-start mb-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <span className="font-bold text-lg">{request.method}</span>
              <span className="font-mono text-zinc-300">{request.path}</span>

              {/* Real-time HMAC Badge */}
              {request.signature_status === 'pass' && (
                <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                  HMAC Verified (PASS)
                </span>
              )}
              {request.signature_status === 'fail' && (
                <span className="px-2 py-0.5 rounded text-xs font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center gap-1">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  HMAC Invalid (FAIL)
                </span>
              )}
              {request.signature_status === 'missing_header' && (
                <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  Signature Header Missing
                </span>
              )}
            </div>

            <div className="text-xs text-zinc-500 flex flex-wrap gap-4 items-center">
              <span>{new Date(request.received_at).toLocaleString()}</span>
              <span>{request.source_ip}</span>
              <span>{request.body_size} bytes</span>
              {request.expires_at && (
                <span className="text-amber-400/90 font-medium">
                  Expires: {new Date(request.expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              )}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {/* Replay action button */}
            <button
              onClick={() => setActiveTab('replay')}
              className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5"
              title="Resend this captured request"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Replay
            </button>

            <button className="bg-zinc-800 hover:bg-zinc-700 p-2 rounded-md transition-colors" title="Export this request">
              <svg className="w-4 h-4 text-zinc-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            </button>
          </div>
        </div>

        <div className="flex space-x-1 overflow-x-auto scrollbar-thin">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 text-sm font-medium rounded-t-md transition-colors whitespace-nowrap ${
                activeTab === tab.id ? 'bg-zinc-900 border-t border-l border-r border-zinc-800 text-emerald-400' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 bg-zinc-900 scrollbar-thin">
        {activeTab === 'pretty' && (
          <div className="bg-zinc-950 p-4 rounded-md border border-zinc-800 overflow-x-auto">
            {renderPrettyBody()}
          </div>
        )}

        {activeTab === 'raw' && (
          <div className="relative">
            <button 
              onClick={() => copyToClipboard(rawBody || '')}
              className="absolute top-2 right-2 bg-zinc-800 hover:bg-zinc-700 p-1.5 rounded text-zinc-400 hover:text-white transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </button>
            <pre className="bg-zinc-950 p-4 rounded-md border border-zinc-800 overflow-x-auto font-mono text-sm text-zinc-300 whitespace-pre-wrap">
              {rawBody || 'Loading raw body...'}
            </pre>
          </div>
        )}

        {activeTab === 'headers' && (
          <div className="bg-zinc-950 rounded-md border border-zinc-800 overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-900 border-b border-zinc-800">
                <tr>
                  <th className="px-4 py-2 font-medium text-zinc-400">Name</th>
                  <th className="px-4 py-2 font-medium text-zinc-400">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800 font-mono text-xs">
                {Object.entries(request.headers_json || {}).map(([key, value]) => (
                  <tr key={key} className="hover:bg-zinc-900/50">
                    <td className="px-4 py-2 text-sky-400 break-all w-1/3">{key}</td>
                    <td className="px-4 py-2 text-zinc-300 break-all">{value as string}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'hex' && (
          <HexView data={rawBody || ''} />
        )}

        {activeTab === 'decode' && (
          <PayloadDecoder payload={rawBody || ''} />
        )}

        {activeTab === 'verify' && (
          <div className="bg-zinc-950 p-6 rounded-md border border-zinc-800">
            <SignatureVerifier requestId={request.id} />
          </div>
        )}

        {activeTab === 'replay' && (
          <div className="bg-zinc-950 p-6 rounded-md border border-zinc-800">
            <ReplayPanel request={request} />
          </div>
        )}
      </div>
    </div>
  );
}
