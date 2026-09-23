'use client';

import { useState } from 'react';

export default function PayloadDecoder({ payload }: { payload: string }) {
  const [decoded, setDecoded] = useState<string>('');
  const [type, setType] = useState<string>('');

  const tryDecodeJWT = (text: string) => {
    try {
      const parts = text.split('.');
      if (parts.length === 3) {
        const header = JSON.parse(atob(parts[0]));
        const data = JSON.parse(atob(parts[1]));
        return JSON.stringify({ header, payload: data }, null, 2);
      }
    } catch (e) {
      // Ignore
    }
    return null;
  };

  const tryDecodeBase64 = (text: string) => {
    try {
      if (/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{3}=|[A-Za-z0-9+/]{2}==)?$/.test(text)) {
        return atob(text);
      }
    } catch (e) {}
    return null;
  };

  const tryDecodeUrl = (text: string) => {
    try {
      if (text.includes('%') || text.includes('&')) {
        return decodeURIComponent(text.replace(/\+/g, ' '));
      }
    } catch (e) {}
    return null;
  };

  const handleDecode = () => {
    let result = tryDecodeJWT(payload);
    if (result) {
      setType('JWT');
      setDecoded(result);
      return;
    }
    
    result = tryDecodeBase64(payload);
    if (result) {
      setType('Base64');
      setDecoded(result);
      return;
    }

    result = tryDecodeUrl(payload);
    if (result) {
      setType('URL Encoded');
      setDecoded(result);
      return;
    }

    setType('Unknown / Plain text');
    setDecoded(payload);
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-4">
        <button
          onClick={handleDecode}
          className="bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2 rounded-md font-medium transition-colors"
        >
          Auto-Decode
        </button>
        {type && (
          <div className="flex items-center text-sm">
            <span className="text-zinc-500 mr-2">Detected type:</span>
            <span className="px-2 py-1 rounded bg-zinc-800 text-emerald-400 font-mono">{type}</span>
          </div>
        )}
      </div>

      {decoded && (
        <div className="bg-zinc-950 p-4 rounded-md border border-zinc-800 overflow-x-auto font-mono text-sm whitespace-pre">
          {decoded}
        </div>
      )}
    </div>
  );
}
