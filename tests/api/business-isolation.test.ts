import { describe, expect, it } from "vitest";
import { signUpBusiness } from "./support/businesses.js";
import { buildTestApp } from "./support/test-app.js";

describe("Business isolation", () => {
  const { app } = buildTestApp();

  it("shows each signed-in User only their own Business", async () => {
    const first = await signUpBusiness(app, { businessName: "First Shop" });
    const second = await signUpBusiness(app, { businessName: "Second Shop" });

    const firstMe = await first.admin.get("/api/me");
    const secondMe = await second.admin.get("/api/me");

    expect(firstMe.body.business.name).toBe("First Shop");
    expect(secondMe.body.business.name).toBe("Second Shop");
    expect(firstMe.body.business.id).not.toBe(secondMe.body.business.id);
  });

  it("ignores any Business named in the request", async () => {
    const first = await signUpBusiness(app, { businessName: "Mine" });
    const second = await signUpBusiness(app, { businessName: "Theirs" });
    const theirId = (await second.admin.get("/api/me")).body.business.id;

    const response = await first.admin.get(`/api/me?businessId=${theirId}`).set("X-Business-Id", theirId);

    expect(response.body.business.name).toBe("Mine");
  });
});
