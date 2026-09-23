'use client';

type RequestListProps = {
  requests: any[];
  selectedId: string | null;
  onSelect: (req: any) => void;
  loading: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
};

const methodColors: Record<string, string> = {
  GET: 'bg-sky-500/10 text-sky-500 border-sky-500/20',
  POST: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  PUT: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
  DELETE: 'bg-rose-500/10 text-rose-500 border-rose-500/20',
  PATCH: 'bg-violet-500/10 text-violet-500 border-violet-500/20',
};

export default function RequestList({ requests, selectedId, onSelect, loading, hasMore, onLoadMore }: RequestListProps) {
  
  if (!loading && requests.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-zinc-500">
        <svg className="w-12 h-12 mb-4 opacity-20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
        </svg>
        <p>No requests found</p>
        <p className="text-sm mt-1">Send a request to this endpoint to see it here</p>
      </div>
    );
  }

  const formatTime = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  return (
    <div className="flex-1 overflow-y-auto scrollbar-thin">
      <div className="divide-y divide-zinc-800">
        {requests.map((req) => (
          <div
            key={req.id}
            onClick={() => onSelect(req)}
            className={`p-3 cursor-pointer transition-colors hover:bg-zinc-800/50 ${selectedId === req.id ? 'bg-zinc-800/80 border-l-2 border-emerald-500' : 'border-l-2 border-transparent'}`}
          >
            <div className="flex justify-between items-start mb-1">
              <div className="flex items-center gap-2 overflow-hidden">
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${methodColors[req.method] || 'bg-zinc-800 text-zinc-300'}`}>
                  {req.method}
                </span>

                {/* HMAC Verification Pass/Fail Badge */}
                {req.signature_status === 'pass' && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                    ✓ PASS
                  </span>
                )}
                {req.signature_status === 'fail' && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 border border-rose-500/40">
                    ✗ FAIL
                  </span>
                )}
                {req.signature_status === 'missing_header' && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    NO SIG
                  </span>
                )}

                <span className="text-sm font-mono text-zinc-300 truncate">
                  {req.path}
                </span>
              </div>
              <span className="text-xs text-zinc-500 whitespace-nowrap ml-2">
                {formatTime(req.received_at)}
              </span>
            </div>
            
            <div className="flex justify-between items-center text-xs text-zinc-500 mt-2">
              <div className="flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {req.source_ip}
              </div>

              <div className="flex items-center gap-3">
                {req.expires_at && (
                  <span className="text-[10px] text-amber-400/80 flex items-center gap-0.5" title={`Expires: ${new Date(req.expires_at).toLocaleString()}`}>
                    <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    TTL
                  </span>
                )}
                <div className="font-mono">
                  {req.body_size} B
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      
      {hasMore && (
        <button
          onClick={onLoadMore}
          disabled={loading}
          className="w-full p-3 text-sm text-zinc-400 hover:text-white hover:bg-zinc-900 transition-colors border-t border-zinc-800"
        >
          {loading ? 'Loading...' : 'Load More'}
        </button>
      )}
    </div>
  );
}
