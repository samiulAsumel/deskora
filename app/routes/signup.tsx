import { data, Form, Link, redirect } from 'react-router';
import { z } from 'zod';
import { cloudflareContext } from '~/lib/cloudflare-context.server';
import { createSession, getSessionUser, sessionCookieHeader } from '~/lib/session.server';
import { createUser, getUserByEmail } from '~/lib/users.server';
import type { Route } from './+types/signup';

const schema = z.object({
  displayName: z.string().trim().min(1, 'Name is required').max(80),
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(200),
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
  const parsed = schema.safeParse(formData);
  if (!parsed.success) {
    return data({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  }

  const existing = await getUserByEmail(env.DB, parsed.data.email);
  if (existing) {
    return data({ error: 'An account with that email already exists' }, { status: 409 });
  }

  const pepper = env.PASSWORD_PEPPER ?? '';
  const user = await createUser(env.DB, pepper, parsed.data.email, parsed.data.password, parsed.data.displayName);
  const { token, expiresAt } = await createSession(env.DB, user.id, user.passwordVersion);

  return redirect('/account', {
    headers: { 'Set-Cookie': sessionCookieHeader(request, token, expiresAt) },
  });
}

export default function Signup({ actionData }: Route.ComponentProps) {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 px-6">
      <h1 className="text-2xl font-semibold">Create your account</h1>
      <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
        One account, two hats — you can browse and book, or list a space to
        rent or sell, whenever you're ready.
      </p>
      <Form method="post" className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Name
          <input name="displayName" required className="rounded-md border px-3 py-2" style={{ borderColor: 'var(--color-border)' }} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Email
          <input name="email" type="email" required className="rounded-md border px-3 py-2" style={{ borderColor: 'var(--color-border)' }} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Password
          <input name="password" type="password" required minLength={8} className="rounded-md border px-3 py-2" style={{ borderColor: 'var(--color-border)' }} />
        </label>
        {actionData?.error && <p className="text-sm text-red-500">{actionData.error}</p>}
        <button
          type="submit"
          className="rounded-md px-4 py-2 text-sm font-medium text-white"
          style={{ background: 'var(--color-primary)' }}
        >
          Sign up
        </button>
      </Form>
      <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
        Already have an account? <Link to="/login" className="underline">Log in</Link>
      </p>
    </main>
  );
}
