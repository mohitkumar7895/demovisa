import { NextRequest, NextResponse } from 'next/server';
import { getVerifiedAgentsMarketplace } from '@/lib/repositories/public-catalog';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const data = await getVerifiedAgentsMarketplace({
    countrySlug: searchParams.get('country') || undefined,
    visaSlug: searchParams.get('visa') || undefined,
    language: searchParams.get('language') || undefined,
    minExperience: searchParams.get('minExperience')
      ? Number(searchParams.get('minExperience'))
      : undefined,
    maxFee: searchParams.get('maxFee') ? Number(searchParams.get('maxFee')) : undefined,
    minRating: searchParams.get('minRating') ? Number(searchParams.get('minRating')) : undefined,
    onlyAvailable: searchParams.get('available') === '1',
    page: Number(searchParams.get('page') || 1),
    limit: Number(searchParams.get('limit') || 12),
  });

  return NextResponse.json(data);
}
