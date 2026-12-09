import request from "supertest";
import { describe, expect, it } from "vitest";
import { signUpBusiness } from "./support/businesses.js";
import { buildTestApp, TestClock } from "./support/test-app.js";

describe("log-in attempt limit", () => {
  const clock = new TestClock("2026-05-01T09:00:00.000Z");
  const { app } = buildTestApp({ clock });

  async function logIn(email: string, password: string) {
    return request(app).post("/api/session").send({ email, password });
  }

  it("blocks an email after 5 wrong passwords in 15 minutes, even with the right one", async () => {
    const { details } = await signUpBusiness(app);
    for (let attempt = 0; attempt < 5; attempt++) {
      expect((await logIn(details.email, "wrong password")).status).toBe(401);
    }

    const blocked = await logIn(details.email, details.password);

    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("too_many_attempts");
  });

  it("lets the email try again once 15 minutes have passed", async () => {
    const { details } = await signUpBusiness(app);
    for (let attempt = 0; attempt < 5; attempt++) await logIn(details.email, "wrong password");

    clock.advanceMinutes(15);

    expect((await logIn(details.email, details.password)).status).toBe(204);
  });

  it("forgets earlier mistakes after a successful log-in", async () => {
    const { details } = await signUpBusiness(app);
    for (let attempt = 0; attempt < 4; attempt++) await logIn(details.email, "wrong password");
    expect((await logIn(details.email, details.password)).status).toBe(204);

    for (let attempt = 0; attempt < 4; attempt++) await logIn(details.email, "wrong password");

    expect((await logIn(details.email, details.password)).status).toBe(204);
  });

  it("doesn't let one email's mistakes block another email", async () => {
    const first = await signUpBusiness(app);
    const second = await signUpBusiness(app);
    for (let attempt = 0; attempt < 5; attempt++) await logIn(first.details.email, "wrong password");

    expect((await logIn(second.details.email, second.details.password)).status).toBe(204);
  });
});
