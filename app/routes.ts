import { type RouteConfig, index } from '@react-router/dev/routes';

// Browse/search, listing detail (SSR), auth, dashboards, checkout land in
// M1-M6. This is the M0' scaffold proving SSR + D1 + Tailwind wire up.
export default [index('routes/home.tsx')] satisfies RouteConfig;
