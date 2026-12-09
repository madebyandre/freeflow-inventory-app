import request from "supertest";
import { describe, expect, it } from "vitest";
import { addStaff, logIn, signUpBusiness } from "./support/businesses.js";
import { buildTestApp } from "./support/test-app.js";

describe("Admin resets a User's password", () => {
  const { app } = buildTestApp();

  it("replaces the password with a temporary one the User must change", async () => {
    const { admin } = await signUpBusiness(app);
    const { staff, details } = await addStaff(app, admin);

    const reset = await admin
      .post(`/api/users/${details.id}/reset-password`)
      .send({ temporaryPassword: "fresh temporary pass" });
    expect(reset.status).toBe(200);
    expect(reset.body.mustChangePassword).toBe(true);

    expect((await staff.get("/api/me")).status).toBe(401);
    const withOld = await request(app)
      .post("/api/session")
      .send({ email: details.email, password: details.password });
    expect(withOld.status).toBe(401);

    const again = await logIn(app, details.email, "fresh temporary pass");
    expect((await again.get("/api/me")).body.user.mustChangePassword).toBe(true);
    expect((await again.get("/api/users")).body.error.code).toBe("password_change_required");
  });

  it("refuses a temporary password that's too short", async () => {
    const { admin } = await signUpBusiness(app);
    const { details } = await addStaff(app, admin);

    const response = await admin
      .post(`/api/users/${details.id}/reset-password`)
      .send({ temporaryPassword: "short" });

    expect(response.status).toBe(400);
    expect(response.body.error.fields.temporaryPassword).toBeDefined();
  });

  it("can't reset the password of another Business's User", async () => {
    const { admin } = await signUpBusiness(app);
    const other = await signUpBusiness(app);
    const { details } = await addStaff(app, other.admin);

    const response = await admin
      .post(`/api/users/${details.id}/reset-password`)
      .send({ temporaryPassword: "fresh temporary pass" });

    expect(response.status).toBe(404);
  });
});
