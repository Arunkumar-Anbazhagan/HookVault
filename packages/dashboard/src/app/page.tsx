'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchApi } from '@/lib/api';

type Endpoint = {
  id: string;
  name: string;
  pathToken: string;
  requestCount: number;
  createdAt: string;
};

export default function Home() {
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchApi('/endpoints')
      .then((data) => {
        setEndpoints(data || []);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to fetch endpoints', err);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
      </div>
    );
  }

  const copyUrl = (token: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'}/webhook/${token}`;
    navigator.clipboard.writeText(url);
    // In a real app, you'd show a toast here
  };

  return (
    <div className="flex-1 overflow-auto p-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold tracking-tight">Endpoints</h1>
          <Link href="/endpoints/new" className="bg-emerald-500 hover:bg-emerald-600 text-zinc-950 font-medium px-4 py-2 rounded-md transition-colors">
            New Endpoint
          </Link>
        </div>

        {endpoints.length === 0 ? (
          <div className="border border-zinc-800 rounded-xl bg-zinc-900/50 p-12 text-center flex flex-col items-center">
            <div className="w-16 h-16 bg-zinc-800 rounded-full flex items-center justify-center mb-6">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold mb-2">No endpoints yet</h2>
            <p className="text-zinc-400 mb-6 max-w-md">
              Create your first endpoint to start receiving webhooks. You'll get a unique URL to use in your third-party services.
            </p>
            <Link href="/endpoints/new" className="bg-emerald-500 hover:bg-emerald-600 text-zinc-950 font-medium px-6 py-2 rounded-md transition-colors">
              Create Your First Endpoint
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {endpoints.map((ep) => (
              <Link key={ep.id} href={`/endpoints/${ep.id}`} className="group block border border-zinc-800 hover:border-emerald-500/50 rounded-xl bg-zinc-900 p-5 transition-all duration-200">
                <div className="flex justify-between items-start mb-4">
                  <h3 className="font-semibold text-lg truncate pr-2">{ep.name}</h3>
                  <div className="px-2 py-1 rounded-full bg-emerald-500/10 text-emerald-500 text-xs font-medium border border-emerald-500/20">
                    Active
                  </div>
                </div>
                
                <div className="bg-zinc-950 border border-zinc-800 rounded flex items-center mb-4 group-hover:border-zinc-700 transition-colors">
                  <div className="flex-1 truncate px-3 py-2 text-xs text-zinc-400 font-mono">
                    .../webhook/{ep.pathToken}
                  </div>
                  <button 
                    onClick={(e) => copyUrl(ep.pathToken, e)}
                    className="p-2 text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 rounded-r border-l border-zinc-800 transition-colors"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                    </svg>
                  </button>
                </div>
                
                <div className="flex justify-between items-center text-sm text-zinc-500">
                  <div className="flex items-center gap-1.5">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    {ep.requestCount} requests
                  </div>
                  <div>
                    {new Date(ep.createdAt).toLocaleDateString()}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
