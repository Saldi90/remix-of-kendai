export type Theme = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";
export const GUEST_THEME_KEY = "kendai:guest-theme";

export function normalizeTheme(value: unknown): Theme {
  return value === "dark" || value === "light" || value === "system" ? value : "dark";
}

export function resolveTheme(theme: Theme, prefersDark: boolean): ResolvedTheme {
  return theme === "system" ? (prefersDark ? "dark" : "light") : theme;
}

export function nextTheme(current: ResolvedTheme): ResolvedTheme {
  return current === "dark" ? "light" : "dark";
}

export function readGuestTheme(storage: Pick<Storage, "getItem">): Theme {
  try {
    return normalizeTheme(storage.getItem(GUEST_THEME_KEY));
  } catch {
    return "dark";
  }
}

export function writeGuestTheme(storage: Pick<Storage, "setItem">, theme: Theme): void {
  try {
    storage.setItem(GUEST_THEME_KEY, theme);
  } catch {
    // Appearance still works for this session when storage is unavailable.
  }
}
