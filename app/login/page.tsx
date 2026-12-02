'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams, useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock, ShieldCheck, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/lib/context/AuthContext';

function LoginInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const { refresh } = useAuth();

  const initialPortal = (sp.get('portal') as 'customer' | 'agent' | 'admin') || 'customer';
  const [portal, setPortal] = useState<'customer' | 'agent' | 'admin'>(initialPortal);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [mfaRequired, setMfaRequired] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, portal, otp: mfaRequired ? otp : undefined }),
      });
      const json = await res.json().catch(() => ({ error: `Server returned HTTP ${res.status}` }));
      if (res.status === 202 && json.mfaRequired) {
        setMfaRequired(true);
        return;
      }
      if (!res.ok) {
        setError(json.error || 'Authentication failed');
        return;
      }
      await refresh();
      router.push(json.redirectTo || '/');
    } catch {
      setError('Network error while signing in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-midnight flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="text-center space-y-3">
          <Link href="/" className="inline-block rounded-xl bg-white px-4 py-2">
            <Image src="/images/border-logo.svg" alt="BORDER" width={150} height={36} />
          </Link>
          <h1 className="font-serif text-3xl font-bold text-white">Secure Portal Sign In</h1>
          <p className="text-xs text-ivory/70">
            Select your account portal to access your encrypted immigration workspace.
          </p>
        </div>

        <div className="rounded-3xl border border-gold/25 bg-white p-6 sm:p-8 shadow-2xl space-y-6">
          {/* Portal Switcher */}
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-ivory p-1">
            {(
              [
                { key: 'customer', label: 'Customer' },
                { key: 'agent', label: 'Agent' },
                { key: 'admin', label: 'Admin' },
              ] as const
            ).map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => {
                  setPortal(p.key);
                  setError(null);
                }}
                className={`rounded-lg py-2 text-xs font-bold transition cursor-pointer ${
                  portal === p.key
                    ? 'bg-midnight text-gold shadow-xs'
                    : 'text-slate-600 hover:text-midnight'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-midnight mb-1.5">
                Email Address
              </label>
              <Input
                id="login-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-xs font-semibold text-midnight">
                  Password
                </label>
                <Link href="/forgot-password" className="text-xs font-medium text-royal hover:text-gold">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPw ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10"
                />
                <button
                  type="button"
                  aria-pressed={showPw}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPw((p) => !p)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-midnight cursor-pointer"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mfaRequired && (
              <div>
                <label htmlFor="login-otp" className="block text-xs font-semibold text-midnight mb-1.5">
                  Admin MFA Verification Code (6-digit)
                </label>
                <Input
                  id="login-otp"
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="123456"
                  maxLength={6}
                />
              </div>
            )}

            {error && (
              <div role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-900">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" variant="gold" size="lg" className="w-full" disabled={loading}>
              <Lock className="h-4 w-4" />
              {loading ? 'Signing In...' : `Sign In to ${portal} Portal`}
            </Button>
          </form>

          {portal !== 'admin' && (
            <div className="border-t border-royal/10 pt-4 text-center text-xs text-slate-600">
              Don&apos;t have a {portal} account?{' '}
              <Link
                href={`/register?role=${portal}`}
                className="font-bold text-midnight hover:text-gold"
              >
                Register here
              </Link>
            </div>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-gold" />
            <span>Protected by HTTP-only signed sessions & rate limiting</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-midnight" />}>
      <LoginInner />
    </Suspense>
  );
}
