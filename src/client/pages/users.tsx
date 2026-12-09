import { useRef, useState } from "react";
import { useLoaderData, useRevalidator, useRouteLoaderData } from "react-router";
import type { BusinessUser, UserRole } from "../../shared/actor";
import { ApiError, api, type Me } from "@/api";
import { FormError } from "@/components/form-error";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useFormSubmit } from "@/hooks/use-form-submit";

/** Admin-only: add Staff and manage the Business's Users. */
export function UsersPage() {
  const users = useLoaderData() as BusinessUser[];
  const me = useRouteLoaderData("signed-in") as Me;
  const { revalidate } = useRevalidator();
  const [actionError, setActionError] = useState<string>();

  async function run(action: () => Promise<unknown>) {
    setActionError(undefined);
    try {
      await action();
      await revalidate();
    } catch (error) {
      setActionError(error instanceof ApiError ? error.message : "Something went wrong. Please try again.");
    }
  }

  return (
    <div className="grid gap-8">
      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold">Users</h1>
        <p className="text-muted-foreground">
          Staff record Stock Movements. Admins also manage Products, Users and settings.
        </p>
      </div>

      <AddStaffCard onAdded={revalidate} />

      <section aria-labelledby="team-heading" className="grid gap-3">
        <h2 id="team-heading" className="text-lg font-semibold">
          Your team
        </h2>
        <FormError message={actionError} />
        <ul aria-labelledby="team-heading" className="divide-y rounded-lg border">
          {users.map((user) => (
            <UserItem
              key={user.id}
              user={user}
              isMe={user.id === me.user.id}
              run={run}
              refresh={revalidate}
            />
          ))}
        </ul>
      </section>
    </div>
  );
}

const roleLabels: Record<UserRole, string> = { admin: "Admin", staff: "Staff" };

/** The button that moves a User to the other role. */
const roleSwitches: Record<UserRole, { to: UserRole; label: string; ariaLabel: (name: string) => string }> = {
  admin: { to: "staff", label: "Make Staff", ariaLabel: (name) => `Make ${name} Staff` },
  staff: { to: "admin", label: "Make Admin", ariaLabel: (name) => `Make ${name} an Admin` },
};

function UserItem({
  user,
  isMe,
  run,
  refresh,
}: {
  user: BusinessUser;
  isMe: boolean;
  run: (action: () => Promise<unknown>) => Promise<void>;
  refresh: () => Promise<void>;
}) {
  const [resetting, setResetting] = useState(false);
  const roleSwitch = roleSwitches[user.role];
  const status = user.deactivated
    ? "Deactivated"
    : user.mustChangePassword
      ? "Must change password"
      : "Active";

  return (
    <li className="grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-start">
      <div className="min-w-0">
        <p className="font-medium">
          {user.name}
          {isMe && <span className="text-muted-foreground"> (you)</span>}
        </p>
        <p className="truncate text-sm text-muted-foreground">{user.email}</p>
        <p className="mt-1 text-sm">
          <span className="font-medium">{roleLabels[user.role]}</span>
          <span className="text-muted-foreground"> · {status}</span>
        </p>
      </div>
      {!isMe && (
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <Button
            variant="outline"
            size="sm"
            aria-label={roleSwitch.ariaLabel(user.name)}
            onClick={() =>
              run(() => api(`/users/${user.id}`, { method: "PATCH", body: { role: roleSwitch.to } }))
            }
          >
            {roleSwitch.label}
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-label={`Reset ${user.name}'s password`}
            aria-expanded={resetting}
            onClick={() => setResetting((open) => !open)}
          >
            Reset password
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-label={user.deactivated ? `Reactivate ${user.name}` : `Deactivate ${user.name}`}
            onClick={() =>
              run(() =>
                api(`/users/${user.id}/${user.deactivated ? "reactivate" : "deactivate"}`, { method: "POST" }),
              )
            }
          >
            {user.deactivated ? "Reactivate" : "Deactivate"}
          </Button>
        </div>
      )}
      {resetting && (
        <div className="sm:col-span-2 sm:justify-self-end">
          <ResetPasswordForm
            user={user}
            onDone={async () => {
              setResetting(false);
              await refresh();
            }}
          />
        </div>
      )}
    </li>
  );
}

function ResetPasswordForm({ user, onDone }: { user: BusinessUser; onDone: () => Promise<void> }) {
  const fieldName = `temporaryPassword-${user.id}`;
  const { onSubmit, submitting, fieldErrors, formError, errorRef } = useFormSubmit(async (form) => {
    await api(`/users/${user.id}/reset-password`, {
      method: "POST",
      body: { temporaryPassword: form.get(fieldName) },
    });
    await onDone();
  });

  return (
    <form className="grid w-full gap-2 sm:w-80" onSubmit={onSubmit} noValidate>
      <FormError message={formError} ref={errorRef} />
      <FormField
        name={fieldName}
        label={`New temporary password for ${user.name}`}
        type="text"
        autoComplete="off"
        hint="Tell them in person. They'll choose their own at next log-in."
        error={fieldErrors.temporaryPassword}
      />
      <Button type="submit" size="sm" disabled={submitting}>
        {submitting ? "Saving…" : "Set temporary password"}
      </Button>
    </form>
  );
}

function AddStaffCard({ onAdded }: { onAdded: () => Promise<void> }) {
  const formRef = useRef<HTMLFormElement>(null);
  const { onSubmit, submitting, fieldErrors, formError, errorRef } = useFormSubmit(async (form) => {
    await api("/users", {
      method: "POST",
      body: {
        name: form.get("name"),
        email: form.get("email"),
        temporaryPassword: form.get("temporaryPassword"),
      },
    });
    formRef.current?.reset();
    await onAdded();
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 className="text-lg">Add Staff</h2>
        </CardTitle>
        <CardDescription>
          Freeflow doesn't send emails. Give the new person their temporary password yourself; they'll choose
          their own the first time they log in.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          ref={formRef}
          className="grid gap-4 sm:grid-cols-3 sm:items-start"
          onSubmit={onSubmit}
          noValidate
        >
          <div className="sm:col-span-3">
            <FormError message={formError} ref={errorRef} />
          </div>
          <FormField name="name" label="Name" autoComplete="off" required error={fieldErrors.name} />
          <FormField name="email" label="Email" type="email" autoComplete="off" required error={fieldErrors.email} />
          <FormField
            name="temporaryPassword"
            label="Temporary password"
            type="text"
            autoComplete="off"
            required
            hint="At least 8 characters."
            error={fieldErrors.temporaryPassword}
          />
          <div className="sm:col-span-3">
            <Button type="submit" disabled={submitting}>
              {submitting ? "Adding…" : "Add Staff"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
