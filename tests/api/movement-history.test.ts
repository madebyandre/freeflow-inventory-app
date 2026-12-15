import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import type { HistoryMovement, MovementFilterOptions, MovementPage } from "../../src/shared/stock-movement.js";
import { addStaff, signUpBusiness } from "./support/businesses.js";
import { buildTestApp } from "./support/test-app.js";

type Agent = ReturnType<typeof request.agent>;

describe("Movement history", () => {
  const { app, clock } = buildTestApp();
  beforeEach(() => clock.set("2026-03-01T09:00:00.000Z"));

  async function addProduct(admin: Agent, sku: string, name = `Product ${sku}`) {
    const response = await admin
      .post("/api/products")
      .send({ sku, name, category: "Coffee", costPrice: 450, salePrice: 899, reorderPoint: 0 });
    expect(response.status).toBe(201);
    return response.body.id as string;
  }
  const record = (agent: Agent, productId: string, body: object) =>
    agent.post(`/api/products/${productId}/movements`).send(body).expect(201);
  const history = async (agent: Agent, query = "") => {
    const response = await agent.get(`/api/movements${query}`);
    expect(response.status).toBe(200);
    return response.body as MovementPage;
  };
  const csv = async (agent: Agent, query = "") => {
    const response = await agent.get(`/api/movements/export.csv${query}`).buffer(true);
    expect(response.status).toBe(200);
    return response;
  };
  /** The CSV's data rows as arrays of cells (these tests avoid commas and quotes in cells they split). */
  const csvRows = (text: string) =>
    text
      .replace(/^﻿/, "")
      .split("\r\n")
      .filter(Boolean)
      .map((line) => line.split(","));

  it("lists every Movement of the Business newest first, with Product, User and prices", async () => {
    const { admin, details } = await signUpBusiness(app);
    const beans = await addProduct(admin, "BEANS", "Espresso beans");
    await record(admin, beans, { type: "in", quantity: 10, unitCost: 450 });
    clock.advanceMinutes(5);
    await record(admin, beans, { type: "out", quantity: 2, unitSalePrice: 899 });
    clock.advanceMinutes(5);
    await record(admin, beans, { type: "adjustment", direction: "remove", quantity: 1, reason: "damaged", note: "Dropped" });

    const page = await history(admin);

    expect(page.nextCursor).toBeNull();
    expect(page.movements.map((m) => m.type)).toEqual(["adjustment", "out", "in"]);
    expect(page.movements[0]).toMatchObject({
      productId: beans,
      productSku: "BEANS",
      productName: "Espresso beans",
      quantityChange: -1,
      adjustmentReason: "damaged",
      note: "Dropped",
      userName: details.name,
    });
    expect(page.movements[1]).toMatchObject({ quantityChange: -2, unitSalePrice: 899, costPriceAtSale: 450 });
    expect(page.movements[2]).toMatchObject({ quantityChange: 10, unitCost: 450 });
  });

  it("pages through the history without repeating or skipping, even when times tie", async () => {
    const { admin } = await signUpBusiness(app);
    const beans = await addProduct(admin, "BEANS");
    // The clock stands still, so all 120 Movements share one time and only the id orders them.
    for (let i = 0; i < 120; i++) await record(admin, beans, { type: "in", quantity: 1, unitCost: 450 });

    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const page: MovementPage = await history(admin, cursor ? `?cursor=${cursor}` : "");
      expect(page.movements.length).toBeLessThanOrEqual(50);
      seen.push(...page.movements.map((m) => m.id));
      cursor = page.nextCursor;
      pages++;
    } while (cursor);

    expect(pages).toBe(3);
    expect(seen).toHaveLength(120);
    expect(new Set(seen).size).toBe(120);
  });

  it("filters by date range, Product, type, User and Adjustment Reason, alone and combined", async () => {
    const { admin, details } = await signUpBusiness(app);
    const { staff, details: staffDetails } = await addStaff(app, admin);
    const beans = await addProduct(admin, "BEANS");
    const filters = await addProduct(admin, "FILTERS");
    clock.set("2026-03-01T10:00:00.000Z");
    await record(admin, beans, { type: "in", quantity: 20, unitCost: 450 }); // 0 admin in beans, 1 Mar
    await record(admin, filters, { type: "in", quantity: 20, unitCost: 300 }); // 1 admin in filters, 1 Mar
    clock.set("2026-03-02T23:59:59.999Z");
    await record(staff, beans, { type: "out", quantity: 3, unitSalePrice: 899 }); // 2 staff out beans, end of 2 Mar
    clock.set("2026-03-03T00:00:00.000Z");
    await record(admin, beans, { type: "adjustment", direction: "remove", quantity: 1, reason: "damaged" }); // 3
    await record(staff, filters, { type: "adjustment", direction: "add", quantity: 1, reason: "stock_count" }); // 4

    const adminId = (await admin.get("/api/me")).body.user.id as string;
    const ids = async (query: string) => (await history(admin, query)).movements.map((m) => `${m.productSku}:${m.type}:${m.userName}`);
    const admin_ = details.name;
    const staff_ = staffDetails.name;

    expect(await ids("?type=out")).toEqual([`BEANS:out:${staff_}`]);
    expect(await ids(`?productId=${filters}`)).toEqual([`FILTERS:adjustment:${staff_}`, `FILTERS:in:${admin_}`]);
    expect(await ids(`?userId=${staffDetails.id}`)).toEqual([`FILTERS:adjustment:${staff_}`, `BEANS:out:${staff_}`]);
    expect(await ids("?reason=damaged")).toEqual([`BEANS:adjustment:${admin_}`]);
    // A range covers whole UTC days, both ends included.
    expect(await ids("?from=2026-03-02&to=2026-03-02")).toEqual([`BEANS:out:${staff_}`]);
    expect(await ids("?from=2026-03-02")).toHaveLength(3);
    expect(await ids("?to=2026-03-01")).toHaveLength(2);
    // Combined: each narrows the others.
    expect(await ids(`?productId=${beans}&type=adjustment`)).toEqual([`BEANS:adjustment:${admin_}`]);
    expect(await ids(`?userId=${staffDetails.id}&from=2026-03-03`)).toEqual([`FILTERS:adjustment:${staff_}`]);
    expect(await ids(`?productId=${beans}&userId=${adminId}&type=in&from=2026-03-01&to=2026-03-01`)).toEqual([
      `BEANS:in:${admin_}`,
    ]);
    expect(await ids(`?productId=${beans}&reason=stock_count`)).toEqual([]);
  });

  it("rejects bad filters and bad pages with a clear message", async () => {
    const { admin } = await signUpBusiness(app);

    const reversed = await admin.get("/api/movements?from=2026-03-05&to=2026-03-01");
    expect(reversed.status).toBe(400);
    expect(reversed.body.error.fields.to).toMatch(/before the start/);
    expect((await admin.get("/api/movements?type=sale")).status).toBe(400);
    expect((await admin.get("/api/movements?productId=nope")).status).toBe(400);
    const cursor = await admin.get("/api/movements?cursor=garbage");
    expect(cursor.status).toBe(400);
    expect(cursor.body.error.fields.cursor).toBeDefined();
    expect((await admin.get("/api/movements/export.csv?from=oops")).status).toBe(400);
  });

  it("keeps Movements of Archived Products and deactivated Users, and offers them as filters", async () => {
    const { admin } = await signUpBusiness(app);
    const { details: staffDetails, staff } = await addStaff(app, admin);
    const beans = await addProduct(admin, "BEANS");
    await record(staff, beans, { type: "in", quantity: 2, unitCost: 450 });
    await record(admin, beans, { type: "adjustment", direction: "remove", quantity: 2, reason: "damaged" });
    await admin.post(`/api/products/${beans}/archive`).expect(200);
    await admin.post(`/api/users/${staffDetails.id}/deactivate`).expect(200);

    const page = await history(admin);
    const options = (await admin.get("/api/movements/filters")).body as MovementFilterOptions;

    expect(page.movements).toHaveLength(2);
    expect(options.products).toEqual([{ id: beans, sku: "BEANS", name: "Product BEANS", archived: true }]);
    expect(options.users).toContainEqual({ id: staffDetails.id, name: staffDetails.name, deactivated: true });
    expect((await history(admin, `?userId=${staffDetails.id}&productId=${beans}`)).movements).toHaveLength(1);
  });

  it("exports exactly the rows the same filters return, across all pages, with plain money", async () => {
    const { admin } = await signUpBusiness(app);
    const beans = await addProduct(admin, "BEANS", "Espresso beans");
    const filters = await addProduct(admin, "FILTERS", "Paper filters");
    for (let i = 0; i < 60; i++) {
      await record(admin, beans, { type: "in", quantity: 1, unitCost: 450 });
      clock.advanceMinutes(1);
    }
    await record(admin, beans, { type: "out", quantity: 2, unitSalePrice: 1999 });
    clock.advanceMinutes(1);
    await record(admin, filters, { type: "in", quantity: 5, unitCost: 300 });

    const all = await csv(admin);
    expect(all.headers["content-type"]).toMatch(/text\/csv/);
    expect(all.headers["content-disposition"]).toMatch(/attachment; filename="stock-movements\.csv"/);
    const [header, ...rows] = csvRows(all.text);
    expect(header).toEqual([
      "Date (UTC)",
      "SKU",
      "Product",
      "Type",
      "Quantity change",
      "Unit cost",
      "Unit sale price",
      "Cost price at sale",
      "Adjustment reason",
      "Note",
      "User",
    ]);
    // More than one page of rows: the export isn't limited to what the screen shows first.
    expect(rows).toHaveLength(62);
    expect(rows[0]).toEqual(expect.arrayContaining(["FILTERS", "In", "5", "3.00"]));
    expect(rows[1]).toEqual(expect.arrayContaining(["BEANS", "Out", "-2", "", "19.99", "4.50"]));

    for (const query of ["?type=out", `?productId=${filters}`, "?type=in&from=2026-03-01&to=2026-03-01"]) {
      const shown: HistoryMovement[] = [];
      let cursor: string | null = null;
      do {
        const page: MovementPage = await history(admin, `${query}${cursor ? `&cursor=${cursor}` : ""}`);
        shown.push(...page.movements);
        cursor = page.nextCursor;
      } while (cursor);
      expect(csvRows((await csv(admin, query)).text).length - 1).toBe(shown.length);
    }
  });

  it("quotes cells and neutralises spreadsheet formulas in what people typed", async () => {
    const { admin } = await signUpBusiness(app);
    const odd = await addProduct(admin, "ODD-1", '=HYPERLINK("x"),"Widget"');
    await record(admin, odd, { type: "in", quantity: 1, unitCost: 450, note: "Line one\nline \"two\", with comma" });

    const text = (await csv(admin)).text;

    expect(text).toContain(`"'=HYPERLINK(""x""),""Widget"""`);
    expect(text).toContain(`"Line one\nline ""two"", with comma"`);
  });

  it("is open to Staff and never shows another Business's Movements", async () => {
    const { admin } = await signUpBusiness(app);
    const { staff } = await addStaff(app, admin);
    const other = await signUpBusiness(app);
    const mine = await addProduct(admin, "MINE");
    const theirs = await addProduct(other.admin, "THEIRS");
    await record(admin, mine, { type: "in", quantity: 1, unitCost: 450 });
    await record(other.admin, theirs, { type: "in", quantity: 1, unitCost: 450 });

    expect((await history(staff)).movements.map((m) => m.productSku)).toEqual(["MINE"]);
    expect(csvRows((await csv(staff)).text)).toHaveLength(2);
    // Another Business's Product or User as a filter matches nothing.
    expect((await history(admin, `?productId=${theirs}`)).movements).toEqual([]);
    expect((await history(admin, "?userId=someone-else")).movements).toEqual([]);
    const options = (await staff.get("/api/movements/filters")).body as MovementFilterOptions;
    expect(options.products.map((p) => p.sku)).toEqual(["MINE"]);
    expect((await request(app).get("/api/movements")).status).toBe(401);
    expect((await request(app).get("/api/movements/export.csv")).status).toBe(401);
  });
});
