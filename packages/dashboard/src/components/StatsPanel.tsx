'use client';

import { useState, useEffect } from 'react';
import { getStats } from '@/lib/api';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

export default function StatsPanel({ endpointId }: { endpointId: string }) {
  const [period, setPeriod] = useState('24h');
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    getStats(endpointId, period).then(data => {
      if (mounted) {
        setStats(data);
        setLoading(false);
      }
    }).catch(() => {
      if (mounted) setLoading(false);
    });
    return () => { mounted = false; };
  }, [endpointId, period]);

  if (loading || !stats) {
    return <div className="p-8 text-center text-zinc-500">Loading stats...</div>;
  }

  const methodColors: Record<string, string> = {
    GET: '#0ea5e9',
    POST: '#10b981',
    PUT: '#f59e0b',
    DELETE: '#f43f5e',
    PATCH: '#8b5cf6',
  };

  return (
    <div className="p-6 bg-zinc-900 border-b border-zinc-800 space-y-8">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-semibold">Endpoint Analytics</h2>
        <select 
          value={period} 
          onChange={(e) => setPeriod(e.target.value)}
          className="bg-zinc-950 border border-zinc-800 rounded-md px-3 py-1 text-sm outline-none focus:border-emerald-500"
        >
          <option value="1h">Last Hour</option>
          <option value="24h">Last 24 Hours</option>
          <option value="7d">Last 7 Days</option>
          <option value="30d">Last 30 Days</option>
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-4">
          <h3 className="text-sm font-medium text-zinc-400">Request Rate</h3>
          <div className="h-64 bg-zinc-950/50 rounded-xl p-4 border border-zinc-800/50">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={(stats.timeseries || []).map((d: any) => ({ time: new Date(d.bucket).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), count: d.count }))}>
                <XAxis dataKey="time" stroke="#52525b" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#52525b" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: '8px' }}
                  itemStyle={{ color: '#10b981' }}
                />
                <Line type="monotone" dataKey="count" stroke="#10b981" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-medium text-zinc-400">Method Distribution</h3>
          <div className="h-64 bg-zinc-950/50 rounded-xl p-4 border border-zinc-800/50 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={(stats.top_methods || []).map((m: any) => ({ name: m.method, value: m.count }))}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                  nameKey="name"
                >
                  {(stats.top_methods || []).map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={methodColors[entry.method] || '#71717a'} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: '8px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
