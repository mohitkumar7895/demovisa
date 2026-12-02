'use client';

import React, { useState } from 'react';
import { Search, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { formatDateUTC } from '@/lib/utils';

export default function TrackApplicationPage() {
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<{
    application: {
      applicationCode: string;
      status: string;
      paymentStatus: string;
      countryName: string;
      visaCategoryName: string;
      agentCompany: string | null;
      updatedAt: string;
    };
    history: Array<{ to_status: string; remarks: string | null; created_at: string }>;
  } | null>(null);

  const onSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setData(null);
    try {
      const qs = new URLSearchParams({ code, email });
      const res = await fetch(`/api/applications/track?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Application not found');
      } else {
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="text-center space-y-2">
        <h1 className="font-serif text-4xl font-bold text-midnight">Track Visa Application</h1>
        <p className="text-sm text-slate-600">
          Enter your Application ID (e.g. APP-2026-000001) and registered email address. Sensitive
          passport data is never exposed publicly.
        </p>
      </div>

      <form
        onSubmit={onSearch}
        className="rounded-3xl border border-royal/15 bg-white p-6 shadow-sm grid grid-cols-1 gap-4 sm:grid-cols-12 items-end"
      >
        <div className="sm:col-span-5">
          <label htmlFor="trk-code" className="block text-xs font-semibold text-midnight mb-1.5">
            Application ID
          </label>
          <Input
            id="trk-code"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="APP-2026-000001"
          />
        </div>
        <div className="sm:col-span-5">
          <label htmlFor="trk-email" className="block text-xs font-semibold text-midnight mb-1.5">
            Registered Email
          </label>
          <Input
            id="trk-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" variant="gold" className="w-full h-11" disabled={loading}>
            <Search className="h-4 w-4" /> Track
          </Button>
        </div>
      </form>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-2xl bg-red-50 p-4 text-sm text-red-900">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      {data && (
        <div className="rounded-3xl border border-royal/15 bg-white p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-royal/10 pb-5">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-gold">
                {data.application.applicationCode}
              </div>
              <h2 className="font-serif text-2xl font-bold text-midnight mt-1">
                {data.application.countryName} — {data.application.visaCategoryName}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Assigned Partner: {data.application.agentCompany || 'Pending Admin Assignment'}
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <StatusBadge status={data.application.status} />
              <span className="text-xs text-slate-500">
                Payment: <strong className="capitalize">{data.application.paymentStatus}</strong>
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="text-sm font-bold text-midnight">Audit Status Timeline</h3>
            <ol className="space-y-3">
              {data.history.map((h, i) => (
                <li key={i} className="flex items-start gap-3 text-sm">
                  <CheckCircle2 className="h-4 w-4 text-gold mt-1 shrink-0" />
                  <div>
                    <div className="font-semibold capitalize text-midnight">
                      {h.to_status.replace(/_/g, ' ')}
                    </div>
                    {h.remarks && <div className="text-xs text-slate-600">{h.remarks}</div>}
                    <div className="text-[11px] text-slate-400">{formatDateUTC(h.created_at)}</div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
