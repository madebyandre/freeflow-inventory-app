import { afterAll } from "vitest";
import { createApp } from "../../../src/server/app.js";
import type { Clock } from "../../../src/server/clock.js";
import { connectDatabase } from "../../../src/server/db/client.js";
import { testDatabaseUrl } from "./test-database-url.js";

/** A clock tests can set and move. */
export class TestClock implements Clock {
  private current: Date;

  constructor(start: Date | string = "2026-01-15T10:00:00.000Z") {
    this.current = new Date(start);
  }

  now(): Date {
    return new Date(this.current);
  }

  set(to: Date | string): void {
    this.current = new Date(to);
  }

  advanceMinutes(minutes: number): void {
    this.current = new Date(this.current.getTime() + minutes * 60 * 1000);
  }

  advanceDays(days: number): void {
    this.current = new Date(this.current.getTime() + days * 24 * 60 * 60 * 1000);
  }
}

/**
 * Builds the real app against the test database with a controllable clock.
 * The connection is closed automatically when the test file finishes.
 */
export function buildTestApp(options: { clock?: TestClock; databaseUrl?: string } = {}) {
  const clock = options.clock ?? new TestClock();
  const connection = connectDatabase(options.databaseUrl ?? testDatabaseUrl());
  afterAll(() => connection.close());
  const app = createApp({
    db: connection.db,
    clock,
    auth: { secret: "test-secret-test-secret-test-secret-0123", baseUrl: "http://localhost:3000" },
  });
  return { app, clock };
}
