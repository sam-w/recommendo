import { VAPID_PRIVATE_KEY, VAPID_PUBLIC_KEY, VAPID_SUBJECT } from "$app/env/private";
import { sendNotification } from "web-push";
import type { PushSender } from "./send";

export { sendToUser } from "./send";
export {
  deleteSubscription,
  parseSubscription,
  saveSubscription,
  type DeviceSubscription,
} from "./subscriptions";

// How long a push service holds a message for a device that is offline.
const TTL_S = 24 * 60 * 60;

/** Web push, or undefined when the VAPID values are not set. */
export const push = createPush(VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT);

function createPush(
  publicKey: string | undefined,
  privateKey: string | undefined,
  subject: string | undefined,
): { publicKey: string; send: PushSender } | undefined {
  if (!publicKey || !privateKey || !subject) return undefined;
  const vapidDetails = { subject, publicKey, privateKey };
  return {
    publicKey,
    send: (subscription, payload) =>
      sendNotification(subscription, payload, { TTL: TTL_S, vapidDetails }),
  };
}
