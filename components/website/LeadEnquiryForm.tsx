'use client';

import React, { useState } from 'react';
import { Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function LeadEnquiryForm({
  source = 'homepage',
  countries = [],
  visaCategories = [],
  defaultCountryId,
  defaultAgentId,
}: {
  source?: 'homepage' | 'country' | 'visa' | 'agent' | 'contact' | 'consultation' | 'eligibility';
  countries?: Array<{ id: number; name: string }>;
  visaCategories?: Array<{ id: number; name: string }>;
  defaultCountryId?: number;
  defaultAgentId?: number;
}) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [countryId, setCountryId] = useState<string>(defaultCountryId ? String(defaultCountryId) : '');
  const [visaCategoryId, setVisaCategoryId] = useState<string>('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setResult(null);
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source,
          fullName,
          email,
          phone,
          countryId: countryId ? Number(countryId) : null,
          visaCategoryId: visaCategoryId ? Number(visaCategoryId) : null,
          preferredAgentId: defaultAgentId || null,
          message,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setResult({ ok: false, text: json.error || 'Unable to submit enquiry' });
      } else {
        setResult({
          ok: true,
          text: `${json.message} Reference: ${json.leadCode}`,
        });
        setFullName('');
        setEmail('');
        setPhone('');
        setMessage('');
      }
    } catch {
      setResult({ ok: false, text: 'Network error while submitting enquiry.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="lead-name" className="block text-xs font-semibold text-midnight mb-1.5">
            Full Name *
          </label>
          <Input
            id="lead-name"
            required
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
          />
        </div>
        <div>
          <label htmlFor="lead-email" className="block text-xs font-semibold text-midnight mb-1.5">
            Email Address *
          </label>
          <Input
            id="lead-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="lead-phone" className="block text-xs font-semibold text-midnight mb-1.5">
            Mobile / WhatsApp
          </label>
          <Input
            id="lead-phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
          />
        </div>
        {countries.length > 0 && (
          <div>
            <label htmlFor="lead-country" className="block text-xs font-semibold text-midnight mb-1.5">
              Destination Country
            </label>
            <select
              id="lead-country"
              value={countryId}
              onChange={(e) => setCountryId(e.target.value)}
              className="h-11 w-full rounded-xl border border-royal/15 bg-white px-3 text-sm"
            >
              <option value="">Select country</option>
              {countries.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {visaCategories.length > 0 && (
          <div>
            <label htmlFor="lead-visa" className="block text-xs font-semibold text-midnight mb-1.5">
              Visa Category
            </label>
            <select
              id="lead-visa"
              value={visaCategoryId}
              onChange={(e) => setVisaCategoryId(e.target.value)}
              className="h-11 w-full rounded-xl border border-royal/15 bg-white px-3 text-sm"
            >
              <option value="">Select visa type</option>
              {visaCategories.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div>
        <label htmlFor="lead-message" className="block text-xs font-semibold text-midnight mb-1.5">
          Immigration Goals & Questions
        </label>
        <textarea
          id="lead-message"
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us about your target country, timeline, and visa requirements..."
          className="w-full rounded-xl border border-royal/15 bg-white p-3 text-sm focus:outline-none focus:ring-2 focus:ring-gold"
        />
      </div>

      {result && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl border p-3 text-sm ${
            result.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          {result.ok ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
          )}
          <span>{result.text}</span>
        </div>
      )}

      <Button type="submit" variant="gold" size="lg" disabled={submitting} className="w-full sm:w-auto">
        <Send className="h-4 w-4" />
        {submitting ? 'Submitting...' : 'Request Verified Consultation'}
      </Button>
    </form>
  );
}
