# Phase 1 — account and appearance hardening

The application retains TanStack Start, Lovable Cloud and the existing KendAI design. This change preserves the header/sidebar wordmark and welcome-light animation. No database migration or provider change is included.

- Guest themes are saved locally; signed-in themes are stored through a dedicated authenticated server function that updates only the owner's theme field.
- System theme changes are observed while the application is open.
- Profile avatar display uses user/path-bound signed URLs with periodic renewal. Logout errors and profile load errors have explicit feedback.
- Local environment files are ignored; the tracked Lovable public .env is not removed. Verify that no server secrets are committed.

## Verification
With Node 22: `node --experimental-strip-types --test scripts/appearance.test.mjs`.
The helper's isolated TypeScript check: `tsc --noEmit --strict --lib es2022,dom src/lib/appearance.ts`.
Full application build, live Supabase authorization/storage, browser tests and deployment still need verification. The existing database migration referenced by the rules tests was absent in the initial audit; restore or reconcile through Lovable Cloud before asserting readiness.

## Acceptance
- Guests retain theme after reload, and blocked local storage does not crash the page.
- Authenticated theme changes never overwrite unrelated profile fields.
- System theme follows the OS, and signed avatar data from one account is not rendered in another account.
- Failed sign-out and failed profile loading display a retry/error state.
- Test login/logout, two-account isolation and both themes in staging before production release.
