export interface OcrPassportCheckResult {
  isExpired: boolean;
  sixMonthsValid: boolean;
  datesConsistent: boolean;
  warnings: string[];
  extractedSummary: {
    holderName: string;
    last4: string;
    nationality: string;
    expiryDate: string;
  };
}

export function evaluatePassportConsistency(input: {
  holderName: string;
  passportNumber: string;
  nationality: string;
  dateOfBirth: string;
  issueDate: string;
  expiryDate: string;
}): OcrPassportCheckResult {
  const warnings: string[] = [];
  const now = new Date();
  const dob = new Date(input.dateOfBirth);
  const issue = new Date(input.issueDate);
  const expiry = new Date(input.expiryDate);

  const isExpired = expiry.getTime() <= now.getTime();
  const sixMonthsFromNow = new Date(now);
  sixMonthsFromNow.setMonth(sixMonthsFromNow.getMonth() + 6);
  const sixMonthsValid = expiry.getTime() > sixMonthsFromNow.getTime();

  const datesConsistent =
    !Number.isNaN(dob.getTime()) &&
    !Number.isNaN(issue.getTime()) &&
    !Number.isNaN(expiry.getTime()) &&
    dob < issue &&
    issue < expiry;

  if (isExpired) warnings.push('Passport is expired.');
  else if (!sixMonthsValid) warnings.push('Passport expires within 6 months (many countries require 6+ months validity).');
  if (!datesConsistent) warnings.push('Date sequence invalid (DOB must precede issue date and expiry date).');

  const cleaned = input.passportNumber.replace(/\s+/g, '').toUpperCase();

  return {
    isExpired,
    sixMonthsValid,
    datesConsistent,
    warnings,
    extractedSummary: {
      holderName: input.holderName.trim().toUpperCase(),
      last4: cleaned.slice(-4),
      nationality: input.nationality.trim(),
      expiryDate: input.expiryDate,
    },
  };
}

export function isPassportVerificationApiConfigured(): boolean {
  return Boolean(
    process.env.PASSPORT_VERIFICATION_API_URL &&
      process.env.PASSPORT_VERIFICATION_API_KEY
  );
}

/**
 * Authorized Passport Verification API Adapter.
 * Never fabricates official government verification when external API credentials are absent.
 */
export async function runAuthorizedPassportVerificationAdapter(params: {
  passportNumber: string;
  holderName: string;
  dateOfBirth: string;
  countryOfIssue: string;
}): Promise<{
  status: 'configuration_required' | 'matched' | 'mismatch' | 'failed';
  providerReference: string | null;
  remarks: string;
}> {
  if (!isPassportVerificationApiConfigured()) {
    return {
      status: 'configuration_required',
      providerReference: null,
      remarks:
        'Authorized government/KYC passport verification API credentials (PASSPORT_VERIFICATION_API_URL / PASSPORT_VERIFICATION_API_KEY) are not configured. Manual document review remains distinct from official verification.',
    };
  }

  try {
    const res = await fetch(process.env.PASSPORT_VERIFICATION_API_URL!, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.PASSPORT_VERIFICATION_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        passport_number: params.passportNumber,
        holder_name: params.holderName,
        date_of_birth: params.dateOfBirth,
        country_of_issue: params.countryOfIssue,
      }),
    });

    if (!res.ok) {
      return {
        status: 'failed',
        providerReference: null,
        remarks: `Verification provider responded with HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as { verified?: boolean; reference_id?: string; message?: string };
    return {
      status: data.verified ? 'matched' : 'mismatch',
      providerReference: data.reference_id || null,
      remarks: data.message || (data.verified ? 'Official verification matched.' : 'Verification mismatch.'),
    };
  } catch (err) {
    return {
      status: 'failed',
      providerReference: null,
      remarks: err instanceof Error ? err.message : 'External verification request failed',
    };
  }
}
