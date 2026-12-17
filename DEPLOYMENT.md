# Deployment preparation

Topology: Vercel serves the Vite build and assets. Railway runs the Node API and a persistent volume for SQLite. Authentication remains development-only. Production starts in maintenance mode: /api/health is available and all other routes return 503 until real authentication is implemented.

Before deploying the API:

- Finish the chosen authentication provider and remove development code exposure.
- Mount a Railway volume at /data and set DATABASE_PATH=/data/game.sqlite. The server creates the parent directory. Use one replica with SQLite, and configure backups.
- Dockerfile uses Node 24. Production binds to 0.0.0.0 and Railway's PORT, with /api/health configured in railway.json. Implement authentication, origin validation and secure cookies before opening ranked endpoints.
- Proxy /api from the Vercel domain to the actual Railway service URL. This keeps browser requests and session cookies on the game domain. No placeholder rewrite is deployed in vercel.json.
- Set CAMPAIGN_END=2026-12-23T12:00:00+05:30.
- Benchmark concurrent score replays before launch. Synchronous replay and SQLite access currently share one Node process. Ten thousand total players is not a concurrency capacity guarantee.
- Vercel project budget is configured at $2 with automatic pausing and alerts. Railway workspace limits are deliberately unchanged at the user's request because they would stop other apps. $5 extra is a campaign target, not an enforced combined billing cap. Monitor Railway separately.

The static Vercel build is configured. Public assets have one-hour caching with revalidation because existing GLB filenames are not content hashed. Rename/version assets before switching to long immutable caching.

Music is now MP3 and UI backgrounds are WebP. Original WAV and PNG files are retained as sources. No model geometry was reduced in this optimization.

Run npm run typecheck and npm run build before deployment. Database costs and provider charges are separate from Vercel. Both subscriptions have usage allowances rather than unlimited resources.
