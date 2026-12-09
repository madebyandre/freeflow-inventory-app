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
    expect(logInAgain.body.error.code).toBe("user_deactivated");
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

  it("keeps one active Admin when two Admins deactivate each other at once", async () => {
    const { admin: first } = await signUpBusiness(app);
    const { staff: second, details } = await addStaff(app, first);
    await first.patch(`/api/users/${details.id}`).send({ role: "admin" });
    const firstId = (await first.get("/api/me")).body.user.id;

    const results = await Promise.all([
      first.post(`/api/users/${details.id}/deactivate`),
      second.post(`/api/users/${firstId}/deactivate`),
    ]);

    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    const survivor = results[0]!.status === 200 ? first : second;
    const users = (await survivor.get("/api/users")).body as { role: string; deactivated: boolean }[];
    expect(users.filter((u) => u.role === "admin" && !u.deactivated)).toHaveLength(1);
  });
});
