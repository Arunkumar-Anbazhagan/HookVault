'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { API_URL, getMe } from '@/lib/api';

export default function SettingsPage() {
  const [user, setUser] = useState<any>(null);
  const [token, setToken] = useState<string | null>(null);
  const [serverHealth, setServerHealth] = useState<'checking' | 'online' | 'offline'>('checking');
  const [serverInfo, setServerInfo] = useState<any>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const storedToken = localStorage.getItem('token');
      setToken(storedToken);
    }

    // Check server health
    fetch(`${API_URL}/health`)
      .then(res => res.json())
      .then(data => {
        setServerHealth('online');
        setServerInfo(data);
      })
      .catch(() => {
        setServerHealth('offline');
      });

    // Fetch user details if authenticated
    getMe()
      .then(data => {
        if (data && data.user) {
          setUser(data.user);
        }
      })
      .catch(() => {
        // Not logged in or guest
      });
  }, []);

  const handleClearSession = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('token');
      setToken(null);
      setUser(null);
      window.location.reload();
    }
  };

  const copyToken = () => {
    if (token) {
      navigator.clipboard.writeText(token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="flex-1 overflow-auto p-8 flex justify-center">
      <div className="w-full max-w-4xl space-y-8">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Link href="/" className="text-zinc-500 hover:text-zinc-300">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </Link>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Settings & Configuration</h1>
            <p className="text-zinc-400 text-sm mt-1">Platform status, API connections, and system preferences</p>
          </div>
        </div>

        {/* Server & Connectivity Card */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01" />
            </svg>
            Server & Connectivity
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-zinc-950 p-4 rounded-lg border border-zinc-800 space-y-1">
              <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Fastify API Status</span>
              <div className="flex items-center gap-2 mt-1">
                <span className={`w-2.5 h-2.5 rounded-full ${serverHealth === 'online' ? 'bg-emerald-500 animate-pulse' : serverHealth === 'checking' ? 'bg-amber-500' : 'bg-rose-500'}`} />
                <span className="font-semibold text-zinc-200 capitalize">{serverHealth}</span>
                {serverInfo?.uptime && (
                  <span className="text-xs text-zinc-500 ml-2">Uptime: {Math.round(serverInfo.uptime)}s</span>
                )}
              </div>
            </div>

            <div className="bg-zinc-950 p-4 rounded-lg border border-zinc-800 space-y-1">
              <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Catch Server Port</span>
              <div className="text-sm font-mono text-zinc-300">8080 (Public Webhook URL: /c/:endpoint_id)</div>
            </div>

            <div className="bg-zinc-950 p-4 rounded-lg border border-zinc-800 space-y-1">
              <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">API Base URL</span>
              <div className="text-sm font-mono text-emerald-400 truncate">{API_URL}</div>
            </div>

            <div className="bg-zinc-950 p-4 rounded-lg border border-zinc-800 space-y-1">
              <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">WebSocket URL</span>
              <div className="text-sm font-mono text-emerald-400 truncate">
                {process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8080'}
              </div>
            </div>
          </div>
        </div>

        {/* Account / Session Card */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            Account & Session
          </h2>

          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 bg-zinc-950 rounded-lg border border-zinc-800 gap-2">
              <div>
                <div className="text-sm font-medium text-zinc-200">
                  {user ? user.display_name || user.email || 'Authenticated User' : 'Guest / Anonymous Session'}
                </div>
                <div className="text-xs text-zinc-500 mt-0.5">
                  {user ? `User ID: ${user.id}` : 'Using device token for endpoint creation and ownership'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="px-3 py-1.5 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-md transition-colors"
                >
                  {token ? 'Switch Account' : 'Sign In'}
                </Link>
                {token && (
                  <button
                    onClick={handleClearSession}
                    className="px-3 py-1.5 text-xs font-medium bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-md border border-rose-500/20 transition-colors"
                  >
                    Clear Session
                  </button>
                )}
              </div>
            </div>

            {token && (
              <div className="p-4 bg-zinc-950 rounded-lg border border-zinc-800 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">JWT Session Token</span>
                  <button
                    onClick={copyToken}
                    className="text-xs text-emerald-400 hover:text-emerald-300 transition-colors"
                  >
                    {copied ? 'Copied!' : 'Copy Token'}
                  </button>
                </div>
                <div className="text-xs font-mono text-zinc-400 break-all bg-zinc-900 p-2.5 rounded border border-zinc-800/80">
                  {token}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Platform Capabilities Card */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            HookVault Platform Capabilities
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="p-3 bg-zinc-950 rounded-lg border border-zinc-800 flex items-start gap-3">
              <div className="w-2 h-2 rounded-full bg-emerald-400 mt-2 shrink-0" />
              <div>
                <span className="font-medium text-zinc-200">Zero Expiry URLs</span>
                <p className="text-xs text-zinc-500 mt-0.5">Endpoints never expire, with no tunnel timeouts and no request count caps.</p>
              </div>
            </div>

            <div className="p-3 bg-zinc-950 rounded-lg border border-zinc-800 flex items-start gap-3">
              <div className="w-2 h-2 rounded-full bg-emerald-400 mt-2 shrink-0" />
              <div>
                <span className="font-medium text-zinc-200">Signature Verification</span>
                <p className="text-xs text-zinc-500 mt-0.5">Built-in HMAC verification for Stripe, GitHub, Shopify, and Twilio webhooks.</p>
              </div>
            </div>

            <div className="p-3 bg-zinc-950 rounded-lg border border-zinc-800 flex items-start gap-3">
              <div className="w-2 h-2 rounded-full bg-emerald-400 mt-2 shrink-0" />
              <div>
                <span className="font-medium text-zinc-200">Fast Ingestion & Async Storage</span>
                <p className="text-xs text-zinc-500 mt-0.5">Sub-50ms p99 response times with in-process worker queues and deduplication.</p>
              </div>
            </div>

            <div className="p-3 bg-zinc-950 rounded-lg border border-zinc-800 flex items-start gap-3">
              <div className="w-2 h-2 rounded-full bg-emerald-400 mt-2 shrink-0" />
              <div>
                <span className="font-medium text-zinc-200">Replay & Scenario Testing</span>
                <p className="text-xs text-zinc-500 mt-0.5">Resend captured requests with header and body overrides to local or staging URLs.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
