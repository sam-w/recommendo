import { eq } from "drizzle-orm";
import type { PushPayload } from "#lib/push-payload.ts";
import type { DataContext } from "../context";
import { pushSubscription } from "../db/schema";
import { subscriptionsFor, type DeviceSubscription } from "./subscriptions";

/** Delivers one message to a push service. Throws with `statusCode` when the service refuses. */
export type PushSender = (subscription: DeviceSubscription, payload: string) => Promise<unknown>;

/** The push service no longer knows the device: it unsubscribed, or the subscription expired. */
const GONE = new Set([404, 410]);

/** Sends to each of the user's devices, forgetting devices that are gone. */
export async function sendToUser(
  ctx: DataContext,
  send: PushSender,
  userId: string,
  payload: PushPayload,
): Promise<{ sent: number; failed: number }> {
  const body = JSON.stringify(payload);
  const results = await Promise.allSettled(
    (await subscriptionsFor(ctx, userId)).map(async (subscription) => {
      try {
        await send(subscription, body);
      } catch (error) {
        if (GONE.has(statusCode(error) ?? 0)) {
          await ctx.db
            .delete(pushSubscription)
            .where(eq(pushSubscription.endpoint, subscription.endpoint));
        }
        throw error;
      }
    }),
  );
  const sent = results.filter((result) => result.status === "fulfilled").length;
  return { sent, failed: results.length - sent };
}

function statusCode(error: unknown): number | undefined {
  return error && typeof error === "object" && "statusCode" in error
    ? Number(error.statusCode)
    : undefined;
}
