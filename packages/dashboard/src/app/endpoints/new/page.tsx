'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createEndpoint } from '@/lib/api';

export default function NewEndpointPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [secret, setSecret] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const generateSecret = () => {
    const array = new Uint8Array(16);
    crypto.getRandomValues(array);
    setSecret(Array.from(array, byte => byte.toString(16).padStart(2, '0')).join(''));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;
    
    setLoading(true);
    setError('');
    
    try {
      const endpoint = await createEndpoint({ name, description, secret });
      router.push(`/endpoints/${endpoint.id}`);
    } catch (err: any) {
      setError(err.message || 'Failed to create endpoint');
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 overflow-auto p-8 flex justify-center">
      <div className="w-full max-w-2xl">
        <div className="mb-8 flex items-center gap-4">
          <Link href="/" className="text-zinc-500 hover:text-zinc-300">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </Link>
          <h1 className="text-3xl font-bold tracking-tight">Create Endpoint</h1>
        </div>

        <form onSubmit={handleSubmit} className="bg-zinc-900 border border-zinc-800 rounded-xl p-8 space-y-6">
          {error && (
            <div className="bg-rose-500/10 border border-rose-500/50 text-rose-500 p-4 rounded-md">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="name" className="block text-sm font-medium text-zinc-300">Endpoint Name *</label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Stripe Webhooks"
              required
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="description" className="block text-sm font-medium text-zinc-300">Description</label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional details about what this endpoint is used for..."
              rows={3}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2 focus:outline-none focus:border-emerald-500 transition-colors resize-none"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label htmlFor="secret" className="block text-sm font-medium text-zinc-300">Webhook Secret (Optional)</label>
              <button 
                type="button" 
                onClick={generateSecret}
                className="text-xs text-emerald-500 hover:text-emerald-400"
              >
                Generate
              </button>
            </div>
            <input
              id="secret"
              type="text"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder="Leave blank if not validating signatures"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-2 focus:outline-none focus:border-emerald-500 transition-colors font-mono"
            />
            <p className="text-xs text-zinc-500">Used to verify incoming requests. Can be added later.</p>
          </div>

          <div className="pt-4 flex justify-end gap-4">
            <Link href="/" className="px-6 py-2 rounded-md hover:bg-zinc-800 transition-colors text-sm font-medium">
              Cancel
            </Link>
            <button
              type="submit"
              disabled={loading || !name}
              className="bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed text-zinc-950 px-6 py-2 rounded-md font-medium transition-colors"
            >
              {loading ? 'Creating...' : 'Create Endpoint'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
