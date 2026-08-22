import { data, Form } from 'react-router';
import { cloudflareContext } from '~/lib/cloudflare-context.server';
import {
  addListingImage,
  getListingById,
  getListingImages,
  getStockQuantity,
} from '~/lib/listings.server';
import { requireUser } from '~/lib/require-user.server';
import { ImageValidationError, uploadListingImage } from '~/lib/r2-upload.server';
import type { Route } from './+types/sell.$listingId';

const STATUS_LABEL: Record<string, string> = {
  draft: 'Pending review — an admin needs to approve this before it’s public',
  active: 'Live — visible in search',
  paused: 'Paused — hidden from search',
  removed: 'Removed',
};

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const user = await requireUser(env.DB, request);

  const listing = await getListingById(env.DB, params.listingId);
  if (!listing || listing.sellerId !== user.id) {
    throw data('Listing not found', { status: 404 });
  }

  const [images, stock] = await Promise.all([
    getListingImages(env.DB, listing.id),
    getStockQuantity(env.DB, listing.id),
  ]);

  // R2 is temporarily disabled on this account (see wrangler.jsonc) — show
  // the UI as read-only for photos rather than letting an upload attempt
  // fail with a confusing error.
  return { listing, images, stock, photosEnabled: Boolean(env.LISTING_IMAGES) };
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const { env } = context.get(cloudflareContext);
  const user = await requireUser(env.DB, request);

  const listing = await getListingById(env.DB, params.listingId);
  if (!listing || listing.sellerId !== user.id) {
    throw data('Listing not found', { status: 404 });
  }

  if (!env.LISTING_IMAGES) {
    return data(
      { error: 'Photo uploads are temporarily unavailable — check back soon' },
      { status: 503 }
    );
  }

  const formData = await request.formData();
  const files = formData.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) {
    return data({ error: 'Choose at least one photo' }, { status: 400 });
  }

  const existing = await getListingImages(env.DB, listing.id);
  let sortOrder = existing.length;

  for (const file of files) {
    try {
      const key = await uploadListingImage(env.LISTING_IMAGES, listing.id, file);
      await addListingImage(env.DB, listing.id, key, sortOrder++);
    } catch (err) {
      if (err instanceof ImageValidationError) {
        return data({ error: err.message }, { status: 400 });
      }
      throw err;
    }
  }

  return { ok: true };
}

export default function ManageListing({ loaderData, actionData }: Route.ComponentProps) {
  const { listing, images, stock, photosEnabled } = loaderData;

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-6 px-6 py-16">
      <div>
        <h1 className="text-2xl font-semibold">{listing.title}</h1>
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
          {STATUS_LABEL[listing.status] ?? listing.status}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <dt style={{ color: 'var(--color-text-muted)' }}>Category</dt>
        <dd>{listing.category}</dd>
        <dt style={{ color: 'var(--color-text-muted)' }}>Deal type</dt>
        <dd>{listing.dealType}</dd>
        <dt style={{ color: 'var(--color-text-muted)' }}>Price</dt>
        <dd>
          {(listing.priceMinor / 100).toFixed(2)} {listing.currency}
        </dd>
        <dt style={{ color: 'var(--color-text-muted)' }}>Location</dt>
        <dd>{listing.locationText}</dd>
        {stock && (
          <>
            <dt style={{ color: 'var(--color-text-muted)' }}>Stock</dt>
            <dd>
              {stock.available} / {stock.total} available
            </dd>
          </>
        )}
      </dl>

      <section className="flex flex-col gap-3">
        <h2 className="font-medium">Photos</h2>
        {images.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {images.map((img) => (
              <img
                key={img.id}
                src={`/media/${img.r2Key}`}
                alt=""
                className="aspect-square rounded-md object-cover"
                style={{ background: 'var(--color-surface)' }}
              />
            ))}
          </div>
        )}
        {photosEnabled ? (
          <Form method="post" encType="multipart/form-data" className="flex flex-col gap-2">
            <input type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple />
            {actionData && 'error' in actionData && (
              <p className="text-sm text-red-500">{actionData.error}</p>
            )}
            <button
              type="submit"
              className="w-fit rounded-md px-4 py-2 text-sm font-medium text-white"
              style={{ background: 'var(--color-primary)' }}
            >
              Upload photos
            </button>
          </Form>
        ) : (
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            Photo uploads are temporarily unavailable — check back soon.
          </p>
        )}
      </section>
    </main>
  );
}
