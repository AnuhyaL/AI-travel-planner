// The Supabase client used for sign-up, sign-in and sign-out in the browser.
// Only PUBLIC values are used here (project URL + publishable/anon key).
// Data access always goes through our FastAPI backend, never straight to the database.

import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(url && key);

export const supabase = isSupabaseConfigured
  ? createClient(url, key, {
      auth: {
        persistSession: true, // stay signed in after a refresh
        autoRefreshToken: true, // renew the short-lived access token automatically
        detectSessionInUrl: true, // finish sign-in after clicking the email confirmation link
      },
    })
  : null;
