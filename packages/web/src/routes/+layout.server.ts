import { CARD_THEME_COOKIE, parseCardTheme } from "#lib/card-theme.ts";
import type { LayoutServerLoad } from "./$types";

// Read on the server so the first paint already has the right card colours.
export const load: LayoutServerLoad = ({ cookies }) => ({
  cardTheme: parseCardTheme(cookies.get(CARD_THEME_COOKIE)),
});
