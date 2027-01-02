import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EmailCodeAccess } from "./EmailCodeAccess";

const auth = vi.hoisted(() => ({
  sendAccessCode: vi.fn(),
  confirmAccess: vi.fn(),
  navigate: vi.fn(),
}));
vi.mock("@/lib/account", () => ({
  sendAccessCode: auth.sendAccessCode,
  confirmAccess: auth.confirmAccess,
}));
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
    auth.sendAccessCode.mockResolvedValue(undefined);
    auth.confirmAccess.mockResolvedValue(undefined);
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
    expect(auth.sendAccessCode).toHaveBeenCalledWith("parent@example.com");
    fireEvent.change(field, { target: { value: "123 456" } });
    fireEvent.click(screen.getByRole("button", { name: "Продолжить" }));
    await waitFor(() =>
      expect(auth.confirmAccess).toHaveBeenCalledWith("parent@example.com", "123456"),
    );
    await waitFor(() => expect(auth.navigate).toHaveBeenCalledWith({ to: "/dashboard", replace: true }));
  });

  it("names a refused code without leaving the code step", async () => {
    auth.confirmAccess.mockRejectedValue({ code: "otp_expired" });
    render(<EmailCodeAccess intent="signin" />);
    fireEvent.change(screen.getByLabelText("Электронная почта"), {
      target: { value: "parent@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Получить код" }));
    fireEvent.change(await screen.findByLabelText("Код из письма"), { target: { value: "000000" } });
    fireEvent.click(screen.getByRole("button", { name: "Продолжить" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Код не подошёл");
    expect(auth.navigate).not.toHaveBeenCalled();
  });
});