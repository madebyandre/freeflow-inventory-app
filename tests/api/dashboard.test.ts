import request from "supertest";
import { describe, expect, it } from "vitest";
import { addStaff, signUpBusiness } from "./support/businesses.js";
import { buildTestApp } from "./support/test-app.js";

type Agent = ReturnType<typeof request.agent>;

interface Dashboard {
  stockValue: number;
  productCount: number;
  lowStock: { id: string; sku: string; name: string; onHandQuantity: number; reorderPoint: number; shortfall: number }[];
  deadStockWindowDays: number;
  deadStock: unknown[];
}

describe("Dashboard", () => {
  const { app } = buildTestApp();

  async function addProduct(admin: Agent, sku: string, fields: { costPrice: number; reorderPoint: number }) {
    const response = await admin
      .post("/api/products")
      .send({ sku, name: `Product ${sku}`, category: "Coffee", salePrice: 2000, ...fields });
    expect(response.status).toBe(201);
    return response.body.id as string;
  }

  const recordIn = (admin: Agent, productId: string, quantity: number, unitCost: number) =>
    admin.post(`/api/products/${productId}/movements`).send({ type: "in", quantity, unitCost }).expect(201);
  const recordOut = (admin: Agent, productId: string, quantity: number) =>
    admin.post(`/api/products/${productId}/movements`).send({ type: "out", quantity, unitSalePrice: 2000 }).expect(201);
  const dashboard = async (agent: Agent) => {
    const response = await agent.get("/api/dashboard");
    expect(response.status).toBe(200);
    return response.body as Dashboard;
  };

  it("starts empty for a new Business", async () => {
    const { admin } = await signUpBusiness(app);

    expect(await dashboard(admin)).toEqual({ stockValue: 0, productCount: 0, lowStock: [], deadStockWindowDays: 30, deadStock: [] });
  });

  it("sums On-hand Quantity × Cost Price over the Business's Products", async () => {
    const { admin } = await signUpBusiness(app);
    const beans = await addProduct(admin, "BEANS", { costPrice: 450, reorderPoint: 0 });
    const grinder = await addProduct(admin, "GRINDER", { costPrice: 1200, reorderPoint: 0 });
    await addProduct(admin, "FILTERS", { costPrice: 300, reorderPoint: 0 });
    await recordIn(admin, beans, 12, 450);
    await recordOut(admin, beans, 2);
    await recordIn(admin, grinder, 3, 1200);

    // 10 × 4.50 + 3 × 12.00 + 0 × 3.00 = 81.00
    expect(await dashboard(admin)).toMatchObject({ stockValue: 8100, productCount: 3 });
  });

  it("values all units at the new Cost Price after an In changes it (ADR-0002)", async () => {
    const { admin } = await signUpBusiness(app);
    const grinder = await addProduct(admin, "GRINDER", { costPrice: 1200, reorderPoint: 0 });
    await recordIn(admin, grinder, 3, 1200);
    expect((await dashboard(admin)).stockValue).toBe(3600);

    await recordIn(admin, grinder, 2, 1500);

    // 5 × 15.00, not 3 × 12.00 + 2 × 15.00
    expect((await dashboard(admin)).stockValue).toBe(7500);
  });

  it("lists exactly the Products at or below their Reorder Point, largest shortfall first", async () => {
    const { admin } = await signUpBusiness(app);
    const atPoint = await addProduct(admin, "AT-POINT", { costPrice: 100, reorderPoint: 5 });
    const farBelow = await addProduct(admin, "FAR-BELOW", { costPrice: 100, reorderPoint: 20 });
    const above = await addProduct(admin, "ABOVE", { costPrice: 100, reorderPoint: 5 });
    const slightlyBelow = await addProduct(admin, "SLIGHTLY-BELOW", { costPrice: 100, reorderPoint: 10 });
    await recordIn(admin, atPoint, 5, 100);
    await recordIn(admin, farBelow, 2, 100);
    await recordIn(admin, above, 6, 100);
    await recordIn(admin, slightlyBelow, 7, 100);

    const { lowStock } = await dashboard(admin);

    expect(lowStock).toEqual([
      { id: farBelow, sku: "FAR-BELOW", name: "Product FAR-BELOW", onHandQuantity: 2, reorderPoint: 20, shortfall: 18 },
      { id: slightlyBelow, sku: "SLIGHTLY-BELOW", name: "Product SLIGHTLY-BELOW", onHandQuantity: 7, reorderPoint: 10, shortfall: 3 },
      { id: atPoint, sku: "AT-POINT", name: "Product AT-POINT", onHandQuantity: 5, reorderPoint: 5, shortfall: 0 },
    ]);
  });

  it("puts Out of Stock Products first, each group by shortfall", async () => {
    const { admin } = await signUpBusiness(app);
    const low = await addProduct(admin, "LOW", { costPrice: 100, reorderPoint: 24 });
    await addProduct(admin, "EMPTY-SMALL", { costPrice: 100, reorderPoint: 0 });
    await addProduct(admin, "EMPTY-BIG", { costPrice: 100, reorderPoint: 4 });
    const slightlyLow = await addProduct(admin, "SLIGHTLY-LOW", { costPrice: 100, reorderPoint: 10 });
    await recordIn(admin, low, 9, 100);
    await recordIn(admin, slightlyLow, 8, 100);

    const { lowStock } = await dashboard(admin);

    // 15 short with 9 on hand still sells; an empty shelf doesn't.
    expect(lowStock.map((item) => [item.sku, item.shortfall])).toEqual([
      ["EMPTY-BIG", 4],
      ["EMPTY-SMALL", 0],
      ["LOW", 15],
      ["SLIGHTLY-LOW", 2],
    ]);
  });

  it("orders Products with the same shortfall by name", async () => {
    const { admin } = await signUpBusiness(app);
    await addProduct(admin, "ZEBRA", { costPrice: 100, reorderPoint: 4 });
    await addProduct(admin, "apple", { costPrice: 100, reorderPoint: 4 });

    const { lowStock } = await dashboard(admin);

    expect(lowStock.map((item) => item.sku)).toEqual(["apple", "ZEBRA"]);
  });

  it("counts only the signed-in Business's Products", async () => {
    const first = await signUpBusiness(app);
    const second = await signUpBusiness(app);
    const beans = await addProduct(first.admin, "BEANS", { costPrice: 450, reorderPoint: 50 });
    await recordIn(first.admin, beans, 10, 450);
    const tea = await addProduct(second.admin, "TEA", { costPrice: 200, reorderPoint: 1 });
    await recordIn(second.admin, tea, 4, 200);

    expect(await dashboard(first.admin)).toMatchObject({
      stockValue: 4500,
      productCount: 1,
      lowStock: [{ id: beans }],
    });
    expect(await dashboard(second.admin)).toEqual({ stockValue: 800, productCount: 1, lowStock: [], deadStockWindowDays: 30, deadStock: [] });
  });

  it("is open to Staff", async () => {
    const { admin } = await signUpBusiness(app);
    const beans = await addProduct(admin, "BEANS", { costPrice: 450, reorderPoint: 0 });
    await recordIn(admin, beans, 2, 450);
    const { staff } = await addStaff(app, admin);

    expect(await dashboard(staff)).toMatchObject({ stockValue: 900, productCount: 1 });
  });

  it("refuses signed-out requests", async () => {
    const response = await request(app).get("/api/dashboard");

    expect(response.status).toBe(401);
  });
});
