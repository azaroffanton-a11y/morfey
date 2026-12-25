import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EmailCodeAccess } from "./EmailCodeAccess";

const auth = vi.hoisted(() => ({
  signInWithOtp: vi.fn(),
  verifyOtp: vi.fn(),
  signInWithPassword: vi.fn(),
  navigate: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
vi.mock("./AccountSession", () => ({ useAccount: () => ({ user: null }) }));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => auth.navigate,
  Link: ({ to, children, ...props }: React.ComponentProps<"a"> & { to: string }) => (
    <a href={to} {...props}>{children}</a>
  ),
}));

describe("email-only access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.signInWithOtp.mockResolvedValue({ error: null });
    auth.verifyOtp.mockResolvedValue({ error: null });
  });

  it.each(["signin", "signup"] as const)("uses only the emailed code for %s", async (intent) => {
    const { container } = render(<EmailCodeAccess intent={intent} />);
    expect(container.querySelector('input[type="password"]')).toBeNull();
    expect(screen.queryByRole("button", { name: "Войти с паролем" })).toBeNull();
    fireEvent.change(screen.getByLabelText("Электронная почта"), {
      target: { value: "parent@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Получить код" }));
    const field = await screen.findByLabelText("Код из письма");
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: "parent@example.com",
      options: { shouldCreateUser: true, emailRedirectTo: window.location.origin },
    });
    fireEvent.change(field, { target: { value: "123 456" } });
    fireEvent.click(screen.getByRole("button", { name: "Продолжить" }));
    await waitFor(() => expect(auth.verifyOtp).toHaveBeenCalledWith({
      email: "parent@example.com", token: "123456", type: "email",
    }));
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });
});