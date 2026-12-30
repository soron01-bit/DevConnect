"use client";

import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { validatePasswordPolicy } from "@/lib/utils/passwordPolicy";
import type { AuthResult, AuthUser, LoginCredentials, SignupPayload } from "@/types";

const REMEMBER_PREF_KEY = "devconnect_remember_me";
const EPHEMERAL_SESSION_KEY = "devconnect_ephemeral_active";

function setRememberPreference(rememberMe: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(REMEMBER_PREF_KEY, rememberMe ? "true" : "false");
    if (rememberMe) {
      window.sessionStorage.removeItem(EPHEMERAL_SESSION_KEY);
    } else {
      window.sessionStorage.setItem(EPHEMERAL_SESSION_KEY, "1");
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

function getRememberPreference(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(REMEMBER_PREF_KEY) !== "false";
  } catch {
    return true;
  }
}

function mapSupabaseUser(user: User, profile?: { full_name?: string | null; username?: string | null } | null): AuthUser {
  const metadata = user.user_metadata ?? {};
  const providerRaw = user.app_metadata?.provider;

  return {
    id: user.id,
    email: user.email ?? "",
    fullName:
      profile?.full_name ||
      (typeof metadata.full_name === "string" ? metadata.full_name : undefined) ||
      (typeof metadata.name === "string" ? metadata.name : undefined),
    username:
      profile?.username ||
      (typeof metadata.username === "string" ? metadata.username : undefined),
    provider: providerRaw === "google" ? "google" : "email",
    rememberMe: getRememberPreference(),
  };
}

async function fetchProfileSafely(userId: string) {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("full_name, username")
      .eq("id", userId)
      .maybeSingle();

    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

async function syncProfileSafely(user: User, fullName?: string, username?: string) {
  try {
    const supabase = createClient();
    await supabase.from("profiles").upsert(
      {
        id: user.id,
        full_name: fullName ?? user.user_metadata?.full_name ?? null,
        username: username ? username.toLowerCase() : user.user_metadata?.username ?? null,
        email: user.email ?? null,
      },
      { onConflict: "id" }
    );
  } catch {
    // Gracefully skip if profiles SQL migration has not been executed yet
  }
}

export async function getCurrentSessionUser(): Promise<AuthUser | null> {
  try {
    if (typeof window !== "undefined") {
      const remember = window.localStorage.getItem(REMEMBER_PREF_KEY);
      const ephemeralActive = window.sessionStorage.getItem(EPHEMERAL_SESSION_KEY);
      if (remember === "false" && ephemeralActive !== "1") {
        const supabase = createClient();
        await supabase.auth.signOut();
        window.localStorage.removeItem(REMEMBER_PREF_KEY);
        return null;
      }
    }

    const supabase = createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) return null;

    const profile = await fetchProfileSafely(user.id);
    return mapSupabaseUser(user, profile);
  } catch {
    return null;
  }
}

export async function signInWithEmail(
  credentials: LoginCredentials
): Promise<AuthResult> {
  const email = credentials.email.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, error: "Please enter a valid email address." };
  }

  if (credentials.password.length < 6) {
    return { success: false, error: "Password must be at least 6 characters." };
  }

  try {
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: credentials.password,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    if (!data.user) {
      return { success: false, error: "Unable to complete sign-in." };
    }

    setRememberPreference(credentials.rememberMe);
    const profile = await fetchProfileSafely(data.user.id);
    const mapped = mapSupabaseUser(data.user, profile);

    return {
      success: true,
      user: { ...mapped, rememberMe: credentials.rememberMe },
      message: credentials.rememberMe
        ? "Signed in. Your session will remain active on this device."
        : "Signed in for this browser session.",
    };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Network error while connecting to Supabase.",
    };
  }
}

export async function signUpWithEmail(
  payload: SignupPayload
): Promise<AuthResult> {
  const email = payload.email.trim().toLowerCase();
  const username = payload.username.trim().toLowerCase();
  const fullName = payload.fullName.trim();

  try {
    const supabase = createClient();

    // Check username availability if profiles table is already migrated
    try {
      const { data: existingUsername } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", username)
        .maybeSingle();

      if (existingUsername) {
        return {
          success: false,
          error: `The username @${username} is already taken.`,
        };
      }
    } catch {
      // Ignore if profiles table is not migrated yet
    }

    const redirectTo =
      typeof window !== "undefined"
        ? `${window.location.origin}/auth/callback`
        : undefined;

    const { data, error } = await supabase.auth.signUp({
      email,
      password: payload.password,
      options: {
        data: {
          full_name: fullName,
          username,
        },
        emailRedirectTo: redirectTo,
      },
    });

    if (error) {
      return { success: false, error: error.message };
    }

    if (!data.user) {
      return { success: false, error: "Could not create your account." };
    }

    // Supabase returns empty identities if the email is already registered when email confirmation is on
    if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return {
        success: false,
        error: "An account with this email already exists. Try signing in instead.",
      };
    }

    // Email confirmation required (no session returned yet)
    if (!data.session) {
      return {
        success: true,
        confirmationRequired: true,
        message: `Verification code sent to ${email}. Enter the code below to activate your account.`,
      };
    }

    await syncProfileSafely(data.user, fullName, username);
    setRememberPreference(true);

    return {
      success: true,
      user: mapSupabaseUser(data.user, { full_name: fullName, username }),
      message: `Welcome to DevConnect, @${username}. Your account is live.`,
    };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Network error while creating your account.",
    };
  }
}

export async function verifySignupCode(
  email: string,
  code: string,
  fullName?: string,
  username?: string
): Promise<AuthResult> {
  const normalized = email.trim().toLowerCase();
  const cleanCode = code.replace(/\s+/g, "");

  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { success: false, error: "Enter the email address you signed up with." };
  }
  if (!/^\d{6,8}$/.test(cleanCode)) {
    return {
      success: false,
      error: "Enter the 6-to-8 digit verification code sent to your email.",
    };
  }

  try {
    const supabase = createClient();
    const { data, error } = await supabase.auth.verifyOtp({
      email: normalized,
      token: cleanCode,
      type: "signup",
    });

    if (error || !data.user) {
      return {
        success: false,
        error:
          error?.message ||
          "Invalid or expired verification code. Request a new code and try again.",
      };
    }

    const cleanUsername = username?.trim().toLowerCase() || undefined;
    await syncProfileSafely(data.user, fullName?.trim() || undefined, cleanUsername);
    setRememberPreference(true);

    return {
      success: true,
      user: mapSupabaseUser(data.user, {
        full_name: fullName?.trim(),
        username: cleanUsername,
      }),
      message: "Email verified! Setting up your DevConnect workspace...",
    };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Could not verify email code.",
    };
  }
}

export async function resendSignupCode(email: string): Promise<AuthResult> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { success: false, error: "Enter a valid email address first." };
  }

  try {
    const supabase = createClient();
    const redirectTo =
      typeof window !== "undefined"
        ? `${window.location.origin}/auth/callback`
        : undefined;

    const { error } = await supabase.auth.resend({
      type: "signup",
      email: normalized,
      options: { emailRedirectTo: redirectTo },
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return {
      success: true,
      message: `A fresh verification code has been sent to ${normalized}.`,
    };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Could not resend verification code.",
    };
  }
}

export async function continueWithGoogle(): Promise<AuthResult> {
  try {
    const supabase = createClient();
    const redirectTo =
      typeof window !== "undefined"
        ? `${window.location.origin}/auth/callback`
        : undefined;

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
      },
    });

    if (error) {
      return {
        success: false,
        error: error.message.toLowerCase().includes("provider")
          ? "Google Sign-In is not enabled in your Supabase Auth providers yet."
          : error.message,
      };
    }

    return {
      success: true,
      message: "Redirecting to Google sign-in...",
    };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Could not start Google OAuth.",
    };
  }
}

export async function requestPasswordReset(email: string): Promise<AuthResult> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return {
      success: false,
      error: "Enter a valid email address to receive a recovery link.",
    };
  }

  try {
    const supabase = createClient();
    const redirectTo =
      typeof window !== "undefined"
        ? `${window.location.origin}/auth/callback?next=/reset-password`
        : undefined;

    const { error } = await supabase.auth.resetPasswordForEmail(normalized, {
      redirectTo,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return {
      success: true,
      message: `If an account exists for ${normalized}, a unique recovery code has been sent to your inbox.`,
    };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Could not send recovery email.",
    };
  }
}

export async function verifyRecoveryCode(
  email: string,
  code: string
): Promise<AuthResult> {
  const normalized = email.trim().toLowerCase();
  const cleanCode = code.replace(/\s+/g, "");

  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { success: false, error: "Enter the email address used for recovery." };
  }
  if (!/^\d{6,8}$/.test(cleanCode)) {
    return {
      success: false,
      error: "Enter the 6-to-8 digit unique code from your recovery email.",
    };
  }

  try {
    const supabase = createClient();
    const { data, error } = await supabase.auth.verifyOtp({
      email: normalized,
      token: cleanCode,
      type: "recovery",
    });

    if (error || !data.user) {
      return {
        success: false,
        error:
          error?.message ||
          "Invalid or expired recovery code. Request a new code and try again.",
      };
    }

    return {
      success: true,
      message: "Recovery code verified. Set your new password below.",
    };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Could not verify recovery code.",
    };
  }
}

export async function completePasswordReset(
  newPassword: string
): Promise<AuthResult> {
  const policyError = validatePasswordPolicy(newPassword);
  if (policyError) {
    return { success: false, error: policyError };
  }

  try {
    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (updateError) {
      return { success: false, error: updateError.message };
    }

    // Security policy: revoke all other active sessions after password reset
    await supabase.auth.signOut({ scope: "others" });

    return {
      success: true,
      message: "Your password has been updated and other sessions signed out.",
    };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Could not update password.",
    };
  }
}

export async function resolvePostAuthDestination(userId: string): Promise<string> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("onboarding_completed, username")
      .eq("id", userId)
      .maybeSingle();

    if (error || !data) {
      return "/dashboard";
    }

    if (data.onboarding_completed === false || !data.username) {
      return "/onboarding";
    }

    return "/dashboard";
  } catch {
    return "/dashboard";
  }
}

export async function signOutUser(): Promise<void> {
  try {
    const supabase = createClient();
    await supabase.auth.signOut();
  } finally {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(REMEMBER_PREF_KEY);
        window.sessionStorage.removeItem(EPHEMERAL_SESSION_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  }
}

