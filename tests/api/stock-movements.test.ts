import request from "supertest";
import { describe, expect, it } from "vitest";
import { addStaff, signUpBusiness } from "./support/businesses.js";
import { buildTestApp } from "./support/test-app.js";

const espresso = {
  sku: "ESP-250",
  name: "Espresso beans 250g",
  category: "Coffee",
  costPrice: 450,
  salePrice: 899,
  reorderPoint: 12,
};

type Agent = ReturnType<typeof request.agent>;

describe("Stock Movements", () => {
  const { app, clock } = buildTestApp();

  async function business() {
    const { admin } = await signUpBusiness(app);
    const { id } = (await admin.post("/api/products").send(espresso)).body as { id: string };
    return { admin, productId: id };
  }

  const record = (agent: Agent, productId: string, body: object) =>
    agent.post(`/api/products/${productId}/movements`).send(body);
  const read = async (agent: Agent, productId: string) =>
    (await agent.get(`/api/products/${productId}`)).body as { onHandQuantity: number; costPrice: number };

  it("records an In: it adds the units and sets the Cost Price to the Unit Cost", async () => {
    const { admin, productId } = await business();

    const response = await record(admin, productId, { type: "in", quantity: 24, unitCost: 500, note: "Weekly order" });

    expect(response.status).toBe(201);
    expect(response.body.onHandQuantity).toBe(24);
    expect(response.body.warning).toBeUndefined();
    expect(response.body.movement).toMatchObject({
      productId,
      type: "in",
      quantityChange: 24,
      unitCost: 500,
      unitSalePrice: null,
      costPriceAtSale: null,
      note: "Weekly order",
    });
    expect(await read(admin, productId)).toMatchObject({ onHandQuantity: 24, costPrice: 500 });
  });

  it("records an Out: it removes the units and stores the Unit Sale Price and the Cost Price at that moment", async () => {
    const { admin, productId } = await business();
    await record(admin, productId, { type: "in", quantity: 10, unitCost: 500 });

    const response = await record(admin, productId, { type: "out", quantity: 4, unitSalePrice: 950 });
    await record(admin, productId, { type: "in", quantity: 5, unitCost: 700 });

    expect(response.status).toBe(201);
    expect(response.body.onHandQuantity).toBe(6);
    expect(response.body.warning).toBeUndefined();
    expect(response.body.movement).toMatchObject({
      type: "out",
      quantityChange: -4,
      unitCost: null,
      unitSalePrice: 950,
      costPriceAtSale: 500,
    });
    // A later In changes the Cost Price, but the stored Out keeps the cost it had.
    const history = (await admin.get(`/api/products/${productId}/movements`)).body as { type: string; costPriceAtSale: number | null }[];
    expect(history.find((m) => m.type === "out")?.costPriceAtSale).toBe(500);
  });

  it("refuses an Out that would take On-hand Quantity below zero, saying how many are available", async () => {
    const { admin, productId } = await business();
    await record(admin, productId, { type: "in", quantity: 3, unitCost: 500 });

    const response = await record(admin, productId, { type: "out", quantity: 4, unitSalePrice: 900 });

    expect(response.status).toBe(409);
    expect(response.body.error).toMatchObject({ code: "insufficient_stock", available: 3 });
    expect(response.body.error.message).toMatch(/3/);
    expect((await read(admin, productId)).onHandQuantity).toBe(3);
  });

  it("saves an Out at or below the Cost Price but answers with a warning", async () => {
    const { admin, productId } = await business();
    await record(admin, productId, { type: "in", quantity: 10, unitCost: 500 });

    const atCost = await record(admin, productId, { type: "out", quantity: 1, unitSalePrice: 500 });
    const below = await record(admin, productId, { type: "out", quantity: 1, unitSalePrice: 100 });
    const above = await record(admin, productId, { type: "out", quantity: 1, unitSalePrice: 501 });

    expect(atCost.status).toBe(201);
    expect(atCost.body.warning.code).toBe("sold_at_or_below_cost");
    expect(below.status).toBe(201);
    expect(below.body.warning.code).toBe("sold_at_or_below_cost");
    expect(above.body.warning).toBeUndefined();
    expect((await read(admin, productId)).onHandQuantity).toBe(7);
  });

  it.each([
    ["zero", 0],
    ["negative", -2],
    ["fractional", 1.5],
    ["text", "3"],
    ["too large", 1_000_001],
  ])("refuses a quantity that is %s", async (_label, quantity) => {
    const { admin, productId } = await business();

    const response = await record(admin, productId, { type: "in", quantity, unitCost: 500 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("validation_error");
    expect(response.body.error.fields.quantity).toBeTruthy();
    expect((await read(admin, productId)).onHandQuantity).toBe(0);
  });

  it("refuses a missing or unknown type and a missing or invalid price", async () => {
    const { admin, productId } = await business();

    const noType = await record(admin, productId, { quantity: 1, unitCost: 500 });
    const adjustment = await record(admin, productId, { type: "adjustment", quantity: 1 });
    const noCost = await record(admin, productId, { type: "in", quantity: 1 });
    const fractionalPrice = await record(admin, productId, { type: "out", quantity: 1, unitSalePrice: 9.5 });

    for (const response of [noType, adjustment, noCost, fractionalPrice]) {
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("validation_error");
    }
    expect(noCost.body.error.fields.unitCost).toBeTruthy();
    expect(fractionalPrice.body.error.fields.unitSalePrice).toBeTruthy();
  });

  it("lets exactly one of two simultaneous Outs for the last units succeed", async () => {
    const { admin, productId } = await business();
    await record(admin, productId, { type: "in", quantity: 5, unitCost: 500 });

    const responses = await Promise.all(
      Array.from({ length: 2 }, () => record(admin, productId, { type: "out", quantity: 5, unitSalePrice: 900 })),
    );

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(responses.find((response) => response.status === 409)?.body.error).toMatchObject({
      code: "insufficient_stock",
      available: 0,
    });
    expect((await read(admin, productId)).onHandQuantity).toBe(0);
  });

  it("records who made each Movement and when, from the clock", async () => {
    const { admin, productId } = await business();
    const { staff, details } = await addStaff(app, admin);
    clock.set("2026-03-01T09:30:00.000Z");
    await record(admin, productId, { type: "in", quantity: 10, unitCost: 500 });
    clock.set("2026-03-02T16:45:00.000Z");
    const out = await record(staff, productId, { type: "out", quantity: 2, unitSalePrice: 900, note: "  Walk-in  " });

    expect(out.status).toBe(201);
    const history = (await admin.get(`/api/products/${productId}/movements`)).body;
    expect(history).toHaveLength(2);
    expect(history[0]).toMatchObject({
      type: "out",
      userId: details.id,
      userName: details.name,
      createdAt: "2026-03-02T16:45:00.000Z",
      note: "Walk-in",
    });
    expect(history[1]).toMatchObject({ type: "in", createdAt: "2026-03-01T09:30:00.000Z" });
  });

  it("keeps Movements append-only: there is no way to edit or delete one", async () => {
    const { admin, productId } = await business();
    const { movement } = (await record(admin, productId, { type: "in", quantity: 1, unitCost: 500 })).body;

    for (const method of ["patch", "put", "delete"] as const) {
      const response = await admin[method](`/api/products/${productId}/movements/${movement.id}`).send({});
      expect(response.status).toBe(404);
    }
    expect((await read(admin, productId)).onHandQuantity).toBe(1);
  });

  it("keeps Businesses apart: no recording or reading Movements of another Business's Product", async () => {
    const { productId } = await business();
    const { admin: outsider } = await signUpBusiness(app);

    const recorded = await record(outsider, productId, { type: "in", quantity: 1, unitCost: 500 });
    const listed = await outsider.get(`/api/products/${productId}/movements`);
    const unknown = await record(outsider, "00000000-0000-4000-8000-000000000000", { type: "in", quantity: 1, unitCost: 500 });
    const notAnId = await record(outsider, "nope", { type: "in", quantity: 1, unitCost: 500 });

    for (const response of [recorded, listed, unknown, notAnId]) {
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("product_not_found");
    }
  });

  it("requires signing in", async () => {
    const { productId } = await business();

    const response = await request(app).post(`/api/products/${productId}/movements`).send({ type: "in", quantity: 1, unitCost: 1 });

    expect(response.status).toBe(401);
  });

  it("keeps On-hand Quantity equal to the sum of the Product's Movements after any sequence", async () => {
    const { admin, productId } = await business();
    let seed = 12345;
    const random = (max: number) => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed % max;
    };

    for (let step = 0; step < 60; step++) {
      const quantity = random(8) + 1;
      const body =
        random(2) === 0
          ? { type: "in", quantity, unitCost: 100 + random(900) }
          : { type: "out", quantity, unitSalePrice: 100 + random(1200) };
      const response = await record(admin, productId, body);
      expect([201, 409]).toContain(response.status);

      const history = (await admin.get(`/api/products/${productId}/movements`)).body as { quantityChange: number }[];
      const sum = history.reduce((total, movement) => total + movement.quantityChange, 0);
      const { onHandQuantity } = await read(admin, productId);
      expect(onHandQuantity).toBe(sum);
      expect(onHandQuantity).toBeGreaterThanOrEqual(0);
    }
  });

  describe("Adjustments", () => {
    const adjust = (agent: Agent, productId: string, body: object) =>
      record(agent, productId, { type: "adjustment", ...body });

    it("adds units with a reason, without touching the Cost Price", async () => {
      const { admin, productId } = await business();

      const response = await adjust(admin, productId, {
        direction: "add",
        quantity: 7,
        reason: "opening_stock",
      });

      expect(response.status).toBe(201);
      expect(response.body.onHandQuantity).toBe(7);
      expect(response.body.movement).toMatchObject({
        type: "adjustment",
        quantityChange: 7,
        adjustmentReason: "opening_stock",
        unitCost: null,
        unitSalePrice: null,
        costPriceAtSale: null,
      });
      expect(await read(admin, productId)).toMatchObject({ onHandQuantity: 7, costPrice: 450 });
    });

    it("removes units, and lets Staff record one too", async () => {
      const { admin, productId } = await business();
      const { staff } = await addStaff(app, admin);
      await adjust(admin, productId, { direction: "add", quantity: 10, reason: "stock_count" });

      const response = await adjust(staff, productId, {
        direction: "remove",
        quantity: 3,
        reason: "damaged",
        note: "Dropped box",
      });

      expect(response.status).toBe(201);
      expect(response.body.movement).toMatchObject({ quantityChange: -3, adjustmentReason: "damaged", note: "Dropped box" });
      expect(response.body.onHandQuantity).toBe(7);
      expect(response.body.warning).toBeUndefined();
    });

    it("accepts each reason on the fixed list and refuses anything else", async () => {
      const { admin, productId } = await business();
      const reasons = ["damaged", "stock_count", "opening_stock", "fixing_a_mistake"];
      for (const reason of reasons) {
        expect((await adjust(admin, productId, { direction: "add", quantity: 1, reason })).status).toBe(201);
      }
      expect((await adjust(admin, productId, { direction: "add", quantity: 1, reason: "other", note: "Gift" })).status).toBe(201);

      for (const reason of [undefined, "", "theft", "Damaged"]) {
        const response = await adjust(admin, productId, { direction: "add", quantity: 1, reason });
        expect(response.status).toBe(400);
        expect(response.body.error.fields.reason).toBeTruthy();
      }
      expect((await read(admin, productId)).onHandQuantity).toBe(5);
    });

    it("needs a note when the reason is Other", async () => {
      const { admin, productId } = await business();

      const missing = await adjust(admin, productId, { direction: "add", quantity: 1, reason: "other" });
      const blank = await adjust(admin, productId, { direction: "add", quantity: 1, reason: "other", note: "   " });

      for (const response of [missing, blank]) {
        expect(response.status).toBe(400);
        expect(response.body.error.fields.note).toBeTruthy();
      }
      expect((await read(admin, productId)).onHandQuantity).toBe(0);
    });

    it("needs a direction", async () => {
      const { admin, productId } = await business();

      const response = await adjust(admin, productId, { quantity: 1, reason: "damaged" });

      expect(response.status).toBe(400);
      expect(response.body.error.fields.direction).toBeTruthy();
    });

    it("refuses a removal that would go below zero, saying how many are available", async () => {
      const { admin, productId } = await business();
      await adjust(admin, productId, { direction: "add", quantity: 2, reason: "stock_count" });

      const response = await adjust(admin, productId, { direction: "remove", quantity: 3, reason: "damaged" });

      expect(response.status).toBe(409);
      expect(response.body.error).toMatchObject({ code: "insufficient_stock", available: 2 });
      expect((await read(admin, productId)).onHandQuantity).toBe(2);
    });

    it("fixes a mistake by adding an Adjustment, leaving the earlier Movement as it was", async () => {
      const { admin, productId } = await business();
      await record(admin, productId, { type: "in", quantity: 100, unitCost: 500 }); // meant 10

      await adjust(admin, productId, { direction: "remove", quantity: 90, reason: "fixing_a_mistake" });

      const history = (await admin.get(`/api/products/${productId}/movements`)).body as { type: string; quantityChange: number }[];
      expect(history).toHaveLength(2);
      expect(history.find((m) => m.type === "in")?.quantityChange).toBe(100);
      expect((await read(admin, productId)).onHandQuantity).toBe(10);
    });
  });
});
