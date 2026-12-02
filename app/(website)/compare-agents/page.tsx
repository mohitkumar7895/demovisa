import React from 'react';
import Link from 'next/link';
import { RowDataPacket } from 'mysql2/promise';
import { BadgeCheck, Star } from 'lucide-react';
import { query } from '@/lib/db';
import { formatCurrency } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function CompareAgentsPage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string }>;
}) {
  const sp = await searchParams;
  const ids = (sp.ids || '')
    .split(',')
    .map((x) => Number(x.trim()))
    .filter((x) => x > 0)
    .slice(0, 3);

  const agents =
    ids.length > 0
      ? await query<RowDataPacket[]>(
          `SELECT a.*, u.full_name,
                  (SELECT GROUP_CONCAT(c.name SEPARATOR ', ') FROM agent_countries ac JOIN countries c ON c.id = ac.country_id WHERE ac.agent_id = a.id AND ac.is_active = 1) AS countries_served,
                  (SELECT al.license_number FROM agent_licenses al WHERE al.agent_id = a.id AND al.verification_status = 'verified' LIMIT 1) AS license_number
           FROM agents a
           JOIN users u ON u.id = a.user_id
           WHERE a.id IN (${ids.map(() => '?').join(',')}) AND a.is_verified = 1`,
          ids
        ).catch(() => [])
      : [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div>
        <h1 className="font-serif text-4xl font-bold text-midnight">Compare Verified Agents</h1>
        <p className="mt-2 text-sm text-slate-600">
          Side-by-side comparison of verified licenses, experience, ratings, and consultancy fees.
        </p>
      </div>

      {agents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-royal/25 bg-white p-10 text-center space-y-4">
          <p className="text-sm text-slate-600">
            Select up to 3 verified agents from the marketplace to compare them side by side.
          </p>
          <Link
            href="/agents"
            className="inline-block rounded-xl bg-midnight px-5 py-2.5 text-xs font-semibold text-gold"
          >
            Browse Agents Marketplace
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-royal/15 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-midnight text-white">
              <tr>
                <th className="p-4 text-left">Attribute</th>
                {agents.map((a) => (
                  <th key={a.id} className="p-4 text-left">
                    <div className="flex items-center gap-1.5 font-serif text-lg">
                      {a.company_name}
                      <BadgeCheck className="h-4 w-4 text-gold" />
                    </div>
                    <div className="text-xs font-normal text-ivory/70">{a.full_name}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-royal/10">
              <tr>
                <td className="p-4 font-semibold">Experience</td>
                {agents.map((a) => (
                  <td key={a.id} className="p-4">{a.years_experience} years</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold">Client Rating</td>
                {agents.map((a) => (
                  <td key={a.id} className="p-4">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Star className="h-4 w-4 fill-gold text-gold" />
                      {Number(a.rating_avg || 0).toFixed(1)} ({a.rating_count})
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold">Consultation Fee</td>
                {agents.map((a) => (
                  <td key={a.id} className="p-4 font-bold text-midnight">
                    {formatCurrency(a.consultation_fee, a.currency)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold">Verified Licence</td>
                {agents.map((a) => (
                  <td key={a.id} className="p-4">{a.license_number || 'Verified'}</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold">Countries Served</td>
                {agents.map((a) => (
                  <td key={a.id} className="p-4 text-xs">{a.countries_served || '—'}</td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold">Action</td>
                {agents.map((a) => (
                  <td key={a.id} className="p-4">
                    <Link
                      href={`/apply?agent=${a.id}`}
                      className="inline-block rounded-xl bg-gold px-4 py-2 text-xs font-bold text-midnight"
                    >
                      Select & Apply
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
