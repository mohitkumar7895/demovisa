'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

function ResetInner() {
  const sp = useSearchParams();
  const [token, setToken] = useState(sp.get('token') || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password, confirmPassword }),
    });
    const json = await res.json();
    setMsg(json.message || json.error);
  };

  return (
    <div className="min-h-screen bg-midnight flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 space-y-5 shadow-2xl">
        <h1 className="font-serif text-3xl font-bold text-midnight">Set New Password</h1>
        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            required
            placeholder="Reset token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
          <Input
            type="password"
            required
            minLength={8}
            placeholder="New password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Input
            type="password"
            required
            minLength={8}
            placeholder="Confirm password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
          {msg && <p className="rounded-xl bg-ivory p-3 text-xs text-midnight">{msg}</p>}
          <Button type="submit" variant="gold" className="w-full">
            Update Password
          </Button>
        </form>
        <Link href="/login" className="block text-center text-xs font-semibold text-royal">
          Sign In →
        </Link>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-midnight" />}>
      <ResetInner />
    </Suspense>
  );
}
