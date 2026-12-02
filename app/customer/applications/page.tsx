import { redirect } from 'next/navigation';

export default function CustomerApplicationsRedirectPage() {
  redirect('/customer?tab=applications');
}
