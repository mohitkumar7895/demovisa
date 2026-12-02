'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Calendar, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '@/lib/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatCurrency } from '@/lib/utils';

interface AgentItem {
  id: number;
  company_name: string;
  full_name: string;
  consultation_fee: number;
  currency: string;
}

function BookConsultationInner() {
  const { user } = useAuth();
  const sp = useSearchParams();
  const [agents, setAgents] = useState<AgentItem[]>([]);
  const [agentId, setAgentId] = useState(sp.get('agent') || '');
  const [mode, setMode] = useState<'online' | 'offline'>('online');
  const [dateTime, setDateTime] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [notes, setNotes] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch('/api/agents?limit=50')
      .then((r) => r.json())
      .then((d) => setAgents(d.items || []))
      .catch(() => undefined);
  }, []);

  const submitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const isoUtc = new Date(dateTime).toISOString();
      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId: Number(agentId),
          mode,
          scheduledStartUtc: isoUtc,
          durationMinutes: 30,
          customerTimezone: timezone,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMsg({ ok: false, text: json.error || 'Booking failed' });
      } else {
        setStatusMsg({
          ok: true,
          text: `Consultation booked (${json.appointmentCode}). Manage it anytime in your Customer Dashboard.`,
        });
      }
    } catch {
      setStatusMsg({ ok: false, text: 'Enter a valid future date and time.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <Calendar className="mx-auto h-10 w-10 text-gold" />
        <h1 className="font-serif text-3xl font-bold text-midnight">
          Sign In to Book a Consultation
        </h1>
        <p className="text-sm text-slate-600">
          Log in to your customer account to reserve verified time slots with timezone protection.
        </p>
        <Link
          href="/login?portal=customer"
          className="inline-block rounded-xl bg-midnight px-6 py-3 text-sm font-semibold text-gold"
        >
          Customer Login
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div>
        <h1 className="font-serif text-4xl font-bold text-midnight">Book Verified Consultation</h1>
        <p className="mt-2 text-sm text-slate-600">
          Schedule an online or in-office advisory session. Duplicate and overlapping time slots
          are automatically prevented.
        </p>
      </div>

      <form
        onSubmit={submitBooking}
        className="rounded-3xl border border-royal/15 bg-white p-6 sm:p-8 shadow-sm space-y-5"
      >
        <div>
          <label htmlFor="bc-agent" className="block text-xs font-semibold text-midnight mb-1.5">
            Verified Immigration Consultant *
          </label>
          <select
            id="bc-agent"
            required
            value={agentId}
            onChange={(e) => setAgentId(e.target.value)}
            className="h-11 w-full rounded-xl border border-royal/15 px-3 text-sm"
          >
            <option value="">Select consultant</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.company_name} ({a.full_name}) — {formatCurrency(a.consultation_fee, a.currency)}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="bc-mode" className="block text-xs font-semibold text-midnight mb-1.5">
              Consultation Mode
            </label>
            <select
              id="bc-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as 'online' | 'offline')}
              className="h-11 w-full rounded-xl border border-royal/15 px-3 text-sm"
            >
              <option value="online">Online Video Consultation</option>
              <option value="offline">In-Office Consultation</option>
            </select>
          </div>
          <div>
            <label htmlFor="bc-dt" className="block text-xs font-semibold text-midnight mb-1.5">
              Date & Time *
            </label>
            <Input
              id="bc-dt"
              type="datetime-local"
              required
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="bc-tz" className="block text-xs font-semibold text-midnight mb-1.5">
              Your Timezone
            </label>
            <select
              id="bc-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="h-11 w-full rounded-xl border border-royal/15 px-3 text-sm"
            >
              <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
              <option value="UTC">UTC</option>
              <option value="America/Toronto">America/Toronto (EST)</option>
              <option value="Europe/London">Europe/London (GMT)</option>
              <option value="Asia/Dubai">Asia/Dubai (GST)</option>
              <option value="Australia/Sydney">Australia/Sydney (AEST)</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="bc-notes" className="block text-xs font-semibold text-midnight mb-1.5">
            Discussion Topics
          </label>
          <textarea
            id="bc-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-royal/15 p-3 text-sm"
          />
        </div>

        {statusMsg && (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-xl p-3 text-sm ${
              statusMsg.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900'
            }`}
          >
            {statusMsg.ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            <span>{statusMsg.text}</span>
          </div>
        )}

        <Button type="submit" variant="gold" size="lg" disabled={submitting}>
          {submitting ? 'Booking...' : 'Confirm Consultation Slot'}
        </Button>
      </form>
    </div>
  );
}

export default function BookConsultationPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Loading booking calendar...</div>}>
      <BookConsultationInner />
    </Suspense>
  );
}
