import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isLocalOrigin, resolveAuthRedirectUrl } from "./auth-config";
import { isAndroidCompanion } from "./android-companion";

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
const configuredAuthRedirectUrl =
  import.meta.env.VITE_AUTH_REDIRECT_URL ||
  (import.meta.env.PROD ? "https://scrabble-analyzer.vercel.app" : undefined);
const productionAuthRedirectUrl = "https://scrabble-analyzer.vercel.app";

export const hasBrowserSupabaseConfig = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = hasBrowserSupabaseConfig
  ? createClient(
      url!,
      anonKey!,
      isAndroidCompanion()
        ? { auth: { flowType: "pkce", detectSessionInUrl: false } }
        : undefined,
    )
  : null;

export function getAuthRedirectUrl(): string {
  const currentOrigin = window.location.origin;
  return resolveAuthRedirectUrl(
    configuredAuthRedirectUrl ||
      (isLocalOrigin(currentOrigin) ? productionAuthRedirectUrl : undefined),
    currentOrigin,
  );
}
