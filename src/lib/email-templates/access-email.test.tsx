import { createElement } from "react";
import { render } from "@react-email/render";
import { describe, expect, it } from "vitest";
import { SignupEmail } from "./signup";
import { MagicLinkEmail } from "./magic-link";
import { ReauthenticationEmail } from "./reauthentication";

// The actual provider token, including leading zeroes, must remain usable.
describe("emailed access codes", () => {
  it.each([SignupEmail, MagicLinkEmail, ReauthenticationEmail])("preserves the complete code without changing digits", async (Template) => {
    const text = await render(createElement(Template, { token: "01234567" }), { plainText: true });
    expect(text).toContain("01234567");
    expect(text.match(/\b[0-9]+\b/g)).toEqual(["01234567"]);
  });
  it("keeps the provider's fallback link when there is no code", async () => {
    const link = "https://morfey.kids/auth#access_token=test-only";
    const text = await render(createElement(MagicLinkEmail, { confirmationUrl: link }), { plainText: true });
    expect(text).toContain(link);
  });
});
