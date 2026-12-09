# 02: Sign up, log in, log out

**What to build:** A business owner can sign up with a Business name, currency (ISO 4217), email and password. That creates their User and their Business (Dead Stock Window 30) in one step and makes them its Admin. They can log in and out, stay signed in between visits, and the app shell shows their Business's name. Better Auth provides email/password sessions, and its organization plugin models the Business, with the membership roles Admin and Staff. Every later API request gets its Business from the session, never from the request.

**Blocked by:** 01

**Status:** done locally. Production needs `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` and migrations 0001–0002 on Neon before the next deploy (see README).

_Implementation note: the organization plugin mentioned above was replaced by a Freeflow-owned Business table (ADR-0004)._

- [x] Signing up creates the User, the Business and the Admin membership together, so either all three exist or none does
- [x] The Business stores its name, currency and a Dead Stock Window of 30 days
- [x] Logging in and out works, and the session survives a page reload and a return visit
- [x] Signed-out visitors to `/app` are sent to log in, and signed-out calls to protected API endpoints get the standard error
- [x] A test helper creates a Business with a signed-in Admin. Later tickets reuse it, and it's written so it can grow to add Staff in ticket 03
- [x] A test with two Businesses proves one Business's session can't read the other's Business details
- [x] The sign-up and log-in forms are accessible (labels, focus, error messages) and work on phones
- [x] The landing page's "Sign up" and "Log in" links lead to these forms
