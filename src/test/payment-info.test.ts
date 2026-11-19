import { describe, expect, it } from "vitest";

import type { Settings } from "@/lib/admin-api";
import { methodLabel, paymentDetails } from "@/lib/payment-info";

const baseSettings: Settings = {
  storeName: "Everything Store",
  banner: "Welcome",
  freeShipping: 500,
  lowStockDefault: 5,
  open: true,
};

const methods = ["paystack", "mtn-momo", "telecel-cash", "airteltigo-money", "cod", "bank"] as const;

describe("paymentDetails()", () => {
  it("explains the Paystack redirect regardless of settings", () => {
    expect(paymentDetails("paystack", null)).toMatch(/redirected to Paystack/);
    expect(paymentDetails("paystack", baseSettings)).toBe(paymentDetails("paystack", null));
  });

  it("uses the configured MTN MoMo number and falls back when missing", () => {
    expect(paymentDetails("mtn-momo", { ...baseSettings, momoMtn: "0244000000" })).toContain("0244000000");
    expect(paymentDetails("mtn-momo", null)).toContain("(number not set yet)");
  });

  it("uses the configured Telecel Cash number and falls back when missing", () => {
    expect(paymentDetails("telecel-cash", { ...baseSettings, momoTelecel: "0200000000" })).toContain("0200000000");
    expect(paymentDetails("telecel-cash", null)).toContain("(number not set yet)");
  });

  it("uses the configured AirtelTigo Money number and falls back when missing", () => {
    expect(paymentDetails("airteltigo-money", { ...baseSettings, momoAirteltigo: "0266000000" })).toContain(
      "0266000000",
    );
    expect(paymentDetails("airteltigo-money", null)).toContain("(number not set yet)");
  });

  it("returns the configured bank details or the not-set message", () => {
    expect(paymentDetails("bank", { ...baseSettings, bankDetails: "Bank: GCB / 1234" })).toBe("Bank: GCB / 1234");
    expect(paymentDetails("bank", null)).toBe("Bank details have not been set yet — please contact us before paying.");
  });

  it("returns the configured COD note or the default cash message", () => {
    expect(paymentDetails("cod", { ...baseSettings, codNote: "Have exact change" })).toBe("Have exact change");
    expect(paymentDetails("cod", null)).toBe(
      "Pay with cash when your order arrives. Please keep the exact amount ready.",
    );
  });

  it("always returns a non-empty string for every method", () => {
    for (const method of methods) {
      expect(paymentDetails(method, null)?.length).toBeGreaterThan(0);
    }
  });
});

describe("methodLabel", () => {
  it("has a human-readable label for all six payment methods", () => {
    expect(methodLabel).toEqual({
      paystack: "Paystack",
      "mtn-momo": "MTN MoMo",
      "telecel-cash": "Telecel Cash",
      "airteltigo-money": "AirtelTigo Money",
      cod: "Cash on Delivery",
      bank: "Bank Transfer",
    });
  });

  it("covers every method used by paymentDetails", () => {
    for (const method of methods) {
      expect(methodLabel[method]).toBeTruthy();
    }
  });
});
