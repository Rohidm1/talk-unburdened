import { describe, expect, it } from "vitest";
import { donationLineItem, donationReturnUrl, isDonationCurrency, readDonationResult } from "./donation";

describe("buy me a coffee donation", () => {
  it("charges exactly 4.00 once, in euros or dollars", () => {
    for (const currency of ["eur", "usd"] as const) {
      const item = donationLineItem(currency);
      expect(item.price_data.unit_amount).toBe(400);
      expect(item.price_data.currency).toBe(currency);
      expect(item.quantity).toBe(1);
      expect(item.price_data.product_data.name).toBe("Buy me a coffee - anontalk.online");
    }
  });

  it("accepts only EUR and USD", () => {
    expect(isDonationCurrency("eur")).toBe(true);
    expect(isDonationCurrency("usd")).toBe(true);
    expect(isDonationCurrency("gbp")).toBe(false);
    expect(isDonationCurrency(400)).toBe(false);
  });

  it("returns visitors to the site with donation=success", () => {
    expect(donationReturnUrl("https://anontalk.online/")).toBe("https://anontalk.online/?donation=success");
  });

  it("reads the result and removes only the donation parameter", () => {
    expect(readDonationResult("?donation=success&chat=1")).toEqual({ result: "success", rest: "?chat=1" });
    expect(readDonationResult("?donation=canceled")).toEqual({ result: "canceled", rest: "" });
    expect(readDonationResult("?donation=free-credits")).toEqual({ result: null, rest: "" });
    expect(readDonationResult("?chat=1")).toEqual({ result: null, rest: "?chat=1" });
  });
});
