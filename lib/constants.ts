export const PLATFORM_NAME = 'BORDER';
export const CREDIT_LINK = 'https://provisioningtech.com/';

export const THEME_COLORS = {
  midnightNavy: '#071426',
  royalBlue: '#102B4E',
  luxuryGold: '#C9A86A',
  premiumWhite: '#FFFFFF',
  softIvory: '#F8F6F0',
  charcoalBlack: '#101820',
} as const;

export const APPLICATION_STATUSES = [
  'draft',
  'submitted',
  'payment_pending',
  'documents_pending',
  'under_review',
  'agent_assigned',
  'documents_verified',
  'appointment_scheduled',
  'application_processing',
  'submitted_to_immigration_authority',
  'additional_information_required',
  'visa_approved',
  'visa_rejected',
  'completed',
  'cancelled',
] as const;

export const PASSPORT_VERIFICATION_STATUSES = [
  'not_submitted',
  'pending_review',
  'under_verification',
  'document_reviewed',
  'officially_verified',
  'rejected',
  'expired',
  'resubmission_required',
] as const;

export const AGENT_APPROVAL_STATUSES = [
  'registered',
  'kyc_pending',
  'under_review',
  'approved',
  'rejected',
  'suspended',
  'subscription_pending',
  'active',
  'subscription_expired',
] as const;

export const LEAD_STATUSES = [
  'new',
  'assigned',
  'contacted',
  'follow_up',
  'interested',
  'converted',
  'not_interested',
  'closed',
] as const;

export const CONTINENT_FILTERS = [
  'Asia',
  'Europe',
  'North America',
  'South America',
  'Africa',
  'Oceania',
] as const;

export const STAFF_ROLES = [
  'super_admin',
  'admin',
  'verification_officer',
  'finance_manager',
  'support_staff',
  'content_manager',
] as const;

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'es', label: 'Español' },
  { code: 'ar', label: 'العربية' },
] as const;
