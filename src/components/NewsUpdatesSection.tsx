import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Newspaper } from 'lucide-react';
import { useExchangeRate } from '../hooks/useExchangeRate';
import { useNewsUpdates } from '../hooks/useNewsUpdates';

interface NewsUpdatesSectionProps {
  compact?: boolean;
}

function formatPrice(value: number | undefined, currency: 'NGN' | 'USD') {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return 'Price unavailable';
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'USD' ? 2 : 0,
  }).format(amount);
}

const NewsUpdatesSection: React.FC<NewsUpdatesSectionProps> = ({ compact = false }) => {
  const { announcements, listings, isLoading, loadError } = useNewsUpdates();
  const exchangeRate = useExchangeRate();
  const shownAnnouncements = compact ? announcements.slice(0, 2) : announcements;
  const shownListings = compact ? listings.slice(0, 2) : listings;

  return (
    <section className={`py-14 md:py-16 ${compact ? 'bg-white' : 'min-h-[60vh] bg-light'}`}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-primary">
              <Newspaper className="h-5 w-5" />
              <span className="text-sm font-semibold uppercase tracking-wide">Habixa updates</span>
            </div>
            <h2 className={`${compact ? 'text-3xl' : 'text-3xl md:text-4xl'} font-bold text-ink`}>
              {compact ? 'Latest updates' : 'News & Updates'}
            </h2>
            {!compact && <p className="mt-2 max-w-2xl text-gray-600">Company announcements and the newest approved property listings.</p>}
          </div>
          {compact && (
            <Link to="/news" className="inline-flex items-center gap-2 font-medium text-primary hover:text-dark-green">
              All updates <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>

        <div id="daily-rate-update" className="mb-8 rounded-xl border border-primary/10 bg-white p-4 shadow-sm">
          {exchangeRate.available && exchangeRate.fetchedAt ? (
            <p className="text-sm text-gray-700">
              USD/NGN approximately {exchangeRate.rate.toLocaleString('en-NG', { maximumFractionDigits: 2 })} as of{' '}
              <time dateTime={exchangeRate.fetchedAt}>{new Date(exchangeRate.fetchedAt).toLocaleString()}</time> (estimate)
            </p>
          ) : (
            <p className="text-sm text-gray-700">
              USD/NGN rate unavailable. Default estimate: {exchangeRate.rate.toLocaleString('en-NG')} NGN per USD.
            </p>
          )}
        </div>

        {loadError && (
          <p role="alert" className="mb-6 rounded-lg bg-red-50 p-4 text-sm text-red-700">
            News & Updates could not be loaded: {loadError}
          </p>
        )}

        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <h3 className="mb-4 text-xl font-semibold text-ink">Announcements</h3>
            {isLoading ? (
              <p className="rounded-xl bg-white p-6 text-sm text-gray-500">Loading announcements…</p>
            ) : shownAnnouncements.length ? (
              <div className="space-y-4">
                {shownAnnouncements.map((announcement) => (
                  <article
                    key={announcement.id}
                    id={`announcement-${announcement.id}`}
                    className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
                  >
                    <h4 className="text-lg font-semibold text-ink">{announcement.title}</h4>
                    <time className="mt-1 block text-xs text-gray-500" dateTime={announcement.published_at}>
                      {new Date(announcement.published_at).toLocaleString()}
                    </time>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-gray-700">{announcement.body}</p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-white p-6 text-sm text-gray-500">No announcements have been published yet.</p>
            )}
          </div>

          <div>
            <h3 className="mb-4 text-xl font-semibold text-ink">Newest properties</h3>
            {isLoading ? (
              <p className="rounded-xl bg-white p-6 text-sm text-gray-500">Loading properties…</p>
            ) : shownListings.length ? (
              <div className="space-y-4">
                {shownListings.map((listing) => (
                  <Link
                    key={listing.id}
                    to={`/property/${listing.id}`}
                    className="flex gap-4 rounded-xl border border-gray-100 bg-white p-4 shadow-sm transition hover:border-primary/30 hover:shadow-md"
                  >
                    {listing.images?.[0] ? (
                      <img src={listing.images[0]} alt="" className="h-24 w-28 flex-shrink-0 rounded-lg object-cover" loading="lazy" />
                    ) : (
                      <div className="flex h-24 w-28 flex-shrink-0 items-center justify-center rounded-lg bg-primary/5 text-primary">
                        <Building2 className="h-8 w-8" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h4 className="line-clamp-2 font-semibold text-ink">{listing.title}</h4>
                      <p className="mt-1 text-sm text-gray-500">
                        {[listing.location?.city, listing.location?.state].filter(Boolean).join(', ') || 'Location unavailable'}
                      </p>
                      <p className="mt-2 text-sm font-medium text-primary">
                        {formatPrice(listing.price?.ngn, 'NGN')} <span className="text-gray-400">/</span> {formatPrice(listing.price?.usd, 'USD')}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-white p-6 text-sm text-gray-500">No approved listings are available yet.</p>
            )}
          </div>
        </div>

        {!compact && (
          <div className="mt-10">
            <a
              href={`${(import.meta.env.VITE_SUPABASE_URL || 'https://rvhnwgtqgttnfnqtsici.supabase.co').replace(/\/+$/, '')}/functions/v1/rss-feed`}
              className="inline-flex items-center gap-2 font-medium text-primary hover:text-dark-green"
            >
              Subscribe to RSS
            </a>
          </div>
        )}
      </div>
    </section>
  );
};

export default NewsUpdatesSection;
