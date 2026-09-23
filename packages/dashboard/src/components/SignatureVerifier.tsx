'use client';

import { useState } from 'react';
import { verifySignature } from '@/lib/api';

export default function SignatureVerifier({ requestId }: { requestId: string }) {
  const [provider, setProvider] = useState('auto');
  const [secret, setSecret] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const handleVerify = async () => {
    if (!secret) return;
    setLoading(true);
    try {
      const data = await verifySignature(requestId, secret, provider === 'auto' ? undefined : provider);
      setResult(data);
    } catch (err: any) {
      setResult({ valid: false, error: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4 max-w-md">
        <div>
          <label className="block text-sm font-medium text-zinc-400 mb-1">Provider</label>
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
          >
            <option value="auto">Auto-detect</option>
            <option value="stripe">Stripe</option>
            <option value="github">GitHub</option>
            <option value="shopify">Shopify</option>
            <option value="twilio">Twilio</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-zinc-400 mb-1">Webhook Secret</label>
          <div className="relative">
            <input
              type={showSecret ? "text" : "password"}
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md pl-3 pr-10 py-2 text-sm focus:outline-none focus:border-emerald-500 font-mono"
              placeholder="whsec_..."
            />
            <button
              type="button"
              onClick={() => setShowSecret(!showSecret)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                {showSecret ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                )}
                {!showSecret && <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />}
              </svg>
            </button>
          </div>
        </div>

        <button
          onClick={handleVerify}
          disabled={loading || !secret}
          className="bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-white px-4 py-2 rounded-md font-medium transition-colors w-full"
        >
          {loading ? 'Verifying...' : 'Verify Signature'}
        </button>
      </div>

      {result && (
        <div className={`p-4 rounded-md border ${result.valid ? 'bg-emerald-500/10 border-emerald-500/50' : 'bg-rose-500/10 border-rose-500/50'}`}>
          <div className="flex items-center gap-2 mb-2">
            {result.valid ? (
              <>
                <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center">
                  <svg className="w-4 h-4 text-zinc-950" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <span className="text-emerald-500 font-bold text-lg">Valid Signature</span>
              </>
            ) : (
              <>
                <div className="w-6 h-6 rounded-full bg-rose-500 flex items-center justify-center">
                  <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </div>
                <span className="text-rose-500 font-bold text-lg">Invalid Signature</span>
              </>
            )}
          </div>
          
          <div className="mt-4 space-y-2 text-sm">
            {result.error && (
              <div className="text-rose-400">{result.error}</div>
            )}
            {result.provider && (
              <div className="flex gap-2">
                <span className="text-zinc-500 w-24">Provider:</span>
                <span className="text-zinc-300 font-medium capitalize">{result.provider}</span>
              </div>
            )}
            {result.header && (
              <div className="flex gap-2">
                <span className="text-zinc-500 w-24">Header:</span>
                <span className="text-zinc-300 font-mono bg-zinc-950 px-1 py-0.5 rounded border border-zinc-800">{result.header}</span>
              </div>
            )}
            {result.algorithm && (
              <div className="flex gap-2">
                <span className="text-zinc-500 w-24">Algorithm:</span>
                <span className="text-zinc-300 font-mono">{result.algorithm}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
