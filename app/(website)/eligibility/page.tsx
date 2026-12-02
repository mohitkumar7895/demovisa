'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Compass, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function EligibilityPage() {
  const [purpose, setPurpose] = useState('work');
  const [education, setEducation] = useState('bachelors');
  const [experienceYears, setExperienceYears] = useState('3');
  const [languageLevel, setLanguageLevel] = useState('proficient');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const recommendedVisa =
    purpose === 'study'
      ? { slug: 'student-visa', name: 'Student Visa' }
      : purpose === 'business'
      ? { slug: 'business-visa', name: 'Business / Investor Visa' }
      : purpose === 'remote'
      ? { slug: 'digital-nomad-visa', name: 'Digital Nomad Visa' }
      : Number(experienceYears) >= 3 && education !== 'high_school'
      ? { slug: 'skilled-migration', name: 'Skilled Migration / Work Visa' }
      : { slug: 'work-visa', name: 'Employer-Sponsored Work Visa' };

  const submitAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: 'eligibility',
        fullName,
        email,
        message: `Eligibility Assessment — Purpose: ${purpose}, Education: ${education}, Experience: ${experienceYears} yrs, Language: ${languageLevel}, Suggested: ${recommendedVisa.name}`,
      }),
    });
    const json = await res.json();
    if (res.ok) setSubmittedRef(json.leadCode);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full bg-gold/15 px-4 py-1.5 text-xs font-bold text-midnight">
          <Compass className="h-4 w-4 text-gold" /> Immigration Eligibility Questionnaire
        </div>
        <h1 className="font-serif text-4xl font-bold text-midnight">
          Discover Your Recommended Visa Pathway
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl mx-auto">
          Preliminary pathway guidance based on your profile. Final eligibility is determined by
          licensed consultants and sovereign immigration authorities.
        </p>
      </div>

      <form
        onSubmit={submitAssessment}
        className="rounded-3xl border border-royal/15 bg-white p-6 sm:p-8 shadow-sm space-y-6"
      >
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="el-purpose" className="block text-xs font-semibold text-midnight mb-1.5">
              Primary Relocation Purpose
            </label>
            <select
              id="el-purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className="h-11 w-full rounded-xl border border-royal/15 px-3 text-sm"
            >
              <option value="work">Employment / Skilled Migration</option>
              <option value="study">Higher Education / Study</option>
              <option value="business">Business / Investor</option>
              <option value="remote">Remote Work / Digital Nomad</option>
              <option value="family">Family / Dependent Sponsorship</option>
            </select>
          </div>

          <div>
            <label htmlFor="el-edu" className="block text-xs font-semibold text-midnight mb-1.5">
              Highest Education Level
            </label>
            <select
              id="el-edu"
              value={education}
              onChange={(e) => setEducation(e.target.value)}
              className="h-11 w-full rounded-xl border border-royal/15 px-3 text-sm"
            >
              <option value="high_school">Secondary / High School</option>
              <option value="bachelors">Bachelor&apos;s Degree</option>
              <option value="masters">Master&apos;s / Doctorate</option>
              <option value="diploma">Vocational / Trade Diploma</option>
            </select>
          </div>

          <div>
            <label htmlFor="el-exp" className="block text-xs font-semibold text-midnight mb-1.5">
              Full-Time Work Experience (Years)
            </label>
            <Input
              id="el-exp"
              type="number"
              min={0}
              max={50}
              value={experienceYears}
              onChange={(e) => setExperienceYears(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="el-lang" className="block text-xs font-semibold text-midnight mb-1.5">
              English / Target Language Proficiency
            </label>
            <select
              id="el-lang"
              value={languageLevel}
              onChange={(e) => setLanguageLevel(e.target.value)}
              className="h-11 w-full rounded-xl border border-royal/15 px-3 text-sm"
            >
              <option value="proficient">Fluent / IELTS 7.0+ Equivalent</option>
              <option value="intermediate">Intermediate</option>
              <option value="basic">Basic / Learning</option>
            </select>
          </div>
        </div>

        <div className="rounded-2xl bg-midnight p-5 text-white flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs uppercase tracking-wider text-gold font-bold">
              Recommended Pathway
            </div>
            <div className="font-serif text-2xl font-bold mt-0.5">{recommendedVisa.name}</div>
          </div>
          <Link
            href={`/visa-services/${recommendedVisa.slug}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gold px-4 py-2 text-xs font-bold text-midnight"
          >
            View Eligible Countries <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-royal/10 pt-5">
          <div>
            <label htmlFor="el-name" className="block text-xs font-semibold text-midnight mb-1.5">
              Full Name (to save & request advisor match)
            </label>
            <Input
              id="el-name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
            />
          </div>
          <div>
            <label htmlFor="el-email" className="block text-xs font-semibold text-midnight mb-1.5">
              Email Address
            </label>
            <Input
              id="el-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
        </div>

        {submittedRef && (
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            <span>
              Eligibility profile logged (Ref: <strong>{submittedRef}</strong>). Connect with a
              verified specialist to confirm your exact country score.
            </span>
          </div>
        )}

        <Button type="submit" variant="gold" size="lg">
          Save Assessment & Match Verified Agent
        </Button>
      </form>
    </div>
  );
}
