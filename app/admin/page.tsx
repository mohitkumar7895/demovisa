'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  BookOpenCheck,
  Globe,
  Plane,
  FileSpreadsheet,
  UserPlus,
  Calendar,
  MessageSquare,
  Crown,
  CreditCard,
  Wallet,
  LifeBuoy,
  FileEdit,
  BarChart3,
  UserCog,
  ScrollText,
  Settings,
  Download,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useAuth } from '@/lib/context/AuthContext';
import { DashboardShell, SidebarNavItem } from '@/components/shared/DashboardShell';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatCurrency, formatDateUTC, maskPassportNumber } from '@/lib/utils';

export default function AdminDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [tab, setTab] = useState('dashboard');
  const [banner, setBanner] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');

  const [overview, setOverview] = useState<any>(null);
  const [customers, setCustomers] = useState<any[]>([]);
  const [kycAgents, setKycAgents] = useState<any[]>([]);
  const [passports, setPassports] = useState<any[]>([]);
  const [countries, setCountries] = useState<any[]>([]);
  const [visas, setVisas] = useState<any>({ categories: [], services: [] });
  const [applications, setApplications] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any>({ packages: [], subscriptions: [] });
  const [payments, setPayments] = useState<any[]>([]);
  const [finance, setFinance] = useState<any>(null);
  const [cms, setCms] = useState<any>(null);
  const [staffData, setStaffData] = useState<any>(null);
  const [tickets, setTickets] = useState<any[]>([]);

  // Interactive Forms
  const [newVisaCat, setNewVisaCat] = useState({ name: '', short_description: '' });
  const [cvsForm, setCvsForm] = useState({
    country_id: '',
    visa_service_id: '',
    visa_category_id: '',
    government_fee: '',
    government_fee_verified: false,
    company_service_fee: '2499',
    default_agent_fee: '4999',
    processing_time_text: '',
    processing_time_verified: false,
    is_published: true,
  });
  const [pkgForm, setPkgForm] = useState({
    name: '',
    price: '9999',
    duration_days: '365',
    country_limit: '10',
    lead_limit: '100',
    is_featured_listing: true,
  });
  const [cmsPageSlug, setCmsPageSlug] = useState('about');
  const [cmsPageHtml, setCmsPageHtml] = useState('');
  const [blogForm, setBlogForm] = useState({ title: '', excerpt: '', contentHtml: '', postType: 'blog' });
  const [staffForm, setStaffForm] = useState({ fullName: '', email: '', password: '', roleSlug: 'support_staff' });
  const [settingForm, setSettingForm] = useState({ key: 'site_name', value: 'BORDER' });

  const loadTabData = useCallback(async () => {
    const ovRes = await fetch('/api/admin/overview?section=overview');
    if (ovRes.ok) setOverview(await ovRes.json());

    const [
      custRes,
      kycRes,
      ppRes,
      cRes,
      vRes,
      appRes,
      lRes,
      aptRes,
      convRes,
      subRes,
      payRes,
      finRes,
      cmsRes,
      stRes,
      tktRes,
    ] = await Promise.all([
      fetch('/api/customers?scope=admin'),
      fetch('/api/admin/overview?section=kyc'),
      fetch('/api/passports'),
      fetch('/api/countries?admin=1'),
      fetch('/api/visas'),
      fetch('/api/applications'),
      fetch('/api/leads'),
      fetch('/api/appointments'),
      fetch('/api/conversations?scope=admin'),
      fetch('/api/subscriptions'),
      fetch('/api/payments?scope=admin'),
      fetch('/api/admin/overview?section=finance'),
      fetch('/api/admin/overview?section=cms'),
      fetch('/api/admin/overview?section=staff'),
      fetch('/api/support'),
    ]);

    if (custRes.ok) setCustomers((await custRes.json()).items || []);
    if (kycRes.ok) setKycAgents((await kycRes.json()).items || []);
    if (ppRes.ok) setPassports((await ppRes.json()).items || []);
    if (cRes.ok) setCountries((await cRes.json()).items || []);
    if (vRes.ok) setVisas(await vRes.json());
    if (appRes.ok) setApplications((await appRes.json()).items || []);
    if (lRes.ok) setLeads((await lRes.json()).items || []);
    if (aptRes.ok) setAppointments((await aptRes.json()).items || []);
    if (convRes.ok) setConversations((await convRes.json()).items || []);
    if (subRes.ok) setSubscriptions(await subRes.json());
    if (payRes.ok) setPayments((await payRes.json()).items || []);
    if (finRes.ok) setFinance(await finRes.json());
    if (cmsRes.ok) {
      const cj = await cmsRes.json();
      setCms(cj);
      const aboutPg = (cj.pages || []).find((p: any) => p.slug === cmsPageSlug);
      if (aboutPg && !cmsPageHtml) setCmsPageHtml(aboutPg.content_html || '');
    }
    if (stRes.ok) setStaffData(await stRes.json());
    if (tktRes.ok) setTickets((await tktRes.json()).items || []);
  }, [cmsPageSlug, cmsPageHtml]);

  useEffect(() => {
    if (user?.userType === 'staff') void loadTabData();
  }, [user, loadTabData]);

  if (authLoading) return <div className="min-h-screen bg-ivory p-10 text-center text-sm">Loading Super Admin Panel...</div>;

  if (!user || user.userType !== 'staff') {
    return (
      <div className="min-h-screen bg-midnight flex items-center justify-center p-6 text-white text-center">
        <div className="space-y-4 max-w-md">
          <h1 className="font-serif text-3xl font-bold">Super Admin Access Required</h1>
          <p className="text-sm text-ivory/75">Sign in with your authorized Staff / Super Admin credentials.</p>
          <Link href="/login?portal=admin" className="inline-block rounded-xl bg-gold px-6 py-3 text-sm font-bold text-midnight">
            Admin Login
          </Link>
        </div>
      </div>
    );
  }

  const stats = overview?.stats || {};
  const navItems: SidebarNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'customers', label: 'Customers', icon: <Users className="h-4 w-4" />, badge: stats.total_customers },
    { id: 'agents', label: 'Agents & KYC', icon: <ShieldCheck className="h-4 w-4" />, badge: stats.pending_agent_kyc },
    { id: 'passports', label: 'Passport Verification', icon: <BookOpenCheck className="h-4 w-4" />, badge: stats.pending_passports },
    { id: 'countries', label: '197 Countries', icon: <Globe className="h-4 w-4" />, badge: stats.total_countries },
    { id: 'visas', label: 'Visa Services', icon: <Plane className="h-4 w-4" /> },
    { id: 'applications', label: 'Applications CRM', icon: <FileSpreadsheet className="h-4 w-4" />, badge: stats.pending_applications },
    { id: 'leads', label: 'Lead CRM', icon: <UserPlus className="h-4 w-4" />, badge: stats.total_leads },
    { id: 'appointments', label: 'Appointments', icon: <Calendar className="h-4 w-4" /> },
    { id: 'conversations', label: 'Conversations', icon: <MessageSquare className="h-4 w-4" /> },
    { id: 'packages', label: 'Packages & Subscriptions', icon: <Crown className="h-4 w-4" /> },
    { id: 'payments', label: 'Payments & Invoices', icon: <CreditCard className="h-4 w-4" /> },
    { id: 'finance', label: 'Commissions & Settlements', icon: <Wallet className="h-4 w-4" /> },
    { id: 'support', label: 'Support Tickets', icon: <LifeBuoy className="h-4 w-4" /> },
    { id: 'cms', label: 'Website CMS & Blogs', icon: <FileEdit className="h-4 w-4" /> },
    { id: 'reports', label: 'Reports & Export', icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'staff', label: 'Staff & RBAC', icon: <UserCog className="h-4 w-4" /> },
    { id: 'audit', label: 'Audit Logs', icon: <ScrollText className="h-4 w-4" /> },
    { id: 'settings', label: 'System Settings', icon: <Settings className="h-4 w-4" /> },
  ];

  const q = globalSearch.toLowerCase();

  return (
    <DashboardShell
      portalTitle={`Super Admin • ${user.roles.join(', ')}`}
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Input
          type="search"
          value={globalSearch}
          onChange={(e) => setGlobalSearch(e.target.value)}
          placeholder="Global filter across active table (name, code, email, country)..."
          className="max-w-md"
        />
        {banner && (
          <div className="rounded-xl border border-gold bg-white px-4 py-2 text-xs font-semibold text-midnight">
            {banner}
          </div>
        )}
      </div>

      {tab === 'dashboard' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { l: 'Total Customers', v: stats.total_customers ?? 0 },
              { l: 'Registered Agents', v: stats.total_agents ?? 0 },
              { l: 'Verified Agents', v: stats.verified_agents ?? 0 },
              { l: 'Active Subscriptions', v: stats.active_subscriptions ?? 0 },
              { l: 'Expired Subscriptions', v: stats.expired_subscriptions ?? 0 },
              { l: 'Configured Countries', v: stats.total_countries ?? 0 },
              { l: 'Visa Services', v: stats.total_visa_services ?? 0 },
              { l: 'Total Applications', v: stats.total_applications ?? 0 },
              { l: 'Pending Applications', v: stats.pending_applications ?? 0 },
              { l: 'Pending Passports', v: stats.pending_passports ?? 0 },
              { l: 'Pending Agent KYC', v: stats.pending_agent_kyc ?? 0 },
              { l: 'Leads (Converted)', v: `${stats.total_leads ?? 0} (${stats.converted_leads ?? 0})` },
              { l: 'Total Revenue', v: formatCurrency(stats.total_revenue ?? 0) },
              { l: 'Monthly Revenue', v: formatCurrency(stats.monthly_revenue ?? 0) },
              { l: 'Pending Payments', v: stats.pending_payments ?? 0 },
            ].map((k, idx) => (
              <div key={idx} className="rounded-2xl border border-royal/10 bg-white p-4">
                <div className="text-[11px] font-medium text-slate-500">{k.l}</div>
                <div className="mt-1 font-serif text-2xl font-bold text-midnight">{k.v}</div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4">
            <h2 className="font-serif text-xl font-bold text-midnight">Monthly Verified Revenue Trend</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={overview?.monthlySeries || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Area type="monotone" dataKey="revenue" stroke="#071426" fill="#C9A86A" fillOpacity={0.35} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-3">
              <h3 className="font-serif text-xl font-bold text-midnight">Recent Transactions</h3>
              {(overview?.recentTransactions || []).map((t: any) => (
                <div key={t.id} className="flex justify-between border-b border-royal/10 py-2 text-xs">
                  <span>{t.payment_code} — {t.full_name}</span>
                  <span className="font-bold">{formatCurrency(t.total_amount, t.currency)} ({t.status})</span>
                </div>
              ))}
            </div>
            <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-3">
              <h3 className="font-serif text-xl font-bold text-midnight">Recent Audit Activity</h3>
              {(overview?.recentActivities || []).map((a: any) => (
                <div key={a.id} className="border-b border-royal/10 py-2 text-xs">
                  <strong>{a.action}</strong> • {a.actor_name || 'System'} • {formatDateUTC(a.created_at)}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'customers' && (
        <div className="rounded-2xl border border-royal/15 bg-white p-6 overflow-x-auto">
          <h2 className="font-serif text-2xl font-bold text-midnight mb-4">Registered Customers</h2>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b text-left text-slate-500">
                <th className="py-2">Code</th>
                <th className="py-2">Name</th>
                <th className="py-2">Email</th>
                <th className="py-2">Country</th>
                <th className="py-2">Applications</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {customers
                .filter((c) => !q || JSON.stringify(c).toLowerCase().includes(q))
                .map((c) => (
                  <tr key={c.id} className="border-b border-royal/5">
                    <td className="py-2.5 font-bold">{c.customer_code}</td>
                    <td className="py-2.5">{c.full_name}</td>
                    <td className="py-2.5">{c.email}</td>
                    <td className="py-2.5">{c.current_country}</td>
                    <td className="py-2.5">{c.application_count}</td>
                    <td className="py-2.5"><StatusBadge status={c.status} /></td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'agents' && (
        <div className="space-y-4">
          <h2 className="font-serif text-2xl font-bold text-midnight">Agents & KYC Verification Queue</h2>
          {kycAgents
            .filter((a) => !q || JSON.stringify(a).toLowerCase().includes(q))
            .map((a) => (
              <div key={a.agent_id} className="rounded-2xl border border-royal/15 bg-white p-6 space-y-3">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-gold">{a.agent_code}</div>
                    <h3 className="font-serif text-xl font-bold text-midnight">{a.company_name} ({a.full_name})</h3>
                    <p className="text-xs text-slate-600">
                      Licence: {a.license_number} ({a.issuing_authority}) • Reg #: {a.business_registration_number}
                    </p>
                  </div>
                  <div className="flex gap-2 items-center">
                    <StatusBadge status={a.approval_status} />
                    <StatusBadge status={a.kyc_status} />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[a.identity_doc_key, a.business_doc_key, a.address_doc_key]
                    .filter(Boolean)
                    .map((docId, idx) => (
                      <Button
                        key={idx}
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const r = await fetch(`/api/documents/${docId}/signed-url`);
                          const j = await r.json();
                          if (j.signedUrl) window.open(j.signedUrl, '_blank', 'noopener,noreferrer');
                        }}
                      >
                        Inspect KYC Doc #{idx + 1}
                      </Button>
                    ))}
                  <Button
                    size="sm"
                    variant="gold"
                    onClick={async () => {
                      const r = await fetch('/api/admin/overview', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'review_kyc', agentId: a.agent_id, decision: 'approved' }),
                      });
                      const j = await r.json();
                      setBanner(j.message || j.error);
                      void loadTabData();
                    }}
                  >
                    Approve KYC & License
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={async () => {
                      const remarks = window.prompt('Enter rejection reason:');
                      if (!remarks) return;
                      const r = await fetch('/api/admin/overview', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'review_kyc', agentId: a.agent_id, decision: 'rejected', remarks }),
                      });
                      const j = await r.json();
                      setBanner(j.message || j.error);
                      void loadTabData();
                    }}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))}
        </div>
      )}

      {tab === 'passports' && (
        <div className="space-y-4">
          <h2 className="font-serif text-2xl font-bold text-midnight">Passport Verification Desk</h2>
          {passports.map((p) => (
            <div key={p.id} className="rounded-2xl border border-royal/15 bg-white p-6 space-y-3">
              <div className="flex flex-wrap justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-gold">{p.customer_code} • {p.customer_email}</div>
                  <div className="font-bold text-midnight">{p.holder_name} ({maskPassportNumber(p.passport_number_last4)})</div>
                  <div className="text-xs text-slate-500">
                    {p.country_of_issue} • Expiry: {formatDateUTC(p.expiry_date)} • OCR Consistent: {p.ocr_consistency_passed ? 'Yes' : 'Warning'}
                  </div>
                </div>
                <StatusBadge status={p.verification_status} />
              </div>
              <div className="flex flex-wrap gap-2">
                {p.identity_page_key && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      const r = await fetch(`/api/documents/${p.identity_page_key}/signed-url`);
                      const j = await r.json();
                      if (j.signedUrl) window.open(j.signedUrl, '_blank', 'noopener,noreferrer');
                    }}
                  >
                    View Encrypted Bio Page
                  </Button>
                )}
                <Button
                  size="sm"
                  onClick={async () => {
                    const r = await fetch('/api/passports', {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ passportId: p.id, action: 'document_reviewed', remarks: 'Manual document review passed' }),
                    });
                    setBanner((await r.json()).message);
                    void loadTabData();
                  }}
                >
                  Mark Document Reviewed
                </Button>
                <Button
                  size="sm"
                  variant="gold"
                  onClick={async () => {
                    const r = await fetch('/api/passports', {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ passportId: p.id, action: 'run_authorized_api' }),
                    });
                    const j = await r.json();
                    setBanner(j.adapterResult?.remarks || 'Verification check completed');
                    void loadTabData();
                  }}
                >
                  Run Authorized Verification API
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={async () => {
                    const remarks = window.prompt('Rejection reason (required):');
                    if (!remarks) return;
                    const r = await fetch('/api/passports', {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ passportId: p.id, action: 'rejected', remarks }),
                    });
                    setBanner((await r.json()).message);
                    void loadTabData();
                  }}
                >
                  Reject
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'countries' && (
        <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4">
          <h2 className="font-serif text-2xl font-bold text-midnight">197 Countries Catalog Manager</h2>
          <div className="max-h-[520px] overflow-y-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b text-left text-slate-500">
                  <th className="py-2">Order</th>
                  <th className="py-2">Country</th>
                  <th className="py-2">Continent</th>
                  <th className="py-2">Active</th>
                  <th className="py-2">Published</th>
                  <th className="py-2">Toggle</th>
                </tr>
              </thead>
              <tbody>
                {countries
                  .filter((c) => !q || c.name.toLowerCase().includes(q) || c.iso_code.toLowerCase().includes(q))
                  .map((c) => (
                    <tr key={c.id} className="border-b border-royal/5">
                      <td className="py-2">{c.display_order}</td>
                      <td className="py-2 font-bold">{c.name} ({c.iso_code})</td>
                      <td className="py-2">{c.continent}</td>
                      <td className="py-2">{c.is_active ? 'Yes' : 'No'}</td>
                      <td className="py-2">{c.is_published ? 'Published' : 'Draft'}</td>
                      <td className="py-2 flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            await fetch('/api/countries', {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ id: c.id, is_active: !c.is_active }),
                            });
                            void loadTabData();
                          }}
                        >
                          {c.is_active ? 'Deactivate' : 'Activate'}
                        </Button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'visas' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch('/api/visas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mode: 'category', ...newVisaCat }),
              });
              setNewVisaCat({ name: '', short_description: '' });
              void loadTabData();
            }}
            className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4"
          >
            <h2 className="font-serif text-xl font-bold text-midnight">Add Visa Category</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input required placeholder="Category Name" value={newVisaCat.name} onChange={(e) => setNewVisaCat({ ...newVisaCat, name: e.target.value })} />
              <Input placeholder="Short description" value={newVisaCat.short_description} onChange={(e) => setNewVisaCat({ ...newVisaCat, short_description: e.target.value })} />
              <Button type="submit" variant="gold">Create Visa Category</Button>
            </div>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await fetch('/api/visas', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mode: 'country_service', ...cvsForm }),
              });
              setBanner((await r.json()).message);
            }}
            className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4"
          >
            <h2 className="font-serif text-xl font-bold text-midnight">Verify & Publish Country Visa Fees / Timelines</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <select required value={cvsForm.country_id} onChange={(e) => setCvsForm({ ...cvsForm, country_id: e.target.value })} className="h-11 rounded-xl border border-royal/15 px-3 text-sm">
                <option value="">Select Country</option>
                {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select required value={cvsForm.visa_category_id} onChange={(e) => setCvsForm({ ...cvsForm, visa_category_id: e.target.value })} className="h-11 rounded-xl border border-royal/15 px-3 text-sm">
                <option value="">Select Visa Category</option>
                {(visas.categories || []).map((v: any) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
              <select required value={cvsForm.visa_service_id} onChange={(e) => setCvsForm({ ...cvsForm, visa_service_id: e.target.value })} className="h-11 rounded-xl border border-royal/15 px-3 text-sm">
                <option value="">Select Visa Service</option>
                {(visas.services || []).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <Input type="number" placeholder="Verified Govt Fee (optional)" value={cvsForm.government_fee} onChange={(e) => setCvsForm({ ...cvsForm, government_fee: e.target.value })} />
              <Input type="number" placeholder="Company Service Fee" value={cvsForm.company_service_fee} onChange={(e) => setCvsForm({ ...cvsForm, company_service_fee: e.target.value })} />
              <Input placeholder="Verified Processing Time (e.g. 4-6 weeks)" value={cvsForm.processing_time_text} onChange={(e) => setCvsForm({ ...cvsForm, processing_time_text: e.target.value })} />
            </div>
            <div className="flex flex-wrap gap-4 text-xs font-semibold">
              <label className="flex items-center gap-2"><input type="checkbox" checked={cvsForm.government_fee_verified} onChange={(e) => setCvsForm({ ...cvsForm, government_fee_verified: e.target.checked })} /> Govt Fee Officially Verified</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={cvsForm.processing_time_verified} onChange={(e) => setCvsForm({ ...cvsForm, processing_time_verified: e.target.checked })} /> Timeline Officially Verified</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={cvsForm.is_published} onChange={(e) => setCvsForm({ ...cvsForm, is_published: e.target.checked })} /> Published</label>
            </div>
            <Button type="submit" variant="gold">Save & Publish Country Visa Schedule</Button>
          </form>
        </div>
      )}

      {tab === 'applications' && (
        <div className="space-y-4">
          <h2 className="font-serif text-2xl font-bold text-midnight">Global Applications CRM</h2>
          {applications
            .filter((a) => !q || JSON.stringify(a).toLowerCase().includes(q))
            .map((a) => (
              <div key={a.id} className="rounded-2xl border border-royal/15 bg-white p-5 flex flex-wrap justify-between items-center gap-4">
                <div>
                  <div className="text-xs font-bold text-gold">{a.application_code}</div>
                  <div className="font-bold text-midnight">{a.customer_name} → {a.country_name} ({a.visa_category_name})</div>
                  <div className="text-xs text-slate-500">Agent: {a.agent_company || 'Unassigned'} • Total: {formatCurrency(a.total_payable, a.currency)}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={a.status} />
                  <select
                    defaultValue=""
                    onChange={async (e) => {
                      if (!e.target.value) return;
                      await fetch('/api/applications', {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ applicationId: a.id, assignAgentId: Number(e.target.value) }),
                      });
                      void loadTabData();
                    }}
                    className="h-9 rounded-lg border border-royal/15 px-2 text-xs"
                  >
                    <option value="">Assign Verified Agent...</option>
                    {kycAgents.filter((ag) => ag.is_verified).map((ag) => (
                      <option key={ag.agent_id} value={ag.agent_id}>{ag.company_name}</option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
        </div>
      )}

      {tab === 'leads' && (
        <div className="space-y-4">
          <h2 className="font-serif text-2xl font-bold text-midnight">Centralized Lead CRM</h2>
          {leads.map((l) => (
            <div key={l.id} className="rounded-2xl border border-royal/15 bg-white p-5 flex flex-wrap justify-between items-center gap-4">
              <div>
                <div className="text-xs font-bold text-gold">{l.lead_code} • {l.source}</div>
                <div className="font-bold text-midnight">{l.full_name} ({l.email})</div>
                <div className="text-xs text-slate-500">{l.country_name || 'Global'} • Assigned: {l.assigned_agent_name || 'Unassigned'}</div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={l.status} />
                <select
                  defaultValue=""
                  onChange={async (e) => {
                    if (!e.target.value) return;
                    await fetch('/api/leads', {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ id: l.id, assignedAgentId: Number(e.target.value) }),
                    });
                    void loadTabData();
                  }}
                  className="h-9 rounded-lg border border-royal/15 px-2 text-xs"
                >
                  <option value="">Assign to Agent...</option>
                  {kycAgents.filter((ag) => ag.is_verified).map((ag) => (
                    <option key={ag.agent_id} value={ag.agent_id}>{ag.company_name}</option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'packages' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch('/api/subscriptions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ adminAction: 'save_package', ...pkgForm }),
              });
              void loadTabData();
            }}
            className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4"
          >
            <h2 className="font-serif text-xl font-bold text-midnight">Create Agent Yearly Package</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
              <Input required placeholder="Package Name" value={pkgForm.name} onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })} />
              <Input type="number" required placeholder="Price (INR)" value={pkgForm.price} onChange={(e) => setPkgForm({ ...pkgForm, price: e.target.value })} />
              <Input type="number" required placeholder="Country Limit (0=∞)" value={pkgForm.country_limit} onChange={(e) => setPkgForm({ ...pkgForm, country_limit: e.target.value })} />
              <Input type="number" required placeholder="Lead Limit (0=∞)" value={pkgForm.lead_limit} onChange={(e) => setPkgForm({ ...pkgForm, lead_limit: e.target.value })} />
              <Button type="submit" variant="gold">Save Package</Button>
            </div>
          </form>

          <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-3">
            <h3 className="font-serif text-xl font-bold text-midnight">Active Agent Subscriptions</h3>
            {(subscriptions.subscriptions || []).map((s: any) => (
              <div key={s.id} className="flex justify-between border-b border-royal/10 py-2 text-xs">
                <span>{s.company_name} ({s.agent_code}) — {s.package_name}</span>
                <span><StatusBadge status={s.status} /> ({s.remaining_days}d left)</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'cms' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await fetch('/api/admin/overview', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'save_cms_page', slug: cmsPageSlug, contentHtml: cmsPageHtml }),
              });
              setBanner((await r.json()).message);
            }}
            className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4"
          >
            <h2 className="font-serif text-xl font-bold text-midnight">Website CMS Page Editor</h2>
            <select
              value={cmsPageSlug}
              onChange={(e) => {
                const slug = e.target.value;
                setCmsPageSlug(slug);
                const found = (cms?.pages || []).find((p: any) => p.slug === slug);
                setCmsPageHtml(found?.content_html || '');
              }}
              className="h-10 rounded-xl border border-royal/15 px-3 text-sm"
            >
              {(cms?.pages || []).map((p: any) => (
                <option key={p.slug} value={p.slug}>{p.title} (/{p.slug})</option>
              ))}
            </select>
            <textarea rows={6} value={cmsPageHtml} onChange={(e) => setCmsPageHtml(e.target.value)} className="w-full rounded-xl border border-royal/15 p-3 text-xs font-mono" />
            <Button type="submit" variant="gold">Sanitize & Publish Page</Button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await fetch('/api/admin/overview', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'save_blog', ...blogForm }),
              });
              setBanner((await r.json()).message);
              setBlogForm({ title: '', excerpt: '', contentHtml: '', postType: 'blog' });
            }}
            className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4"
          >
            <h3 className="font-serif text-xl font-bold text-midnight">Publish Blog / Immigration News</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input required placeholder="Article Title" value={blogForm.title} onChange={(e) => setBlogForm({ ...blogForm, title: e.target.value })} />
              <Input placeholder="Excerpt" value={blogForm.excerpt} onChange={(e) => setBlogForm({ ...blogForm, excerpt: e.target.value })} />
              <select value={blogForm.postType} onChange={(e) => setBlogForm({ ...blogForm, postType: e.target.value })} className="h-11 rounded-xl border border-royal/15 px-3 text-sm">
                <option value="blog">Blog Article</option>
                <option value="news">Immigration News</option>
              </select>
            </div>
            <textarea required rows={4} placeholder="HTML Content..." value={blogForm.contentHtml} onChange={(e) => setBlogForm({ ...blogForm, contentHtml: e.target.value })} className="w-full rounded-xl border border-royal/15 p-3 text-xs" />
            <Button type="submit" variant="gold">Publish Article</Button>
          </form>
        </div>
      )}

      {tab === 'reports' && (
        <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-5">
          <h2 className="font-serif text-2xl font-bold text-midnight">Authorized Reports & Exports</h2>
          <p className="text-xs text-slate-600">
            Export operational CSV and Excel spreadsheets. Sensitive passport numbers and identity documents are automatically excluded.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {['applications', 'payments', 'agents', 'leads'].map((rType) => (
              <div key={rType} className="rounded-xl border border-royal/15 p-4 space-y-3">
                <div className="font-bold capitalize text-midnight">{rType} Report</div>
                <div className="flex gap-2">
                  <a href={`/api/admin/overview?section=export&report=${rType}&format=csv`} className="inline-flex items-center gap-1 rounded-lg bg-midnight px-3 py-1.5 text-xs font-semibold text-gold">
                    <Download className="h-3 w-3" /> CSV
                  </a>
                  <a href={`/api/admin/overview?section=export&report=${rType}&format=excel`} className="inline-flex items-center gap-1 rounded-lg border border-royal/20 px-3 py-1.5 text-xs font-semibold text-midnight">
                    <Download className="h-3 w-3" /> Excel
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'staff' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await fetch('/api/admin/overview', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'create_staff', ...staffForm }),
              });
              setBanner((await r.json()).message || 'Done');
              void loadTabData();
            }}
            className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4"
          >
            <h2 className="font-serif text-xl font-bold text-midnight">Create RBAC Staff Account</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <Input required placeholder="Full Name" value={staffForm.fullName} onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })} />
              <Input type="email" required placeholder="Email" value={staffForm.email} onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} />
              <Input type="password" required minLength={10} placeholder="Password (10+)" value={staffForm.password} onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })} />
              <select value={staffForm.roleSlug} onChange={(e) => setStaffForm({ ...staffForm, roleSlug: e.target.value })} className="h-11 rounded-xl border border-royal/15 px-3 text-sm">
                {(staffData?.roles || []).filter((r: any) => !['customer', 'agent'].includes(r.slug)).map((r: any) => (
                  <option key={r.slug} value={r.slug}>{r.name}</option>
                ))}
              </select>
            </div>
            <Button type="submit" variant="gold">Create Staff Member</Button>
          </form>

          <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-3">
            <h3 className="font-serif text-xl font-bold text-midnight">Staff Roster</h3>
            {(staffData?.staff || []).map((s: any) => (
              <div key={s.id} className="flex justify-between border-b border-royal/10 py-2 text-xs">
                <span>{s.full_name} ({s.email})</span>
                <span className="font-bold text-royal">{s.role_slugs}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await fetch('/api/admin/overview', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'save_setting', ...settingForm, isPublic: true }),
            });
            setBanner((await r.json()).message);
          }}
          className="max-w-xl rounded-2xl border border-royal/15 bg-white p-6 space-y-4"
        >
          <h2 className="font-serif text-2xl font-bold text-midnight">Dynamic Website & System Settings</h2>
          <select value={settingForm.key} onChange={(e) => setSettingForm({ ...settingForm, key: e.target.value })} className="h-11 w-full rounded-xl border border-royal/15 px-3 text-sm">
            {(cms?.settings || []).map((s: any) => (
              <option key={s.setting_key} value={s.setting_key}>{s.setting_key} ({s.setting_value})</option>
            ))}
          </select>
          <Input required placeholder="New Value" value={settingForm.value} onChange={(e) => setSettingForm({ ...settingForm, value: e.target.value })} />
          <Button type="submit" variant="gold">Update Setting</Button>
        </form>
      )}

      {(tab === 'payments' || tab === 'finance' || tab === 'appointments' || tab === 'conversations' || tab === 'support' || tab === 'audit') && (
        <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-3">
          <h2 className="font-serif text-2xl font-bold text-midnight capitalize">{tab}</h2>
          {tab === 'payments' && payments.map((p) => (
            <div key={p.id} className="flex justify-between border-b border-royal/10 py-2 text-xs">
              <span>{p.payment_code} — {p.user_name} ({p.charge_type})</span>
              <strong>{formatCurrency(p.total_amount, p.currency)} • {p.status}</strong>
            </div>
          ))}
          {tab === 'finance' && (finance?.ledger || []).map((l: any) => (
            <div key={l.id} className="flex justify-between border-b border-royal/10 py-2 text-xs">
              <span>{l.entry_type.toUpperCase()} • {l.account_category} — {l.description}</span>
              <strong>{formatCurrency(l.amount, l.currency)}</strong>
            </div>
          ))}
          {tab === 'appointments' && appointments.map((a) => (
            <div key={a.id} className="flex justify-between border-b border-royal/10 py-2 text-xs">
              <span>{a.appointment_code} — {a.customer_name} ↔ {a.agent_company}</span>
              <StatusBadge status={a.status} />
            </div>
          ))}
          {tab === 'conversations' && conversations.map((c) => (
            <div key={c.id} className="flex justify-between border-b border-royal/10 py-2 text-xs">
              <span>{c.conversation_code} — {c.subject} {c.is_flagged_abuse ? '🚩 FLAGGED' : ''}</span>
              <span>{c.last_message}</span>
            </div>
          ))}
          {tab === 'support' && tickets.map((t) => (
            <div key={t.id} className="flex justify-between border-b border-royal/10 py-2 text-xs">
              <span>{t.ticket_code} — {t.subject} ({t.requester_name})</span>
              <StatusBadge status={t.status} />
            </div>
          ))}
          {tab === 'audit' && (staffData?.auditLogs || []).map((a: any) => (
            <div key={a.id} className="border-b border-royal/10 py-2 text-xs">
              <strong>{a.action}</strong> ({a.entity_type} #{a.entity_id}) • {a.actor_email || 'system'} • {a.ip_address} • {formatDateUTC(a.created_at)}
            </div>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
