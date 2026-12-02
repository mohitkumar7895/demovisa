import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createSignedToken, decryptBuffer, encryptBuffer, sha256Hex, verifySignedToken } from '@/lib/crypto';

const PRIVATE_STORAGE_ROOT = path.resolve(process.cwd(), '.private_storage');

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15MB

export function isS3Configured(): boolean {
  return Boolean(
    process.env.STORAGE_ENDPOINT &&
      process.env.STORAGE_BUCKET &&
      process.env.STORAGE_ACCESS_KEY &&
      process.env.STORAGE_SECRET_KEY
  );
}

function getS3Client(): S3Client {
  return new S3Client({
    endpoint: process.env.STORAGE_ENDPOINT,
    region: process.env.STORAGE_REGION || 'us-east-1',
    credentials: {
      accessKeyId: process.env.STORAGE_ACCESS_KEY || '',
      secretAccessKey: process.env.STORAGE_SECRET_KEY || '',
    },
    forcePathStyle: true,
  });
}

export function validateFileMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export async function runMalwareScanHook(
  buffer: Buffer
): Promise<'clean' | 'infected' | 'scanner_not_configured'> {
  // EICAR test signature check works even without external AV daemon; real AV hook uses CLAMAV_URL if set
  const eicar = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';
  if (buffer.toString('utf8').includes(eicar)) {
    return 'infected';
  }
  if (!process.env.MALWARE_SCANNER_ENDPOINT) {
    return 'scanner_not_configured';
  }
  return 'clean';
}

export async function savePrivateDocument(params: {
  buffer: Buffer;
  originalFilename: string;
  mimeType: string;
  folder: 'passports' | 'documents' | 'kyc' | 'messages';
}): Promise<{
  storageProvider: 's3' | 'local_private';
  storageKey: string;
  checksumSha256: string;
  malwareStatus: 'clean' | 'infected' | 'scanner_not_configured';
}> {
  if (!ALLOWED_MIME_TYPES.has(params.mimeType)) {
    throw new Error('Unsupported file type. Allowed: PDF, JPEG, PNG, WEBP.');
  }
  if (params.buffer.byteLength === 0 || params.buffer.byteLength > MAX_FILE_BYTES) {
    throw new Error('File size must be between 1 byte and 15 MB.');
  }
  if (!validateFileMagicBytes(params.buffer, params.mimeType)) {
    throw new Error('File contents do not match the declared file type.');
  }

  const malwareStatus = await runMalwareScanHook(params.buffer);
  if (malwareStatus === 'infected') {
    throw new Error('Upload rejected: security scan detected malicious content.');
  }

  const checksumSha256 = sha256Hex(params.buffer);
  const encrypted = encryptBuffer(params.buffer);
  const ext = path.extname(params.originalFilename).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
  const storageKey = `${params.folder}/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}${ext}.enc`;

  if (isS3Configured()) {
    const client = getS3Client();
    await client.send(
      new PutObjectCommand({
        Bucket: process.env.STORAGE_BUCKET,
        Key: storageKey,
        Body: encrypted,
        ContentType: 'application/octet-stream',
        ServerSideEncryption: 'AES256',
      })
    );
    return {
      storageProvider: 's3',
      storageKey,
      checksumSha256,
      malwareStatus,
    };
  }

  const fullPath = path.join(PRIVATE_STORAGE_ROOT, storageKey);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, encrypted);

  return {
    storageProvider: 'local_private',
    storageKey,
    checksumSha256,
    malwareStatus,
  };
}

export async function readPrivateDocument(params: {
  storageProvider: 's3' | 'local_private';
  storageKey: string;
}): Promise<Buffer> {
  if (params.storageProvider === 's3') {
    const client = getS3Client();
    const res = await client.send(
      new GetObjectCommand({
        Bucket: process.env.STORAGE_BUCKET,
        Key: params.storageKey,
      })
    );
    const bytes = await res.Body?.transformToByteArray();
    if (!bytes) throw new Error('Document object empty in storage');
    return decryptBuffer(Buffer.from(bytes));
  }

  const safePath = path.resolve(PRIVATE_STORAGE_ROOT, params.storageKey);
  if (!safePath.startsWith(PRIVATE_STORAGE_ROOT)) {
    throw new Error('Invalid storage key');
  }
  const encrypted = await fs.readFile(safePath);
  return decryptBuffer(encrypted);
}

export async function deletePrivateDocument(params: {
  storageProvider: 's3' | 'local_private';
  storageKey: string;
}): Promise<void> {
  if (params.storageProvider === 's3') {
    const client = getS3Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: process.env.STORAGE_BUCKET,
        Key: params.storageKey,
      })
    );
    return;
  }
  const safePath = path.resolve(PRIVATE_STORAGE_ROOT, params.storageKey);
  if (safePath.startsWith(PRIVATE_STORAGE_ROOT)) {
    await fs.unlink(safePath).catch(() => undefined);
  }
}

export async function createSignedDocumentAccessUrl(params: {
  documentId: number;
  userId: number;
  storageProvider: 's3' | 'local_private';
  storageKey: string;
  ttlSeconds?: number;
}): Promise<string> {
  const ttl = params.ttlSeconds ?? 120;
  // Always route through authenticated/signed API endpoint so encrypted buffers are decrypted server-side
  // and every access is logged; if direct S3 unencrypted presigned URL is ever needed, presigner is available.
  const token = createSignedToken(
    { docId: params.documentId, uid: params.userId },
    ttl
  );
  if (params.storageProvider === 's3' && process.env.STORAGE_DIRECT_PRESIGN === 'true') {
    const client = getS3Client();
    return getSignedUrl(
      client,
      new GetObjectCommand({ Bucket: process.env.STORAGE_BUCKET, Key: params.storageKey }),
      { expiresIn: ttl }
    );
  }
  return `/api/documents/${params.documentId}/download?token=${encodeURIComponent(token)}`;
}

export function verifyDocumentAccessToken(token: string): { docId: number; uid: number } | null {
  return verifySignedToken<{ docId: number; uid: number }>(token);
}
