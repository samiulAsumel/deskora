import { Form } from 'react-router';
import { cloudflareContext } from '~/lib/cloudflare-context.server';
import { listListingsByStatus, setListingStatus } from '~/lib/listings.server';
import { requireAdmin } from '~/lib/require-admin.server';
import type { Route } from './+types/admin.listings';

export async function loader({ request, context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  await requireAdmin(env.DB, request);
  const pending = await listListingsByStatus(env.DB, 'draft');
  return { pending };
}

export async function action({ request, context }: Route.ActionArgs) {
  const { env } = context.get(cloudflareContext);
  await requireAdmin(env.DB, request);

  const formData = await request.formData();
  const listingId = String(formData.get('listingId'));
  const intent = formData.get('intent');

  if (intent === 'approve') {
    await setListingStatus(env.DB, listingId, 'active');
  } else if (intent === 'reject') {
    await setListingStatus(env.DB, listingId, 'removed');
  }

  return null;
}

export default function AdminListings({ loaderData }: Route.ComponentProps) {
  const { pending } = loaderData;

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold">Listing moderation</h1>

      {pending.length === 0 ? (
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
          Nothing pending review.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {pending.map((listing) => (
            <li
              key={listing.id}
              className="flex items-center justify-between rounded-lg border p-4"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <div>
                <p className="font-medium">{listing.title}</p>
                <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                  {listing.category} · {listing.dealType} · {listing.locationText} · $
                  {(listing.priceMinor / 100).toFixed(2)} {listing.currency}
                </p>
              </div>
              <div className="flex gap-2">
                <Form method="post">
                  <input type="hidden" name="listingId" value={listing.id} />
                  <input type="hidden" name="intent" value="approve" />
                  <button type="submit" className="rounded-md bg-green-600 px-3 py-1.5 text-sm font-medium text-white">
                    Approve
                  </button>
                </Form>
                <Form method="post">
                  <input type="hidden" name="listingId" value={listing.id} />
                  <input type="hidden" name="intent" value="reject" />
                  <button type="submit" className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white">
                    Reject
                  </button>
                </Form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
