import { lazy, Suspense, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Coffee, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { en } from "@/locales/en";
import { createDonationCheckout } from "@/lib/donation.functions";
import { getStripeEnvironment, isPaymentsTestMode } from "@/lib/stripe";
import type { DonationCurrency } from "@/lib/donation";

const CoffeeCheckout = lazy(() => import("@/components/site/CoffeeCheckout"));

const OPTIONS: { currency: DonationCurrency; label: string }[] = [
  { currency: "eur", label: en.coffee.donateEur },
  { currency: "usd", label: en.coffee.donateUsd },
];

export function CoffeeDonation() {
  const copy = en.coffee;
  const [open, setOpen] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const createCheckout = useServerFn(createDonationCheckout);

  const start = useMutation({
    mutationFn: async (currency: DonationCurrency) => {
      const result = await createCheckout({ data: { currency, environment: getStripeEnvironment() } });
      if ("error" in result) throw new Error(result.error);
      return result.clientSecret;
    },
    onSuccess: setClientSecret,
    onError: (error) => {
      console.error(error);
      toast.error(copy.failed);
    },
  });

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setClientSecret(null);
      start.reset();
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="mt-4 min-h-11 gap-2 rounded-full border-border bg-transparent text-muted-foreground hover:text-foreground"
      >
        <Coffee className="size-4" aria-hidden="true" />
        {copy.button}
      </Button>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-3xl border-border bg-card sm:max-w-md">
          <DialogHeader>
            <span className="mb-2 inline-flex size-12 items-center justify-center rounded-full bg-primary/15 text-primary">
              <Coffee className="size-6" aria-hidden="true" />
            </span>
            <DialogTitle className="font-display text-2xl">{copy.title}</DialogTitle>
            <DialogDescription>{copy.message}</DialogDescription>
          </DialogHeader>
          {isPaymentsTestMode() ? (
            <p className="rounded-xl border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">{copy.testMode}</p>
          ) : null}
          {clientSecret ? (
            <Suspense fallback={<p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" />{copy.loading}</p>}>
              <CoffeeCheckout clientSecret={clientSecret} />
            </Suspense>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                {OPTIONS.map(({ currency, label }) => {
                  const busy = start.isPending && start.variables === currency;
                  return (
                    <Button key={currency} type="button" disabled={start.isPending} onClick={() => start.mutate(currency)} className="min-h-12">
                      {busy ? <Loader2 className="size-4 animate-spin" aria-label={copy.loading} /> : null}
                      {label}
                    </Button>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">{copy.note}</p>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
