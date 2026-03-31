import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Singleton — one client instance to avoid duplicate auth subscriptions
const createSupabaseSingleton = () => {
    if (typeof globalThis.__supabase !== 'undefined') {
        return globalThis.__supabase;
    }
    const client = createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            // Bypass Navigator LockManager entirely — prevents the 10s timeout
            // when multiple components call getUser() simultaneously
            lock: async (_name, _acquireTimeout, fn) => fn(),
        },
    });
    globalThis.__supabase = client;
    return client;
};

export const supabase = createSupabaseSingleton();

