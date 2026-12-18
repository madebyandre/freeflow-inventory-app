import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import type { Dashboard, MarginReport } from "../../src/shared/dashboard.js";
import type { Product } from "../../src/shared/product.js";
import type { HistoryMovement, MovementPage } from "../../src/shared/stock-movement.js";
import { signUpBusiness } from "./support/businesses.js";
import { buildTestApp, TestClock } from "./support/test-app.js";

type Agent = ReturnType<typeof request.agent>;

const clock = new TestClock("2026-06-01T12:00:00.000Z");
const { app } = buildTestApp({ clock });

let visitors = 0;
/** An IP address no other start in this file has used. */
const freshIp = () => `10.1.${Math.floor(++visitors / 250)}.${visitors % 250}`;

async function tryDemo(ip = freshIp()) {
  const visitor = request.agent(app);
  const response = await visitor.post("/api/demo").set("X-Forwarded-For", ip);
  return { visitor, response };
}

async function startDemo(ip?: string): Promise<Agent> {
  const { visitor, response } = await tryDemo(ip);
  if (response.status !== 201) throw new Error(`Demo start failed: ${response.status} ${JSON.stringify(response.body)}`);
  return visitor;
}

async function allMovements(agent: Agent): Promise<HistoryMovement[]> {
  const movements: HistoryMovement[] = [];
  let cursor: string | null = null;
  do {
    const response: { body: MovementPage } = await agent.get("/api/movements").query(cursor ? { cursor } : {});
    movements.push(...response.body.movements);
    cursor = response.body.nextCursor;
  } while (cursor);
  return movements;
}

// Each test starts with no live demos and no recent starts: the next start cleans up.
beforeEach(() => clock.advanceDays(2));

describe("starting a demo", () => {
  it("signs the visitor in as the Admin of a new Demo Business", async () => {
    const visitor = await startDemo();

    const me = await visitor.get("/api/me");

    expect(me.status).toBe(200);
    expect(me.body.user).toMatchObject({ role: "admin", mustChangePassword: false });
    expect(me.body.business).toMatchObject({ isDemo: true, currency: "USD", deadStockWindowDays: 30 });
  });

  it("fills the dashboard with Low Stock, Dead Stock and at least one negative Margin", async () => {
    const visitor = await startDemo();

    const dashboard: Dashboard = (await visitor.get("/api/dashboard")).body;
    const margin: MarginReport = (await visitor.get("/api/dashboard/margin")).body;

    expect(dashboard.productCount).toBeGreaterThanOrEqual(28);
    expect(dashboard.lowStock.length).toBeGreaterThan(0);
    expect(dashboard.lowStock.length).toBeLessThan(dashboard.productCount / 2);
    // A few have sold out; more are running low but still have some left.
    const soldOut = dashboard.lowStock.filter((item) => item.onHandQuantity === 0);
    expect(soldOut.length).toBeGreaterThan(0);
    expect(dashboard.lowStock.length - soldOut.length).toBeGreaterThan(soldOut.length);
    expect(dashboard.deadStock.length).toBeGreaterThan(0);
    expect(dashboard.deadStock.length).toBeLessThan(dashboard.productCount / 2);
    expect(margin.products.some((item) => item.margin < 0)).toBe(true);
    expect(margin.totalMargin).toBeGreaterThan(0);
  });

  it("seeds about 6 months of history whose sums are the On-hand Quantities, never below zero", async () => {
    const visitor = await startDemo();

    const products: Product[] = (await visitor.get("/api/products")).body;
    const movements = (await allMovements(visitor)).reverse(); // oldest first

    const onHand = new Map<string, number>();
    for (const movement of movements) {
      const after = (onHand.get(movement.productId) ?? 0) + movement.quantityChange;
      expect(after).toBeGreaterThanOrEqual(0);
      onHand.set(movement.productId, after);
    }
    for (const product of products) expect(product.onHandQuantity).toBe(onHand.get(product.id) ?? 0);

    const ageInDays = (movement: HistoryMovement) =>
      (clock.now().getTime() - new Date(movement.createdAt).getTime()) / (24 * 60 * 60 * 1000);
    expect(ageInDays(movements[0]!)).toBeGreaterThan(170);
    expect(ageInDays(movements[0]!)).toBeLessThan(190);
    expect(ageInDays(movements.at(-1)!)).toBeGreaterThanOrEqual(0);
    expect(new Set(movements.map((movement) => movement.type))).toEqual(new Set(["in", "out", "adjustment"]));
  });

  it("keeps each visitor's demo to themselves", async () => {
    const first = await startDemo();
    const second = await startDemo();

    const created = await first
      .post("/api/products")
      .send({ sku: "ONLY-MINE", name: "Only mine", category: "Test", costPrice: 1, salePrice: 2, reorderPoint: 0 });
    expect(created.status).toBe(201);

    const firstProducts: Product[] = (await first.get("/api/products")).body;
    const secondProducts: Product[] = (await second.get("/api/products")).body;
    expect(secondProducts.map((product) => product.sku)).not.toContain("ONLY-MINE");
    const firstIds = new Set(firstProducts.map((product) => product.id));
    expect(secondProducts.filter((product) => firstIds.has(product.id))).toEqual([]);
    expect((await second.get(`/api/products/${created.body.id}`)).status).toBe(404);
  });
});

describe("protecting the free database", () => {
  async function expectBusy(ip?: string) {
    const { visitor, response } = await tryDemo(ip);
    expect(response.status).toBe(429);
    expect(response.body.error).toEqual({ code: "demo_busy", message: "Demo is busy, try again later." });
    expect((await visitor.get("/api/me")).status).toBe(401);
  }

  it("deletes Demo Businesses older than 24 hours when the next demo starts, and keeps newer ones", async () => {
    const old = await startDemo();
    clock.advanceMinutes(2);
    const newer = await startDemo();

    clock.advanceMinutes(24 * 60 - 1); // the first is now a minute over 24 hours, the second a minute under
    expect((await old.get("/api/me")).status).toBe(200);
    await startDemo();

    expect((await old.get("/api/me")).status).toBe(401);
    expect((await newer.get("/api/me")).status).toBe(200);
    expect((await newer.get("/api/products")).body.length).toBeGreaterThan(0);
  });

  it("never deletes a normal Business", async () => {
    const { admin } = await signUpBusiness(app);
    const created = await admin
      .post("/api/products")
      .send({ sku: "KEEP", name: "Keep me", category: "Test", costPrice: 1, salePrice: 2, reorderPoint: 0 });
    expect(created.status).toBe(201);

    clock.advanceDays(30);
    await startDemo();

    expect((await admin.get("/api/products")).body.map((product: Product) => product.sku)).toEqual(["KEEP"]);
  });

  it("refuses a 4th start from one IP address within an hour, and allows it again after the hour", async () => {
    const ip = freshIp();
    for (let start = 0; start < 3; start++) await startDemo(ip);

    clock.advanceMinutes(59);
    await expectBusy(ip);
    await startDemo(); // another visitor isn't affected

    clock.advanceMinutes(1);
    await startDemo(ip);
  });

  it("holds the per-IP limit when starts arrive at the same moment", async () => {
    const ip = freshIp();

    const results = await Promise.all(Array.from({ length: 5 }, () => tryDemo(ip)));

    expect(results.map(({ response }) => response.status).sort()).toEqual([201, 201, 201, 429, 429]);
  });

  it("refuses a new start while 100 Demo Businesses are live", { timeout: 120_000 }, async () => {
    for (let demo = 0; demo < 100; demo++) await startDemo();

    await expectBusy();

    clock.advanceDays(2);
    await startDemo();
  });
});
