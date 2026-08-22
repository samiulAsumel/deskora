import { Link, redirect } from 'react-router';
import { cloudflareContext } from '~/lib/cloudflare-context.server';
import { listListingsBySeller } from '~/lib/listings.server';
import { requireUser } from '~/lib/require-user.server';
import { getSellerProfile } from '~/lib/users.server';
import type { Route } from './+types/sell';

const STATUS_LABEL: Record<string, string> = {
  draft: 'Pending review',
  active: 'Live',
  paused: 'Paused',
  removed: 'Removed',
};

export async function loader({ request, context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const user = await requireUser(env.DB, request);

  const sellerProfile = await getSellerProfile(env.DB, user.id);
  if (!sellerProfile) throw redirect('/account');

  const listings = await listListingsBySeller(env.DB, user.id);
  return { listings };
}

export default function SellDashboard({ loaderData }: Route.ComponentProps) {
  const { listings } = loaderData;

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-6 py-16">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">My listings</h1>
        <Link
          to="/sell/new"
          className="rounded-md px-4 py-2 text-sm font-medium text-white"
          style={{ background: 'var(--color-accent)' }}
        >
          New listing
        </Link>
      </div>

      {listings.length === 0 ? (
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
          You haven't listed anything yet.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {listings.map((listing) => (
            <li
              key={listing.id}
              className="flex items-center justify-between rounded-lg border p-4"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <div>
                <Link to={`/sell/${listing.id}`} className="font-medium underline">
                  {listing.title}
                </Link>
                <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                  {listing.category} · {listing.dealType} · ${(listing.priceMinor / 100).toFixed(2)}{' '}
                  {listing.currency}
                </p>
              </div>
              <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                {STATUS_LABEL[listing.status] ?? listing.status}
              </span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
