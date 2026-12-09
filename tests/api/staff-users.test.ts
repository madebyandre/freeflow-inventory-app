import request from "supertest";
import { describe, expect, it } from "vitest";
import { addStaff, signUpBusiness } from "./support/businesses.js";
import { buildTestApp } from "./support/test-app.js";

describe("Staff Users", () => {
  const { app } = buildTestApp();

  it("lets an Admin create a Staff User who signs in with the temporary password", async () => {
    const { admin, details } = await signUpBusiness(app);

    const created = await admin.post("/api/users").send({
      name: "Marco Bianchi",
      email: "Marco.Bianchi@Corner.test",
      temporaryPassword: "temporary pass 1",
    });
    expect(created.status).toBe(201);
    expect(created.body).toEqual({
      id: expect.any(String),
      name: "Marco Bianchi",
      email: "marco.bianchi@corner.test",
      role: "staff",
      deactivated: false,
      mustChangePassword: true,
    });

    const staff = request.agent(app);
    const logIn = await staff
      .post("/api/session")
      .send({ email: "marco.bianchi@corner.test", password: "temporary pass 1" });
    expect(logIn.status).toBe(204);

    const me = await staff.get("/api/me");
    expect(me.body.user).toMatchObject({ role: "staff", mustChangePassword: true });
    expect(me.body.business.name).toBe(details.businessName);
  });

  it("lists only the signed-in Business's Users, Admins first", async () => {
    const { admin, details } = await signUpBusiness(app);
    const { details: staffDetails } = await addStaff(app, admin);
    const other = await signUpBusiness(app);
    await addStaff(app, other.admin);

    const list = await admin.get("/api/users");

    expect(list.status).toBe(200);
    expect(list.body.map((u: { email: string; role: string }) => [u.email, u.role])).toEqual([
      [details.email, "admin"],
      [staffDetails.email, "staff"],
    ]);
  });

  it("refuses every User-management call from Staff", async () => {
    const { admin } = await signUpBusiness(app);
    const { staff } = await addStaff(app, admin);

    const calls = [
      staff.get("/api/users"),
      staff.post("/api/users").send({ name: "X", email: "x@freeflow.test", temporaryPassword: "temporary password" }),
    ];
    for (const response of await Promise.all(calls)) {
      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe("forbidden");
    }
  });

  it("refuses an email that already has an account", async () => {
    const { admin, details } = await signUpBusiness(app);

    const response = await admin
      .post("/api/users")
      .send({ name: "Dup", email: details.email, temporaryPassword: "temporary password" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("email_taken");
  });
});
