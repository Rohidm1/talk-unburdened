import { createFileRoute, redirect } from "@tanstack/react-router";

// Anontalk is now a conversation with Nora; this older address leads on.
export const Route = createFileRoute("/speed-chat")({
  beforeLoad: () => {
    throw redirect({ to: "/", statusCode: 301 });
  },
});
