// Authentication state for the whole app, powered by Supabase Auth.
//
// Flow:
//   1. The browser signs up / signs in with Supabase and receives a session
//      (a short-lived access token that Supabase refreshes automatically).
//   2. We call GET /api/auth/me with that token. The backend verifies it and
//      returns (or creates) the user's TripWise profile and preferences.
//   3. Pages read `user`, `preferences` and `isAuthenticated` from here.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getMe, updateMe } from "../lib/api.js";
import { isSupabaseConfigured, supabase } from "../lib/supabase.js";
import { validateEmail, validatePassword } from "../lib/validation.js";

export const DEFAULT_PREFERENCES = {
  homeCurrency: "USD",
  travelStyles: [],
  activities: [],
  dietary: [],
  accommodation: "",
  avoid: [],
};

const NOT_CONFIGURED = "Sign-in isn't set up yet. Add your Supabase keys to frontend/.env.";

// Supabase error codes, translated into plain language.
const FRIENDLY_ERRORS = {
  invalid_credentials: "Email or password is incorrect.",
  email_not_confirmed: "Please confirm your email first. Check your inbox for the link.",
  user_already_exists: "An account with this email already exists. Sign in instead.",
  weak_password: "Choose a stronger password (at least 8 characters).",
  over_email_send_rate_limit: "Too many emails sent. Please wait a minute and try again.",
  over_request_rate_limit: "Too many attempts. Please wait a minute and try again.",
};

function friendly(error) {
  return FRIENDLY_ERRORS[error?.code] ?? error?.message ?? "Something went wrong. Please try again.";
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // undefined = still checking for a saved session; null = signed out.
  const [session, setSession] = useState(isSupabaseConfigured ? undefined : null);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState(null);
  const [profileAttempt, setProfileAttempt] = useState(0);

  // Restore the saved session and listen for sign-in / sign-out / token refresh.
  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) setSession(data.session ?? null);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
      // Keep this callback synchronous: Supabase advises against awaiting
      // other Supabase calls inside it.
      setSession(newSession ?? null);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  // Load the TripWise profile whenever a different user signs in.
  const userId = session?.user?.id ?? null;
  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setProfileError(null);
      return undefined;
    }
    const controller = new AbortController();
    setProfileError(null);
    getMe({ signal: controller.signal })
      .then((p) => setProfile(p))
      .catch((err) => {
        if (err.name !== "AbortError") setProfileError(err);
      });
    return () => controller.abort();
  }, [userId, profileAttempt]);

  const signUp = useCallback(async ({ name, email, password }) => {
    if (!supabase) throw new Error(NOT_CONFIGURED);
    const problem =
      (!name.trim() && "Please enter your name.") || validateEmail(email) || validatePassword(password);
    if (problem) throw new Error(problem);

    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: { name: name.trim() }, // stored in Supabase as user_metadata.name
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });
    if (error) throw new Error(friendly(error));
    // With email confirmation on (Supabase's default), there is no session until
    // the user clicks the link in their inbox.
    return { needsEmailConfirmation: !data.session };
  }, []);

  const signIn = useCallback(async ({ email, password }) => {
    if (!supabase) throw new Error(NOT_CONFIGURED);
    const problem = validateEmail(email) || (!password && "Password is required.");
    if (problem) throw new Error(problem);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw new Error(friendly(error));
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    setProfile(null);
  }, []);

  const updateProfile = useCallback(async ({ name, preferences }) => {
    const updated = await updateMe({ name, preferences });
    setProfile(updated);
    return updated;
  }, []);

  const retryProfile = useCallback(() => setProfileAttempt((n) => n + 1), []);

  const value = useMemo(() => {
    const loading = session === undefined || Boolean(userId && !profile && !profileError);
    return {
      isConfigured: isSupabaseConfigured,
      loading,
      isAuthenticated: Boolean(userId && profile),
      user: profile
        ? { id: profile.id, name: profile.name, email: profile.email, createdAt: profile.createdAt }
        : null,
      preferences: { ...DEFAULT_PREFERENCES, ...(profile?.preferences ?? {}) },
      profileError,
      retryProfile,
      signUp,
      signIn,
      signOut,
      updateProfile,
    };
  }, [session, userId, profile, profileError, retryProfile, signUp, signIn, signOut, updateProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
