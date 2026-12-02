'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/lib/context/AuthContext';

interface Opt {
  id: number;
  name: string;
}

function RegisterInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const { refresh } = useAuth();
  const initialRole = sp.get('role') === 'agent' ? 'agent' : 'customer';

  const [role, setRole] = useState<'customer' | 'agent'>(initialRole);
  const [countries, setCountries] = useState<Opt[]>([]);
  const [visas, setVisas] = useState<Opt[]>([]);

  // Shared fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneCountryCode, setPhoneCountryCode] = useState('+91');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [country, setCountry] = useState('India');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Customer specific
  const [nationality, setNationality] = useState('Indian');
  const [marketingConsent, setMarketingConsent] = useState(false);

  // Agent specific
  const [companyName, setCompanyName] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [yearsExperience, setYearsExperience] = useState('5');
  const [businessRegistrationNumber, setBusinessRegistrationNumber] = useState('');
  const [taxRegistrationNumber, setTaxRegistrationNumber] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [issuingAuthority, setIssuingAuthority] = useState('');
  const [licenseExpiryDate, setLicenseExpiryDate] = useState('');
  const [selectedCountries, setSelectedCountries] = useState<number[]>([]);
  const [selectedVisas, setSelectedVisas] = useState<number[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch('/api/countries?limit=60')
      .then((r) => r.json())
      .then((d) => setCountries(d.items || []))
      .catch(() => undefined);
    fetch('/api/visas')
      .then((r) => r.json())
      .then((d) => setVisas(d.categories || []))
      .catch(() => undefined);
  }, []);

  const toggleId = (list: number[], setList: (v: number[]) => void, id: number) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('Password and Confirm Password must match.');
      return;
    }
    if (!termsAccepted) {
      setError('Please accept the Terms and Privacy Policy to continue.');
      return;
    }
    if (role === 'agent') {
      if (selectedCountries.length === 0) {
        setError('Please select at least one country under "Countries Served".');
        return;
      }
      if (selectedVisas.length === 0) {
        setError('Please select at least one service under "Visa Services Offered".');
        return;
      }
    }

    setSubmitting(true);
    try {
      const normalizedWebsite =
        websiteUrl.trim() && !/^https?:\/\//i.test(websiteUrl.trim())
          ? `https://${websiteUrl.trim()}`
          : websiteUrl.trim();

      const endpoint =
        role === 'customer' ? '/api/auth/register-customer' : '/api/auth/register-agent';
      const payload =
        role === 'customer'
          ? {
              fullName,
              email,
              phoneCountryCode,
              phoneNumber,
              nationality,
              currentCountry: country,
              state,
              city,
              password,
              confirmPassword,
              termsAccepted,
              marketingConsent,
            }
          : {
              fullName,
              companyName,
              email,
              phoneCountryCode,
              phoneNumber,
              businessAddress,
              country,
              state,
              city,
              websiteUrl: normalizedWebsite,
              yearsExperience: Number(yearsExperience),
              countriesServed: selectedCountries,
              visaCategories: selectedVisas,
              businessRegistrationNumber,
              taxRegistrationNumber,
              licenseNumber,
              issuingAuthority,
              licenseExpiryDate,
              password,
              confirmPassword,
              termsAccepted,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({ error: `Server returned HTTP ${res.status}` }));
      if (!res.ok) {
        const detailList = json.details
          ? Object.values(json.details as Record<string, string[]>)
              .flat()
              .filter(Boolean)
          : [];
        setError(detailList.length > 0 ? detailList.join(' • ') : json.error || 'Registration failed');
        return;
      }
      await refresh();
      router.push(json.redirectTo || '/');
    } catch {
      setError('Network error during registration.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-midnight py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="text-center space-y-3">
          <Link href="/" className="inline-block rounded-xl bg-white px-4 py-2">
            <Image src="/images/border-logo.svg" alt="BORDER" width={150} height={36} />
          </Link>
          <h1 className="font-serif text-3xl font-bold text-white">
            Create Your Border Account
          </h1>
        </div>

        <div className="rounded-3xl border border-gold/25 bg-white p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-ivory p-1">
            <button
              type="button"
              onClick={() => setRole('customer')}
              className={`rounded-lg py-2.5 text-xs font-bold cursor-pointer ${
                role === 'customer' ? 'bg-midnight text-gold' : 'text-slate-600'
              }`}
            >
              Customer / Applicant
            </button>
            <button
              type="button"
              onClick={() => setRole('agent')}
              className={`rounded-lg py-2.5 text-xs font-bold cursor-pointer ${
                role === 'agent' ? 'bg-midnight text-gold' : 'text-slate-600'
              }`}
            >
              Immigration Agent / Partner
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-midnight mb-1">Full Name *</label>
                <Input required autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              {role === 'agent' ? (
                <div>
                  <label className="block text-xs font-semibold text-midnight mb-1">Company / Consultancy Name *</label>
                  <Input required value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-midnight mb-1">Nationality *</label>
                  <Input required value={nationality} onChange={(e) => setNationality(e.target.value)} />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-midnight mb-1">Email *</label>
                <Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-midnight mb-1">Country Code *</label>
                <Input required value={phoneCountryCode} onChange={(e) => setPhoneCountryCode(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-midnight mb-1">Mobile Number *</label>
                <Input required type="tel" autoComplete="tel" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-midnight mb-1">
                  {role === 'customer' ? 'Current Country *' : 'Country *'}
                </label>
                <Input required value={country} onChange={(e) => setCountry(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-midnight mb-1">State *</label>
                <Input required value={state} onChange={(e) => setState(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-midnight mb-1">City *</label>
                <Input required value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
            </div>

            {role === 'agent' && (
              <div className="space-y-4 border-t border-royal/10 pt-4">
                <h2 className="font-serif text-lg font-bold text-midnight">
                  Consultancy Licensing & KYC Details
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-midnight mb-1">Business Address *</label>
                    <Input required value={businessAddress} onChange={(e) => setBusinessAddress(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-midnight mb-1">Website URL</label>
                    <Input type="text" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://yourfirm.com" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-midnight mb-1">Business Registration # *</label>
                    <Input required value={businessRegistrationNumber} onChange={(e) => setBusinessRegistrationNumber(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-midnight mb-1">Tax / GST Registration #</label>
                    <Input value={taxRegistrationNumber} onChange={(e) => setTaxRegistrationNumber(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-midnight mb-1">Immigration Consultant Licence # *</label>
                    <Input required value={licenseNumber} onChange={(e) => setLicenseNumber(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-midnight mb-1">Issuing Authority *</label>
                    <Input required value={issuingAuthority} onChange={(e) => setIssuingAuthority(e.target.value)} placeholder="e.g. CICC / MARA / OISC" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-midnight mb-1">Licence Expiry Date *</label>
                    <Input type="date" required value={licenseExpiryDate} onChange={(e) => setLicenseExpiryDate(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-midnight mb-1">Years of Experience *</label>
                    <Input type="number" min={0} required value={yearsExperience} onChange={(e) => setYearsExperience(e.target.value)} />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-midnight mb-1.5">
                    Countries Served * <span className="text-gold">(Selected: {selectedCountries.length})</span>
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto rounded-xl border border-royal/15 p-2.5">
                    {countries.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleId(selectedCountries, setSelectedCountries, c.id)}
                        className={`rounded-full px-2.5 py-1 text-xs cursor-pointer ${
                          selectedCountries.includes(c.id)
                            ? 'bg-midnight text-gold font-semibold'
                            : 'bg-ivory text-charcoal'
                        }`}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-midnight mb-1.5">
                    Visa Services Offered * <span className="text-gold">(Selected: {selectedVisas.length})</span>
                  </span>
                  <div className="flex flex-wrap gap-1.5 rounded-xl border border-royal/15 p-2.5">
                    {visas.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => toggleId(selectedVisas, setSelectedVisas, v.id)}
                        className={`rounded-full px-2.5 py-1 text-xs cursor-pointer ${
                          selectedVisas.includes(v.id)
                            ? 'bg-midnight text-gold font-semibold'
                            : 'bg-ivory text-charcoal'
                        }`}
                      >
                        {v.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-midnight mb-1">Password (min 8 chars) *</label>
                <Input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-midnight mb-1">Confirm Password *</label>
                <Input type="password" required minLength={8} autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
              </div>
            </div>

            <div className="space-y-2 pt-2 text-xs text-slate-600">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="mt-0.5 accent-midnight"
                />
                <span>
                  I accept the{' '}
                  <Link href="/terms-and-conditions" className="underline text-midnight">Terms</Link>{' '}
                  and{' '}
                  <Link href="/privacy-policy" className="underline text-midnight">Privacy Policy</Link>.
                </span>
              </label>
              {role === 'customer' && (
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={marketingConsent}
                    onChange={(e) => setMarketingConsent(e.target.checked)}
                    className="mt-0.5 accent-midnight"
                  />
                  <span>I consent to receiving immigration policy updates by email.</span>
                </label>
              )}
            </div>

            {error && (
              <div role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-900">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" variant="gold" size="lg" className="w-full" disabled={submitting}>
              <UserPlus className="h-4 w-4" />
              {submitting
                ? 'Creating Account...'
                : role === 'customer'
                ? 'Create Customer Account'
                : 'Register Immigration Partner'}
            </Button>
          </form>

          <div className="text-center text-xs text-slate-600">
            Already registered?{' '}
            <Link href={`/login?portal=${role}`} className="font-bold text-midnight hover:text-gold">
              Sign in here
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-midnight" />}>
      <RegisterInner />
    </Suspense>
  );
}
