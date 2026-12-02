'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const json = await res.json();
    setMsg(json.message || json.error);
  };

  return (
    <div className="min-h-screen bg-midnight flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 space-y-5 shadow-2xl">
        <h1 className="font-serif text-3xl font-bold text-midnight">Reset Password</h1>
        <p className="text-xs text-slate-600">
          Enter your registered email to receive password reset instructions.
        </p>
        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          {msg && <p className="rounded-xl bg-ivory p-3 text-xs text-midnight">{msg}</p>}
          <Button type="submit" variant="gold" className="w-full">
            Send Reset Link
          </Button>
        </form>
        <Link href="/login" className="block text-center text-xs font-semibold text-royal">
          ← Back to Login
        </Link>
      </div>
    </div>
  );
}
