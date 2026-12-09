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

/** Logs in through the API and returns an agent carrying the session cookie. */
export async function logIn(app: Express, email: string, password: string) {
  const agent = request.agent(app);
  const response = await agent.post("/api/session").send({ email, password });
  if (response.status !== 204) {
    throw new Error(`Log-in failed: ${response.status} ${JSON.stringify(response.body)}`);
  }
  return agent;
}

/**
 * Has an Admin create a Staff User, then signs that Staff User in and replaces
 * the temporary password, so the returned agent is ready to use.
 */
export async function addStaff(app: Express, admin: ReturnType<typeof request.agent>) {
  const id = randomUUID().slice(0, 8);
  const details = {
    name: `Staff ${id}`,
    email: `staff-${id}@freeflow.test`,
    temporaryPassword: "temporary password",
    password: "staff own password",
  };
  const created = await admin
    .post("/api/users")
    .send({ name: details.name, email: details.email, temporaryPassword: details.temporaryPassword });
  if (created.status !== 201) {
    throw new Error(`Creating Staff failed: ${created.status} ${JSON.stringify(created.body)}`);
  }
  const staff = await logIn(app, details.email, details.temporaryPassword);
  const changed = await staff
    .post("/api/me/password")
    .send({ currentPassword: details.temporaryPassword, newPassword: details.password });
  if (changed.status !== 204) {
    throw new Error(`Changing password failed: ${changed.status} ${JSON.stringify(changed.body)}`);
  }
  return { staff, details: { ...details, id: created.body.id as string } };
}
