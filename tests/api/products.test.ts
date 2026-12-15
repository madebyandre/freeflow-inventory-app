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

describe("Products", () => {
  const { app } = buildTestApp();

  it("lets an Admin create a Product with prices in minor units, starting with nothing on hand", async () => {
    const { admin } = await signUpBusiness(app);

    const created = await admin.post("/api/products").send(espresso);

    expect(created.status).toBe(201);
    expect(created.body).toEqual({ id: expect.any(String), ...espresso, onHandQuantity: 0, archived: false });
    const read = await admin.get(`/api/products/${created.body.id}`);
    expect(read.body).toEqual(created.body);
  });

  it("refuses a SKU already used in the same Business, whatever its case", async () => {
    const { admin } = await signUpBusiness(app);
    await admin.post("/api/products").send(espresso);

    const response = await admin.post("/api/products").send({ ...espresso, sku: "esp-250", name: "Other" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("sku_taken");
    expect(response.body.error.fields.sku).toMatch(/already/);
  });

  it("allows the same SKU in another Business", async () => {
    const { admin } = await signUpBusiness(app);
    const other = await signUpBusiness(app);
    await other.admin.post("/api/products").send(espresso);

    const response = await admin.post("/api/products").send(espresso);

    expect(response.status).toBe(201);
  });

  it("lets an Admin edit every field, including the SKU", async () => {
    const { admin } = await signUpBusiness(app);
    const { id } = (await admin.post("/api/products").send(espresso)).body;
    const edited = {
      sku: "ESP-250-DARK",
      name: "Dark espresso beans 250g",
      category: "Beans",
      costPrice: 500,
      salePrice: 999,
      reorderPoint: 6,
    };

    const response = await admin.patch(`/api/products/${id}`).send(edited);

    expect(response.status).toBe(200);
    expect((await admin.get(`/api/products/${id}`)).body).toEqual({ id, ...edited, onHandQuantity: 0, archived: false });
  });

  it("refuses an edit to a SKU another Product uses, but allows keeping its own", async () => {
    const { admin } = await signUpBusiness(app);
    await admin.post("/api/products").send(espresso);
    const { id } = (await admin.post("/api/products").send({ ...espresso, sku: "MILK-1", name: "Milk" })).body;

    const taken = await admin.patch(`/api/products/${id}`).send({ ...espresso, sku: "ESP-250" });
    const own = await admin.patch(`/api/products/${id}`).send({ ...espresso, sku: "milk-1", name: "Milk" });

    expect(taken.status).toBe(409);
    expect(taken.body.error.code).toBe("sku_taken");
    expect(own.status).toBe(200);
    expect(own.body.sku).toBe("milk-1");
  });

  it("never reads or changes another Business's Products", async () => {
    const { admin } = await signUpBusiness(app);
    const other = await signUpBusiness(app);
    const { id } = (await other.admin.post("/api/products").send(espresso)).body;

    const read = await admin.get(`/api/products/${id}`);
    const edit = await admin.patch(`/api/products/${id}`).send({ ...espresso, name: "Hijacked" });

    expect(read.status).toBe(404);
    expect(edit.status).toBe(404);
    expect(edit.body.error.code).toBe("product_not_found");
    expect((await other.admin.get(`/api/products/${id}`)).body.name).toBe(espresso.name);
  });

  it("answers 404 for an id that isn't a Product id at all", async () => {
    const { admin } = await signUpBusiness(app);

    const response = await admin.get("/api/products/not-a-real-id");

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("product_not_found");
  });

  describe("the Product list", () => {
    async function catalogue() {
      const business = await signUpBusiness(app);
      for (const item of [
        espresso,
        { ...espresso, sku: "OAT-1L", name: "Oat milk 1L", category: "Milk" },
        { ...espresso, sku: "MUG-W", name: "White mug", category: "Merch" },
        { ...espresso, sku: "DECAF-250", name: "Decaf beans 250g", category: "Coffee" },
      ]) {
        await business.admin.post("/api/products").send(item);
      }
      return business;
    }

    const skus = (body: { sku: string }[]) => body.map((p) => p.sku);

    it("lists the Business's Products by name, with On-hand Quantity", async () => {
      const { admin } = await catalogue();
      await signUpBusiness(app).then(({ admin: other }) => other.post("/api/products").send({ ...espresso, sku: "ELSEWHERE" }));

      const response = await admin.get("/api/products");

      expect(response.status).toBe(200);
      expect(skus(response.body)).toEqual(["DECAF-250", "ESP-250", "OAT-1L", "MUG-W"]);
      expect(response.body[0].onHandQuantity).toBe(0);
    });

    it("searches by SKU or name, ignoring case", async () => {
      const { admin } = await catalogue();

      expect(skus((await admin.get("/api/products?search=beans")).body)).toEqual(["DECAF-250", "ESP-250"]);
      expect(skus((await admin.get("/api/products?search=oat-1")).body)).toEqual(["OAT-1L"]);
      expect(skus((await admin.get("/api/products?search=100%25")).body)).toEqual([]);
    });

    it("filters by Category", async () => {
      const { admin } = await catalogue();

      const response = await admin.get("/api/products?category=Coffee&search=decaf");

      expect(skus(response.body)).toEqual(["DECAF-250"]);
    });

    it("suggests the Business's distinct Categories in use", async () => {
      const { admin } = await catalogue();
      await signUpBusiness(app).then(({ admin: other }) => other.post("/api/products").send({ ...espresso, category: "Secret" }));

      const response = await admin.get("/api/products/categories");

      expect(response.body).toEqual(["Coffee", "Merch", "Milk"]);
    });
  });

  it("lets Staff view Products but refuses creating or editing them", async () => {
    const { admin } = await signUpBusiness(app);
    const { staff } = await addStaff(app, admin);
    const { id } = (await admin.post("/api/products").send(espresso)).body;

    expect((await staff.get("/api/products")).status).toBe(200);
    expect((await staff.get(`/api/products/${id}`)).status).toBe(200);
    expect((await staff.get("/api/products/categories")).status).toBe(200);
    const create = await staff.post("/api/products").send({ ...espresso, sku: "NEW" });
    const edit = await staff.patch(`/api/products/${id}`).send(espresso);
    expect(create.body.error.code).toBe("forbidden");
    expect(edit.body.error.code).toBe("forbidden");
  });

  it("requires signing in", async () => {
    const response = await request(app).get("/api/products");

    expect(response.status).toBe(401);
  });

  it("explains what's wrong with each invalid field", async () => {
    const { admin } = await signUpBusiness(app);

    const response = await admin
      .post("/api/products")
      .send({ sku: " ", name: "Beans", category: "Coffee", costPrice: 4.5, salePrice: -1 });

    expect(response.status).toBe(400);
    expect(Object.keys(response.body.error.fields).sort()).toEqual(["costPrice", "reorderPoint", "salePrice", "sku"]);
  });

  it("reuses an existing Category's spelling when one is typed in another case", async () => {
    const { admin } = await signUpBusiness(app);
    await admin.post("/api/products").send(espresso);

    const created = await admin.post("/api/products").send({ ...espresso, sku: "TEA-1", category: " coffee " });

    expect(created.body.category).toBe("Coffee");
    expect((await admin.get("/api/products/categories")).body).toEqual(["Coffee"]);
  });

  it("refuses prices too large to add up safely", async () => {
    const { admin } = await signUpBusiness(app);

    const response = await admin.post("/api/products").send({ ...espresso, costPrice: 100_000_001 });

    expect(response.status).toBe(400);
    expect(response.body.error.fields.costPrice).toBeDefined();
  });
});
