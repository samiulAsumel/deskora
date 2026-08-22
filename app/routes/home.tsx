import { Building2 } from 'lucide-react';
import { cloudflareContext } from '~/lib/cloudflare-context.server';
import { getActiveListingCount } from '~/lib/db.server';
import type { Route } from './+types/home';

export async function loader({ context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const activeListingCount = await getActiveListingCount(env.DB);
  return { activeListingCount };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <div
        className="flex h-16 w-16 items-center justify-center rounded-lg"
        style={{ background: 'var(--color-primary)' }}
      >
        <Building2 className="h-8 w-8 text-white" />
      </div>
      <h1 className="text-3xl font-semibold">Deskora</h1>
      <p className="max-w-md text-sm" style={{ color: 'var(--color-text-muted)' }}>
        Rent or sell a desk, meeting room, or office floor. Browse, search,
        seller dashboards, and checkout land in the next milestones.
      </p>
      <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
        Active listings (server-rendered, live from D1):{' '}
        <span className="font-semibold">{loaderData.activeListingCount}</span>
      </p>
    </main>
  );
}
