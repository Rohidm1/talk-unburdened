import { createFileRoute, redirect } from "@tanstack/react-router";

// Anontalk is free now; the old checkout return address just leads home.
export const Route = createFileRoute("/checkout/return")({
  beforeLoad: () => {
    throw redirect({ to: "/", statusCode: 301 });
  },
});
