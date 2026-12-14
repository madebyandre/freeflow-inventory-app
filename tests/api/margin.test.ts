import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { addStaff, signUpBusiness } from "./support/businesses.js";
import { buildTestApp } from "./support/test-app.js";

type Agent = ReturnType<typeof request.agent>;

interface MarginItem {
  id: string;
  sku: string;
  name: string;
  unitsSold: number;
  revenue: number;
  margin: number;
}

interface MarginReport {
  from: string;
  to: string;
  totalMargin: number;
  products: MarginItem[];
}

describe("Margin", () => {
  const { app, clock } = buildTestApp();
  beforeEach(() => clock.set("2026-03-01T09:00:00.000Z"));

  async function addProduct(admin: Agent, sku: string, costPrice: number, salePrice: number) {
    const response = await admin.post("/api/products").send({
      sku,
      name: `Product ${sku}`,
      category: "Coffee",
      costPrice,
      salePrice,
      reorderPoint: 0,
    });
    expect(response.status).toBe(201);
    return response.body.id as string;
  }

  const recordIn = (admin: Agent, productId: string, quantity: number, unitCost: number) =>
    admin.post(`/api/products/${productId}/movements`).send({ type: "in", quantity, unitCost }).expect(201);
  const recordOut = (admin: Agent, productId: string, quantity: number, unitSalePrice: number) =>
    admin.post(`/api/products/${productId}/movements`).send({ type: "out", quantity, unitSalePrice }).expect(201);
  const margin = async (agent: Agent, query = "") => {
    const response = await agent.get(`/api/dashboard/margin${query}`);
    expect(response.status).toBe(200);
    return response.body as MarginReport;
  };

  it("adds up each Out's Unit Sale Price minus Cost Price, discounted Outs included", async () => {
    const { admin } = await signUpBusiness(app);
    const beans = await addProduct(admin, "BEANS", 450, 899);
    await recordIn(admin, beans, 20, 450);
    await recordOut(admin, beans, 3, 899); // 3 × 4.49 = 13.47
    await recordOut(admin, beans, 2, 500); // discounted: 2 × 0.50 = 1.00

    const report = await margin(admin);
    expect(report.totalMargin).toBe(1447);
    expect(report.products).toEqual([
      {
        id: beans,
        sku: "BEANS",
        name: "Product BEANS",
        unitsSold: 5,
        revenue: 3697,
        margin: 1447,
      },
    ]);
  });

  it("counts only Outs in the last 30 days by default, an Out exactly 30 days ago included", async () => {
    const { admin } = await signUpBusiness(app);
    const beans = await addProduct(admin, "BEANS", 400, 900);
    await recordIn(admin, beans, 20, 400);
    await recordOut(admin, beans, 1, 900); // 5.00 margin, at 2026-03-01 09:00

    clock.advanceDays(30);
    const report = await margin(admin);
    expect(report.from).toBe("2026-03-01T09:00:00.000Z");
    expect(report.to).toBe("2026-03-31T09:00:00.000Z");
    expect(report.totalMargin).toBe(500);

    clock.advanceMinutes(1);
    expect(await margin(admin)).toMatchObject({ totalMargin: 0, products: [] });
  });

  it("offers 7 and 90 day periods", async () => {
    const { admin } = await signUpBusiness(app);
    const beans = await addProduct(admin, "BEANS", 400, 900);
    await recordIn(admin, beans, 20, 400);
    await recordOut(admin, beans, 1, 900); // day 0: 5.00
    clock.advanceDays(60);
    await recordOut(admin, beans, 2, 900); // day 60: 10.00
    clock.advanceDays(5);
    await recordOut(admin, beans, 1, 600); // day 65: 2.00

    expect((await margin(admin, "?days=7")).totalMargin).toBe(1200);
    expect((await margin(admin, "?days=30")).totalMargin).toBe(1200);
    expect((await margin(admin, "?days=90")).totalMargin).toBe(1700);
    expect((await margin(admin, "?days=90")).from).toBe("2026-02-04T09:00:00.000Z");
  });

  it("keeps Margin already earned when prices change later", async () => {
    const { admin } = await signUpBusiness(app);
    const beans = await addProduct(admin, "BEANS", 400, 900);
    await recordIn(admin, beans, 10, 400);
    await recordOut(admin, beans, 2, 900); // 2 × 5.00 = 10.00
    expect((await margin(admin)).totalMargin).toBe(1000);

    await admin
      .patch(`/api/products/${beans}`)
      .send({
        sku: "BEANS",
        name: "Product BEANS",
        category: "Coffee",
        costPrice: 700,
        salePrice: 1200,
        reorderPoint: 0,
      })
      .expect(200);
    await recordIn(admin, beans, 5, 800);
    expect((await margin(admin)).totalMargin).toBe(1000);

    // A new Out is valued at the Cost Price of its own moment: the latest In's 8.00.
    await recordOut(admin, beans, 1, 1200);
    expect((await margin(admin)).totalMargin).toBe(1400);
  });

  it("ranks Products by Margin, not units, with selling below cost as negative Margin", async () => {
    const { admin } = await signUpBusiness(app);
    const cups = await addProduct(admin, "CUPS", 100, 150);
    const grinder = await addProduct(admin, "GRINDER", 5000, 8000);
    const kettle = await addProduct(admin, "KETTLE", 3000, 3500);
    await recordIn(admin, cups, 100, 100);
    await recordIn(admin, grinder, 5, 5000);
    await recordIn(admin, kettle, 5, 3000);
    await recordOut(admin, cups, 50, 150); // 50 units, 25.00
    await recordOut(admin, grinder, 1, 8000); // 1 unit, 30.00
    await recordOut(admin, kettle, 2, 2500); // sold below cost: −10.00

    const report = await margin(admin);
    expect(
      report.products.map(({ sku, unitsSold, margin }) => ({
        sku,
        unitsSold,
        margin,
      })),
    ).toEqual([
      { sku: "GRINDER", unitsSold: 1, margin: 3000 },
      { sku: "CUPS", unitsSold: 50, margin: 2500 },
      { sku: "KETTLE", unitsSold: 2, margin: -1000 },
    ]);
    expect(report.totalMargin).toBe(4500);
  });

  it("includes only the signed-in Business's Outs, and is empty when the period has none", async () => {
    const { admin } = await signUpBusiness(app);
    const { admin: otherAdmin } = await signUpBusiness(app);
    const beans = await addProduct(otherAdmin, "BEANS", 400, 900);
    await recordIn(otherAdmin, beans, 10, 400);
    await recordOut(otherAdmin, beans, 1, 900);

    // Products without Outs aren't listed either.
    await addProduct(admin, "CUPS", 100, 150);
    expect(await margin(admin)).toEqual({
      from: "2026-01-30T09:00:00.000Z",
      to: "2026-03-01T09:00:00.000Z",
      totalMargin: 0,
      products: [],
    });
    expect((await margin(otherAdmin)).totalMargin).toBe(500);
  });

  it("is open to Staff and closed to anyone signed out", async () => {
    const { admin } = await signUpBusiness(app);
    const { staff } = await addStaff(app, admin);
    expect((await margin(staff)).products).toEqual([]);
    expect((await request(app).get("/api/dashboard/margin")).status).toBe(401);
  });

  it("takes a custom range of whole UTC days, both ends included", async () => {
    const { admin } = await signUpBusiness(app);
    const beans = await addProduct(admin, "BEANS", 400, 500); // 1.00 margin a unit
    clock.set("2026-03-01T00:00:00.000Z");
    await recordIn(admin, beans, 100, 400);
    clock.set("2026-03-01T23:59:00.000Z");
    await recordOut(admin, beans, 1, 500); // the day before: excluded
    clock.set("2026-03-02T00:00:00.000Z");
    await recordOut(admin, beans, 2, 500); // first minute: included
    clock.set("2026-03-03T23:59:59.000Z");
    await recordOut(admin, beans, 4, 500); // last second: included
    clock.set("2026-03-04T00:00:00.000Z");
    await recordOut(admin, beans, 8, 500); // the day after: excluded

    clock.advanceDays(10);
    const report = await margin(admin, "?from=2026-03-02&to=2026-03-03");
    expect(report).toMatchObject({
      from: "2026-03-02T00:00:00.000Z",
      to: "2026-03-03T23:59:59.999Z",
      totalMargin: 600,
    });
    expect(report.products[0]!.unitsSold).toBe(6);

    // A single day.
    expect((await margin(admin, "?from=2026-03-04&to=2026-03-04")).totalMargin).toBe(800);
  });

  it("refuses a custom range that is incomplete, backwards or not real dates", async () => {
    const { admin } = await signUpBusiness(app);
    for (const query of [
      "?from=2026-03-02",
      "?to=2026-03-02",
      "?from=2026-03-05&to=2026-03-02",
      "?from=2026-02-30&to=2026-03-02",
      "?from=yesterday&to=today",
      "?days=7&from=2026-03-01&to=2026-03-02",
    ]) {
      const response = await admin.get(`/api/dashboard/margin${query}`);
      expect(response.status, query).toBe(400);
    }
  });

  it("refuses a period that isn't 7, 30 or 90 days", async () => {
    const { admin } = await signUpBusiness(app);
    for (const days of ["14", "0", "abc"]) {
      const response = await admin.get(`/api/dashboard/margin?days=${days}`);
      expect(response.status).toBe(400);
    }
  });
});
