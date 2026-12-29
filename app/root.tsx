import { isRouteErrorResponse, Link, Links, Meta, Outlet, Scripts, ScrollRestoration } from 'react-router';
import { cloudflareContext } from '~/lib/cloudflare-context.server';
import { getSessionUser } from '~/lib/session.server';

import type { Route } from './+types/root';
import './app.css';

export const meta: Route.MetaFunction = () => [
  { title: 'Deskora — Rent or sell a desk, room, or floor' },
  {
    name: 'description',
    content:
      'A marketplace for renting or selling desks, meeting rooms, and office floors — list a space in minutes, or browse and book one near you.',
  },
];

export const links: Route.LinksFunction = () => [
  { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
];

export async function loader({ request, context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const user = await getSessionUser(env.DB, request);
  return { user: user ? { displayName: user.displayName } : null };
}

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#1e3a5f" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App({ loaderData }: Route.ComponentProps) {
  return (
    <>
      <header
        className="flex items-center justify-between border-b px-6 py-3"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <Link to="/" className="font-semibold">
          Deskora
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          {loaderData?.user ? (
            <Link to="/account">{loaderData.user.displayName}</Link>
          ) : (
            <>
              <Link to="/login">Log in</Link>
              <Link
                to="/signup"
                className="rounded-md px-3 py-1.5 font-medium text-white"
                style={{ background: 'var(--color-primary)' }}
              >
                Sign up
              </Link>
            </>
          )}
        </nav>
      </header>
      <Outlet />
      <footer className="opacity-80"><style>{`.sa-credit{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px 16px;box-sizing:border-box;width:100%;margin:12px 0 0;padding:14px 16px;border-top:1px solid rgba(127,127,127,.25);font-size:13px;line-height:1.5}.sa-credit a{color:inherit;font-weight:700;text-decoration:none;border-bottom:2px solid #ffb000}.sa-pill{border:1px solid rgba(127,127,127,.35);border-radius:999px;padding:3px 12px}.sa-center{justify-content:center;text-align:center}@media(max-width:520px){.sa-credit{justify-content:center;text-align:center} }`}</style><div className="sa-credit"><span>© {new Date().getFullYear()} · Designed &amp; developed by <a href="https://github.com/samiulAsumel" target="_blank" rel="noopener noreferrer">samiulAsumel</a></span><span className="sa-pill">Built with Claude Code</span></div></footer>
    </>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = 'Oops!';
  let details = 'An unexpected error occurred.';
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? '404' : 'Error';
    details = error.status === 404 ? 'The requested page could not be found.' : error.statusText || details;
  } else if (import.meta.env.DEV && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-3xl font-semibold">{message}</h1>
      <p style={{ color: 'var(--color-text-muted)' }}>{details}</p>
      {stack && (
        <pre className="w-full overflow-x-auto rounded-md p-4 text-left text-xs" style={{ background: 'var(--color-surface)' }}>
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
