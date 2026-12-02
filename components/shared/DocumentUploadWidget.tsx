'use client';

import React, { useState } from 'react';
import { Upload, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function DocumentUploadWidget({
  folder = 'documents',
  applicationId,
  kycField,
  defaultTitle = '',
  onUploaded,
}: {
  folder?: 'documents' | 'passports' | 'kyc';
  applicationId?: number;
  kycField?: 'identity' | 'business' | 'address';
  defaultTitle?: string;
  onUploaded?: (doc: { id: number; title: string }) => void;
}) {
  const [title, setTitle] = useState(defaultTitle);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const onUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setStatus(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', folder);
      fd.append('title', title || file.name);
      if (applicationId) fd.append('applicationId', String(applicationId));
      if (kycField) fd.append('kycField', kycField);

      const res = await fetch('/api/documents', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) {
        setStatus({ ok: false, text: json.error || 'Upload failed' });
      } else {
        setStatus({ ok: true, text: `Encrypted & saved (v${json.versionNumber}).` });
        setFile(null);
        onUploaded?.({ id: json.id, title: json.title });
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <form onSubmit={onUpload} className="space-y-3 rounded-2xl border border-royal/15 bg-ivory/50 p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input
          placeholder="Document title (e.g. Passport Bio Page)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <input
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp"
          required
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          className="text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-midnight file:px-3 file:py-2 file:text-xs file:font-semibold file:text-gold"
        />
      </div>
      {status && (
        <div
          className={`flex items-center gap-2 text-xs ${
            status.ok ? 'text-emerald-800' : 'text-red-800'
          }`}
        >
          {status.ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          <span>{status.text}</span>
        </div>
      )}
      <Button type="submit" size="sm" disabled={uploading || !file}>
        <Upload className="h-3.5 w-3.5" />
        {uploading ? 'Encrypting & Uploading...' : 'Upload to Private Vault'}
      </Button>
    </form>
  );
}
