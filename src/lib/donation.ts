/** The voluntary "Buy me a coffee" donation: one fixed amount, two currencies. */
export const DONATION_CURRENCIES = ["eur", "usd"] as const;
export type DonationCurrency = (typeof DONATION_CURRENCIES)[number];

export const DONATION_AMOUNT_MINOR = 400;
export const DONATION_PRODUCT_NAME = "Buy me a coffee - anontalk.online";
export const DONATION_PARAM = "donation";

export function isDonationCurrency(value: unknown): value is DonationCurrency {
  return typeof value === "string" && (DONATION_CURRENCIES as readonly string[]).includes(value);
}

/** The single line item charged for a donation; the amount never comes from the browser. */
export function donationLineItem(currency: DonationCurrency) {
  return {
    price_data: {
      currency,
      product_data: { name: DONATION_PRODUCT_NAME },
      unit_amount: DONATION_AMOUNT_MINOR,
    },
    quantity: 1,
  };
}

/** Where the visitor lands after paying. */
export function donationReturnUrl(origin: string): string {
  return `${origin.replace(/\/+$/, "")}/?${DONATION_PARAM}=success`;
}

/** Reads the donation result from a query string and returns the string without it. */
export function readDonationResult(search: string): { result: "success" | "canceled" | null; rest: string } {
  const params = new URLSearchParams(search);
  const raw = params.get(DONATION_PARAM);
  params.delete(DONATION_PARAM);
  const rest = params.toString();
  return {
    result: raw === "success" || raw === "canceled" ? raw : null,
    rest: rest ? `?${rest}` : "",
  };
}
