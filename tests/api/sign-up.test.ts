import request from "supertest";
import { describe, expect, it } from "vitest";
import { signUpBusiness, signUpDetails } from "./support/businesses.js";
import { buildTestApp } from "./support/test-app.js";

describe("sign up", () => {
  const { app } = buildTestApp();

  it("creates a Business with the new User as its Admin and signs them in", async () => {
    const details = signUpDetails({ businessName: "Corner Coffee", name: "Grace Turner" });
    const agent = request.agent(app);

    const signUp = await agent.post("/api/sign-up").send(details);
    expect(signUp.status).toBe(201);

    const me = await agent.get("/api/me");
    expect(me.status).toBe(200);
    expect(me.body).toEqual({
      user: {
        id: expect.any(String),
        name: "Grace Turner",
        email: details.email,
        role: "admin",
        mustChangePassword: false,
      },
      business: {
        id: expect.any(String),
        name: "Corner Coffee",
        currency: "EUR",
        deadStockWindowDays: 30,
        isDemo: false,
      },
    });
  });

  it("treats email addresses case-insensitively", async () => {
    const agent = request.agent(app);
    const details = signUpDetails();

    await agent.post("/api/sign-up").send({ ...details, email: details.email.toUpperCase() });
    const me = await agent.get("/api/me");

    expect(me.body.user.email).toBe(details.email);
  });

  it("refuses an email that already has an account", async () => {
    const { details } = await signUpBusiness(app);

    const response = await request(app)
      .post("/api/sign-up")
      .send(signUpDetails({ email: details.email }));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("email_taken");
  });

  it("says which fields need fixing", async () => {
    const response = await request(app).post("/api/sign-up").send({
      businessName: "  ",
      currency: "XYZ",
      name: "",
      email: "not-an-email",
      password: "short",
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("validation_error");
    expect(Object.keys(response.body.error.fields).sort()).toEqual([
      "businessName",
      "currency",
      "email",
      "name",
      "password",
    ]);
  });

  it("refuses an empty request with a readable message for every field", async () => {
    const response = await request(app).post("/api/sign-up");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("validation_error");
    expect(response.body.error.fields).toEqual({
      businessName: "Enter your Business's name.",
      currency: "Choose a valid currency.",
      name: "Enter your name.",
      email: "Enter a valid email address.",
      password: "Use at least 8 characters.",
    });
  });

  it("refuses a currency nobody uses today", async () => {
    for (const currency of ["BGN", "ZWL", "XDR", "DEM"]) {
      const response = await request(app).post("/api/sign-up").send(signUpDetails({ currency }));
      expect(response.status, currency).toBe(400);
      expect(response.body.error.fields.currency).toBe("Choose a valid currency.");
    }
  });
});
