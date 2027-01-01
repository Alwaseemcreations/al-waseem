import { createBrowserClient } from '@supabase/ssr';

// Sign-up, sign-in and password recovery run in the browser so that Supabase
// rate-limits each visitor separately, not the web server as a whole.
export const browserClient = () =>
  createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
