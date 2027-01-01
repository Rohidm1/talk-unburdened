import { useEffect } from "react";
import { toast } from "sonner";
import { en } from "@/locales/en";
import { readDonationResult } from "@/lib/donation";

/** Thanks a returning donor once and removes the donation parameter from the address. */
export function DonationThanks() {
  useEffect(() => {
    const { result, rest } = readDonationResult(window.location.search);
    if (!result) return;
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${rest}${window.location.hash}`);
    const timer = window.setTimeout(() => {
      if (result === "success") toast.success(en.coffee.thanksTitle, { description: en.coffee.thanksBody, duration: 8000, position: "top-center" });
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  return null;
}
