import { describe, expect, it } from "vitest";

import { buildPasswordResetEmail, NO_REPLY_NOTICE } from "@/lib/notifications/email-template";

describe("buildPasswordResetEmail", () => {
  it("traz o link, a validade e escapa o nome", () => {
    const email = buildPasswordResetEmail({
      recipientName: "Ana <script>",
      resetUrl: "https://app.andcheck.com.br/redefinir-senha?token=abc&x=1",
      expiresInMinutes: 60,
      appBaseUrl: "https://app.andcheck.com.br",
    });
    expect(email.subject).toBe("Redefinir sua senha do AndCheck");
    expect(email.html).toContain("token=abc&amp;x=1");
    expect(email.html).toContain("Ana &lt;script&gt;");
    expect(email.html).toContain("andcheck-logo-email.png");
    expect(email.text).toContain("60 minutos");
    expect(email.html).toContain(NO_REPLY_NOTICE);
    expect(email.text).toContain(NO_REPLY_NOTICE);
    expect(email.text).toContain("https://app.andcheck.com.br/redefinir-senha?token=abc&x=1");
  });
});
