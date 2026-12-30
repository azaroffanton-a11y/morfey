import { createFileRoute, redirect } from "@tanstack/react-router";

// Sign-in is by an emailed code; old password-reset links lead to the sign-in screen.
export const Route = createFileRoute("/reset-password")({
  beforeLoad: () => {
    throw redirect({ to: "/auth", replace: true, statusCode: 301 });
  },
});
