import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-midnight text-white flex items-center justify-center px-4">
      <div className="max-w-md text-center space-y-4">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">404</p>
        <h1 className="font-serif text-4xl font-bold">Page Not Found</h1>
        <p className="text-sm text-ivory/75">
          The destination or page you requested could not be found.
        </p>
        <Link
          href="/"
          className="inline-block rounded-xl bg-gold px-5 py-2.5 text-sm font-bold text-midnight"
        >
          Return to Homepage
        </Link>
      </div>
    </div>
  );
}
