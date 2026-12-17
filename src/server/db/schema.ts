import { sql } from "drizzle-orm";
import { boolean, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { userRoles } from "../../shared/actor.js";
import { adjustmentReasons, stockMovementTypes } from "../../shared/stock-movement.js";

// ---------------------------------------------------------------------------
// Freeflow's own tables
// ---------------------------------------------------------------------------

/** A company that uses Freeflow to manage its own stock (see GLOSSARY.md). */
export const business = pgTable("business", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  /** ISO 4217 code, chosen at sign-up and never changed. */
  currency: text("currency").notNull(),
  deadStockWindowDays: integer("dead_stock_window_days").notNull().default(30),
  /** A Demo Business (see GLOSSARY.md): throwaway, and deleted a day after it's created. */
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
});

/**
 * Something the Business stocks and sells (see GLOSSARY.md). Prices are whole
 * numbers in the currency's smallest unit, capped so one fits an integer; sum
 * them across Products as bigint. SKUs are unique within a Business ignoring
 * case, so look a SKU up (and upsert) by lower(sku), as the index does.
 */
export const product = pgTable(
  "product",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => business.id, { onDelete: "cascade" }),
    sku: text("sku").notNull(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    costPrice: integer("cost_price").notNull(),
    salePrice: integer("sale_price").notNull(),
    reorderPoint: integer("reorder_point").notNull(),
    /** Derived from the Product's Stock Movements; only the Stock Ledger writes it (ADR-0001). */
    onHandQuantity: integer("on_hand_quantity").notNull().default(0),
    /** When an Admin archived the Product (only possible at zero On-hand Quantity); null while it's in use. */
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex("product_business_sku_idx").on(table.businessId, sql`lower(${table.sku})`),
    index("product_business_category_idx").on(table.businessId, table.category),
  ],
);

/**
 * One permanent change to a Product's On-hand Quantity (ADR-0001). Rows are
 * only ever inserted, never updated or deleted. `quantityChange` is signed
 * (an In adds, an Out removes), so a Product's On-hand Quantity is the sum of
 * its rows. An In records `unitCost`; an Out records `unitSalePrice` and the
 * Product's Cost Price at that moment (`costPriceAtSale`), so Margin never
 * changes afterwards. The cascades only fire when a whole Business is deleted
 * (Products are archived, never deleted), so a Movement is never removed on its own.
 */
export const stockMovement = pgTable(
  "stock_movement",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => business.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    type: text("type", { enum: stockMovementTypes }).notNull(),
    quantityChange: integer("quantity_change").notNull(),
    unitCost: integer("unit_cost"),
    unitSalePrice: integer("unit_sale_price"),
    costPriceAtSale: integer("cost_price_at_sale"),
    adjustmentReason: text("adjustment_reason", { enum: adjustmentReasons }),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("stock_movement_product_created_idx").on(table.productId, table.createdAt),
    index("stock_movement_business_created_idx").on(table.businessId, table.createdAt),
  ],
);

/**
 * Wrong-password attempts, used to slow down password guessing. Stored in
 * Postgres because serverless instances don't share memory.
 */
export const failedLogIn = pgTable(
  "failed_log_in",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    attemptedAt: timestamp("attempted_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("failed_log_in_email_attempted_at_idx").on(table.email, table.attemptedAt)],
);

/**
 * Recent demo starts, used to limit how often one visitor can start a demo.
 * The IP address is only stored hashed.
 */
export const demoStart = pgTable(
  "demo_start",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ipHash: text("ip_hash").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("demo_start_ip_hash_started_at_idx").on(table.ipHash, table.startedAt)],
);

// ---------------------------------------------------------------------------
// Better Auth's tables (ADR-0004). Column names follow Better Auth's core
// schema; `user` also carries Freeflow's Business, role and account flags.
// ---------------------------------------------------------------------------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  businessId: uuid("business_id")
    .notNull()
    .references(() => business.id, { onDelete: "cascade" }),
  role: text("role", { enum: userRoles }).notNull(),
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  deactivated: boolean("deactivated").notNull().default(false),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }),
});
