import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { signUpBusiness } from "./support/businesses.js";
import { buildTestApp } from "./support/test-app.js";

type Agent = ReturnType<typeof request.agent>;

interface DeadStockItem {
  id: string;
  sku: string;
  name: string;
  onHandQuantity: number;
  cashTiedUp: number;
  daysSinceLastOut: number | null;
  daysSinceFirstMovement: number;
}

describe("Dead Stock", () => {
  const { app, clock } = buildTestApp();
  beforeEach(() => clock.set("2026-03-01T09:00:00.000Z"));

  async function addProduct(admin: Agent, sku: string, costPrice = 100) {
    const response = await admin
      .post("/api/products")
      .send({ sku, name: `Product ${sku}`, category: "Coffee", costPrice, salePrice: 2000, reorderPoint: 0 });
    expect(response.status).toBe(201);
    return response.body.id as string;
  }

  const recordIn = (admin: Agent, productId: string, quantity: number, unitCost = 100) =>
    admin.post(`/api/products/${productId}/movements`).send({ type: "in", quantity, unitCost }).expect(201);
  const recordOut = (admin: Agent, productId: string, quantity: number) =>
    admin.post(`/api/products/${productId}/movements`).send({ type: "out", quantity, unitSalePrice: 2000 }).expect(201);
  const deadStock = async (agent: Agent) => {
    const response = await agent.get("/api/dashboard");
    expect(response.status).toBe(200);
    return response.body.deadStock as DeadStockItem[];
  };

  it("lists a Product once its last Out is older than the Dead Stock Window, not on the boundary", async () => {
    const { admin } = await signUpBusiness(app);
    const beans = await addProduct(admin, "BEANS", 450);
    await recordIn(admin, beans, 10, 450);
    await recordOut(admin, beans, 2);

    clock.advanceDays(29);
    expect(await deadStock(admin)).toEqual([]);

    // Exactly 30 days after the Out is still inside the 30-day window.
    clock.advanceDays(1);
    expect(await deadStock(admin)).toEqual([]);

    clock.advanceMinutes(1);
    expect(await deadStock(admin)).toEqual([
      {
        id: beans,
        sku: "BEANS",
        name: "Product BEANS",
        onHandQuantity: 8,
        cashTiedUp: 3600,
        daysSinceLastOut: 30,
        daysSinceFirstMovement: 30,
      },
    ]);
  });

  it("judges a Product that has never had an Out from its first Stock Movement", async () => {
    const { admin } = await signUpBusiness(app);
    const grinder = await addProduct(admin, "GRINDER", 1200);
    await recordIn(admin, grinder, 3, 1200);

    // Arrived yesterday: not Dead Stock, even though it has never sold.
    clock.advanceDays(1);
    expect(await deadStock(admin)).toEqual([]);

    // A later In doesn't restart the count: only an Out does.
    clock.advanceDays(20);
    await recordIn(admin, grinder, 2, 1200);
    clock.advanceDays(9);
    expect(await deadStock(admin)).toEqual([]);

    clock.advanceDays(1);
    expect(await deadStock(admin)).toEqual([
      {
        id: grinder,
        sku: "GRINDER",
        name: "Product GRINDER",
        onHandQuantity: 5,
        cashTiedUp: 6000,
        daysSinceLastOut: null,
        daysSinceFirstMovement: 31,
      },
    ]);
  });

  it("leaves out Products with nothing on hand", async () => {
    const { admin } = await signUpBusiness(app);
    const soldOut = await addProduct(admin, "SOLD-OUT");
    await recordIn(admin, soldOut, 4);
    await recordOut(admin, soldOut, 4);
    await addProduct(admin, "NEVER-STOCKED");

    clock.advanceDays(90);

    expect(await deadStock(admin)).toEqual([]);
  });

  it("puts the most cash tied up first, then orders by name", async () => {
    const { admin } = await signUpBusiness(app);
    const cheap = await addProduct(admin, "CHEAP");
    const pricey = await addProduct(admin, "PRICEY");
    const zebra = await addProduct(admin, "ZEBRA");
    const apple = await addProduct(admin, "apple");
    await recordIn(admin, cheap, 50, 100); // 50.00
    await recordIn(admin, pricey, 2, 4000); // 80.00
    await recordIn(admin, zebra, 3, 1000); // 30.00
    await recordIn(admin, apple, 6, 500); // 30.00

    clock.advanceDays(45);

    const items = await deadStock(admin);
    expect(items.map((item) => [item.sku, item.cashTiedUp])).toEqual([
      ["PRICEY", 8000],
      ["CHEAP", 5000],
      ["apple", 3000],
      ["ZEBRA", 3000],
    ]);
  });

  it("includes only the signed-in Business's Products", async () => {
    const first = await signUpBusiness(app);
    const second = await signUpBusiness(app);
    const beans = await addProduct(first.admin, "BEANS");
    await recordIn(first.admin, beans, 5);
    const tea = await addProduct(second.admin, "TEA");
    await recordIn(second.admin, tea, 5);

    clock.advanceDays(60);

    expect((await deadStock(first.admin)).map((item) => item.id)).toEqual([beans]);
    expect((await deadStock(second.admin)).map((item) => item.id)).toEqual([tea]);
  });
});
