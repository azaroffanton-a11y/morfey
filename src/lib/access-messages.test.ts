import { describe, expect, it } from "vitest";
import { accessMessage, codeDigits } from "./access-messages";

describe("sign-in messages", () => {
  it("names a wrong or expired code", () => {
    expect(accessMessage({ code: "otp_expired", status: 403 }, "code")).toContain("Код не подошёл");
  });
  it("asks to wait when letters are sent too often, at any step", () => {
    expect(accessMessage({ status: 429 }, "send")).toContain("Подождите");
    expect(accessMessage({ code: "over_email_send_rate_limit" }, "code")).toContain("Подождите");
  });
  it("tells a lost connection from a wrong code", () => {
    expect(accessMessage({ name: "AuthRetryableFetchError", status: 0 }, "code")).toContain("Нет связи");
  });
  it("points at the address when it is malformed", () => {
    expect(accessMessage({ code: "email_address_invalid" }, "send")).toContain("адрес почты");
  });
  it("keeps only the digits of a pasted code", () => {
    expect(codeDigits("123 456")).toBe("123456");
    expect(codeDigits("код: 12-34-56-78-90")).toBe("12345678");
  });
});
