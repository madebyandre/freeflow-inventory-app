import request from "supertest";
import { describe, expect, it } from "vitest";
import { addStaff, signUpBusiness } from "./support/businesses.js";
import { buildTestApp } from "./support/test-app.js";

describe("Settings", () => {
  const { app, clock } = buildTestApp();

  it("starts a new Business with a 30-day Dead Stock Window", async () => {
    const { admin } = await signUpBusiness(app, { currency: "GBP" });

    const response = await admin.get("/api/settings");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ currency: "GBP", deadStockWindowDays: 30 });
  });

  it("lets an Admin change the Dead Stock Window, and Dead Stock follows it", async () => {
    const { admin } = await signUpBusiness(app);
    const created = await admin
      .post("/api/products")
      .send({ sku: "BEANS", name: "Beans", category: "Coffee", costPrice: 450, salePrice: 900, reorderPoint: 0 });
    await admin.post(`/api/products/${created.body.id}/movements`).send({ type: "in", quantity: 4, unitCost: 450 });
    clock.advanceDays(10);
    expect((await admin.get("/api/dashboard")).body).toMatchObject({ deadStockWindowDays: 30, deadStock: [] });

    const changed = await admin.patch("/api/settings").send({ deadStockWindowDays: 7 });

    expect(changed.status).toBe(200);
    expect(changed.body).toEqual({ currency: "EUR", deadStockWindowDays: 7 });
    expect((await admin.get("/api/settings")).body.deadStockWindowDays).toBe(7);
    expect((await admin.get("/api/dashboard")).body).toMatchObject({
      deadStockWindowDays: 7,
      deadStock: [{ id: created.body.id, daysSinceFirstMovement: 10 }],
    });
  });

  it("refuses a Dead Stock Window that isn't a whole number from 1 to 365", async () => {
    const { admin } = await signUpBusiness(app);

    for (const deadStockWindowDays of [0, 366, 7.5, "30", null]) {
      const response = await admin.patch("/api/settings").send({ deadStockWindowDays });
      expect(response.status, String(deadStockWindowDays)).toBe(400);
      expect(response.body.error.fields.deadStockWindowDays).toEqual(expect.any(String));
    }
    for (const deadStockWindowDays of [1, 365]) {
      expect((await admin.patch("/api/settings").send({ deadStockWindowDays })).status).toBe(200);
    }
  });

  it("changes only the signed-in Business's setting", async () => {
    const first = await signUpBusiness(app);
    const second = await signUpBusiness(app);

    await first.admin.patch("/api/settings").send({ deadStockWindowDays: 14 }).expect(200);

    expect((await second.admin.get("/api/settings")).body.deadStockWindowDays).toBe(30);
  });

  it("lets Staff read the settings but not change them", async () => {
    const { admin } = await signUpBusiness(app);
    const { staff } = await addStaff(app, admin);

    expect((await staff.get("/api/settings")).status).toBe(200);
    const refused = await staff.patch("/api/settings").send({ deadStockWindowDays: 7 });

    expect(refused.status).toBe(403);
    expect(refused.body.error.code).toBe("forbidden");
    expect((await admin.get("/api/settings")).body.deadStockWindowDays).toBe(30);
  });

  it("refuses signed-out requests", async () => {
    expect((await request(app).get("/api/settings")).status).toBe(401);
    expect((await request(app).patch("/api/settings").send({ deadStockWindowDays: 7 })).status).toBe(401);
  });
});
