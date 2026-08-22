import type { Config } from '@react-router/dev/config';

export default {
  // Listing detail pages must be real HTML on first response — Google
  // indexing and link-preview cards (WhatsApp/Facebook/X) both fetch the
  // page without executing JS. SPA mode would ship an empty <div id="root">.
  ssr: true,
} satisfies Config;
