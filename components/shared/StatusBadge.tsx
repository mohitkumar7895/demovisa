import React from 'react';

const STATUS_STYLES: Record<string, string> = {
  active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  officially_verified: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  visa_approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  converted: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  document_reviewed: 'bg-sky-50 text-sky-800 border-sky-200',
  confirmed: 'bg-sky-50 text-sky-800 border-sky-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  pending_review: 'bg-amber-50 text-amber-800 border-amber-200',
  under_review: 'bg-amber-50 text-amber-800 border-amber-200',
  payment_pending: 'bg-amber-50 text-amber-800 border-amber-200',
  kyc_pending: 'bg-amber-50 text-amber-800 border-amber-200',
  subscription_pending: 'bg-amber-50 text-amber-800 border-amber-200',
  rejected: 'bg-red-50 text-red-800 border-red-200',
  expired: 'bg-red-50 text-red-800 border-red-200',
  visa_rejected: 'bg-red-50 text-red-800 border-red-200',
  cancelled: 'bg-slate-100 text-slate-700 border-slate-200',
};

export function StatusBadge({ status }: { status: string | null | undefined }) {
  const key = (status || 'not_submitted').toLowerCase();
  const style = STATUS_STYLES[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${style}`}
    >
      {key.replace(/_/g, ' ')}
    </span>
  );
}
