'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, AlertCircle, ShieldCheck, ArrowRight } from 'lucide-react';
import { useAuth } from '@/lib/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RazorpayCheckoutButton } from '@/components/shared/RazorpayCheckoutButton';
import { formatCurrency } from '@/lib/utils';

interface CountryOpt {
  id: number;
  slug: string;
  name: string;
}
interface VisaOpt {
  id: number;
  slug: string;
  name: string;
}
interface AgentOpt {
  id: number;
  company_name: string;
  full_name: string;
  consultation_fee: number;
  currency: string;
}

function ApplyWizardInner() {
  const { user } = useAuth();
  const sp = useSearchParams();
  const [countries, setCountries] = useState<CountryOpt[]>([]);
  const [visas, setVisas] = useState<VisaOpt[]>([]);
  const [agents, setAgents] = useState<AgentOpt[]>([]);

  const [countryId, setCountryId] = useState('');
  const [visaCategoryId, setVisaCategoryId] = useState('');
  const [agentId, setAgentId] = useState(sp.get('agent') || '');
  const [travelPurpose, setTravelPurpose] = useState('');
  const [expectedTravelDate, setExpectedTravelDate] = useState('');
  const [notes, setNotes] = useState('');

  const [createdApp, setCreatedApp] = useState<{
    id: number;
    applicationCode: string;
    feeBreakdown: {
      companyServiceCharge: number;
      agentConsultancyCharge: number;
      taxAmount: number;
      totalPayable: number;
      currency: string;
      governmentFeeInfo: number | null;
      governmentFeeVerified: boolean;
      governmentFeeCurrency: string;
    };
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [paidDone, setPaidDone] = useState(false);

  useEffect(() => {
    const loadInitial = async () => {
      const [cRes, vRes, aRes] = await Promise.all([
        fetch('/api/countries?limit=100'),
        fetch('/api/visas'),
        fetch('/api/agents?limit=50'),
      ]);
      if (cRes.ok) {
        const cj = await cRes.json();
        const cList = (cj.items || []) as CountryOpt[];
        setCountries(cList);
        const slugParam = sp.get('country');
        if (slugParam) {
          const found = cList.find((x) => x.slug === slugParam);
          if (found) setCountryId(String(found.id));
        }
      }
      if (vRes.ok) {
        const vj = await vRes.json();
        const vList = (vj.categories || []) as VisaOpt[];
        setVisas(vList);
        const visaParam = sp.get('visa');
        if (visaParam) {
          const found = vList.find((x) => x.slug === visaParam);
          if (found) setVisaCategoryId(String(found.id));
        }
      }
      if (aRes.ok) {
        const aj = await aRes.json();
        setAgents(aj.items || []);
      }
    };
    void loadInitial();
  }, [sp]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          countryId: Number(countryId),
          visaCategoryId: Number(visaCategoryId),
          agentId: agentId ? Number(agentId) : null,
          requestAdminAssignment: !agentId,
          travelPurpose,
          expectedTravelDate,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Unable to create application');
      } else {
        setCreatedApp(json);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center space-y-5">
        <ShieldCheck className="mx-auto h-12 w-12 text-gold" />
        <h1 className="font-serif text-4xl font-bold text-midnight">
          Sign In to Submit Your Visa Application
        </h1>
        <p className="text-sm text-slate-600">
          For passport security and encrypted document custody, applications are linked to your
          authenticated customer profile.
        </p>
        <div className="flex justify-center gap-3">
          <Link
            href="/login?portal=customer"
            className="rounded-xl bg-midnight px-6 py-3 text-sm font-semibold text-gold"
          >
            Customer Login
          </Link>
          <Link
            href="/register?role=customer"
            className="rounded-xl border border-royal/20 bg-white px-6 py-3 text-sm font-semibold text-midnight"
          >
            Create Customer Account
          </Link>
        </div>
      </div>
    );
  }

  if (user.userType !== 'customer') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <h1 className="font-serif text-3xl font-bold text-midnight">Customer Account Required</h1>
        <p className="text-sm text-slate-600">
          You are currently signed in as a {user.userType}. Please use a Customer account to submit
          visa applications.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
          Guided Filing Workflow
        </p>
        <h1 className="mt-2 font-serif text-4xl font-bold text-midnight">
          Apply for International Visa
        </h1>
      </div>

      {paidDone ? (
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-8 space-y-4">
          <CheckCircle2 className="h-10 w-10 text-emerald-700" />
          <h2 className="font-serif text-2xl font-bold text-emerald-950">
            Application Submitted & Payment Verified ({createdApp?.applicationCode})
          </h2>
          <p className="text-sm text-emerald-900">
            Your application is now active in your dashboard. Proceed to upload your passport and
            supporting checklist documents.
          </p>
          <Link
            href="/customer/applications"
            className="inline-flex items-center gap-2 rounded-xl bg-midnight px-5 py-3 text-sm font-bold text-gold"
          >
            Open My Applications <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : createdApp ? (
        <div className="rounded-3xl border border-royal/15 bg-white p-8 space-y-6 shadow-sm">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-gold">
              Step 2 of 2 — Transparent Fee Breakdown
            </span>
            <h2 className="font-serif text-3xl font-bold text-midnight mt-1">
              Application {createdApp.applicationCode} Created
            </h2>
          </div>

          <div className="rounded-2xl bg-ivory p-5 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Company Service Charge</span>
              <strong>
                {formatCurrency(
                  createdApp.feeBreakdown.companyServiceCharge,
                  createdApp.feeBreakdown.currency
                )}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Agent Consultancy Charge</span>
              <strong>
                {formatCurrency(
                  createdApp.feeBreakdown.agentConsultancyCharge,
                  createdApp.feeBreakdown.currency
                )}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Applicable Taxes</span>
              <strong>
                {formatCurrency(
                  createdApp.feeBreakdown.taxAmount,
                  createdApp.feeBreakdown.currency
                )}
              </strong>
            </div>
            <div className="flex justify-between border-t border-royal/15 pt-3 text-base">
              <span className="font-bold text-midnight">Total Payable Now</span>
              <span className="font-serif text-2xl font-bold text-midnight">
                {formatCurrency(
                  createdApp.feeBreakdown.totalPayable,
                  createdApp.feeBreakdown.currency
                )}
              </span>
            </div>
            <p className="text-xs text-slate-500 pt-2">
              Note: Sovereign government visa fees (
              {createdApp.feeBreakdown.governmentFeeVerified &&
              createdApp.feeBreakdown.governmentFeeInfo !== null
                ? formatCurrency(
                    createdApp.feeBreakdown.governmentFeeInfo,
                    createdApp.feeBreakdown.governmentFeeCurrency
                  )
                : 'verify on official portal'}
              ) are paid separately to the authority unless expressly authorized.
            </p>
          </div>

          <RazorpayCheckoutButton
            targetType="application"
            targetId={createdApp.id}
            amountLabel={formatCurrency(
              createdApp.feeBreakdown.totalPayable,
              createdApp.feeBreakdown.currency
            )}
            prefillName={user.fullName}
            prefillEmail={user.email}
            onSuccess={() => setPaidDone(true)}
          />
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-royal/15 bg-white p-6 sm:p-8 shadow-sm space-y-5"
        >
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="app-country" className="block text-xs font-semibold text-midnight mb-1.5">
                Destination Country *
              </label>
              <select
                id="app-country"
                required
                value={countryId}
                onChange={(e) => setCountryId(e.target.value)}
                className="h-11 w-full rounded-xl border border-royal/15 px-3 text-sm"
              >
                <option value="">Select destination country</option>
                {countries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="app-visa" className="block text-xs font-semibold text-midnight mb-1.5">
                Visa Category *
              </label>
              <select
                id="app-visa"
                required
                value={visaCategoryId}
                onChange={(e) => setVisaCategoryId(e.target.value)}
                className="h-11 w-full rounded-xl border border-royal/15 px-3 text-sm"
              >
                <option value="">Select visa category</option>
                {visas.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="app-agent" className="block text-xs font-semibold text-midnight mb-1.5">
              Select Verified Immigration Agent (or leave blank for Admin Assignment)
            </label>
            <select
              id="app-agent"
              value={agentId}
              onChange={(e) => setAgentId(e.target.value)}
              className="h-11 w-full rounded-xl border border-royal/15 px-3 text-sm"
            >
              <option value="">Request Admin Assignment (Recommended if unsure)</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.company_name} — {a.full_name} (Consult: {formatCurrency(a.consultation_fee, a.currency)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="app-purpose" className="block text-xs font-semibold text-midnight mb-1.5">
                Travel / Immigration Purpose *
              </label>
              <Input
                id="app-purpose"
                required
                value={travelPurpose}
                onChange={(e) => setTravelPurpose(e.target.value)}
                placeholder="e.g. Master's degree intake / Skilled software engineering role"
              />
            </div>
            <div>
              <label htmlFor="app-date" className="block text-xs font-semibold text-midnight mb-1.5">
                Expected Travel Date
              </label>
              <Input
                id="app-date"
                type="date"
                value={expectedTravelDate}
                onChange={(e) => setExpectedTravelDate(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label htmlFor="app-notes" className="block text-xs font-semibold text-midnight mb-1.5">
              Additional Context for Your Consultant
            </label>
            <textarea
              id="app-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-royal/15 p-3 text-sm"
              placeholder="Any prior visa history, dependents, or specific timelines..."
            />
          </div>

          {error && (
            <div role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-900">
              <AlertCircle className="h-4 w-4 text-red-700" />
              <span>{error}</span>
            </div>
          )}

          <Button type="submit" variant="gold" size="lg" disabled={submitting}>
            {submitting ? 'Creating Application...' : 'Review Fee Breakdown & Proceed'}
          </Button>
        </form>
      )}
    </div>
  );
}

export default function ApplyPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Loading application wizard...</div>}>
      <ApplyWizardInner />
    </Suspense>
  );
}
