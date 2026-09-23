'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useEndpoint } from '@/hooks/useEndpoint';
import { useRequests } from '@/hooks/useRequests';
import { useWebSocket } from '@/hooks/useWebSocket';
import { getRawBody } from '@/lib/api';
import FilterBar from '@/components/FilterBar';
import RequestList from '@/components/RequestList';
import RequestDetail from '@/components/RequestDetail';
import StatsPanel from '@/components/StatsPanel';
import ExportMenu from '@/components/ExportMenu';
import EndpointSettingsModal from '@/components/EndpointSettingsModal';

export default function EndpointPage({ params }: { params: { id: string } }) {
  const { endpoint, loading: endpointLoading, error: endpointError } = useEndpoint(params.id);
  const { requests, total, loading: requestsLoading, filters, setFilters, loadMore, hasMore, addNewRequest } = useRequests(params.id);
  
  const [currentEndpoint, setCurrentEndpoint] = useState<any>(null);
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [selectedRawBody, setSelectedRawBody] = useState<string | null>(null);
  const [showStats, setShowStats] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  useEffect(() => {
    if (endpoint) {
      setCurrentEndpoint(endpoint);
    }
  }, [endpoint]);

  // Set up WebSocket connection for real-time updates
  const { isConnected } = useWebSocket(currentEndpoint?.path_token, (newReq) => {
    const matchesMethod = !filters.method || filters.method === 'ALL' || newReq.method === filters.method;
    if (matchesMethod) {
      addNewRequest(newReq);
    }
  });

  // Load raw body when a request is selected
  useEffect(() => {
    if (selectedRequest) {
      setSelectedRawBody(null);
      getRawBody(selectedRequest.id)
        .then(body => setSelectedRawBody(body))
        .catch(err => console.error('Failed to load raw body', err));
    }
  }, [selectedRequest]);

  if (endpointLoading) {
    return <div className="flex-1 flex items-center justify-center">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
    </div>;
  }

  if (endpointError || !currentEndpoint) {
    return <div className="flex-1 p-8 text-center text-rose-500">
      Error loading endpoint. It may have been deleted.
    </div>;
  }

  const copyUrl = () => {
    const url = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'}/c/${currentEndpoint.path_token}`;
    navigator.clipboard.writeText(url);
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Top Bar */}
      <header className="h-16 border-b border-zinc-800 bg-zinc-950 flex items-center justify-between px-4 sm:px-6 shrink-0">
        <div className="flex items-center gap-4 truncate">
          <Link href="/" className="text-zinc-500 hover:text-zinc-300">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-lg leading-tight truncate">{currentEndpoint.name}</h1>
              {currentEndpoint.response_status && currentEndpoint.response_status !== 200 && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  Mock {currentEndpoint.response_status}
                </span>
              )}
              {currentEndpoint.hmac_header && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" title={`Verifying ${currentEndpoint.hmac_header}`}>
                  HMAC Active
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-500 font-mono">
              <span className="truncate">.../c/{currentEndpoint.path_token}</span>
              <button onClick={copyUrl} className="hover:text-emerald-500 transition-colors" title="Copy URL">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 mr-4">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`}></div>
            <span className="text-xs text-zinc-400">{isConnected ? 'Listening' : 'Disconnected'}</span>
          </div>

          <ExportMenu endpointId={currentEndpoint.id} />

          {/* Bin Settings Button */}
          <button
            onClick={() => setShowSettingsModal(true)}
            className="p-2 rounded-md bg-zinc-900 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors flex items-center gap-1.5 text-xs font-medium"
            title="Configure Response Mocking, HMAC Verification, and TTL"
          >
            <svg className="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span className="hidden sm:inline">Settings & Rules</span>
          </button>
          
          <button 
            onClick={() => setShowStats(!showStats)}
            className={`p-2 rounded-md transition-colors ${showStats ? 'bg-zinc-800 text-emerald-400' : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200'}`}
            title="Toggle Analytics"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        
        {/* Left Panel - Request List */}
        <div className="w-full lg:w-[40%] flex flex-col border-r border-zinc-800 bg-zinc-950 shrink-0">
          {showStats ? (
            <div className="flex-1 overflow-auto scrollbar-thin">
              <StatsPanel endpointId={currentEndpoint.id} />
            </div>
          ) : (
            <>
              <FilterBar 
                filters={filters} 
                onChange={setFilters} 
                total={total} 
              />
              <RequestList 
                requests={requests} 
                selectedId={selectedRequest?.id || null}
                onSelect={setSelectedRequest}
                loading={requestsLoading}
                hasMore={hasMore}
                onLoadMore={loadMore}
              />
            </>
          )}
        </div>

        {/* Right Panel - Request Detail */}
        <div className="flex-1 bg-zinc-950 min-w-0">
          {selectedRequest && !showStats ? (
            <RequestDetail request={selectedRequest} rawBody={selectedRawBody} />
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-zinc-500 p-8 text-center bg-zinc-950/50">
              <svg className="w-16 h-16 mb-6 opacity-20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <h3 className="text-xl font-medium text-zinc-400 mb-2">Select a request</h3>
              <p className="max-w-sm">
                Click on any request in the sidebar to view its headers, payload, and perform actions like verifying signatures or replaying.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Bin Settings Modal */}
      {showSettingsModal && (
        <EndpointSettingsModal
          endpoint={currentEndpoint}
          isOpen={showSettingsModal}
          onClose={() => setShowSettingsModal(false)}
          onUpdated={(updated) => {
            setCurrentEndpoint(updated);
          }}
        />
      )}
    </div>
  );
}
