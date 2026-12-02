'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  Building2,
  ShieldCheck,
  Globe,
  IndianRupee,
  UserPlus,
  Users,
  FileSpreadsheet,
  FolderCheck,
  Calendar,
  MessageSquare,
  CreditCard,
  Wallet,
  Crown,
  PackageCheck,
  Star,
  Bell,
  BarChart3,
  LifeBuoy,
  Settings,
} from 'lucide-react';
import { useAuth } from '@/lib/context/AuthContext';
import { DashboardShell, SidebarNavItem } from '@/components/shared/DashboardShell';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { DocumentUploadWidget } from '@/components/shared/DocumentUploadWidget';
import { MessagingPanel } from '@/components/shared/MessagingPanel';
import { RazorpayCheckoutButton } from '@/components/shared/RazorpayCheckoutButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { APPLICATION_STATUSES, LEAD_STATUSES } from '@/lib/constants';
import { formatCurrency, formatDateUTC } from '@/lib/utils';

export default function AgentDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [tab, setTab] = useState('dashboard');

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t) setTab(t);
  }, []);
  const [dash, setDash] = useState<any>(null);
  const [leads, setLeads] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [custDocs, setCustDocs] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [subData, setSubData] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [allCountries, setAllCountries] = useState<any[]>([]);
  const [allVisas, setAllVisas] = useState<any[]>([]);

  const [pendingSubId, setPendingSubId] = useState<number | null>(null);
  const [pendingSubLabel, setPendingSubLabel] = useState<string>('');
  const [selectedCountryIds, setSelectedCountryIds] = useState<number[]>([]);
  const [serviceForm, setServiceForm] = useState({ countryId: '', visaCategoryId: '', consultancyFee: '4999', estimatedSupportDays: '15-30 days' });
  const [profileForm, setProfileForm] = useState({ companyName: '', consultationFee: '', yearsExperience: '', headline: '', about: '', websiteUrl: '', isAvailable: true });
  const [msgBanner, setMsgBanner] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [dRes, lRes, aRes, docRes, aptRes, payRes, sRes, nRes, tRes, cRes, vRes] = await Promise.all([
      fetch('/api/agents/dashboard'),
      fetch('/api/leads'),
      fetch('/api/applications'),
      fetch('/api/documents'),
      fetch('/api/appointments'),
      fetch('/api/payments'),
      fetch('/api/subscriptions'),
      fetch('/api/notifications'),
      fetch('/api/support'),
      fetch('/api/countries?limit=100'),
      fetch('/api/visas'),
    ]);

    if (dRes.ok) {
      const dj = await dRes.json();
      setDash(dj);
      setSelectedCountryIds((dj.countries || []).map((c: any) => Number(c.country_id)));
      if (dj.agent) {
        setProfileForm({
          companyName: dj.agent.company_name || '',
          consultationFee: String(dj.agent.consultation_fee || 0),
          yearsExperience: String(dj.agent.years_experience || 0),
          headline: dj.agent.headline || '',
          about: dj.agent.about || '',
          websiteUrl: dj.agent.website_url || '',
          isAvailable: Boolean(dj.agent.is_available),
        });
      }
    }
    if (lRes.ok) setLeads((await lRes.json()).items || []);
    if (aRes.ok) setApplications((await aRes.json()).items || []);
    if (docRes.ok) setCustDocs((await docRes.json()).items || []);
    if (aptRes.ok) setAppointments((await aptRes.json()).items || []);
    if (payRes.ok) setPayments((await payRes.json()).items || []);
    if (sRes.ok) setSubData(await sRes.json());
    if (nRes.ok) setNotifications((await nRes.json()).items || []);
    if (tRes.ok) setTickets((await tRes.json()).items || []);
    if (cRes.ok) setAllCountries((await cRes.json()).items || []);
    if (vRes.ok) setAllVisas((await vRes.json()).categories || []);
  }, []);

  useEffect(() => {
    if (user?.userType === 'agent') void loadAll();
  }, [user, loadAll]);

  if (authLoading) return <div className="min-h-screen bg-ivory p-10 text-center text-sm">Loading Agent CRM...</div>;

  if (!user || user.userType !== 'agent') {
    return (
      <div className="min-h-screen bg-midnight flex items-center justify-center p-6 text-white text-center">
        <div className="space-y-4 max-w-md">
          <h1 className="font-serif text-3xl font-bold">Agent Partner Portal</h1>
          <p className="text-sm text-ivory/75">Sign in with your Agent account to manage leads and applications.</p>
          <Link href="/login?portal=agent" className="inline-block rounded-xl bg-gold px-6 py-3 text-sm font-bold text-midnight">
            Agent Login
          </Link>
        </div>
      </div>
    );
  }

  const navItems: SidebarNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'profile', label: 'My & Company Profile', icon: <Building2 className="h-4 w-4" /> },
    { id: 'kyc', label: 'KYC Documents', icon: <ShieldCheck className="h-4 w-4" /> },
    { id: 'countries', label: 'My Countries', icon: <Globe className="h-4 w-4" /> },
    { id: 'services', label: 'Visa Services & Charges', icon: <IndianRupee className="h-4 w-4" /> },
    { id: 'leads', label: 'Customer Leads', icon: <UserPlus className="h-4 w-4" />, badge: dash?.stats?.new_leads || 0 },
    { id: 'customers', label: 'My Customers', icon: <Users className="h-4 w-4" /> },
    { id: 'applications', label: 'Applications', icon: <FileSpreadsheet className="h-4 w-4" />, badge: applications.length },
    { id: 'documents', label: 'Customer Documents', icon: <FolderCheck className="h-4 w-4" /> },
    { id: 'appointments', label: 'Appointments', icon: <Calendar className="h-4 w-4" /> },
    { id: 'messages', label: 'Messages', icon: <MessageSquare className="h-4 w-4" /> },
    { id: 'payments', label: 'Payments & Invoices', icon: <CreditCard className="h-4 w-4" /> },
    { id: 'earnings', label: 'Earnings & Commission', icon: <Wallet className="h-4 w-4" /> },
    { id: 'subscriptions', label: 'Subscription Plans', icon: <Crown className="h-4 w-4" /> },
    { id: 'my_subscription', label: 'My Subscription', icon: <PackageCheck className="h-4 w-4" /> },
    { id: 'reviews', label: 'Reviews', icon: <Star className="h-4 w-4" /> },
    { id: 'notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
    { id: 'reports', label: 'Reports', icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'support', label: 'Support', icon: <LifeBuoy className="h-4 w-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
  ];

  const stats = dash?.stats || {};
  const totalLeads = Number(stats.total_leads || 0);
  const convertedLeads = Number(stats.converted_leads || 0);
  const conversionRate = totalLeads > 0 ? ((convertedLeads / totalLeads) * 100).toFixed(1) : '0.0';

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/agents/dashboard', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'profile',
        companyName: profileForm.companyName,
        consultationFee: Number(profileForm.consultationFee),
        yearsExperience: Number(profileForm.yearsExperience),
        headline: profileForm.headline,
        about: profileForm.about,
        websiteUrl: profileForm.websiteUrl,
        isAvailable: profileForm.isAvailable,
      }),
    });
    const json = await res.json();
    setMsgBanner(json.message || json.error);
    void loadAll();
  };

  const initiateSubscription = async (pkg: any) => {
    setMsgBanner(null);
    const res = await fetch('/api/subscriptions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ packageId: pkg.id }),
    });
    const json = await res.json();
    if (!res.ok) {
      setMsgBanner(json.error || 'Unable to start subscription order');
      return;
    }
    setPendingSubId(json.subscriptionId);
    const total = Number(pkg.price) * (1 + Number(pkg.tax_percent || 18) / 100);
    setPendingSubLabel(formatCurrency(total, pkg.currency));
  };

  return (
    <DashboardShell
      portalTitle={`Agent CRM • ${dash?.agent?.agent_code || ''}`}
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      unreadNotifications={notifications.filter((n) => !n.is_read).length}
    >
      {msgBanner && (
        <div className="mb-4 rounded-xl border border-gold/40 bg-white px-4 py-3 text-xs font-semibold text-midnight">
          {msgBanner}
        </div>
      )}

      {tab === 'dashboard' && (
        <div className="space-y-8">
          <div className="rounded-2xl bg-midnight p-6 text-white flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-widest text-gold font-bold">
                Partner Status & Subscription
              </div>
              <div className="mt-1 font-serif text-2xl font-bold">{dash?.agent?.company_name}</div>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                <StatusBadge status={dash?.agent?.approval_status} />
                <span>KYC: <strong>{dash?.agent?.kyc_status}</strong></span>
                <span>
                  Subscription:{' '}
                  <strong>
                    {dash?.subscription
                      ? `${dash.subscription.package_name} (${dash.subscription.remaining_days} days left)`
                      : 'None Active'}
                  </strong>
                </span>
              </div>
            </div>
            <div className="flex gap-2">
              {!dash?.agent?.is_verified && (
                <Button variant="gold" size="sm" onClick={() => setTab('kyc')}>Complete KYC</Button>
              )}
              {(!dash?.subscription || dash.subscription.status !== 'active') && (
                <Button variant="gold" size="sm" onClick={() => setTab('subscriptions')}>
                  Activate Annual Plan
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Total Assigned Customers', val: stats.total_customers ?? 0 },
              { label: 'New Leads', val: stats.new_leads ?? 0 },
              { label: 'Active Applications', val: stats.active_applications ?? 0 },
              { label: 'Completed Applications', val: stats.completed_applications ?? 0 },
              { label: 'Pending Applications', val: stats.pending_applications ?? 0 },
              { label: 'Total Net Earnings', val: formatCurrency(stats.total_earnings ?? 0) },
              { label: 'Upcoming Consultations', val: stats.upcoming_consultations ?? 0 },
              { label: 'Lead Conversion Rate', val: `${conversionRate}%` },
            ].map((k, idx) => (
              <div key={idx} className="rounded-2xl border border-royal/10 bg-white p-5">
                <div className="text-xs text-slate-500">{k.label}</div>
                <div className="mt-2 font-serif text-3xl font-bold text-midnight">{k.val}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'profile' && (
        <form onSubmit={saveProfile} className="max-w-2xl rounded-2xl border border-royal/15 bg-white p-6 space-y-4">
          <h2 className="font-serif text-2xl font-bold text-midnight">Company & Consultant Profile</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold block mb-1">Company Name</label>
              <Input value={profileForm.companyName} onChange={(e) => setProfileForm({ ...profileForm, companyName: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Consultation Fee (INR)</label>
              <Input type="number" value={profileForm.consultationFee} onChange={(e) => setProfileForm({ ...profileForm, consultationFee: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Years of Experience</label>
              <Input type="number" value={profileForm.yearsExperience} onChange={(e) => setProfileForm({ ...profileForm, yearsExperience: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Website URL</label>
              <Input value={profileForm.websiteUrl} onChange={(e) => setProfileForm({ ...profileForm, websiteUrl: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">Headline</label>
            <Input value={profileForm.headline} onChange={(e) => setProfileForm({ ...profileForm, headline: e.target.value })} />
          </div>
          <div>
            <label className="text-xs font-semibold block mb-1">About Practice</label>
            <textarea rows={4} value={profileForm.about} onChange={(e) => setProfileForm({ ...profileForm, about: e.target.value })} className="w-full rounded-xl border border-royal/15 p-3 text-sm" />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input type="checkbox" checked={profileForm.isAvailable} onChange={(e) => setProfileForm({ ...profileForm, isAvailable: e.target.checked })} />
            Available for new consultations and marketplace selection
          </label>
          <Button type="submit" variant="gold">Save Profile</Button>
        </form>
      )}

      {tab === 'kyc' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-bold text-midnight">KYC & Consultant Licence Verification</h2>
              <StatusBadge status={dash?.agent?.kyc_status} />
            </div>
            <p className="text-xs text-slate-600">
              Licence: <strong>{dash?.agent?.license_number}</strong> ({dash?.agent?.issuing_authority}) • Business Reg: <strong>{dash?.agent?.business_registration_number}</strong>
            </p>
            {dash?.agent?.kyc_rejection_reason && (
              <p className="rounded-xl bg-red-50 p-3 text-xs text-red-800">Rejection Reason: {dash.agent.kyc_rejection_reason}</p>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-2xl bg-white p-5 border border-royal/10 space-y-2">
              <h3 className="text-sm font-bold text-midnight">1. Government Identity Proof</h3>
              <DocumentUploadWidget folder="kyc" kycField="identity" defaultTitle="Agent Identity Proof" onUploaded={() => void loadAll()} />
            </div>
            <div className="rounded-2xl bg-white p-5 border border-royal/10 space-y-2">
              <h3 className="text-sm font-bold text-midnight">2. Business Registration Doc</h3>
              <DocumentUploadWidget folder="kyc" kycField="business" defaultTitle="Business Registration Certificate" onUploaded={() => void loadAll()} />
            </div>
            <div className="rounded-2xl bg-white p-5 border border-royal/10 space-y-2">
              <h3 className="text-sm font-bold text-midnight">3. Consultant Licence Copy</h3>
              <DocumentUploadWidget folder="kyc" kycField="address" defaultTitle="Immigration Licence Document" onUploaded={() => void loadAll()} />
            </div>
          </div>
        </div>
      )}

      {tab === 'countries' && (
        <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-2xl font-bold text-midnight">My Permitted Countries</h2>
              <p className="text-xs text-slate-500">
                Package Limit: {dash?.subscription?.country_limit === 0 ? 'Unlimited' : dash?.subscription?.country_limit || 5} countries
              </p>
            </div>
            <Button
              variant="gold"
              onClick={async () => {
                const res = await fetch('/api/agents/dashboard', {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ action: 'countries', countryIds: selectedCountryIds }),
                });
                const j = await res.json();
                setMsgBanner(j.message || j.error);
              }}
            >
              Save Countries ({selectedCountryIds.length})
            </Button>
          </div>
          <div className="flex flex-wrap gap-2 max-h-96 overflow-y-auto">
            {allCountries.map((c) => {
              const active = selectedCountryIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    setSelectedCountryIds((prev) =>
                      prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                    )
                  }
                  className={`rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    active ? 'bg-midnight text-gold' : 'bg-ivory text-charcoal border border-royal/10'
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'services' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await fetch('/api/agents/dashboard', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'service_charge', ...serviceForm }),
              });
              const j = await res.json();
              setMsgBanner(j.message || j.error);
              void loadAll();
            }}
            className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4"
          >
            <h2 className="font-serif text-xl font-bold text-midnight">Configure Service & Consultancy Charges</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <select required value={serviceForm.countryId} onChange={(e) => setServiceForm({ ...serviceForm, countryId: e.target.value })} className="h-11 rounded-xl border border-royal/15 px-3 text-sm">
                <option value="">Country</option>
                {allCountries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select required value={serviceForm.visaCategoryId} onChange={(e) => setServiceForm({ ...serviceForm, visaCategoryId: e.target.value })} className="h-11 rounded-xl border border-royal/15 px-3 text-sm">
                <option value="">Visa Category</option>
                {allVisas.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
              <Input type="number" required placeholder="Fee (INR)" value={serviceForm.consultancyFee} onChange={(e) => setServiceForm({ ...serviceForm, consultancyFee: e.target.value })} />
              <Button type="submit" variant="gold">Save Fee</Button>
            </div>
          </form>
          <div className="rounded-2xl border border-royal/15 bg-white p-6">
            <h3 className="font-serif text-lg font-bold text-midnight mb-3">Active Service Charges</h3>
            <div className="space-y-2 text-sm">
              {(dash?.services || []).map((s: any) => (
                <div key={s.id} className="flex justify-between border-b border-royal/10 py-2">
                  <span>{s.country_name} — {s.visa_category_name}</span>
                  <strong>{formatCurrency(s.consultancy_fee, s.currency)}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'leads' && (
        <div className="space-y-4">
          <h2 className="font-serif text-2xl font-bold text-midnight">Assigned Customer Leads ({leads.length})</h2>
          {leads.map((l) => (
            <div key={l.id} className="rounded-2xl border border-royal/15 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold text-gold">{l.lead_code} • {l.source}</div>
                <div className="font-bold text-midnight">{l.full_name} ({l.email})</div>
                <div className="text-xs text-slate-500">{l.country_name} • {l.visa_name} • {l.message}</div>
              </div>
              <select
                value={l.status}
                onChange={async (e) => {
                  await fetch('/api/leads', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: l.id, status: e.target.value }),
                  });
                  void loadAll();
                }}
                className="h-9 rounded-lg border border-royal/15 px-2 text-xs font-semibold"
              >
                {LEAD_STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
              </select>
            </div>
          ))}
        </div>
      )}

      {tab === 'applications' && (
        <div className="space-y-4">
          <h2 className="font-serif text-2xl font-bold text-midnight">Assigned Visa Applications</h2>
          {applications.map((app) => (
            <div key={app.id} className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4">
              <div className="flex flex-wrap justify-between gap-4">
                <div>
                  <div className="text-xs font-bold text-gold">{app.application_code} • {app.customer_code}</div>
                  <div className="font-serif text-xl font-bold text-midnight">
                    {app.customer_name} — {app.country_name} ({app.visa_category_name})
                  </div>
                </div>
                <div className="flex gap-2">
                  <StatusBadge status={app.status} />
                  <StatusBadge status={app.payment_status} />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <select
                  defaultValue={app.status}
                  onChange={async (e) => {
                    const next = e.target.value;
                    let refNo = '';
                    if (next === 'visa_approved' || next === 'visa_rejected') {
                      refNo = window.prompt('Enter official Immigration Authority decision reference number:') || '';
                      if (!refNo) return;
                    }
                    const remarks = window.prompt('Optional status update remarks:') || '';
                    const res = await fetch('/api/applications', {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        applicationId: app.id,
                        status: next,
                        authorityDecisionReference: refNo,
                        remarks,
                      }),
                    });
                    const j = await res.json();
                    setMsgBanner(j.message || j.error);
                    void loadAll();
                  }}
                  className="h-10 rounded-xl border border-royal/20 px-3 text-xs font-semibold"
                >
                  {APPLICATION_STATUSES.map((st) => (
                    <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'documents' && (
        <div className="space-y-4">
          <h2 className="font-serif text-2xl font-bold text-midnight">Authorized Customer Documents</h2>
          {custDocs.map((d) => (
            <div key={d.id} className="rounded-2xl border border-royal/15 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm text-midnight">{d.title} — {d.customer_name}</div>
                <div className="text-xs text-slate-500">App: {d.application_code} • {d.original_filename}</div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={d.review_status} />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    const res = await fetch(`/api/documents/${d.id}/signed-url`);
                    const j = await res.json();
                    if (j.signedUrl) window.open(j.signedUrl, '_blank', 'noopener,noreferrer');
                  }}
                >
                  Signed View
                </Button>
                <Button
                  size="sm"
                  onClick={async () => {
                    await fetch('/api/documents', {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ documentId: d.id, reviewStatus: 'approved' }),
                    });
                    void loadAll();
                  }}
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={async () => {
                    const reason = window.prompt('Reason for rejection:');
                    if (!reason) return;
                    await fetch('/api/documents', {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ documentId: d.id, reviewStatus: 'rejected', rejectionReason: reason }),
                    });
                    void loadAll();
                  }}
                >
                  Reject
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'subscriptions' && (
        <div className="space-y-8">
          <h2 className="font-serif text-2xl font-bold text-midnight">Annual Partner Subscription Plans</h2>
          {pendingSubId && (
            <div className="rounded-2xl border-2 border-gold bg-white p-6 space-y-3">
              <div className="font-serif text-xl font-bold text-midnight">Complete Subscription Payment</div>
              <RazorpayCheckoutButton
                targetType="subscription"
                targetId={pendingSubId}
                amountLabel={pendingSubLabel}
                prefillName={user.fullName}
                prefillEmail={user.email}
                onSuccess={() => {
                  setPendingSubId(null);
                  void loadAll();
                }}
              />
            </div>
          )}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {(subData?.packages || []).map((pkg: any) => (
              <div key={pkg.id} className="rounded-2xl border border-royal/15 bg-white p-6 flex flex-col justify-between space-y-5">
                <div>
                  <h3 className="font-serif text-2xl font-bold text-midnight">{pkg.name}</h3>
                  <p className="text-xs text-slate-500 mt-1">{pkg.tagline}</p>
                  <div className="mt-4 font-serif text-3xl font-bold text-gold">
                    {formatCurrency(pkg.price, pkg.currency)} <span className="text-xs text-slate-500">/ yr</span>
                  </div>
                </div>
                <Button variant="gold" onClick={() => initiateSubscription(pkg)}>
                  Select & Pay
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'my_subscription' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-royal/15 bg-white p-6">
            <h2 className="font-serif text-2xl font-bold text-midnight mb-2">Current Subscription</h2>
            {subData?.currentSubscription ? (
              <div className="space-y-2 text-sm">
                <div>Plan: <strong>{subData.currentSubscription.package_name}</strong></div>
                <div>Status: <StatusBadge status={subData.currentSubscription.status} /></div>
                <div>Expires: {formatDateUTC(subData.currentSubscription.expires_at)} ({subData.currentSubscription.remaining_days} days remaining)</div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">No subscription purchased yet.</p>
            )}
          </div>
          <div className="rounded-2xl border border-royal/15 bg-white p-6">
            <h3 className="font-serif text-xl font-bold text-midnight mb-3">Subscription History</h3>
            {(subData?.history || []).map((h: any) => (
              <div key={h.id} className="flex justify-between border-b border-royal/10 py-2 text-xs">
                <span>{h.package_name} — {h.action}</span>
                <span>{formatDateUTC(h.created_at)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'earnings' && (
        <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4">
          <h2 className="font-serif text-2xl font-bold text-midnight">Earnings & Commission History</h2>
          {(dash?.earnings || []).map((e: any) => (
            <div key={e.id} className="flex flex-wrap justify-between border-b border-royal/10 py-3 text-xs">
              <div>
                <strong>{e.application_code || `Payment #${e.payment_id}`}</strong>
                <div className="text-slate-500">Gross: {formatCurrency(e.gross_amount)} • Platform Commission: {formatCurrency(e.platform_commission)}</div>
              </div>
              <div className="text-right">
                <div className="font-bold text-midnight">{formatCurrency(e.net_earning)}</div>
                <StatusBadge status={e.settlement_status} />
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'messages' && <MessagingPanel currentUserId={user.id} />}

      {tab === 'appointments' && (
        <div className="space-y-4">
          <h2 className="font-serif text-2xl font-bold text-midnight">Scheduled Consultations</h2>
          {appointments.map((a) => (
            <div key={a.id} className="rounded-2xl border border-royal/15 bg-white p-5 flex flex-wrap justify-between items-center gap-4">
              <div>
                <div className="text-xs font-bold text-gold">{a.appointment_code}</div>
                <div className="font-bold text-midnight">{a.customer_name} ({a.mode})</div>
                <div className="text-xs text-slate-500">{formatDateUTC(a.scheduled_start_utc)}</div>
              </div>
              <div className="flex gap-2">
                <StatusBadge status={a.status} />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    const link = window.prompt('Enter video meeting URL:', a.meeting_link || 'https://meet.google.com/');
                    if (!link) return;
                    await fetch('/api/appointments', {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ appointmentId: a.id, status: 'confirmed', meetingLink: link }),
                    });
                    void loadAll();
                  }}
                >
                  Confirm / Add Link
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {(tab === 'payments' || tab === 'customers' || tab === 'reviews' || tab === 'notifications' || tab === 'reports' || tab === 'support' || tab === 'settings') && (
        <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4">
          <h2 className="font-serif text-2xl font-bold text-midnight capitalize">{tab.replace(/_/g, ' ')}</h2>
          {tab === 'payments' && payments.map((p) => (
            <div key={p.id} className="flex justify-between border-b border-royal/10 py-2 text-xs">
              <span>{p.payment_code} ({p.charge_type})</span>
              <strong>{formatCurrency(p.total_amount, p.currency)}</strong>
            </div>
          ))}
          {tab === 'customers' && applications.map((a) => (
            <div key={a.id} className="flex justify-between border-b border-royal/10 py-2 text-xs">
              <span>{a.customer_name} ({a.customer_code})</span>
              <span>{a.country_name} — {a.visa_category_name}</span>
            </div>
          ))}
          {tab === 'reviews' && (dash?.reviews || []).map((r: any) => (
            <div key={r.id} className="rounded-xl bg-ivory p-4 text-xs">
              <strong>{r.customer_name} ({r.rating}/5★)</strong>
              <p className="mt-1 text-slate-600">{r.comment}</p>
            </div>
          ))}
          {tab === 'notifications' && notifications.map((n) => (
            <div key={n.id} className="border-b border-royal/10 py-2 text-xs">
              <strong>{n.title}</strong> — {n.message}
            </div>
          ))}
          {tab === 'reports' && (
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="rounded-xl bg-ivory p-4">Total Leads: <strong>{totalLeads}</strong></div>
              <div className="rounded-xl bg-ivory p-4">Conversion Rate: <strong>{conversionRate}%</strong></div>
            </div>
          )}
          {tab === 'support' && tickets.map((t) => (
            <div key={t.id} className="flex justify-between border-b border-royal/10 py-2 text-xs">
              <span>{t.ticket_code} — {t.subject}</span>
              <StatusBadge status={t.status} />
            </div>
          ))}
          {tab === 'settings' && (
            <p className="text-xs text-slate-600">
              Your workspace enforces strict customer isolation, subscription limits, and audit logging.
            </p>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
