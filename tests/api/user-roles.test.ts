import { describe, expect, it } from "vitest";
import { addStaff, signUpBusiness } from "./support/businesses.js";
import { buildTestApp } from "./support/test-app.js";

describe("changing a User's role", () => {
  const { app } = buildTestApp();

  async function idOf(agent: Awaited<ReturnType<typeof signUpBusiness>>["admin"]) {
    return (await agent.get("/api/me")).body.user.id as string;
  }

  it("promotes Staff to Admin, who can then manage Users", async () => {
    const { admin } = await signUpBusiness(app);
    const { staff, details } = await addStaff(app, admin);

    const promoted = await admin.patch(`/api/users/${details.id}`).send({ role: "admin" });

    expect(promoted.status).toBe(200);
    expect(promoted.body.role).toBe("admin");
    expect((await staff.get("/api/users")).status).toBe(200);
  });

  it("demotes an Admin to Staff while another active Admin remains", async () => {
    const { admin } = await signUpBusiness(app);
    const { staff, details } = await addStaff(app, admin);
    await admin.patch(`/api/users/${details.id}`).send({ role: "admin" });

    const demoted = await staff.patch(`/api/users/${await idOf(admin)}`).send({ role: "staff" });

    expect(demoted.status).toBe(200);
    expect((await admin.get("/api/users")).body.error.code).toBe("forbidden");
  });

  it("keeps one active Admin when two Admins demote each other at once, ignoring deactivated Admins", async () => {
    const { admin: first } = await signUpBusiness(app);
    const { staff: second, details } = await addStaff(app, first);
    const { details: retired } = await addStaff(app, first);
    await first.patch(`/api/users/${details.id}`).send({ role: "admin" });
    await first.patch(`/api/users/${retired.id}`).send({ role: "admin" });
    await first.post(`/api/users/${retired.id}/deactivate`);

    const results = await Promise.all([
      first.patch(`/api/users/${details.id}`).send({ role: "staff" }),
      second.patch(`/api/users/${await idOf(first)}`).send({ role: "staff" }),
    ]);

    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    const survivor = results[0]!.status === 200 ? first : second;
    const users = (await survivor.get("/api/users")).body as { role: string; deactivated: boolean }[];
    expect(users.filter((u) => u.role === "admin" && !u.deactivated)).toHaveLength(1);
  });

  it("can't reach a User of another Business", async () => {
    const { admin } = await signUpBusiness(app);
    const other = await signUpBusiness(app);
    const { details: theirStaff } = await addStaff(app, other.admin);

    const response = await admin.patch(`/api/users/${theirStaff.id}`).send({ role: "admin" });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("user_not_found");
  });

  it("refuses an unknown role", async () => {
    const { admin } = await signUpBusiness(app);
    const { details } = await addStaff(app, admin);

    const response = await admin.patch(`/api/users/${details.id}`).send({ role: "owner" });

    expect(response.status).toBe(400);
    expect(response.body.error.fields.role).toBeDefined();
  });
});
