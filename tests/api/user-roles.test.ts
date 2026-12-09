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

  it("refuses to demote the last active Admin", async () => {
    const { admin } = await signUpBusiness(app);
    await addStaff(app, admin);

    const response = await admin.patch(`/api/users/${await idOf(admin)}`).send({ role: "staff" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("last_admin");
    expect((await admin.get("/api/me")).body.user.role).toBe("admin");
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
