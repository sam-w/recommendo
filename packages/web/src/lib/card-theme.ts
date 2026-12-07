import { createContext } from "svelte";

/** `system` follows the device's light/dark setting. */
export type CardTheme = "system" | "light" | "dark";

export const CARD_THEMES: { value: CardTheme; label: string }[] = [
  { value: "system", label: "Auto" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export const CARD_THEME_COOKIE = "card-theme";

/** The theme saved in the cookie; a missing or unknown value means following the system. */
export function parseCardTheme(value: string | undefined): CardTheme {
  return value === "light" || value === "dark" ? value : "system";
}

/** A `document.cookie` value that saves `theme` for a year, or clears the cookie for `system`. */
export function cardThemeCookie(theme: CardTheme): string {
  const value = theme === "system" ? "; max-age=0" : `${theme}; max-age=31536000`;
  return `${CARD_THEME_COOKIE}=${value}; path=/; samesite=lax`;
}

/** The page's card theme, set by the root layout. */
export const [getCardTheme, setCardTheme] = createContext<{ current: CardTheme }>();
