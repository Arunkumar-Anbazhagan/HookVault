'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { loginAnonymous, loginGithub } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGuest = async () => {
    setLoading(true);
    try {
      const data = await loginAnonymous();
      localStorage.setItem('token', data.token);
      router.push('/');
    } catch (err: any) {
      setError(err.message || 'Failed to login');
      setLoading(false);
    }
  };

  const handleGithub = () => {
    // In a real app, this would redirect to GitHub OAuth
    window.location.href = '/api/auth/github';
  };

  return (
    <div className="flex-1 flex items-center justify-center bg-zinc-950 p-4">
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-xl p-8 text-center space-y-8">
        <div>
          <div className="mx-auto w-12 h-12 bg-emerald-500 rounded-md flex items-center justify-center mb-4">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-zinc-950">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold">Welcome to HookVault</h1>
          <p className="text-zinc-400 mt-2 text-sm">Sign in to manage your webhook endpoints</p>
        </div>

        {error && (
          <div className="bg-rose-500/10 text-rose-500 p-3 rounded text-sm border border-rose-500/20">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <button
            onClick={handleGithub}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 bg-white text-black hover:bg-zinc-200 px-4 py-3 rounded-md font-medium transition-colors"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
            </svg>
            Continue with GitHub
          </button>
          
          <div className="relative flex items-center py-2">
            <div className="flex-grow border-t border-zinc-800"></div>
            <span className="flex-shrink-0 mx-4 text-zinc-500 text-xs uppercase tracking-wider">or</span>
            <div className="flex-grow border-t border-zinc-800"></div>
          </div>
          
          <button
            onClick={handleGuest}
            disabled={loading}
            className="w-full bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-3 rounded-md font-medium transition-colors"
          >
            {loading ? 'Starting session...' : 'Continue as Guest'}
          </button>
        </div>
      </div>
    </div>
  );
}
