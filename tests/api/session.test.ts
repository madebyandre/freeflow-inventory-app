import request from "supertest";
import { describe, expect, it } from "vitest";
import { signUpBusiness } from "./support/businesses.js";
import { buildTestApp } from "./support/test-app.js";

describe("log in and log out", () => {
  const { app } = buildTestApp();

  it("refuses signed-out visitors", async () => {
    const response = await request(app).get("/api/me");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("unauthenticated");
  });

  it("logs out, then logs back in with the same email and password", async () => {
    const { admin, details } = await signUpBusiness(app);

    expect((await admin.delete("/api/session")).status).toBe(204);
    expect((await admin.get("/api/me")).status).toBe(401);

    const logIn = await admin
      .post("/api/session")
      .send({ email: details.email, password: details.password });
    expect(logIn.status).toBe(204);

    const me = await admin.get("/api/me");
    expect(me.status).toBe(200);
    expect(me.body.business.name).toBe(details.businessName);
  });

  it("refuses a wrong password and an unknown email the same way", async () => {
    const { details } = await signUpBusiness(app);

    const wrongPassword = await request(app)
      .post("/api/session")
      .send({ email: details.email, password: "not the password" });
    const unknownEmail = await request(app)
      .post("/api/session")
      .send({ email: "nobody@freeflow.test", password: details.password });

    for (const response of [wrongPassword, unknownEmail]) {
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe("invalid_credentials");
    }
  });

  it("keeps the User signed in across visits with a long-lived, script-proof cookie", async () => {
    const { details } = await signUpBusiness(app);

    const logIn = await request(app)
      .post("/api/session")
      .send({ email: details.email, password: details.password });

    const cookie = logIn.get("Set-Cookie")?.find((c) => c.includes("session_token"));
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    const maxAge = Number(/Max-Age=(\d+)/i.exec(cookie!)?.[1]);
    expect(maxAge).toBeGreaterThanOrEqual(60 * 60 * 24 * 30);
  });
});
