import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ run: vi.fn(), auth: vi.fn() }));
vi.mock("@/lib/parent-chat.server", () => ({ authenticateParentRequest: mocks.auth }));
vi.mock("@/lib/sphere-story.server", () => ({ runSphereStory: mocks.run }));
import { Route } from "@/routes/api/sphere-story";

type Handler = (context: { request: Request }) => Promise<Response>;
const post = (Route.options.server as unknown as { handlers: { POST: Handler } }).handlers.POST;
const call = (requestId: string) =>
  post({
    request: new Request("http://app/api/sphere-story", {
      method: "POST",
      body: JSON.stringify({ requestId }),
    }),
  });
const id = "6f1c2a34-5b6d-4e7f-8a9b-0c1d2e3f4a5b";

describe("story request connection", () => {
  it("refuses callers without an account and never starts a story for them", async () => {
    mocks.auth.mockResolvedValue(null);
    expect((await call(id)).status).toBe(401);
    expect(mocks.run).not.toHaveBeenCalled();
  });
  it("answers for the signed-in owner only and ends with the saved story or the failure", async () => {
    mocks.auth.mockResolvedValue({ client: {}, userId: "owner" });
    mocks.run.mockResolvedValueOnce({ storyId: "s" });
    const lines = (await (await call(id)).text()).trim().split("\n");
    expect(JSON.parse(lines.at(-1) ?? "")).toEqual({ storyId: "s" });
    expect(mocks.run).toHaveBeenCalledWith(
      { supabase: {}, userId: "owner" },
      id,
      expect.any(Function),
      expect.any(AbortSignal),
    );
    mocks.run.mockRejectedValueOnce(new Error("Не удалось завершить сказку."));
    const failed = (await (await call(id)).text()).trim().split("\n");
    expect(JSON.parse(failed.at(-1) ?? "")).toEqual({ error: "Не удалось завершить сказку." });
    expect((await call("not-an-id")).status).toBe(400);
  });
});
