import { type RouteConfig, index, route } from '@react-router/dev/routes';

// Browse/search, listing detail (SSR), checkout land in M2-M6.
export default [
  index('routes/home.tsx'),
  route('signup', 'routes/signup.tsx'),
  route('login', 'routes/login.tsx'),
  route('logout', 'routes/logout.tsx'),
  route('account', 'routes/account.tsx'),
] satisfies RouteConfig;
