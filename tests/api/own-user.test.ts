import { describe, expect, it } from "vitest";
import { signUpBusiness } from "./support/businesses.js";
import { buildTestApp } from "./support/test-app.js";

describe("an Admin managing their own User", () => {
  const { app } = buildTestApp();

  it.each([
    ["demote", "patch", "", { role: "staff" }],
    ["deactivate", "post", "/deactivate", {}],
    ["reset the password of", "post", "/reset-password", { temporaryPassword: "fresh temporary pass" }],
  ] as const)("can't %s themselves", async (_action, method, suffix, body) => {
    const { admin } = await signUpBusiness(app);
    const me = (await admin.get("/api/me")).body.user;

    const response = await admin[method](`/api/users/${me.id}${suffix}`).send(body);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("own_user");
    const after = (await admin.get("/api/me")).body.user;
    expect(after).toMatchObject({ role: "admin", mustChangePassword: false });
  });
});
