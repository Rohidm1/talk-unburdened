/** Rules for which account may redeem and use up a Google Play purchase. */

/** Only the account a purchase was credited to may use it up at Google. */
export function mayConsumePlayPurchase(recordedOwner: string | null, userId: string): boolean {
  return recordedOwner === userId;
}

/**
 * A purchase can be redeemed when it is unused, or when this same account
 * already redeemed it (a safe repeat, e.g. "Restore purchases").
 */
export function isRedeemablePlayPurchase(
  purchase: { purchaseState: number; consumptionState: number },
  recordedOwner: string | null,
  userId: string,
): boolean {
  if (purchase.purchaseState !== 0) return false;
  if (recordedOwner) return recordedOwner === userId;
  return purchase.consumptionState === 0;
}
