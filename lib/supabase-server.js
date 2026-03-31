import { createClient } from '@supabase/supabase-js';

/**
 * Creates a Supabase client for server-side use.
 * Optionally pass an auth token to make user-authenticated requests.
 */
export function createServerClient(authToken) {
    const options = authToken
        ? { global: { headers: { Authorization: `Bearer ${authToken}` } } }
        : {};
    return createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
        options
    );
}
