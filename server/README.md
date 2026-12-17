# Competition foundation

Use Node 24. Run `node server/index.mjs` and `npm run dev` in separate terminals. Vite proxies `/api` to port 3001. SQLite data is stored in `server/data`, which must be backed up and excluded from Git. The server binds to localhost.

This is a local development competition. OTPs expire after five minutes, allow five guesses and have a 60 second resend cooldown. Development codes are shown in the UI. Production mode deliberately refuses startup until a real SMS adapter and deployment security are implemented. Never expose this development server publicly.

Sessions use hashed opaque tokens and HttpOnly SameSite cookies, expiring after seven days. Phone numbers are never returned by the leaderboard. Ranking uses each player's best server-replayed score, with earliest verification breaking ties. Submissions are idempotent. The shared 60 Hz simulation and seeded random generator replay recorded inputs. Timing, payload and duration limits apply. Replays do not prove human play, so winner review is still required.

The cutoff is December 23, 2026 at noon IST, configurable with CAMPAIGN_END. Both starts and finishes are rejected at or after cutoff. Prize remains undecided.

Before launch: configure real SMS with approved templates, remove development OTP exposure, configure HTTPS and Secure cookies, review eligibility/privacy/consent, add logout and session revocation, migrate or operate the database with backups, add monitoring and automated winner review tools, load test, and confirm the campaign settings. SQLite is suitable for a single API process foundation. Multiple API instances require shared database and rate-limit storage. No public deployment has been performed.

Current source lives in src/ui, src/render, src/sim, src/world and src/audio. Root JavaScript files and the older IDE_AGENT_HANDOFF.md describe the earlier prototype.
