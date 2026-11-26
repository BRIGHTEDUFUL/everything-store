/* eslint-disable @typescript-eslint/no-explicit-any */
import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";

const http = httpRouter();

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

http.route({
  path: "/paystack/webhook",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const raw = await request.text();
    const signature = request.headers.get("x-paystack-signature") ?? "";
    const secret = process.env["PAYSTACK_SECRET_KEY"];
    if (!secret) return new Response("PAYSTACK_SECRET_KEY not configured", { status: 500 });

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-512" },
      false,
      ["sign"]
    );
    const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(raw));
    const expected = Array.from(new Uint8Array(sig))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    if (!constantTimeEqual(expected, signature)) {
      return new Response("Invalid signature", { status: 400 });
    }

    let event: any;
    try {
      event = JSON.parse(raw);
    } catch {
      return new Response("Invalid JSON", { status: 400 });
    }

    if (
      event.event === "charge.success" &&
      event.data?.status === "success" &&
      typeof event.data?.currency === "string"
    ) {
      await ctx.runMutation(internal.orders.markPaid, {
        reference: event.data.reference,
        amount: event.data.amount,
      });
    }

    return new Response("OK", { status: 200 });
  }),
});

export default http;
