import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { COUNTRIES_197 } from '../lib/data/countries-197';
import {
  createSignedToken,
  decryptBuffer,
  decryptString,
  encryptBuffer,
  encryptString,
  verifySignedToken,
} from '../lib/crypto';
import {
  evaluatePassportConsistency,
  runAuthorizedPassportVerificationAdapter,
} from '../lib/services/passport-verifier';
import {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../lib/services/razorpay';
import { sanitizeRichHtml } from '../lib/services/sanitize';
import { checkRateLimit } from '../lib/services/rate-limit';
import { validateFileMagicBytes } from '../lib/services/storage';
import {
  agentRegisterSchema,
  applicationCreateSchema,
  customerRegisterSchema,
  leadCreateSchema,
  passportSubmitSchema,
} from '../lib/validations';
import { hasPermission } from '../lib/permissions';

describe('197 Countries Catalog', () => {
  it('contains exactly 197 unique countries with valid slugs and ISO codes', () => {
    assert.equal(COUNTRIES_197.length, 197);
    const isoSet = new Set(COUNTRIES_197.map((c) => c.iso_code));
    const slugSet = new Set(COUNTRIES_197.map((c) => c.slug));
    assert.equal(isoSet.size, 197);
    assert.equal(slugSet.size, 197);
  });
});

describe('Encryption & Signed Document Access', () => {
  it('encrypts and decrypts sensitive strings and buffers using AES-256-GCM', () => {
    const secret = 'Z99887766';
    const cipher = encryptString(secret);
    assert.equal(cipher.includes(secret), false);
    assert.equal(decryptString(cipher), secret);

    const buf = Buffer.from('%PDF-1.4-passport-scan');
    const encBuf = encryptBuffer(buf);
    assert.equal(decryptBuffer(encBuf).equals(buf), true);
  });

  it('issues and verifies time-limited signed document tokens', () => {
    const token = createSignedToken({ docId: 42, uid: 7 }, 120);
    const verified = verifySignedToken<{ docId: number; uid: number }>(token);
    assert.equal(verified?.docId, 42);
    assert.equal(verified?.uid, 7);
    assert.equal(verifySignedToken(`${token}tampered`), null);
  });

  it('validates file magic bytes to reject spoofed MIME uploads', () => {
    assert.equal(validateFileMagicBytes(Buffer.from('%PDF-1.7'), 'application/pdf'), true);
    assert.equal(validateFileMagicBytes(Buffer.from('<html>evil</html>'), 'application/pdf'), false);
    assert.equal(validateFileMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg'), true);
  });
});

describe('Passport OCR Consistency & External Verification Adapter', () => {
  it('flags expired passports and invalid date sequences', () => {
    const expired = evaluatePassportConsistency({
      holderName: 'Aarav Sharma',
      passportNumber: 'P1234567',
      nationality: 'Indian',
      dateOfBirth: '1994-05-10',
      issueDate: '2015-01-01',
      expiryDate: '2020-01-01',
    });
    assert.equal(expired.isExpired, true);
    assert.ok(expired.warnings.length > 0);
  });

  it('returns configuration_required instead of faking official verification when API keys are absent', async () => {
    const res = await runAuthorizedPassportVerificationAdapter({
      passportNumber: 'P1234567',
      holderName: 'Aarav Sharma',
      dateOfBirth: '1994-05-10',
      countryOfIssue: 'India',
    });
    assert.equal(res.status, 'configuration_required');
  });
});

describe('Razorpay Server-Side Signature & Webhook Verification', () => {
  it('verifies valid payment and webhook HMAC signatures and rejects tampered ones', () => {
    process.env.RAZORPAY_KEY_SECRET = 'test_secret_key_123';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret_456';

    const orderId = 'order_test_1';
    const paymentId = 'pay_test_1';
    const validSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    assert.equal(verifyRazorpayPaymentSignature({ orderId, paymentId, signature: validSig }), true);
    assert.equal(verifyRazorpayPaymentSignature({ orderId, paymentId, signature: 'bad_sig' }), false);

    const payload = JSON.stringify({ event: 'payment.captured' });
    const whSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(payload)
      .digest('hex');
    assert.equal(verifyRazorpayWebhookSignature(payload, whSig), true);
    assert.equal(verifyRazorpayWebhookSignature(payload, 'invalid'), false);
  });
});

describe('RBAC Permissions, Validation, Sanitization & Rate Limiting', () => {
  it('enforces RBAC permissions accurately', () => {
    const staffUser = {
      id: 1,
      uuid: 'u1',
      email: 'v@border.test',
      fullName: 'Verifier',
      userType: 'staff' as const,
      status: 'active',
      roles: ['verification_officer'],
      permissions: ['passports.verify', 'kyc.review'],
      customerId: null,
      agentId: null,
      sessionId: 1,
      mfaVerified: true,
    };
    assert.equal(hasPermission(staffUser, 'passports.verify'), true);
    assert.equal(hasPermission(staffUser, 'staff.manage'), false);
  });

  it('strips XSS script tags in CMS rich text', () => {
    const clean = sanitizeRichHtml('<h2>Overview</h2><script>alert(1)</script><p onclick="x()">Safe</p>');
    assert.equal(clean.includes('<script>'), false);
    assert.equal(clean.includes('onclick'), false);
    assert.equal(clean.includes('<h2>Overview</h2>'), true);
  });

  it('validates registration, passport, application, and lead schemas', () => {
    assert.equal(
      customerRegisterSchema.safeParse({
        fullName: 'Test User',
        email: 'test@example.com',
        phoneCountryCode: '+91',
        phoneNumber: '9876543210',
        nationality: 'Indian',
        currentCountry: 'India',
        state: 'Maharashtra',
        city: 'Mumbai',
        password: 'StrongPassword123',
        confirmPassword: 'StrongPassword123',
        termsAccepted: true,
      }).success,
      true
    );

    assert.equal(
      agentRegisterSchema.safeParse({
        fullName: 'Agent Partner',
        companyName: 'Global Mobility LLP',
        email: 'agent@example.com',
        phoneCountryCode: '+91',
        phoneNumber: '9876543211',
        businessAddress: '100 Corporate Park',
        country: 'India',
        state: 'Delhi',
        city: 'New Delhi',
        yearsExperience: 6,
        countriesServed: [1],
        visaCategories: [1],
        businessRegistrationNumber: 'CIN-9999',
        licenseNumber: 'LIC-8888',
        issuingAuthority: 'CICC',
        licenseExpiryDate: '2028-12-31',
        password: 'StrongPassword123',
        confirmPassword: 'StrongPassword123',
        termsAccepted: true,
      }).success,
      true
    );

    assert.equal(
      passportSubmitSchema.safeParse({
        holderName: 'Test User',
        passportNumber: 'M1234567',
        nationality: 'Indian',
        dateOfBirth: '1995-01-15',
        countryOfIssue: 'India',
        issueDate: '2022-01-10',
        expiryDate: '2032-01-09',
      }).success,
      true
    );

    assert.equal(
      applicationCreateSchema.safeParse({
        countryId: 1,
        visaCategoryId: 2,
        travelPurpose: 'Master degree admission',
      }).success,
      true
    );

    assert.equal(
      leadCreateSchema.safeParse({
        source: 'homepage',
        fullName: 'Lead Prospect',
        email: 'lead@example.com',
      }).success,
      true
    );
  });

  it('blocks excessive requests via rate limiter', () => {
    const key = `test-rl-${Date.now()}`;
    assert.equal(checkRateLimit(key, 2, 60000).allowed, true);
    assert.equal(checkRateLimit(key, 2, 60000).allowed, true);
    assert.equal(checkRateLimit(key, 2, 60000).allowed, false);
  });
});
