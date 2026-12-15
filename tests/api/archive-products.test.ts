import request from "supertest";
import { describe, expect, it } from "vitest";
import { addStaff, signUpBusiness } from "./support/businesses.js";
import { buildTestApp } from "./support/test-app.js";

type Agent = ReturnType<typeof request.agent>;

const espresso = {
  sku: "ESP-250",
  name: "Espresso beans 250g",
  category: "Coffee",
  costPrice: 450,
  salePrice: 899,
  reorderPoint: 12,
};

describe("Archiving Products", () => {
  const { app } = buildTestApp();

  async function business() {
    const { admin } = await signUpBusiness(app);
    const { id } = (await admin.post("/api/products").send(espresso)).body as { id: string };
    return { admin, productId: id };
  }

  const record = (agent: Agent, productId: string, body: object) =>
    agent.post(`/api/products/${productId}/movements`).send(body);
  const archive = (agent: Agent, productId: string) => agent.post(`/api/products/${productId}/archive`);
  const unarchive = (agent: Agent, productId: string) => agent.post(`/api/products/${productId}/unarchive`);
  const names = async (agent: Agent, query = "") =>
    ((await agent.get(`/api/products${query}`)).body as { name: string }[]).map((row) => row.name);

  it("refuses to archive a Product with stock on hand, saying what to do", async () => {
    const { admin, productId } = await business();
    await record(admin, productId, { type: "in", quantity: 5, unitCost: 450 }).expect(201);

    const response = await archive(admin, productId);

    expect(response.status).toBe(409);
    expect(response.body.error).toMatchObject({ code: "product_has_stock", onHandQuantity: 5 });
    expect(response.body.error.message).toMatch(/Adjustment or sell the stock/);
    expect(await names(admin)).toEqual([espresso.name]);
  });

  it("archives a Product with nothing on hand, after a removing Adjustment", async () => {
    const { admin, productId } = await business();
    await record(admin, productId, { type: "in", quantity: 5, unitCost: 450 }).expect(201);
    await record(admin, productId, { type: "adjustment", direction: "remove", quantity: 5, reason: "damaged" }).expect(201);

    const response = await archive(admin, productId);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: productId, archived: true, onHandQuantity: 0 });
  });

  it("hides Archived Products from the list and shows them in the archived view", async () => {
    const { admin, productId } = await business();
    await archive(admin, productId).expect(200);

    expect(await names(admin)).toEqual([]);
    expect(await names(admin, "?archived=true")).toEqual([espresso.name]);
    expect(await names(admin, `?search=ESP`)).toEqual([]);
    expect(((await admin.get("/api/products/categories")).body as string[])).toEqual([]);
    expect((await admin.get(`/api/products/${productId}`)).body.archived).toBe(true);
  });

  it("refuses every kind of Movement against an Archived Product, and un-archiving allows them again", async () => {
    const { admin, productId } = await business();
    await archive(admin, productId).expect(200);

    for (const body of [
      { type: "in", quantity: 1, unitCost: 450 },
      { type: "out", quantity: 1, unitSalePrice: 899 },
      { type: "adjustment", direction: "add", quantity: 1, reason: "stock_count" },
    ]) {
      const response = await record(admin, productId, body);
      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe("product_archived");
    }

    await unarchive(admin, productId).expect(200);
    await record(admin, productId, { type: "in", quantity: 2, unitCost: 450 }).expect(201);
  });

  it("keeps an Archived Product's past Movements and its Margin", async () => {
    const { admin, productId } = await business();
    await record(admin, productId, { type: "in", quantity: 3, unitCost: 450 }).expect(201);
    await record(admin, productId, { type: "out", quantity: 3, unitSalePrice: 899 }).expect(201);
    await archive(admin, productId).expect(200);

    const movements = await admin.get(`/api/products/${productId}/movements`);
    expect(movements.body).toHaveLength(2);
    const margin = await admin.get("/api/dashboard/margin");
    expect(margin.body.products).toMatchObject([{ id: productId, margin: 3 * (899 - 450) }]);
  });

  it("brings an un-archived Product back to the list", async () => {
    const { admin, productId } = await business();
    await archive(admin, productId).expect(200);

    const response = await unarchive(admin, productId);

    expect(response.status).toBe(200);
    expect(response.body.archived).toBe(false);
    expect(await names(admin)).toEqual([espresso.name]);
    expect(await names(admin, "?archived=true")).toEqual([]);
  });

  it("leaves Archived Products out of Stock Value, Low Stock and the Product count", async () => {
    const { admin, productId } = await business();
    const dashboard = async () => (await admin.get("/api/dashboard")).body;
    // Reorder Point 12 and nothing on hand: it shows as Low Stock until archived.
    expect(await dashboard()).toMatchObject({ productCount: 1, lowStock: [{ id: productId }] });

    await archive(admin, productId).expect(200);

    expect(await dashboard()).toMatchObject({ productCount: 0, stockValue: 0, lowStock: [], deadStock: [] });
  });

  it("refuses Staff, and Admins of other Businesses", async () => {
    const { admin, productId } = await business();
    const { staff } = await addStaff(app, admin);
    const other = await signUpBusiness(app);

    expect((await archive(staff, productId)).status).toBe(403);
    await archive(admin, productId).expect(200);
    expect((await unarchive(staff, productId)).status).toBe(403);
    expect((await unarchive(other.admin, productId)).status).toBe(404);
    expect((await archive(other.admin, productId)).status).toBe(404);
    expect((await admin.get(`/api/products/${productId}`)).body.archived).toBe(true);
  });
});
