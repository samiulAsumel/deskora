import { data, Form, Link, redirect, useSearchParams } from 'react-router';
import { z } from 'zod';
import { isThrottled, recordAuthAttempt } from '~/lib/auth-throttle.server';
import { cloudflareContext } from '~/lib/cloudflare-context.server';
import { createSession, getSessionUser, sessionCookieHeader } from '~/lib/session.server';
import { verifyCredentials } from '~/lib/users.server';
import type { Route } from './+types/login';

const schema = z.object({
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

export async function loader({ request, context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const user = await getSessionUser(env.DB, request);
  if (user) throw redirect('/account');
  return null;
}

export async function action({ request, context }: Route.ActionArgs) {
  const { env } = context.get(cloudflareContext);
  const formData = Object.fromEntries(await request.formData());
  const next = typeof formData.next === 'string' && formData.next.startsWith('/') ? formData.next : '/account';
  const parsed = schema.safeParse(formData);
  if (!parsed.success) {
    return data({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  }

  if (await isThrottled(env.DB, parsed.data.email)) {
    return data({ error: 'Too many attempts — try again in a few minutes' }, { status: 429 });
  }

  const pepper = env.PASSWORD_PEPPER ?? '';
  const user = await verifyCredentials(env.DB, pepper, parsed.data.email, parsed.data.password);
  await recordAuthAttempt(env.DB, parsed.data.email, user !== null);

  if (!user) {
    return data({ error: 'Incorrect email or password' }, { status: 401 });
  }

  const { token, expiresAt } = await createSession(env.DB, user.id, user.passwordVersion);
  return redirect(next, {
    headers: { 'Set-Cookie': sessionCookieHeader(request, token, expiresAt) },
  });
}

export default function LoginPage({ actionData }: Route.ComponentProps) {
  const [searchParams] = useSearchParams();
  const next = searchParams.get('next') ?? '';

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 px-6">
      <h1 className="text-2xl font-semibold">Log in</h1>
      <Form method="post" className="flex flex-col gap-3">
        <input type="hidden" name="next" value={next} />
        <label className="flex flex-col gap-1 text-sm">
          Email
          <input name="email" type="email" required className="rounded-md border px-3 py-2" style={{ borderColor: 'var(--color-border)' }} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Password
          <input name="password" type="password" required className="rounded-md border px-3 py-2" style={{ borderColor: 'var(--color-border)' }} />
        </label>
        {actionData?.error && <p className="text-sm text-red-500">{actionData.error}</p>}
        <button
          type="submit"
          className="rounded-md px-4 py-2 text-sm font-medium text-white"
          style={{ background: 'var(--color-primary)' }}
        >
          Log in
        </button>
      </Form>
      <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
        New here? <Link to="/signup" className="underline">Create an account</Link>
      </p>
    </main>
  );
}
