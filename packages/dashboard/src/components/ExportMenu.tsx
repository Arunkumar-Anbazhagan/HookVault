'use client';

import { useState } from 'react';
import { exportRequests } from '@/lib/api';

export default function ExportMenu({ endpointId }: { endpointId: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleExport = async (format: string) => {
    setLoading(true);
    setIsOpen(false);
    try {
      const data = await exportRequests(endpointId, format);
      
      let blob;
      let filename = `export-${endpointId}-${new Date().toISOString()}.${format}`;
      
      if (format === 'json' || format === 'har') {
        blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      } else {
        blob = new Blob([data], { type: 'text/csv' });
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export failed', err);
      alert('Export failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        disabled={loading}
        className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-sm font-medium rounded-md transition-colors flex items-center gap-2"
      >
        {loading ? 'Exporting...' : 'Export'}
        <svg className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)}></div>
          <div className="absolute right-0 mt-2 w-48 bg-zinc-900 border border-zinc-800 rounded-md shadow-xl z-20 py-1">
            <button
              onClick={() => handleExport('json')}
              className="w-full text-left px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors flex justify-between items-center"
            >
              JSON
              <span className="text-xs text-zinc-500 font-mono">.json</span>
            </button>
            <button
              onClick={() => handleExport('csv')}
              className="w-full text-left px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors flex justify-between items-center"
            >
              CSV
              <span className="text-xs text-zinc-500 font-mono">.csv</span>
            </button>
            <button
              onClick={() => handleExport('har')}
              className="w-full text-left px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors flex justify-between items-center"
            >
              HTTP Archive
              <span className="text-xs text-zinc-500 font-mono">.har</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
