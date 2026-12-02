'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  User,
  BookOpenCheck,
  FolderLock,
  Globe,
  Plane,
  Users,
  Bookmark,
  FileSpreadsheet,
  CalendarPlus,
  Calendar,
  MessageSquare,
  CreditCard,
  Receipt,
  Bell,
  LifeBuoy,
  Settings,
  ExternalLink,
  AlertTriangle,
  Star,
} from 'lucide-react';
import { useAuth } from '@/lib/context/AuthContext';
import { DashboardShell, SidebarNavItem } from '@/components/shared/DashboardShell';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { DocumentUploadWidget } from '@/components/shared/DocumentUploadWidget';
import { MessagingPanel } from '@/components/shared/MessagingPanel';
import { RazorpayCheckoutButton } from '@/components/shared/RazorpayCheckoutButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatCurrency, formatDateUTC, maskPassportNumber } from '@/lib/utils';

export default function CustomerDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [tab, setTab] = useState('overview');

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t) setTab(t);
  }, []);

  const [dashData, setDashData] = useState<any>(null);
  const [passports, setPassports] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);

  // Passport Form
  const [ppForm, setPpForm] = useState({
    holderName: '',
    passportNumber: '',
    nationality: '',
    dateOfBirth: '',
    gender: 'male',
    countryOfIssue: '',
    placeOfIssue: '',
    issueDate: '',
    expiryDate: '',
    identityDocumentId: 0,
  });
  const [ppMsg, setPpMsg] = useState<string | null>(null);

  // Profile Form
  const [profileForm, setProfileForm] = useState({
    fullName: '',
    phoneNumber: '',
    nationality: '',
    currentCountry: '',
    state: '',
    city: '',
    occupation: '',
    educationLevel: '',
  });
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  // Ticket Form
  const [ticketForm, setTicketForm] = useState({ subject: '', category: 'general', message: '' });

  // Review Form
  const [reviewForm, setReviewForm] = useState({ applicationId: '', rating: 5, comment: '' });
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [custRes, ppRes, docRes, appRes, aptRes, payRes, notifRes, tktRes] = await Promise.all([
      fetch('/api/customers'),
      fetch('/api/passports'),
      fetch('/api/documents'),
      fetch('/api/applications'),
      fetch('/api/appointments'),
      fetch('/api/payments'),
      fetch('/api/notifications'),
      fetch('/api/support'),
    ]);

    if (custRes.ok) {
      const c = await custRes.json();
      setDashData(c);
      if (c.profile) {
        setProfileForm({
          fullName: c.profile.full_name || '',
          phoneNumber: c.profile.phone_number || '',
          nationality: c.profile.nationality || '',
          currentCountry: c.profile.current_country || '',
          state: c.profile.state || '',
          city: c.profile.city || '',
          occupation: c.profile.occupation || '',
          educationLevel: c.profile.education_level || '',
        });
      }
    }
    if (ppRes.ok) setPassports((await ppRes.json()).items || []);
    if (docRes.ok) setDocuments((await docRes.json()).items || []);
    if (appRes.ok) setApplications((await appRes.json()).items || []);
    if (aptRes.ok) setAppointments((await aptRes.json()).items || []);
    if (payRes.ok) setPayments((await payRes.json()).items || []);
    if (notifRes.ok) setNotifications((await notifRes.json()).items || []);
    if (tktRes.ok) setTickets((await tktRes.json()).items || []);
  }, []);

  useEffect(() => {
    if (user?.userType === 'customer') {
      void loadAll();
    }
  }, [user, loadAll]);

  if (authLoading) {
    return <div className="min-h-screen bg-ivory p-10 text-center text-sm">Loading Customer Workspace...</div>;
  }

  if (!user || user.userType !== 'customer') {
    return (
      <div className="min-h-screen bg-midnight flex items-center justify-center p-6 text-white text-center">
        <div className="space-y-4 max-w-md">
          <h1 className="font-serif text-3xl font-bold">Customer Portal Access Required</h1>
          <p className="text-sm text-ivory/75">Please sign in with your Customer account.</p>
          <Link href="/login?portal=customer" className="inline-block rounded-xl bg-gold px-6 py-3 text-sm font-bold text-midnight">
            Customer Login
          </Link>
        </div>
      </div>
    );
  }

  const navItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Dashboard Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'profile', label: 'My Profile', icon: <User className="h-4 w-4" /> },
    { id: 'passport', label: 'My Passport', icon: <BookOpenCheck className="h-4 w-4" /> },
    { id: 'documents', label: 'My Documents', icon: <FolderLock className="h-4 w-4" /> },
    { id: 'countries', label: 'Explore Countries', icon: <Globe className="h-4 w-4" /> },
    { id: 'visas', label: 'Visa Services', icon: <Plane className="h-4 w-4" /> },
    { id: 'agents', label: 'Find Agents', icon: <Users className="h-4 w-4" /> },
    { id: 'saved_agents', label: 'Saved Agents', icon: <Bookmark className="h-4 w-4" /> },
    { id: 'applications', label: 'My Applications', icon: <FileSpreadsheet className="h-4 w-4" />, badge: applications.length },
    { id: 'book', label: 'Book Consultation', icon: <CalendarPlus className="h-4 w-4" /> },
    { id: 'appointments', label: 'Appointments', icon: <Calendar className="h-4 w-4" /> },
    { id: 'messages', label: 'Messages', icon: <MessageSquare className="h-4 w-4" /> },
    { id: 'payments', label: 'Payments', icon: <CreditCard className="h-4 w-4" /> },
    { id: 'invoices', label: 'Invoices', icon: <Receipt className="h-4 w-4" /> },
    { id: 'notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" />, badge: dashData?.stats?.unread_notifications || 0 },
    { id: 'support', label: 'Support Tickets', icon: <LifeBuoy className="h-4 w-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
  ];

  const openSignedDoc = async (docId: number) => {
    const res = await fetch(`/api/documents/${docId}/signed-url`);
    const json = await res.json();
    if (res.ok && json.signedUrl) {
      window.open(json.signedUrl, '_blank', 'noopener,noreferrer');
    } else {
      alert(json.error || 'Unable to generate secure access URL');
    }
  };

  const submitPassport = async (e: React.FormEvent) => {
    e.preventDefault();
    setPpMsg(null);
    const res = await fetch('/api/passports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ppForm),
    });
    const json = await res.json();
    if (!res.ok) {
      setPpMsg(json.error || 'Passport submission failed');
    } else {
      setPpMsg(json.message);
      void loadAll();
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/customers', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profileForm),
    });
    const json = await res.json();
    setProfileMsg(json.message || json.error);
  };

  const createTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/support', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ticketForm),
    });
    if (res.ok) {
      setTicketForm({ subject: '', category: 'general', message: '' });
      void loadAll();
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewMsg(null);
    const res = await fetch('/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'submit_review',
        applicationId: Number(reviewForm.applicationId),
        rating: Number(reviewForm.rating),
        comment: reviewForm.comment,
      }),
    });
    const json = await res.json();
    setReviewMsg(json.message || json.error);
  };

  const stats = dashData?.stats || {};

  return (
    <DashboardShell
      portalTitle={`Customer • ${dashData?.profile?.customer_code || ''}`}
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      unreadNotifications={Number(stats.unread_notifications || 0)}
    >
      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Total Applications', val: stats.total_applications ?? 0 },
              { label: 'Active Applications', val: stats.active_applications ?? 0 },
              { label: 'Pending Documents', val: stats.pending_documents ?? 0 },
              { label: 'Upcoming Appointments', val: stats.upcoming_appointments ?? 0 },
              { label: 'Total Paid', val: formatCurrency(stats.total_paid ?? 0) },
              { label: 'Unread Notifications', val: stats.unread_notifications ?? 0 },
            ].map((s, idx) => (
              <div key={idx} className="rounded-2xl border border-royal/10 bg-white p-5 shadow-xs">
                <div className="text-xs font-medium text-slate-500">{s.label}</div>
                <div className="mt-2 font-serif text-3xl font-bold text-midnight">{s.val}</div>
              </div>
            ))}
            <div className="rounded-2xl border border-royal/10 bg-white p-5 shadow-xs sm:col-span-2">
              <div className="text-xs font-medium text-slate-500 mb-2">Passport Verification Status</div>
              <StatusBadge status={stats.passport_status || 'not_submitted'} />
              <p className="mt-2 text-xs text-slate-500">
                Submit your encrypted passport bio page for review before authority filing.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-royal/10 bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-bold text-midnight">Quick Actions</h2>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Link href="/apply" className="rounded-xl bg-midnight p-4 text-xs font-bold text-gold hover:bg-royal">
                  + New Visa Application
                </Link>
                <button type="button" onClick={() => setTab('passport')} className="rounded-xl border border-royal/15 p-4 text-left text-xs font-bold text-midnight hover:border-gold cursor-pointer">
                  Submit / View Passport
                </button>
                <Link href="/book-consultation" className="rounded-xl border border-royal/15 p-4 text-xs font-bold text-midnight hover:border-gold">
                  Book Agent Consultation
                </Link>
                <button type="button" onClick={() => setTab('messages')} className="rounded-xl border border-royal/15 p-4 text-left text-xs font-bold text-midnight hover:border-gold cursor-pointer">
                  Message Assigned Agent
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-royal/10 bg-white p-6 space-y-3">
              <h2 className="font-serif text-xl font-bold text-midnight">Recent Activity</h2>
              {(dashData?.recentActivity || []).length === 0 ? (
                <p className="text-xs text-slate-500">No recent activity recorded yet.</p>
              ) : (
                <ul className="space-y-2.5 text-xs">
                  {dashData.recentActivity.map((act: any, i: number) => (
                    <li key={i} className="border-b border-royal/5 pb-2">
                      <div className="font-semibold text-midnight">{act.title}</div>
                      <div className="text-slate-600">{act.message}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'profile' && (
        <form onSubmit={saveProfile} className="max-w-2xl rounded-2xl border border-royal/15 bg-white p-6 space-y-4">
          <h2 className="font-serif text-2xl font-bold text-midnight">Customer Profile ({dashData?.profile?.customer_code})</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold block mb-1">Full Name</label>
              <Input value={profileForm.fullName} onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Mobile Number</label>
              <Input value={profileForm.phoneNumber} onChange={(e) => setProfileForm({ ...profileForm, phoneNumber: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Nationality</label>
              <Input value={profileForm.nationality} onChange={(e) => setProfileForm({ ...profileForm, nationality: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Current Country</label>
              <Input value={profileForm.currentCountry} onChange={(e) => setProfileForm({ ...profileForm, currentCountry: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">State</label>
              <Input value={profileForm.state} onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">City</label>
              <Input value={profileForm.city} onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Occupation</label>
              <Input value={profileForm.occupation} onChange={(e) => setProfileForm({ ...profileForm, occupation: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Education Level</label>
              <Input value={profileForm.educationLevel} onChange={(e) => setProfileForm({ ...profileForm, educationLevel: e.target.value })} />
            </div>
          </div>
          {profileMsg && <p className="text-xs text-emerald-700 font-semibold">{profileMsg}</p>}
          <Button type="submit" variant="gold">Save Profile Updates</Button>
        </form>
      )}

      {tab === 'passport' && (
        <div className="space-y-8">
          <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-5">
            <h2 className="font-serif text-2xl font-bold text-midnight">Encrypted Passport Submission</h2>
            <p className="text-xs text-slate-600">
              Passport numbers and scans are encrypted at rest and never exposed in public folders.
              OCR consistency check validates expiry & date sequence; official verification requires
              an authorized verification API or manual compliance review.
            </p>
            <DocumentUploadWidget
              folder="passports"
              defaultTitle="Passport Identity Bio Page"
              onUploaded={(d) => setPpForm((p) => ({ ...p, identityDocumentId: d.id }))}
            />
            <form onSubmit={submitPassport} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-semibold block mb-1">Passport Holder Name *</label>
                  <Input required value={ppForm.holderName} onChange={(e) => setPpForm({ ...ppForm, holderName: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">Passport Number *</label>
                  <Input required value={ppForm.passportNumber} onChange={(e) => setPpForm({ ...ppForm, passportNumber: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">Nationality *</label>
                  <Input required value={ppForm.nationality} onChange={(e) => setPpForm({ ...ppForm, nationality: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">Date of Birth *</label>
                  <Input type="date" required value={ppForm.dateOfBirth} onChange={(e) => setPpForm({ ...ppForm, dateOfBirth: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">Country of Issue *</label>
                  <Input required value={ppForm.countryOfIssue} onChange={(e) => setPpForm({ ...ppForm, countryOfIssue: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">Place of Issue</label>
                  <Input value={ppForm.placeOfIssue} onChange={(e) => setPpForm({ ...ppForm, placeOfIssue: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">Issue Date *</label>
                  <Input type="date" required value={ppForm.issueDate} onChange={(e) => setPpForm({ ...ppForm, issueDate: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">Expiry Date *</label>
                  <Input type="date" required value={ppForm.expiryDate} onChange={(e) => setPpForm({ ...ppForm, expiryDate: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">Gender</label>
                  <select value={ppForm.gender} onChange={(e) => setPpForm({ ...ppForm, gender: e.target.value })} className="h-11 w-full rounded-xl border border-royal/15 px-3 text-sm">
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
              {ppMsg && <p className="rounded-xl bg-ivory p-3 text-xs font-semibold text-midnight">{ppMsg}</p>}
              <Button type="submit" variant="gold">Submit Passport for Verification</Button>
            </form>
          </div>

          <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4">
            <h3 className="font-serif text-xl font-bold text-midnight">Submitted Passport Records</h3>
            {passports.length === 0 ? (
              <p className="text-xs text-slate-500">No passport records submitted yet.</p>
            ) : (
              <div className="space-y-3">
                {passports.map((p) => (
                  <div key={p.id} className="rounded-xl border border-royal/10 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-sm text-midnight">
                        {p.holder_name} ({maskPassportNumber(p.passport_number_last4)})
                      </div>
                      <div className="text-xs text-slate-500">
                        {p.country_of_issue} • Expires {formatDateUTC(p.expiry_date)}
                      </div>
                      {p.rejection_reason && (
                        <div className="text-xs text-red-700 mt-1">Reason: {p.rejection_reason}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge status={p.verification_status} />
                      {p.identity_page_key && (
                        <Button size="sm" variant="outline" onClick={() => openSignedDoc(Number(p.identity_page_key))}>
                          Secure View
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'documents' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4">
            <h2 className="font-serif text-2xl font-bold text-midnight">Private Document Vault</h2>
            <DocumentUploadWidget folder="documents" onUploaded={() => void loadAll()} />
          </div>
          <div className="rounded-2xl border border-royal/15 bg-white p-6">
            <h3 className="font-serif text-xl font-bold text-midnight mb-4">Uploaded Documents ({documents.length})</h3>
            <div className="space-y-3">
              {documents.map((d) => (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-royal/10 p-4">
                  <div>
                    <div className="text-sm font-bold text-midnight">{d.title} (v{d.version_number})</div>
                    <div className="text-xs text-slate-500">
                      {d.original_filename} • Scan: {d.malware_scan_status}
                    </div>
                    {d.rejection_reason && <div className="text-xs text-red-700 mt-1">Rejection: {d.rejection_reason}</div>}
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={d.review_status} />
                    <Button size="sm" variant="outline" onClick={() => openSignedDoc(d.id)}>
                      Signed Preview
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'applications' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-bold text-midnight">My Visa Applications</h2>
            <Link href="/apply" className="rounded-xl bg-gold px-4 py-2 text-xs font-bold text-midnight">
              + New Application
            </Link>
          </div>
          {applications.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-royal/25 bg-white p-10 text-center text-sm text-slate-600">
              You have not started any visa applications yet.
            </div>
          ) : (
            <div className="space-y-4">
              {applications.map((app) => (
                <div key={app.id} className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <span className="text-xs font-bold text-gold">{app.application_code}</span>
                      <h3 className="font-serif text-xl font-bold text-midnight">
                        {app.country_name} — {app.visa_category_name}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Partner: {app.agent_company || 'Awaiting Admin Assignment'} • Total:{' '}
                        <strong>{formatCurrency(app.total_payable, app.currency)}</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={app.status} />
                      <StatusBadge status={app.payment_status} />
                    </div>
                  </div>
                  {app.payment_status !== 'paid' && (
                    <RazorpayCheckoutButton
                      targetType="application"
                      targetId={app.id}
                      amountLabel={formatCurrency(app.total_payable, app.currency)}
                      prefillName={user.fullName}
                      prefillEmail={user.email}
                      onSuccess={() => void loadAll()}
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          {applications.some((a) => a.agent_id) && (
            <form onSubmit={submitReview} className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4">
              <h3 className="font-serif text-xl font-bold text-midnight flex items-center gap-2">
                <Star className="h-5 w-5 text-gold" /> Submit Verified Agent Review
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <select
                  required
                  value={reviewForm.applicationId}
                  onChange={(e) => setReviewForm({ ...reviewForm, applicationId: e.target.value })}
                  className="h-11 rounded-xl border border-royal/15 px-3 text-sm"
                >
                  <option value="">Select Application</option>
                  {applications.filter((a) => a.agent_id).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.application_code} — {a.agent_company}
                    </option>
                  ))}
                </select>
                <select
                  value={reviewForm.rating}
                  onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}
                  className="h-11 rounded-xl border border-royal/15 px-3 text-sm"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} Stars</option>
                  ))}
                </select>
              </div>
              <textarea
                required
                minLength={10}
                rows={3}
                value={reviewForm.comment}
                onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                placeholder="Share your verified consultancy experience..."
                className="w-full rounded-xl border border-royal/15 p-3 text-sm"
              />
              {reviewMsg && <p className="text-xs font-semibold text-emerald-700">{reviewMsg}</p>}
              <Button type="submit" variant="gold">Publish Verified Review</Button>
            </form>
          )}
        </div>
      )}

      {tab === 'appointments' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="font-serif text-2xl font-bold text-midnight">My Consultations</h2>
            <Link href="/book-consultation" className="rounded-xl bg-gold px-4 py-2 text-xs font-bold text-midnight">
              + Book Consultation
            </Link>
          </div>
          {appointments.map((apt) => (
            <div key={apt.id} className="rounded-2xl border border-royal/15 bg-white p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-gold">{apt.appointment_code}</div>
                <div className="font-bold text-midnight">{apt.agent_company} ({apt.mode})</div>
                <div className="text-xs text-slate-500">
                  {formatDateUTC(apt.scheduled_start_utc)} ({apt.customer_timezone})
                </div>
                {apt.meeting_link && (
                  <a href={apt.meeting_link} target="_blank" rel="noopener noreferrer" className="text-xs text-royal underline">
                    Join Meeting Link
                  </a>
                )}
              </div>
              <StatusBadge status={apt.status} />
            </div>
          ))}
        </div>
      )}

      {tab === 'messages' && <MessagingPanel currentUserId={user.id} />}

      {(tab === 'payments' || tab === 'invoices') && (
        <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4">
          <h2 className="font-serif text-2xl font-bold text-midnight">Payments & Tax Invoices</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-royal/10 text-left text-xs text-slate-500">
                  <th className="py-2">Payment ID</th>
                  <th className="py-2">Type</th>
                  <th className="py-2">Amount</th>
                  <th className="py-2">Status</th>
                  <th className="py-2">Invoice PDF</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="border-b border-royal/5">
                    <td className="py-3 font-semibold">{p.payment_code}</td>
                    <td className="py-3 capitalize">{String(p.charge_type).replace(/_/g, ' ')}</td>
                    <td className="py-3 font-bold">{formatCurrency(p.total_amount, p.currency)}</td>
                    <td className="py-3"><StatusBadge status={p.status} /></td>
                    <td className="py-3">
                      {p.invoice_id ? (
                        <a
                          href={`/api/payments?invoiceId=${p.invoice_id}&format=pdf`}
                          className="text-xs font-semibold text-royal underline"
                        >
                          Download {p.invoice_number}
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'notifications' && (
        <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="font-serif text-2xl font-bold text-midnight">Notifications</h2>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await fetch('/api/notifications', {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ markAll: true }),
                });
                void loadAll();
              }}
            >
              Mark All Read
            </Button>
          </div>
          {notifications.map((n) => (
            <div key={n.id} className={`rounded-xl border p-4 text-xs ${n.is_read ? 'border-royal/10' : 'border-gold bg-ivory'}`}>
              <div className="font-bold text-midnight">{n.title}</div>
              <div className="text-slate-600 mt-1">{n.message}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'support' && (
        <div className="space-y-6">
          <form onSubmit={createTicket} className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4">
            <h2 className="font-serif text-xl font-bold text-midnight">Open Support Ticket</h2>
            <Input required placeholder="Subject" value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} />
            <textarea required rows={3} placeholder="Describe your issue..." value={ticketForm.message} onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })} className="w-full rounded-xl border border-royal/15 p-3 text-sm" />
            <Button type="submit" variant="gold">Submit Ticket</Button>
          </form>
          <div className="space-y-3">
            {tickets.map((t) => (
              <div key={t.id} className="rounded-2xl border border-royal/15 bg-white p-5 flex justify-between items-center">
                <div>
                  <div className="text-xs font-bold text-gold">{t.ticket_code}</div>
                  <div className="font-semibold text-midnight">{t.subject}</div>
                </div>
                <StatusBadge status={t.status} />
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'saved_agents' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {(dashData?.savedAgents || []).length === 0 ? (
            <div className="col-span-3 rounded-2xl border border-dashed border-royal/25 bg-white p-8 text-center text-sm text-slate-600">
              No saved agents yet. <Link href="/agents" className="font-semibold text-royal underline">Explore Agents</Link>
            </div>
          ) : (
            dashData.savedAgents.map((a: any) => (
              <div key={a.id} className="rounded-2xl border border-royal/15 bg-white p-5 space-y-2">
                <div className="font-serif text-xl font-bold text-midnight">{a.company_name}</div>
                <div className="text-xs text-slate-500">{a.full_name}</div>
                <Link href={`/agents/${a.slug}`} className="inline-block text-xs font-bold text-royal underline">
                  View Profile →
                </Link>
              </div>
            ))
          )}
        </div>
      )}

      {(tab === 'countries' || tab === 'visas' || tab === 'agents' || tab === 'book') && (
        <div className="rounded-2xl border border-royal/15 bg-white p-8 text-center space-y-4">
          <h2 className="font-serif text-2xl font-bold text-midnight">
            Launch {navItems.find((i) => i.id === tab)?.label}
          </h2>
          <p className="text-sm text-slate-600">
            Access the full interactive directory with live database filters and verified pricing.
          </p>
          <Link
            href={
              tab === 'countries'
                ? '/countries'
                : tab === 'visas'
                ? '/visa-services'
                : tab === 'agents'
                ? '/agents'
                : '/book-consultation'
            }
            className="inline-flex items-center gap-2 rounded-xl bg-midnight px-6 py-3 text-sm font-bold text-gold"
          >
            Open Interactive Module <ExternalLink className="h-4 w-4" />
          </Link>
        </div>
      )}

      {tab === 'settings' && (
        <div className="max-w-xl rounded-2xl border border-red-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
            <AlertTriangle className="h-4 w-4" /> Data Protection & Account Deletion
          </div>
          <p className="text-xs text-slate-600">
            Submit a formal GDPR / Data Protection account deletion and anonymization request. Active
            legal or financial records are retained strictly as required by law.
          </p>
          <Button
            variant="destructive"
            onClick={async () => {
              const reason = window.prompt('Optional reason for deletion request:');
              const res = await fetch('/api/customers', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'request_deletion', reason }),
              });
              const json = await res.json();
              alert(json.message);
            }}
          >
            Request Account Deletion
          </Button>
        </div>
      )}
    </DashboardShell>
  );
}
