import request from "supertest";
import { describe, expect, it } from "vitest";
import { addStaff, logIn, signUpBusiness } from "./support/businesses.js";
import { buildTestApp } from "./support/test-app.js";

describe("deactivating Users", () => {
  const { app } = buildTestApp();

  it("signs a deactivated User out everywhere and stops them logging in", async () => {
    const { admin } = await signUpBusiness(app);
    const { staff, details } = await addStaff(app, admin);

    const deactivated = await admin.post(`/api/users/${details.id}/deactivate`);
    expect(deactivated.status).toBe(200);
    expect(deactivated.body.deactivated).toBe(true);

    expect((await staff.get("/api/me")).status).toBe(401);
    const logInAgain = await request(app)
      .post("/api/session")
      .send({ email: details.email, password: details.password });
    expect(logInAgain.status).toBe(403);
    expect(logInAgain.body.error.code).toBe("account_deactivated");
    expect(logInAgain.get("Set-Cookie") ?? []).not.toContainEqual(expect.stringContaining("session_token=") );
  });

  it("lets a reactivated User log in again", async () => {
    const { admin } = await signUpBusiness(app);
    const { details } = await addStaff(app, admin);
    await admin.post(`/api/users/${details.id}/deactivate`);

    const reactivated = await admin.post(`/api/users/${details.id}/reactivate`);

    expect(reactivated.status).toBe(200);
    expect(reactivated.body.deactivated).toBe(false);
    const staff = await logIn(app, details.email, details.password);
    expect((await staff.get("/api/me")).status).toBe(200);
  });

  it("refuses to deactivate the last active Admin", async () => {
    const { admin } = await signUpBusiness(app);
    const adminId = (await admin.get("/api/me")).body.user.id;

    const response = await admin.post(`/api/users/${adminId}/deactivate`);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("last_admin");
  });

  it("doesn't count a deactivated Admin as the remaining active Admin", async () => {
    const { admin } = await signUpBusiness(app);
    const { details } = await addStaff(app, admin);
    await admin.patch(`/api/users/${details.id}`).send({ role: "admin" });
    await admin.post(`/api/users/${details.id}/deactivate`);
    const adminId = (await admin.get("/api/me")).body.user.id;

    const response = await admin.patch(`/api/users/${adminId}`).send({ role: "staff" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("last_admin");
  });
});
