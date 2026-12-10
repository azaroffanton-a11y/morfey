import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createDemoWorld } from "@/test/demo-world";
import { AccountSettingsSheet } from "./AccountSettingsSheet";

const save = vi.hoisted(() => vi.fn(async () => ({ ok: true })));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => save }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/lib/knowledge.functions", () => ({ clearAccountData: {}, saveKnowledge: {} }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signOut: vi.fn() } } }));

afterEach(cleanup);

describe("parent rules in settings", () => {
  it("lists a rule, saves its edit and deletes it under its own key", async () => {
    const world = createDemoWorld();
    world.knowledge = [
      { key: "rule-1", category: "rule", text: "Без страшных героев", source: "parent", deleted: false },
    ];
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AccountSettingsSheet world={world} />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Настройки аккаунта" }));
    expect(await screen.findByRole("heading", { name: "Правила родителя" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Изменить правило: Без страшных героев" }));
    const field = await screen.findByLabelText("Текст правила");
    fireEvent.change(field, { target: { value: "Без страшных героев и уколов" } });
    fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith({
        data: { key: "rule-1", category: "rule", text: "Без страшных героев и уколов", deleted: false },
      }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Изменить правило: Без страшных героев" }));
    fireEvent.click(await screen.findByRole("button", { name: "Удалить правило" }));
    await waitFor(() =>
      expect(save).toHaveBeenLastCalledWith({
        data: { key: "rule-1", category: "rule", text: "Без страшных героев", deleted: true },
      }),
    );
  });
});
