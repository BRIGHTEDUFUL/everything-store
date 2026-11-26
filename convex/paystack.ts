import { v } from "convex/values";
import { action } from "./_generated/server";
import { api, internal } from "./_generated/api";

const API = "https://api.paystack.co";

function secretKey() {
  const key = process.env["PAYSTACK_SECRET_KEY"];
  if (!key) throw new Error("PAYSTACK_SECRET_KEY is not set in Convex");
  return key;
}

export const initialize = action({
  args: {
    reference: v.string(),
    amountInSubunits: v.number(),
    email: v.string(),
    returnUrl: v.string(),
    currency: v.optional(v.string()),
  },
  returns: v.object({ authorizationUrl: v.string(), accessCode: v.string() }),
  handler: async (_ctx, args) => {
    const res = await fetch(`${API}/transaction/initialize`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: args.email,
        amount: args.amountInSubunits,
        currency: args.currency ?? "GHS",
        reference: args.reference,
        callback_url: args.returnUrl,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.status) {
      throw new Error(json?.message ?? "Paystack initialization failed");
    }
    return {
      authorizationUrl: json.data.authorization_url as string,
      accessCode: json.data.access_code as string,
    };
  },
});

export const verify: any = action({
  args: { reference: v.string() },
  returns: v.object({ paid: v.boolean(), status: v.string() }),
  handler: async (ctx, { reference }) => {
    const order = await ctx.runQuery(api.orders.getByReference, { reference });
    if (!order) throw new Error("Order not found");

    const res = await fetch(`${API}/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${secretKey()}` },
    });
    const json = await res.json();
    if (!res.ok || !json.status) return { paid: false, status: "unverified" };

    const data = json.data;
    const paid =
      data.status === "success" &&
      data.currency === (order.currency || "GHS") &&
      data.amount === order.amountInSubunits;
    if (paid) {
      await ctx.runMutation(internal.orders.markPaid, { reference, amount: data.amount });
    }
    return { paid, status: data.status ?? "unknown" };
  },
});
