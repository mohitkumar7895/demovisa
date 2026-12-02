'use client';

import React, { useState } from 'react';
import { CreditCard, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

export function RazorpayCheckoutButton({
  targetType,
  targetId,
  amountLabel,
  prefillName,
  prefillEmail,
  onSuccess,
  variant = 'gold',
}: {
  targetType: 'application' | 'subscription' | 'appointment';
  targetId: number;
  amountLabel: string;
  prefillName?: string;
  prefillEmail?: string;
  onSuccess?: () => void;
  variant?: 'default' | 'gold' | 'outline';
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRazorpayScript = () =>
    new Promise<boolean>((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const handlePay = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetType, targetId }),
      });
      const orderData = await res.json();
      if (!res.ok) {
        if (orderData.status === 'configuration_required') {
          setError(
            'Razorpay gateway credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured on the server.'
          );
        } else {
          setError(orderData.error || 'Unable to initiate payment order');
        }
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setError('Unable to load Razorpay Checkout SDK.');
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'BORDER Global Immigration',
        description: `Order ${orderData.paymentCode}`,
        order_id: orderData.orderId,
        prefill: {
          name: prefillName || '',
          email: prefillEmail || '',
        },
        theme: { color: '#071426' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch('/api/payments/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(response),
          });
          const verifyJson = await verifyRes.json();
          if (!verifyRes.ok) {
            setError(verifyJson.error || 'Payment verification failed');
            return;
          }
          onSuccess?.();
        },
      });
      rzp.open();
    } catch {
      setError('Payment initialization failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant={variant}
        onClick={handlePay}
        disabled={loading}
        className="w-full sm:w-auto"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
        Pay {amountLabel}
      </Button>
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
