import type { PaymentMethod, Settings } from "./admin-api";

export function paymentDetails(method: PaymentMethod, s: Settings | null) {
  switch (method) {
    case "paystack":
      return "You'll be redirected to Paystack to pay securely with card or bank. Your order is confirmed when payment succeeds.";
    case "mtn-momo":
      return `Send the exact amount to MTN MoMo: ${s?.momoMtn || "(number not set yet)"}. Then use the reference below as your payment note.`;
    case "telecel-cash":
      return `Send the exact amount to Telecel Cash: ${s?.momoTelecel || "(number not set yet)"}. Then use the reference below as your payment note.`;
    case "airteltigo-money":
      return `Send the exact amount to AirtelTigo Money: ${s?.momoAirteltigo || "(number not set yet)"}. Then use the reference below as your payment note.`;
    case "bank":
      return s?.bankDetails || "Bank details have not been set yet — please contact us before paying.";
    case "cod":
      return s?.codNote || "Pay with cash when your order arrives. Please keep the exact amount ready.";
  }
}

export const methodLabel: Record<PaymentMethod, string> = {
  paystack: "Paystack",
  "mtn-momo": "MTN MoMo",
  "telecel-cash": "Telecel Cash",
  "airteltigo-money": "AirtelTigo Money",
  cod: "Cash on Delivery",
  bank: "Bank Transfer",
};
