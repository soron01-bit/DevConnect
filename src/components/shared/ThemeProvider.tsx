"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";

export type AppThemeMode = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";

const THEME_STORAGE_KEY = "devconnect_theme";

interface ThemeContextValue {
  soundEnabled: boolean;
  toggleSound: () => void;
  reducedMotion: boolean;
  theme: AppThemeMode;
  resolvedTheme: ResolvedTheme;
  setTheme: (next: AppThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveThemeMode(mode: AppThemeMode): ResolvedTheme {
  if (mode === "light" || mode === "dark") return mode;
  if (typeof window !== "undefined" && window.matchMedia) {
    return window.matchMedia("(prefers-color-scheme: light)").matches
      ? "light"
      : "dark";
  }
  return "dark";
}

function applyThemeToDocument(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.classList.toggle("dark", resolved === "dark");
  root.classList.toggle("light", resolved === "light");
  root.style.colorScheme = resolved;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Audio must be OFF by default and require explicit user interaction
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [theme, setThemeState] = useState<AppThemeMode>("light");
  const [systemPref, setSystemPref] = useState<ResolvedTheme>("light");
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    let active = true;
    let stored: AppThemeMode = "light";
    try {
      const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (raw === "dark" || raw === "light" || raw === "system") {
        stored = raw;
      }
    } catch {
      // Ignore storage access errors
    }

    const media = window.matchMedia("(prefers-color-scheme: light)");
    const initialSystem: ResolvedTheme = media.matches ? "light" : "dark";

    const initialResolved =
      stored === "system" ? initialSystem : stored;
    applyThemeToDocument(initialResolved);

    window.requestAnimationFrame(() => {
      if (!active) return;
      setThemeState(stored);
      setSystemPref(initialSystem);
    });

    const handleChange = (e: MediaQueryListEvent) => {
      setSystemPref(e.matches ? "light" : "dark");
    };
    media.addEventListener("change", handleChange);
    return () => {
      active = false;
      media.removeEventListener("change", handleChange);
    };
  }, []);

  const resolvedTheme: ResolvedTheme =
    theme === "system" ? systemPref : theme;

  useEffect(() => {
    applyThemeToDocument(resolvedTheme);
  }, [resolvedTheme]);

  const setTheme = useCallback((next: AppThemeMode) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
    }
    applyThemeToDocument(resolveThemeMode(next));
  }, []);

  const toggleTheme = useCallback(() => {
    const next: AppThemeMode = resolvedTheme === "dark" ? "light" : "dark";
    setTheme(next);
  }, [resolvedTheme, setTheme]);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => !prev);
  }, []);

  const value = useMemo(
    () => ({
      soundEnabled,
      toggleSound,
      reducedMotion,
      theme,
      resolvedTheme,
      setTheme,
      toggleTheme,
    }),
    [
      soundEnabled,
      toggleSound,
      reducedMotion,
      theme,
      resolvedTheme,
      setTheme,
      toggleTheme,
    ]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useAppTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useAppTheme must be used inside ThemeProvider");
  }
  return ctx;
}
