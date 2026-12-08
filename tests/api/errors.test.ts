import request from "supertest";
import { describe, expect, it } from "vitest";
import { buildTestApp } from "./support/test-app";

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
});
