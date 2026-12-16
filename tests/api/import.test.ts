import request from "supertest";
import { describe, expect, it } from "vitest";
import { addStaff, signUpBusiness } from "./support/businesses.js";
import { buildTestApp } from "./support/test-app.js";

type Agent = ReturnType<typeof request.agent>;

const header = "sku,name,category,cost_price,sale_price,reorder_point,opening_quantity";
const file = (...lines: string[]) => [header, ...lines, ""].join("\r\n");
const espresso = "ESP-250,Espresso beans 250g,Coffee,4.50,8.99,12,20";
const filters = "FLT-100,Paper filters,Coffee,3,5.00,5,";

describe("CSV import of Products", () => {
  const { app } = buildTestApp();

  async function business(currency = "EUR") {
    return (await signUpBusiness(app, { currency })).admin;
  }

  const upload = (agent: Agent, path: string, body: string | Buffer) =>
    agent.post(path).set("Content-Type", "text/csv").send(body);
  const preview = (agent: Agent, body: string | Buffer) => upload(agent, "/api/imports/preview", body);
  const commit = (agent: Agent, body: string | Buffer) => upload(agent, "/api/imports", body);

  const products = async (agent: Agent) => (await agent.get("/api/products")).body as Record<string, unknown>[];
  const movements = async (agent: Agent) => (await agent.get("/api/movements")).body.movements as Record<string, unknown>[];

  it("offers a template with the expected headers", async () => {
    const admin = await business();

    const response = await admin.get("/api/imports/template.csv");

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/^text\/csv/);
    expect(response.headers["content-disposition"]).toContain("freeflow-products.csv");
    expect(response.text.replace(/^﻿/, "")).toBe(`${header}\r\n`);
  });

  it("previews which rows will be created and updated, saving nothing", async () => {
    const admin = await business();
    await commit(admin, file(filters)).expect(200);

    const response = await preview(admin, file(espresso, "flt-100,Paper filters XL,Coffee,3.50,6,5,"));

    expect(response.status).toBe(200);
    expect(response.body.counts).toEqual({ create: 1, update: 1, error: 0 });
    expect(response.body.rows).toMatchObject([
      { row: 2, sku: "ESP-250", action: "create", openingQuantity: 20, errors: [] },
      { row: 3, sku: "flt-100", action: "update", openingQuantity: null, errors: [] },
    ]);
    expect((await products(admin)).map((p) => p.name)).toEqual(["Paper filters"]);
    expect(await movements(admin)).toEqual([]);
  });

  it("flags an update to an Archived Product, which stays archived", async () => {
    const admin = await business();
    await commit(admin, file(filters)).expect(200);
    const [{ id }] = (await products(admin)) as [{ id: string }];
    await admin.post(`/api/products/${id}/archive`).expect(200);

    const response = await preview(admin, file(filters));
    await commit(admin, file(filters)).expect(200);

    expect(response.body.rows).toMatchObject([{ action: "update", archived: true }]);
    expect(await products(admin)).toEqual([]);
  });

  it("gives each bad row specific reasons", async () => {
    const admin = await business();
    await commit(admin, file(filters)).expect(200);

    const response = await preview(
      admin,
      file(
        ",,,,,,7",
        "A,Name,Cat,abc,1.999,-1,1.5",
        "DUP,One,Cat,1,2,0,",
        "dup,Two,Cat,1,2,0,",
        "FLT-100,Paper filters,Coffee,3,5,5,10",
        "B,Name,Cat,1,2,0",
      ),
    );

    expect(response.status).toBe(200);
    expect(response.body.counts).toEqual({ create: 0, update: 0, error: 6 });
    const reasons = (response.body.rows as { errors: string[] }[]).map((row) => row.errors);
    expect(reasons[0]).toEqual([
      "sku: Enter a SKU.",
      "name: Enter a name.",
      "category: Enter a Category.",
      "cost_price: Enter an amount.",
      "sale_price: Enter an amount.",
      "reorder_point: Enter a Reorder Point.",
    ]);
    expect(reasons[1]).toEqual([
      "cost_price: Use a plain number such as 4.50.",
      "sale_price: Use a plain number such as 4.50.",
      "reorder_point: Use a whole number, 0 or more.",
      "opening_quantity: Use a whole number, 0 or more.",
    ]);
    expect(reasons[2]).toEqual(["sku: This SKU is also on row 5."]);
    expect(reasons[3]).toEqual(["sku: This SKU is also on row 4."]);
    expect(reasons[4]).toEqual([
      "opening_quantity: This Product already exists. Leave this empty, and record an Adjustment to change its stock.",
    ]);
    expect(reasons[5]).toEqual(["This row has 6 values, but the header has 7 columns."]);
  });

  it("saves new and updated Products, recording opening quantities as Opening stock Adjustments", async () => {
    const admin = await business();
    await commit(admin, file(filters)).expect(200);

    const response = await commit(admin, file(espresso, "flt-100,Paper filters XL,COFFEE,3.50,6,8,"));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ created: 1, updated: 1, openingStock: 1 });
    expect(await products(admin)).toMatchObject([
      { sku: "ESP-250", category: "Coffee", costPrice: 450, salePrice: 899, reorderPoint: 12, onHandQuantity: 20 },
      { sku: "FLT-100", name: "Paper filters XL", category: "Coffee", costPrice: 350, salePrice: 600, reorderPoint: 8, onHandQuantity: 0 },
    ]);
    expect(await movements(admin)).toMatchObject([
      { productSku: "ESP-250", type: "adjustment", quantityChange: 20, adjustmentReason: "opening_stock" },
    ]);
  });

  it("never doubles stock when the same file is imported twice", async () => {
    const admin = await business();
    await commit(admin, file(espresso)).expect(200);

    const response = await commit(admin, file(espresso));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("import_has_errors");
    expect(await products(admin)).toMatchObject([{ onHandQuantity: 20 }]);
    expect(await movements(admin)).toHaveLength(1);
  });

  it("saves nothing when any row has an error", async () => {
    const admin = await business();

    const response = await commit(admin, file(espresso, "BAD,Name,Cat,x,1,0,"));

    expect(response.status).toBe(400);
    expect(response.body.error).toMatchObject({ code: "import_has_errors" });
    expect(await products(admin)).toEqual([]);
    expect(await movements(admin)).toEqual([]);
  });

  it("reads amounts in the Business's currency", async () => {
    const admin = await business("JPY");

    const bad = await preview(admin, file("A,Name,Cat,4.50,899,0,"));
    await commit(admin, file("A,Name,Cat,450,899,0,")).expect(200);

    expect(bad.body.rows[0].errors).toEqual(["cost_price: Use a whole number such as 450."]);
    expect(await products(admin)).toMatchObject([{ costPrice: 450, salePrice: 899 }]);
  });

  it("reads quoted values, any column order, blank lines, a byte order mark and no opening_quantity column", async () => {
    const admin = await business();
    const body =
      '﻿Name, SKU ,category,cost_price,sale_price,reorder_point\n"Cable, ""braided""\nlong",C-1,Cables,1,2,0\n\n,,,,,\n';

    await commit(admin, body).expect(200);

    expect(await products(admin)).toMatchObject([{ sku: "C-1", name: 'Cable, "braided"\nlong', category: "Cables" }]);
  });

  it.each([
    ["an empty file", "", /empty/i],
    ["a header with no rows", `${header}\r\n`, /no Products/i],
    ["missing columns", "sku,name\r\nA,B\r\n", /missing.*category/i],
    ["semicolons instead of commas", `${header.replaceAll(",", ";")}\r\nA;B\r\n`, /commas/i],
    ["an unknown column", `${header},colour\r\n${espresso},red\r\n`, /colour/],
    ["a repeated column", `${header},sku\r\n${espresso},A\r\n`, /sku.*more than once/i],
    ["an unclosed quote", file('A,"Name,Cat,1,2,0,'), /quote/i],
    ["a binary file", Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00, 0xff, 0xfe]), /UTF-8/],
  ])("refuses %s with a clear message", async (_case, body, message) => {
    const admin = await business();

    for (const send of [preview, commit]) {
      const response = await send(admin, body);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("invalid_csv");
      expect(response.body.error.message).toMatch(message);
    }
  });

  it("refuses a file over 4.5 MB", async () => {
    const admin = await business();

    const response = await preview(admin, file(espresso) + " ".repeat(4_500_000));

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe("file_too_large");
    expect(response.body.error.message).toMatch(/4\.5 MB/);
  });

  it("imports thousands of rows, and caps the preview with errors first", async () => {
    const admin = await business();
    const rows = Array.from({ length: 2500 }, (_, i) => `P-${i},Product ${i},Bulk,1,2,0,1`);

    const checked = await preview(admin, file(...rows, "BAD,Name,Cat,x,1,0,"));
    expect(checked.body.counts).toEqual({ create: 2500, update: 0, error: 1 });
    expect(checked.body.rows).toHaveLength(500);
    expect(checked.body.rows[0]).toMatchObject({ row: 2502, action: "error" });

    const saved = await commit(admin, file(...rows));
    expect(saved.body).toEqual({ created: 2500, updated: 0, openingStock: 2500 });
    const updated = await commit(admin, file(...rows.map((row) => row.replace(/,1$/, ","))));
    expect(updated.body).toEqual({ created: 0, updated: 2500, openingStock: 0 });
    expect((await admin.get("/api/dashboard")).body).toMatchObject({ productCount: 2500, stockValue: 250_000 });
  });

  it("is refused to Staff and to signed-out visitors", async () => {
    const admin = await business();
    const { staff } = await addStaff(app, admin);

    for (const response of [
      await staff.get("/api/imports/template.csv"),
      await preview(staff, file(espresso)),
      await commit(staff, file(espresso)),
    ]) {
      expect(response.status).toBe(403);
    }
    expect((await commit(request.agent(app), file(espresso))).status).toBe(401);
    expect(await products(admin)).toEqual([]);
  });

  it("only ever affects the signed-in Business", async () => {
    const mine = await business();
    const theirs = await business();
    await commit(theirs, file(espresso)).expect(200);

    const response = await commit(mine, file("esp-250,Mine,Tea,1,2,0,3"));

    expect(response.body).toEqual({ created: 1, updated: 0, openingStock: 1 });
    expect(await products(theirs)).toMatchObject([{ name: "Espresso beans 250g", onHandQuantity: 20 }]);
  });
});
