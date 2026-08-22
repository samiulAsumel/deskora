import { redirect } from 'react-router';
import { cloudflareContext } from '~/lib/cloudflare-context.server';
import { clearSessionCookieHeader, destroySessionByToken, getSessionToken } from '~/lib/session.server';
import type { Route } from './+types/logout';

// Resource route — POST only, no UI. Forms submit here to log out.
export async function action({ request, context }: Route.ActionArgs) {
  const { env } = context.get(cloudflareContext);
  const token = getSessionToken(request);
  if (token) await destroySessionByToken(env.DB, token);

  return redirect('/', { headers: { 'Set-Cookie': clearSessionCookieHeader(request) } });
}
