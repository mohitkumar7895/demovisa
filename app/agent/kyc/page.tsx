import { redirect } from 'next/navigation';

export default function AgentKycRedirectPage() {
  redirect('/agent?tab=kyc');
}
