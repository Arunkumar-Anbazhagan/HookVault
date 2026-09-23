'use client';

import { useState, useEffect } from 'react';

type FilterBarProps = {
  filters: any;
  onChange: (filters: any) => void;
  total: number;
};

export default function FilterBar({ filters, onChange, total }: FilterBarProps) {
  const [search, setSearch] = useState(filters.search || '');
  
  useEffect(() => {
    const timer = setTimeout(() => {
      if (search !== filters.search) {
        onChange({ ...filters, search });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [search, filters, onChange]);

  const toggleMethod = (method: string) => {
    if (method === 'ALL') {
      const newFilters = { ...filters };
      delete newFilters.method;
      onChange(newFilters);
      return;
    }
    onChange({ ...filters, method });
  };

  const methods = ['ALL', 'GET', 'POST', 'PUT', 'DELETE'];
  const activeMethod = filters.method || 'ALL';

  return (
    <div className="bg-zinc-900 border-b border-zinc-800 p-4 space-y-4">
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search by path, IP, or body..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-md pl-9 pr-4 py-1.5 text-sm focus:outline-none focus:border-emerald-500 transition-colors"
          />
        </div>
        
        <div className="flex bg-zinc-950 border border-zinc-800 rounded-md p-1 overflow-x-auto scrollbar-thin">
          {methods.map(m => (
            <button
              key={m}
              onClick={() => toggleMethod(m)}
              className={`px-3 py-1 text-xs font-medium rounded-sm whitespace-nowrap transition-colors ${activeMethod === m ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
      
      <div className="flex justify-between items-center text-xs text-zinc-500">
        <div>
          Showing {total} {total === 1 ? 'request' : 'requests'}
        </div>
        {(filters.method || filters.search || filters.startDate) && (
          <button 
            onClick={() => { setSearch(''); onChange({}); }}
            className="text-emerald-500 hover:text-emerald-400"
          >
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}
