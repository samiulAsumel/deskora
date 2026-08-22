import { Form, Link } from 'react-router';
import { cloudflareContext } from '~/lib/cloudflare-context.server';
import { requireUser } from '~/lib/require-user.server';
import { becomeSeller, getSellerProfile } from '~/lib/users.server';
import type { Route } from './+types/account';

export async function loader({ request, context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const user = await requireUser(env.DB, request);
  const sellerProfile = await getSellerProfile(env.DB, user.id);
  return { user, sellerProfile };
}

export async function action({ request, context }: Route.ActionArgs) {
  const { env } = context.get(cloudflareContext);
  const user = await requireUser(env.DB, request);
  const formData = await request.formData();

  if (formData.get('intent') === 'become-seller') {
    await becomeSeller(env.DB, user.id);
  }

  return null;
}

export default function Account({ loaderData }: Route.ComponentProps) {
  const { user, sellerProfile } = loaderData;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-6 py-16">
      <div>
        <h1 className="text-2xl font-semibold">{user.displayName}</h1>
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{user.email}</p>
      </div>

      <section className="rounded-lg border p-4" style={{ borderColor: 'var(--color-border)' }}>
        <h2 className="font-medium">Selling on Deskora</h2>
        {sellerProfile ? (
          <>
            <p className="mt-2 text-sm" style={{ color: 'var(--color-text-muted)' }}>
              {sellerProfile.stripeOnboardingComplete
                ? 'Your seller account is set up.'
                : 'Payout setup (Stripe Connect) lands in M5 — you can still create listings now.'}
            </p>
            <Link
              to="/sell"
              className="mt-3 inline-block rounded-md px-4 py-2 text-sm font-medium text-white"
              style={{ background: 'var(--color-accent)' }}
            >
              My listings
            </Link>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm" style={{ color: 'var(--color-text-muted)' }}>
              List a desk, room, or floor to rent or sell.
            </p>
            <Form method="post" className="mt-3">
              <input type="hidden" name="intent" value="become-seller" />
              <button
                type="submit"
                className="rounded-md px-4 py-2 text-sm font-medium text-white"
                style={{ background: 'var(--color-accent)' }}
              >
                Become a seller
              </button>
            </Form>
          </>
        )}
      </section>

      <Form method="post" action="/logout">
        <button type="submit" className="text-sm underline" style={{ color: 'var(--color-text-muted)' }}>
          Log out
        </button>
      </Form>
    </main>
  );
}
