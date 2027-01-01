import { createFileRoute, redirect } from "@tanstack/react-router";

// Anontalk is now a conversation with Nora; this older address leads on.
export const Route = createFileRoute("/talk-to-strangers")({
  beforeLoad: () => {
    throw redirect({ to: "/vent-anonymously", statusCode: 301 });
  },
});
