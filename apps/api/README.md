# Execution OS — personal mode

Run commands from the repository root. Use Node 24 and pnpm (tested with pnpm 12.6). Use one Supabase project for both Auth and PostgreSQL.

1. In Supabase Auth, create a confirmed email/password user for yourself. Disable public signups for a private workspace. Sign in with the same account on both computers.
2. Copy [the environment template](../../.env.example) to `.env` in the repository root. Supply the project URL, its **publishable** key and the PostgreSQL connection URL (direct or session pooler). URL-encode the password. Use TLS with certificate verification; configure the provider CA if required. Never put a database password or service-role key in a frontend build.
3. Run `pnpm install --frozen-lockfile`, `pnpm build:personal`, then `pnpm start`. Visit http://127.0.0.1:3000. Startup creates the private `execution_os` schema and tables if absent. Keep this schema outside the Supabase Data API exposed schemas. Express verifies each bearer token with Supabase Auth before querying the owner's records.
4. Create a goal, sub-goal, task and working unit. Add and select a checklist item before starting a timer. Manual pauses require a reason; each pause is stored with the session. Items or ancestors with focus history cannot be deleted. Legacy sessions remain readable without a checklist item. The latest 50 completed sessions are shown. The timer synchronizes every 15 seconds; a timer that expires with all tabs closed is finalized on the next request, at its original deadline. Cancelled sessions are excluded from history.

## Managed hosting

Use one Railway web service with the repository root as its working directory. Install all dependencies including dev dependencies for the build. Set the build command to `pnpm build:personal`, start command to `pnpm start`, and `HOST=0.0.0.0`. Use the platform's PORT and configure the same three Supabase/database variables as runtime secrets. Generate an HTTPS domain. Express serves the shell, remote bundles and API at that origin; no localhost URL is needed on the second computer.

## Development and tests

The two Rspack dev servers keep the existing MSW demo by default. Set `API_MODE=real` before starting Planning to proxy /api to the running backend on port 3000. Production builds always use the actual API.

Request validation tests run without a database. For the integration test, point `TEST_DATABASE_URL` at a disposable PostgreSQL database and run `pnpm nx run @org/api:test --skipNxCache`. The test substitutes identities for Supabase, uses actual SQL constraints, and checks competing starts, stale updates, expiry and user isolation.
