'use client';

import { useState } from 'react';
import { updateEndpoint, reverifyEndpoint } from '@/lib/api';

interface EndpointSettingsModalProps {
  endpoint: any;
  isOpen: boolean;
  onClose: () => void;
  onUpdated: (updated: any) => void;
}

export default function EndpointSettingsModal({
  endpoint,
  isOpen,
  onClose,
  onUpdated
}: EndpointSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<'mock' | 'hmac' | 'ttl'>('mock');

  // Response Mocking state
  const [responseStatus, setResponseStatus] = useState<number>(endpoint.response_status || 200);
  const [responseHeaders, setResponseHeaders] = useState<string>(
    endpoint.response_headers ? JSON.stringify(endpoint.response_headers, null, 2) : '{\n  "Content-Type": "application/json"\n}'
  );
  const [responseBody, setResponseBody] = useState<string>(
    endpoint.response_body !== undefined ? endpoint.response_body : '{"received": true}'
  );

  // HMAC state
  const [hmacSecret, setHmacSecret] = useState<string>(endpoint.hmac_secret || '');
  const [hmacHeader, setHmacHeader] = useState<string>(endpoint.hmac_header || '');
  const [hmacAlgorithm, setHmacAlgorithm] = useState<string>(endpoint.hmac_algorithm || 'sha256');
  const [hmacEncoding, setHmacEncoding] = useState<string>(endpoint.hmac_encoding || 'hex');
  const [hmacPrefix, setHmacPrefix] = useState<string>(endpoint.hmac_prefix || '');
  const [showSecret, setShowSecret] = useState(false);
  const [reverifying, setReverifying] = useState(false);
  const [reverifyMessage, setReverifyMessage] = useState<string | null>(null);

  // TTL state
  const [ttlSeconds, setTtlSeconds] = useState<number | ''>(
    endpoint.requests_ttl_seconds ?? ''
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!isOpen) return null;

  const applyPreset = (preset: 'chargebee' | 'mollie' | 'github' | 'stripe' | 'custom') => {
    if (preset === 'chargebee') {
      setHmacHeader('X-Chargebee-Webhook-Signature');
      setHmacAlgorithm('sha256');
      setHmacEncoding('hex');
      setHmacPrefix('');
    } else if (preset === 'mollie') {
      setHmacHeader('X-Mollie-Signature');
      setHmacAlgorithm('sha256');
      setHmacEncoding('hex');
      setHmacPrefix('');
    } else if (preset === 'github') {
      setHmacHeader('X-Hub-Signature-256');
      setHmacAlgorithm('sha256');
      setHmacEncoding('hex');
      setHmacPrefix('sha256=');
    } else if (preset === 'stripe') {
      setHmacHeader('Stripe-Signature');
      setHmacAlgorithm('sha256');
      setHmacEncoding('hex');
      setHmacPrefix('');
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);

    let parsedHeaders: Record<string, string> = {};
    if (responseHeaders.trim()) {
      try {
        parsedHeaders = JSON.parse(responseHeaders);
      } catch (err) {
        setError('Invalid JSON in custom response headers');
        setSaving(false);
        return;
      }
    }

    try {
      const payload: any = {
        response_status: Number(responseStatus),
        response_headers: parsedHeaders,
        response_body: responseBody,
        hmac_secret: hmacSecret.trim() || null,
        hmac_header: hmacHeader.trim() || null,
        hmac_algorithm: hmacAlgorithm,
        hmac_encoding: hmacEncoding,
        hmac_prefix: hmacPrefix.trim(),
        requests_ttl_seconds: ttlSeconds === '' ? null : Number(ttlSeconds)
      };

      const updated = await updateEndpoint(endpoint.id, payload);
      setSuccess('Settings saved successfully!');
      onUpdated(updated);
      setTimeout(() => {
        setSuccess(null);
      }, 2500);
    } catch (err: any) {
      setError(err.message || 'Failed to update endpoint settings');
    } finally {
      setSaving(false);
    }
  };

  const handleReverify = async () => {
    if (!endpoint.id) return;
    setReverifying(true);
    setReverifyMessage(null);
    try {
      const res = await reverifyEndpoint(endpoint.id);
      setReverifyMessage(`Re-verified ${res.verifiedCount || 0} past captured request(s). Refreshing...`);
      setTimeout(() => {
        window.location.reload();
      }, 1200);
    } catch (err: any) {
      setError(err.message || 'Re-verification failed');
    } finally {
      setReverifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4 bg-zinc-950">
          <div>
            <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
              <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Bin Settings & Features
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5 font-mono">/c/{endpoint.path_token}</p>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-500 hover:text-zinc-300 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-zinc-800 bg-zinc-950 px-6 gap-2">
          <button
            onClick={() => setActiveTab('mock')}
            className={`py-3 px-4 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'mock'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Response Mocking
          </button>
          <button
            onClick={() => setActiveTab('hmac')}
            className={`py-3 px-4 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'hmac'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            HMAC Verification
          </button>
          <button
            onClick={() => setActiveTab('ttl')}
            className={`py-3 px-4 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'ttl'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            TTL Auto-Expiry
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-sm scrollbar-thin">
          {error && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-lg text-xs">
              {error}
            </div>
          )}
          {success && (
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-lg text-xs">
              {success}
            </div>
          )}

          {/* TAB 1: RESPONSE MOCKING */}
          {activeTab === 'mock' && (
            <div className="space-y-4">
              <p className="text-zinc-400 text-xs">
                Configure what HookVault returns to webhook senders when they post to this endpoint. The request payload is always captured and stored asynchronously.
              </p>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-2">
                  HTTP Status Code
                </label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {[200, 201, 202, 204, 400, 404, 500, 503].map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setResponseStatus(code)}
                      className={`px-3 py-1.5 rounded text-xs font-mono font-medium border transition-colors ${
                        responseStatus === code
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {code}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min="100"
                  max="599"
                  value={responseStatus}
                  onChange={(e) => setResponseStatus(parseInt(e.target.value, 10) || 200)}
                  className="w-32 bg-zinc-950 border border-zinc-800 rounded-md px-3 py-1.5 text-sm font-mono text-zinc-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-1">
                  Custom Response Headers (JSON format)
                </label>
                <textarea
                  rows={4}
                  value={responseHeaders}
                  onChange={(e) => setResponseHeaders(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md p-3 text-xs font-mono text-zinc-300 focus:outline-none focus:border-emerald-500"
                  placeholder={'{\n  "Content-Type": "application/json",\n  "X-Custom-Header": "mocked"\n}'}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-1">
                  Custom Response Body
                </label>
                <textarea
                  rows={5}
                  value={responseBody}
                  onChange={(e) => setResponseBody(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md p-3 text-xs font-mono text-zinc-300 focus:outline-none focus:border-emerald-500"
                  placeholder='{"received": true, "status": "processed"}'
                />
              </div>
            </div>
          )}

          {/* TAB 2: HMAC SIGNATURE VERIFICATION */}
          {activeTab === 'hmac' && (
            <div className="space-y-4">
              <p className="text-zinc-400 text-xs">
                HookVault automatically computes HMAC verification on every captured request and displays an instant <span className="text-emerald-400 font-bold">PASS</span> / <span className="text-rose-400 font-bold">FAIL</span> badge.
              </p>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-2">
                  Quick Provider Presets
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => applyPreset('chargebee')}
                    className="px-3 py-1.5 rounded text-xs bg-zinc-950 border border-zinc-800 hover:border-emerald-500 text-zinc-300 font-medium transition-colors"
                  >
                    Chargebee Webhook
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('mollie')}
                    className="px-3 py-1.5 rounded text-xs bg-zinc-950 border border-zinc-800 hover:border-emerald-500 text-zinc-300 font-medium transition-colors"
                  >
                    Mollie Webhook
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('github')}
                    className="px-3 py-1.5 rounded text-xs bg-zinc-950 border border-zinc-800 hover:border-emerald-500 text-zinc-300 font-medium transition-colors"
                  >
                    GitHub Webhook
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('stripe')}
                    className="px-3 py-1.5 rounded text-xs bg-zinc-950 border border-zinc-800 hover:border-emerald-500 text-zinc-300 font-medium transition-colors"
                  >
                    Stripe Webhook
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-1">
                  Shared Webhook Secret
                </label>
                <div className="relative">
                  <input
                    type={showSecret ? 'text' : 'password'}
                    value={hmacSecret}
                    onChange={(e) => setHmacSecret(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-md pl-3 pr-10 py-2 text-sm font-mono text-zinc-200 focus:outline-none focus:border-emerald-500"
                    placeholder="Paste shared secret key from Chargebee, Mollie, etc."
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecret(!showSecret)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                  >
                    {showSecret ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-1">
                    Signature Header Name
                  </label>
                  <input
                    type="text"
                    value={hmacHeader}
                    onChange={(e) => setHmacHeader(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm font-mono text-zinc-200 focus:outline-none focus:border-emerald-500"
                    placeholder="e.g. X-Chargebee-Webhook-Signature"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-1">
                    Algorithm
                  </label>
                  <select
                    value={hmacAlgorithm}
                    onChange={(e) => setHmacAlgorithm(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-200 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="sha256">SHA-256 (Default for Chargebee & Mollie)</option>
                    <option value="sha1">SHA-1</option>
                    <option value="sha512">SHA-512</option>
                    <option value="md5">MD5</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-1">
                    Signature Encoding
                  </label>
                  <select
                    value={hmacEncoding}
                    onChange={(e) => setHmacEncoding(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-zinc-200 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="hex">Hexadecimal (hex)</option>
                    <option value="base64">Base64</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-1">
                    Header Prefix (Optional)
                  </label>
                  <input
                    type="text"
                    value={hmacPrefix}
                    onChange={(e) => setHmacPrefix(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm font-mono text-zinc-200 focus:outline-none focus:border-emerald-500"
                    placeholder="e.g. sha256="
                  />
                </div>
              </div>

              {endpoint.hmac_secret && (
                <div className="pt-2 border-t border-zinc-800 flex items-center justify-between">
                  <span className="text-xs text-zinc-400">Re-evaluate signatures for previously received requests</span>
                  <button
                    type="button"
                    onClick={handleReverify}
                    disabled={reverifying}
                    className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-xs font-medium rounded text-zinc-200 transition-colors disabled:opacity-50"
                  >
                    {reverifying ? 'Re-verifying...' : 'Re-verify Past Requests'}
                  </button>
                </div>
              )}
              {reverifyMessage && (
                <div className="text-xs text-emerald-400">{reverifyMessage}</div>
              )}
            </div>
          )}

          {/* TAB 3: TTL AUTO-EXPIRY */}
          {activeTab === 'ttl' && (
            <div className="space-y-4">
              <p className="text-zinc-400 text-xs">
                Set an automatic expiration time (TTL) for captured webhook requests in this bin. Expired requests are safely and automatically deleted by the background cleanup worker.
              </p>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-2">
                  Retention Period Presets
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { label: 'Never (Default)', seconds: '' },
                    { label: '1 Hour', seconds: 3600 },
                    { label: '24 Hours', seconds: 86400 },
                    { label: '7 Days', seconds: 604800 },
                    { label: '30 Days', seconds: 2592000 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setTtlSeconds(preset.seconds as any)}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        ttlSeconds === preset.seconds
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <div className="font-semibold text-xs">{preset.label}</div>
                      <div className="text-[10px] text-zinc-500 font-mono mt-0.5">
                        {preset.seconds ? `${preset.seconds}s` : 'URLs & requests kept indefinitely'}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-1">
                  Custom Retention (Seconds)
                </label>
                <input
                  type="number"
                  min="1"
                  value={ttlSeconds}
                  onChange={(e) => setTtlSeconds(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                  placeholder="e.g. 1800 for 30 minutes, or blank for never"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm font-mono text-zinc-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-zinc-800 px-6 py-4 bg-zinc-950">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2 text-xs font-medium bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-zinc-950 font-bold rounded-lg transition-colors flex items-center gap-2"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
