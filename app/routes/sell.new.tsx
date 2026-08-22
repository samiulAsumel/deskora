import { data, Form, redirect } from 'react-router';
import { z } from 'zod';
import { cloudflareContext } from '~/lib/cloudflare-context.server';
import { createListing } from '~/lib/listings.server';
import { requireUser } from '~/lib/require-user.server';
import { getSellerProfile } from '~/lib/users.server';
import type { Route } from './+types/sell.new';

const schema = z.object({
  category: z.enum(['desk', 'room', 'floor']),
  dealType: z.enum(['rent', 'sale']),
  title: z.string().trim().min(1, 'Title is required').max(120),
  description: z.string().trim().max(4000).default(''),
  price: z.coerce.number().positive('Price must be greater than 0'),
  currency: z.enum(['USD', 'EUR', 'BDT']).default('USD'),
  locationText: z.string().trim().min(1, 'Location is required').max(200),
  conditionNotes: z.string().trim().max(1000).optional(),
  stockQuantity: z.coerce.number().int().positive().optional(),
});

export async function loader({ request, context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const user = await requireUser(env.DB, request);
  const sellerProfile = await getSellerProfile(env.DB, user.id);
  if (!sellerProfile) throw redirect('/account');
  return null;
}

export async function action({ request, context }: Route.ActionArgs) {
  const { env } = context.get(cloudflareContext);
  const user = await requireUser(env.DB, request);
  const sellerProfile = await getSellerProfile(env.DB, user.id);
  if (!sellerProfile) throw redirect('/account');

  const formData = Object.fromEntries(await request.formData());
  const parsed = schema.safeParse(formData);
  if (!parsed.success) {
    return data({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  }

  const listingId = await createListing(env.DB, {
    sellerId: user.id,
    category: parsed.data.category,
    dealType: parsed.data.dealType,
    title: parsed.data.title,
    description: parsed.data.description,
    priceMinor: Math.round(parsed.data.price * 100),
    currency: parsed.data.currency,
    locationText: parsed.data.locationText,
    conditionNotes: parsed.data.conditionNotes ?? null,
    stockQuantity: parsed.data.dealType === 'sale' ? (parsed.data.stockQuantity ?? 1) : null,
  });

  return redirect(`/sell/${listingId}`);
}

export default function NewListing({ actionData }: Route.ComponentProps) {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-4 px-6 py-16">
      <h1 className="text-2xl font-semibold">List a space</h1>
      <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
        New listings need admin approval before they show up in search.
      </p>

      <Form method="post" className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-sm">
            Category
            <select name="category" required className="rounded-md border px-3 py-2" style={{ borderColor: 'var(--color-border)' }}>
              <option value="desk">Desk</option>
              <option value="room">Room</option>
              <option value="floor">Floor</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Deal type
            <select name="dealType" required className="rounded-md border px-3 py-2" style={{ borderColor: 'var(--color-border)' }}>
              <option value="rent">Rent</option>
              <option value="sale">Sale</option>
            </select>
          </label>
        </div>

        <label className="flex flex-col gap-1 text-sm">
          Title
          <input name="title" required maxLength={120} className="rounded-md border px-3 py-2" style={{ borderColor: 'var(--color-border)' }} />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Description
          <textarea name="description" rows={4} className="rounded-md border px-3 py-2" style={{ borderColor: 'var(--color-border)' }} />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-sm">
            Price
            <input name="price" type="number" step="0.01" min="0.01" required className="rounded-md border px-3 py-2" style={{ borderColor: 'var(--color-border)' }} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Currency
            <select name="currency" className="rounded-md border px-3 py-2" style={{ borderColor: 'var(--color-border)' }}>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="BDT">BDT</option>
            </select>
          </label>
        </div>

        <label className="flex flex-col gap-1 text-sm">
          Location
          <input name="locationText" required placeholder="e.g. Gulshan-2, Dhaka" className="rounded-md border px-3 py-2" style={{ borderColor: 'var(--color-border)' }} />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Condition / notes (optional)
          <input name="conditionNotes" className="rounded-md border px-3 py-2" style={{ borderColor: 'var(--color-border)' }} />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          Quantity available (sale listings only)
          <input name="stockQuantity" type="number" min="1" step="1" defaultValue={1} className="rounded-md border px-3 py-2" style={{ borderColor: 'var(--color-border)' }} />
        </label>

        {actionData?.error && <p className="text-sm text-red-500">{actionData.error}</p>}

        <button
          type="submit"
          className="rounded-md px-4 py-2 text-sm font-medium text-white"
          style={{ background: 'var(--color-primary)' }}
        >
          Create listing
        </button>
      </Form>
    </main>
  );
}
