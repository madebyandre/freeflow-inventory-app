import request from "supertest";
import { describe, expect, it } from "vitest";
import { logIn, signUpBusiness } from "./support/businesses.js";
import { buildTestApp } from "./support/test-app.js";

describe("changing a temporary password", () => {
  const { app } = buildTestApp();

  async function staffWithTemporaryPassword() {
    const { admin } = await signUpBusiness(app);
    const email = `temp-${Math.random().toString(36).slice(2, 10)}@freeflow.test`;
    await admin.post("/api/users").send({ name: "Temp", email, temporaryPassword: "temporary password" });
    const staff = await logIn(app, email, "temporary password");
    return { staff, email };
  }

  it("blocks everything except /api/me until the temporary password is replaced", async () => {
    const { staff } = await staffWithTemporaryPassword();

    expect((await staff.get("/api/me")).status).toBe(200);
    const blocked = await staff.get("/api/users");

    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe("password_change_required");
  });

  it("replaces the temporary password and lifts the block", async () => {
    const { staff, email } = await staffWithTemporaryPassword();

    const changed = await staff
      .post("/api/me/password")
      .send({ currentPassword: "temporary password", newPassword: "my own password" });
    expect(changed.status).toBe(204);

    expect((await staff.get("/api/me")).body.user.mustChangePassword).toBe(false);
    expect((await staff.get("/api/users")).body.error.code).toBe("forbidden");

    const withOld = await request(app).post("/api/session").send({ email, password: "temporary password" });
    expect(withOld.status).toBe(401);
    await logIn(app, email, "my own password");
  });

  it("refuses a wrong current password", async () => {
    const { staff } = await staffWithTemporaryPassword();

    const response = await staff
      .post("/api/me/password")
      .send({ currentPassword: "not it", newPassword: "my own password" });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("validation_error");
    expect(response.body.error.fields.currentPassword).toBeDefined();
  });

  it("refuses keeping the temporary password", async () => {
    const { staff } = await staffWithTemporaryPassword();

    const response = await staff
      .post("/api/me/password")
      .send({ currentPassword: "temporary password", newPassword: "temporary password" });

    expect(response.status).toBe(400);
    expect(response.body.error.fields.newPassword).toBeDefined();
  });
});
