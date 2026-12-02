import { z } from 'zod';

export const customerRegisterSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(150),
    email: z.string().trim().email('Valid email address is required').max(191),
    phoneCountryCode: z.string().trim().min(1, 'Country code is required').max(10),
    phoneNumber: z.string().trim().min(6, 'Valid mobile number is required').max(25),
    nationality: z.string().trim().min(2, 'Nationality is required').max(100),
    currentCountry: z.string().trim().min(2, 'Current country is required').max(100),
    state: z.string().trim().min(1, 'State is required').max(100),
    city: z.string().trim().min(1, 'City is required').max(100),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128),
    confirmPassword: z.string(),
    termsAccepted: z.literal(true, {
      errorMap: () => ({ message: 'You must accept Terms and Privacy Policy' }),
    }),
    marketingConsent: z.boolean().optional().default(false),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const optionalNormalizedUrl = z.preprocess((val) => {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}, z.string().url('Enter a valid website URL').or(z.literal('')));

export const agentRegisterSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(150),
    companyName: z.string().trim().min(2, 'Company name must be at least 2 characters').max(200),
    email: z.string().trim().email('Valid email address is required').max(191),
    phoneCountryCode: z.string().trim().min(1, 'Country code is required').max(10),
    phoneNumber: z.string().trim().min(6, 'Mobile number must be at least 6 digits').max(25),
    businessAddress: z.string().trim().min(3, 'Business address is required').max(300),
    country: z.string().trim().min(2, 'Country is required').max(100),
    state: z.string().trim().min(1, 'State is required').max(100),
    city: z.string().trim().min(1, 'City is required').max(100),
    websiteUrl: optionalNormalizedUrl.optional(),
    yearsExperience: z.coerce.number().int().min(0, 'Experience cannot be negative').max(80),
    countriesServed: z.array(z.coerce.number().int().positive()).min(1, 'Select at least one country served'),
    visaCategories: z.array(z.coerce.number().int().positive()).min(1, 'Select at least one visa service'),
    businessRegistrationNumber: z.string().trim().min(2, 'Business registration number is required').max(120),
    taxRegistrationNumber: z.string().trim().max(120).optional().or(z.literal('')),
    licenseNumber: z.string().trim().min(2, 'Immigration consultant licence number is required').max(120),
    issuingAuthority: z.string().trim().min(2, 'Issuing authority is required').max(200),
    licenseExpiryDate: z.string().trim().min(4, 'Licence expiry date is required'),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirmPassword: z.string(),
    termsAccepted: z.literal(true, {
      errorMap: () => ({ message: 'Terms acceptance is required' }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email required'),
  password: z.string().min(1, 'Password is required'),
  portal: z.enum(['customer', 'agent', 'admin']).optional(),
  otp: z.string().trim().optional(),
});

export const otpVerifySchema = z.object({
  target: z.string().trim().min(3),
  purpose: z.enum(['registration', 'login', 'password_reset', 'phone_verify', 'mfa']),
  otp: z.string().trim().length(6, 'Enter the 6-digit code'),
});

export const passwordResetRequestSchema = z.object({
  email: z.string().trim().email(),
});

export const passwordResetConfirmSchema = z
  .object({
    token: z.string().trim().min(16),
    password: z.string().min(8).max(128),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const passportSubmitSchema = z.object({
  holderName: z.string().trim().min(2).max(180),
  passportNumber: z.string().trim().min(5).max(30),
  nationality: z.string().trim().min(2).max(100),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  gender: z.enum(['male', 'female', 'other']).optional(),
  countryOfIssue: z.string().trim().min(2).max(100),
  placeOfIssue: z.string().trim().max(120).optional().or(z.literal('')),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  identityDocumentId: z.coerce.number().int().positive().optional(),
  additionalDocumentIds: z.array(z.coerce.number().int().positive()).optional(),
});

export const applicationCreateSchema = z.object({
  countryId: z.coerce.number().int().positive(),
  visaCategoryId: z.coerce.number().int().positive(),
  agentId: z.coerce.number().int().positive().nullable().optional(),
  requestAdminAssignment: z.boolean().optional().default(false),
  passportId: z.coerce.number().int().positive().nullable().optional(),
  travelPurpose: z.string().trim().min(3).max(255),
  expectedTravelDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')),
  notes: z.string().trim().max(2000).optional().or(z.literal('')),
});

export const leadCreateSchema = z.object({
  source: z
    .enum([
      'homepage',
      'country',
      'visa',
      'agent',
      'contact',
      'consultation',
      'application',
      'admin_manual',
      'eligibility',
    ])
    .default('homepage'),
  fullName: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(191),
  phone: z.string().trim().max(40).optional().or(z.literal('')),
  countryId: z.coerce.number().int().positive().nullable().optional(),
  visaCategoryId: z.coerce.number().int().positive().nullable().optional(),
  preferredAgentId: z.coerce.number().int().positive().nullable().optional(),
  message: z.string().trim().max(2000).optional().or(z.literal('')),
});

export const appointmentCreateSchema = z.object({
  agentId: z.coerce.number().int().positive(),
  countryId: z.coerce.number().int().positive().nullable().optional(),
  visaCategoryId: z.coerce.number().int().positive().nullable().optional(),
  applicationId: z.coerce.number().int().positive().nullable().optional(),
  mode: z.enum(['online', 'offline']),
  scheduledStartUtc: z.string().datetime(),
  durationMinutes: z.coerce.number().int().min(15).max(120).default(30),
  customerTimezone: z.string().trim().min(2).max(80).default('Asia/Kolkata'),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export const reviewCreateSchema = z.object({
  applicationId: z.coerce.number().int().positive(),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(160).optional().or(z.literal('')),
  comment: z.string().trim().min(10).max(2000),
});

export const supportTicketCreateSchema = z.object({
  subject: z.string().trim().min(4).max(200),
  category: z.string().trim().min(2).max(80).default('general'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  message: z.string().trim().min(5).max(4000),
});

export const messageSendSchema = z.object({
  body: z.string().trim().min(1).max(4000),
  attachmentDocumentIds: z.array(z.coerce.number().int().positive()).optional(),
});
