# JDG application review

## Release decision

Local demonstration passed. Keep public generation gated until the following operational checks are complete.

1. Rotate the inference key previously visible in a screenshot if still active. Update the Modal ringfir-api secret, the backend and local inference configuration together. Redeploy inference, restart Express, and verify the old key is rejected and the new key works on /v1/model. Invalidate previously shared sessions. Never put keys in Vite variables.
2. Choose a live attempt budget, monitor Modal usage and restrict public registration or generation during the pilot. Email sign-up currently allows unverified users. A single account can exhaust the shared allowance over time. Direct calls using the inference key bypass Express. A request quota cannot guarantee a dollar ceiling.
3. Host the browser and API on same-site HTTPS origins or use a same-origin proxy. Unrelated hosting domains can prevent session cookies from working. Configure FRONTEND_ORIGIN, BETTER_AUTH_URL, VITE_API_URL and Google's callback before testing login, logout, expiry and account switching. Configure trusted forwarding and rate limits at the actual ingress. Verify the host supports the 155-second upstream timeout plus overhead.
4. Verify PostgreSQL backups, restore and retention. Each stored PNG consumes database space. History queries omit image bytes, sort using the user/time/id index and paginate. Review storage and query plans at expected scale before adding object storage or a favourites index.
5. Run a controlled live generation after rollout and confirm a single budget increment. Test with keyboard and screen reader on real devices. This review did not certify accessibility or measure production load.

## Changes and evidence

- Session-specific React Query instances isolate pending and cached designs. Authentication responses request private, no-store caching. Existing user-scoped design access and Better Auth origin and OAuth state checks remain enabled.
- The live_usage migration adds one daily counter. The atomic reservation runs before dispatch across backend processes sharing PostgreSQL. The default is 50 attempts per UTC day. Set LIVE_DAILY_LIMIT to zero to stop new live dispatches. Mock mode rejects Modal endpoints.
- Inference responses are limited to 3,100,000 bytes while reading, before JSON parsing. Prompts containing database-incompatible null characters are rejected. The mobile menu supports Escape and focus return.
- Six backend dependency advisories were reported across Prisma tooling, lint tooling and the MySQL driver. JDG uses PostgreSQL. ESLint and TypeScript ESLint were updated. Overrides for deepmerge-ts, effect and mysql2 go beyond upstream pins. Revisit them on Prisma upgrades and repeat generation, validation and migration checks.
- Bun audit reported no known advisories after changes for either application lockfile. pip-audit reported none for the local inference environment. The separately resolved Modal GPU image and training environment were outside these scans. A comparison against current local secret values found no exact matches in tracked files. Git history and third-party dashboards were outside this check.

## Reproduction

Run bun run db:generate, bun run check and bun audit in backend. Run bun run lint, bun run build and bun audit in frontend. From inference use the project virtual environment to run python -m unittest discover -s tests.

The local run passed 10 backend and 13 inference tests. Prisma applied the additive migration on the local development database and reported it up to date. A temporary Brave browser harness used Express, Better Auth, embedded PostgreSQL and fixture generation. It checked desktop and mobile layouts, mobile navigation, registration, protected studio access, generation, favourites, comparison, deletion, theme switching and logout. No live GPU or Google request was required.
