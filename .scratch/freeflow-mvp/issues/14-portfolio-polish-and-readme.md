# 14: Portfolio polish and README

**What to build:** Bring Freeflow up to a professional portfolio standard. Do an accessibility and phone-layout pass over every page: labels, focus order and visible focus, contrast, keyboard use, readable tables or cards on small screens. Make error, loading and empty states consistent. Write a README that sells the project to a reviewer: what it does and why (cash tied up in stock), the live demo link, screenshots, the architecture (Express as a Vercel Function, React + Vite, Postgres on Neon through Drizzle, Better Auth), how it's tested (the HTTP API plus Playwright journeys), how to run it locally, and links to `GLOSSARY.md` and `docs/adr/`. Check the production deployment end to end.

**Blocked by:** 10, 11, 12, 13

**Status:** in progress: code done, waiting for the user's production check

**Human step: stop and ask the user.** The user checks the production deploy on their Vercel account after pushing. The agent doesn't push.

- [x] Every page passes an automated accessibility check (for example axe through Playwright) with no serious violations
- [x] Every page is usable at a 375 px wide viewport
- [x] Every API error shown in the interface has a specific, human-readable message
- [x] The README covers the pitch, the live demo link, screenshots, the architecture, testing, local setup and links to the glossary and ADRs
- [x] All Vitest/Supertest tests and Playwright journeys pass
- [ ] On the production URL: the landing page, sign-up, Try the demo and the dashboard all work, and the free-plan limits (Vercel Hobby, Neon free) aren't exceeded
