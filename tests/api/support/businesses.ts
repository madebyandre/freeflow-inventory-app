import { randomUUID } from "node:crypto";
import type { Express } from "express";
import request from "supertest";

/** Sign-up details with an email no other test uses. */
export function signUpDetails(overrides: Partial<SignUpDetails> = {}): SignUpDetails {
  const id = randomUUID().slice(0, 8);
  return {
    businessName: `Business ${id}`,
    currency: "EUR",
    name: `Admin ${id}`,
    email: `admin-${id}@freeflow.test`,
    password: "correct horse battery",
    ...overrides,
  };
}

export interface SignUpDetails {
  businessName: string;
  currency: string;
  name: string;
  email: string;
  password: string;
}

/**
 * Signs up a new Business through the API and returns an agent that carries
 * its Admin's session cookie, plus the details used.
 */
export async function signUpBusiness(app: Express, overrides: Partial<SignUpDetails> = {}) {
  const details = signUpDetails(overrides);
  const admin = request.agent(app);
  const response = await admin.post("/api/sign-up").send(details);
  if (response.status !== 201) {
    throw new Error(`Sign-up failed: ${response.status} ${JSON.stringify(response.body)}`);
  }
  return { admin, details };
}
