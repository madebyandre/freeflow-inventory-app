import request from "supertest";
import { describe, expect, it } from "vitest";
import { signUpBusiness } from "./support/businesses.js";
import { buildTestApp } from "./support/test-app.js";

describe("API errors", () => {
  it("answers an unknown API route with the standard error shape", async () => {
    const { app } = buildTestApp();

    const response = await request(app).get("/api/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: "not_found", message: expect.any(String) },
    });
  });

  it("answers a malformed JSON body with the standard error shape", async () => {
    const { app } = buildTestApp();

    const response = await request(app)
      .post("/api/health")
      .set("Content-Type", "application/json")
      .send("{not json");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: { code: "invalid_json", message: expect.any(String) },
    });
  });

  it("answers an unexpected failure with a generic 500 in the standard error shape", async () => {
    // A database nobody is listening on makes the health check throw.
    const { app } = buildTestApp({ databaseUrl: "postgres://nobody:nothing@127.0.0.1:1/none" });

    const response = await request(app).get("/api/health");

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: "internal_error", message: expect.any(String) },
    });
  });

  it("words every bad filter in a link as a message a person can act on", async () => {
    const { app } = buildTestApp();
    const { admin } = await signUpBusiness(app);

    const checks: [string, string, string][] = [
      ["/api/movements?userId=", "userId", "Choose a User."],
      ["/api/movements?cursor=" + "x".repeat(201), "cursor", "That page isn't valid. Reload the history."],
      ["/api/products?search=" + "x".repeat(201), "search", "Search for 200 characters or fewer."],
      ["/api/products?category=" + "x".repeat(81), "category", "Use a Category of 80 characters or fewer."],
      ["/api/products?archived=maybe", "archived", "Choose whether to list Archived Products."],
    ];
    for (const [url, field, message] of checks) {
      const response = await admin.get(url);
      expect(response.status, url.slice(0, 40)).toBe(400);
      expect(response.body.error.fields, url.slice(0, 40)).toEqual({ [field]: message });
    }
  });
});
