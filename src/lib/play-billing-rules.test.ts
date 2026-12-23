import { describe, expect, it } from "vitest";
import { isRedeemablePlayPurchase, mayConsumePlayPurchase } from "./play-billing-rules";

const bought = { purchaseState: 0, consumptionState: 0 };

describe("Google Play purchase ownership", () => {
  it("a purchase credited to another account cannot be redeemed or used up", () => {
    expect(isRedeemablePlayPurchase(bought, "owner", "someone-else")).toBe(false);
    expect(mayConsumePlayPurchase("owner", "someone-else")).toBe(false);
  });

  it("the account that was credited can repeat the redeem safely", () => {
    expect(isRedeemablePlayPurchase({ purchaseState: 0, consumptionState: 1 }, "owner", "owner")).toBe(true);
    expect(mayConsumePlayPurchase("owner", "owner")).toBe(true);
  });

  it("a purchase already used up at Google and never recorded cannot be claimed", () => {
    expect(isRedeemablePlayPurchase({ purchaseState: 0, consumptionState: 1 }, null, "me")).toBe(false);
  });

  it("an unrecorded purchase is never used up before it is credited", () => {
    expect(mayConsumePlayPurchase(null, "me")).toBe(false);
  });

  it("an unfinished purchase cannot be redeemed", () => {
    expect(isRedeemablePlayPurchase({ purchaseState: 2, consumptionState: 0 }, null, "me")).toBe(false);
  });
});
