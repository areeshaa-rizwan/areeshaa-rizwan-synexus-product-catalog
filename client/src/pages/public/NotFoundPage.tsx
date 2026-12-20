import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PublicLayout } from '../../components/public/PublicLayout';

export function NotFoundPage({
  title = 'Page not found',
  description = 'The page you are looking for does not exist or may have moved.'
}: {
  title?: string;
  description?: string;
}) {
  return (
    <PublicLayout>
      <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-24 text-center sm:px-6">
        <p className="font-mono text-sm font-medium text-accent">404</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">{title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary">{description}</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/products"
            className="inline-flex items-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-[#0b0f0e] hover:bg-accent-hover"
          >
            Browse Products
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-5 py-2.5 text-sm font-medium text-ink hover:border-line-strong hover:bg-elevated"
          >
            <ArrowLeft className="h-4 w-4" />
            Back Home
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}
