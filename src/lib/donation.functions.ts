import { createServerFn } from "@tanstack/react-start";
import { getRequest, getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { createStripeClient, getStripeErrorMessage } from "./stripe.server";
import { DONATION_CURRENCIES, DONATION_PRODUCT_NAME, donationLineItem, donationReturnUrl } from "./donation";

type DonationCheckoutResult = { clientSecret: string } | { error: string };

function requestOrigin(): string {
  const header = getRequestHeader("origin");
  if (header && /^https?:\/\/[^/]+$/.test(header)) return header;
  return new URL(getRequest().url).origin;
}

/** Anonymous, voluntary one-time donation. The amount is fixed on the server. */
export const createDonationCheckout = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z.object({
      currency: z.enum(DONATION_CURRENCIES),
      environment: z.enum(["sandbox", "live"]),
    }).parse(data),
  )
  .handler(async ({ data }): Promise<DonationCheckoutResult> => {
    try {
      const stripe = createStripeClient(data.environment);
      const session = await stripe.checkout.sessions.create({
        line_items: [donationLineItem(data.currency)],
        mode: "payment",
        ui_mode: "embedded_page",
        return_url: donationReturnUrl(requestOrigin()),
        payment_intent_data: { description: DONATION_PRODUCT_NAME },
      });
      if (!session.client_secret) return { error: "Stripe did not return a client secret" };
      return { clientSecret: session.client_secret };
    } catch (error) {
      console.error("donation checkout failed", getStripeErrorMessage(error));
      return { error: getStripeErrorMessage(error) };
    }
  });
