import { defineParams } from "@sveltejs/kit/params";

export const params = defineParams({
  /** `/me/recommended`: the signed-in user's Recommended list. */
  recommended: (param) => (param === "recommended" ? param : undefined),
  /** `/@handle/to-consume`: someone's public To consume list. */
  toconsume: (param) => (param === "to-consume" ? param : undefined),
});
