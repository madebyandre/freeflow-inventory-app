# 03: Staff Users and roles

**What to build:** An Admin manages the Business's Users without any email. They create a Staff User from an email and a temporary password. The Staff User must change that password the first time they sign in, before doing anything else. Admins can reset a User's password (which sets a new temporary one and requires a change again), switch a User between Admin and Staff, and deactivate or reactivate Users. Deactivated Users can't sign in, but they are never deleted. The server makes sure a Business always keeps at least one active Admin. This ticket also adds the shared server-side check that every later Admin-only endpoint uses, and navigation that shows only what each role may use.

**Blocked by:** 02

**Status:** done (deploy pending)

- [x] An Admin can create a Staff User with an email and a temporary password
- [x] A User with a temporary password can only reach the change-password page until they change it
- [x] An Admin can reset another User's password, and the must-change-password rule applies again
- [x] An Admin can switch a User between Admin and Staff
- [x] An Admin can deactivate and reactivate a User. A deactivated User can't sign in, and existing sessions stop working
- [x] Demoting or deactivating the last active Admin is refused with a clear error
- [x] Staff calling any User-management endpoint get a "forbidden" error. The same role check is reusable by later Admin-only endpoints
- [x] Staff don't see the Users page in the navigation
- [x] The test helper can create Staff Users as well as Admins
- [x] Users of one Business can't see or manage the Users of another Business
- [x] Playwright journey: an Admin creates Staff, the Staff User signs in, changes their password, and can't reach Admin pages
