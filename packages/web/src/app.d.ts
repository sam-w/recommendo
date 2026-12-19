import type { Session, User } from "better-auth";

// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
  namespace App {
    interface Locals {
      /** Set by `hooks.server.ts`; undefined when signed out. */
      user?: User;
      session?: Session;
    }

    interface PageState {
      /** The QR code for the user's public page is showing (`PublicPageQr`). */
      qr?: boolean;
    }
  }
}

export {};
