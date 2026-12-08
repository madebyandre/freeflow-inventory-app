import request from "supertest";
import { describe, expect, it } from "vitest";
import { buildTestApp, TestClock } from "./support/test-app.js";

describe("health", () => {
  it("reports the API and database as up", async () => {
    const { app } = buildTestApp();

    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: "ok", database: "ok" });
  });

  it("reports the time from the injected clock", async () => {
    const clock = new TestClock("2026-03-01T09:30:00.000Z");
    const { app } = buildTestApp({ clock });

    const response = await request(app).get("/api/health");

    expect(response.body.time).toBe("2026-03-01T09:30:00.000Z");
  });
});
