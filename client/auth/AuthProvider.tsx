import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import {
  getAuthRedirectUrl,
  hasBrowserSupabaseConfig,
  supabase,
} from "@/lib/supabase";
import { readOAuthCallbackError } from "@/lib/auth-config";
import {
  ANDROID_AUTH_CALLBACK,
  isAndroidCompanion,
  takeAndroidAuthCallback,
} from "@/lib/android-companion";
import { clearGuestPracticeSession } from "@/lib/guest-practice-store";

type AuthContextValue = {
  configured: boolean;
  loading: boolean;
  user: User | null;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

type SessionValidation = {
  approved: boolean;
  status: number;
  message: string | null;
};

async function validateOwnerSession(
  session: Session,
): Promise<SessionValidation> {
  const response = await fetch("/api/auth/session", {
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  let message: string | null = null;
  try {
    const body = (await response.json()) as { error?: unknown };
    if (typeof body.error === "string") message = body.error;
  } catch {
    // The status code below still gives the user an actionable fallback.
  }
  return { approved: response.ok, status: response.status, message };
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "object" && error && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  return fallback;
}

function sessionErrorMessage(validation: SessionValidation): string {
  if (validation.status === 403) {
    return (
      validation.message ??
      "This application is restricted to the approved Google account."
    );
  }
  if (validation.status === 503) {
    return "Google login is not fully configured on this deployment. Check the Vercel auth environment variables and redeploy.";
  }
  return validation.message ?? "Unable to verify the Google account right now.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(hasBrowserSupabaseConfig);
  const [error, setError] = useState<string | null>(() =>
    typeof window === "undefined"
      ? null
      : readOAuthCallbackError(window.location),
  );

  useEffect(() => {
    if (!supabase) return;
    let active = true;

    const acceptSession = async (nextSession: Session | null) => {
      if (!nextSession) {
        if (active) {
          setSession(null);
          setLoading(false);
        }
        return;
      }
      setLoading(true);
      try {
        const validation = await validateOwnerSession(nextSession);
        if (!active) return;
        if (!validation.approved) {
          await supabase.auth.signOut();
          setSession(null);
          setError(sessionErrorMessage(validation));
        } else {
          clearGuestPracticeSession();
          setSession(nextSession);
          setError(null);
        }
      } catch {
        if (active) {
          await supabase.auth.signOut();
          setSession(null);
          setError("Unable to verify the Google account right now.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void supabase.auth
      .getSession()
      .then(({ data }) => acceptSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      void acceptSession(nextSession);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !isAndroidCompanion()) return;
    const handleCallback = () => {
      const callback = takeAndroidAuthCallback();
      if (!callback) return;
      if (callback.error) {
        setError(callback.error);
      } else if (callback.code) {
        void supabase.auth
          .exchangeCodeForSession(callback.code)
          .then(({ error }) => {
            if (error) setError(error.message);
          })
          .catch((error: unknown) =>
            setError(errorMessage(error, "Unable to finish sign-in.")),
          );
      }
    };
    window.addEventListener("scrabble-android-auth", handleCallback);
    handleCallback();
    return () =>
      window.removeEventListener("scrabble-android-auth", handleCallback);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      configured: hasBrowserSupabaseConfig,
      loading,
      user: session?.user ?? null,
      error,
      signInWithGoogle: async () => {
        if (!supabase) {
          setError("Google login is not configured for this deployment.");
          return;
        }
        setError(null);
        try {
          const android = isAndroidCompanion();
          const { data, error: signInError } =
            await supabase.auth.signInWithOAuth({
              provider: "google",
              options: {
                redirectTo: android
                  ? ANDROID_AUTH_CALLBACK
                  : getAuthRedirectUrl(),
                skipBrowserRedirect: android,
                queryParams: { prompt: "select_account" },
              },
            });
          if (signInError) setError(signInError.message);
          else if (android && data.url) window.location.assign(data.url);
        } catch (signInError) {
          setError(
            errorMessage(
              signInError,
              "Unable to start Google sign-in. Please try again.",
            ),
          );
        }
      },
      signOut: async () => {
        if (!supabase) return;
        const { error: signOutError } = await supabase.auth.signOut();
        if (signOutError) setError(signOutError.message);
      },
    }),
    [error, loading, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
