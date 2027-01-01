import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { getStripe } from "@/lib/stripe";

/** Loaded only after a visitor chooses to donate, so the payment script never loads otherwise. */
export default function CoffeeCheckout({ clientSecret }: { clientSecret: string }) {
  return (
    <div id="checkout" className="overflow-hidden rounded-2xl bg-white">
      <EmbeddedCheckoutProvider stripe={getStripe()} options={{ clientSecret }}>
        <EmbeddedCheckout />
      </EmbeddedCheckoutProvider>
    </div>
  );
}
