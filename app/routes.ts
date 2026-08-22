import { type RouteConfig, index, route } from '@react-router/dev/routes';

// Public search/browse + SSR listing detail page land in M3.
export default [
  index('routes/home.tsx'),
  route('signup', 'routes/signup.tsx'),
  route('login', 'routes/login.tsx'),
  route('logout', 'routes/logout.tsx'),
  route('account', 'routes/account.tsx'),
  route('sell', 'routes/sell.tsx'),
  route('sell/new', 'routes/sell.new.tsx'),
  route('sell/:listingId', 'routes/sell.$listingId.tsx'),
  route('admin/listings', 'routes/admin.listings.tsx'),
  route('media/*', 'routes/media.tsx'),
] satisfies RouteConfig;
