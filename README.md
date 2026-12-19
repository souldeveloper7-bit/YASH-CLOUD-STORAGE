# ☁ YASH CLOUD STORAGE · V4.4.0

Telegram-based collection storage with Cloudflare Workers and D1. This source snapshot includes a portable base URL setting for deployment on another Worker.

## Features
- Multi-file upload: collection name → link expiry → upload → one collection link.
- Named collections, search, favourites, rename, private recipient-restricted links, recycle bin.
- Short Telegram deep links and six-digit codes for collections and individual shares. The original links remain valid. Codes work only in the generating bot, expire within 24 hours (or earlier with the original link), and can be regenerated. Revoke/renew/delete and recipient restrictions still apply. Public codes are not passwords. Attempts and regeneration are rate-limited. Previously issued numbers are never reassigned in the same bot.
- Transfer status, pause/resume/cancel, failed-file retry, live progress.
- Managed Telegram storage bots with scoped user vaults, central operator controls and webhook health checks.
- Service announcements and opt-in promotional notifications, including scheduled text and media broadcasts.
- Rich Telegram text and native colored reply keyboards. No Mini App or inline-keyboard menus. Owner contact is the bottom button of each home menu.

## Cloudflare setup
1. Create a D1 database and configure its ID and name in `wrangler.toml`. Set `PUBLIC_BASE_URL` to the HTTPS Worker origin, without a path.
2. **New databases only:** initialize the empty schema using the Cloudflare D1 console or `npx wrangler d1 execute yash-cloud-storage --remote --file=schema.sql`. For an existing deployment, retain its database and records; do not replace it with an empty database. Before upgrading v4.2.1 to v4.3.0, apply the additive migration `nx-sharing.sql` using D1 (for example `npx wrangler d1 execute yash-cloud-storage --remote --file=nx-sharing.sql`).
3. Deploy the Worker with Wrangler or the Cloudflare Workers dashboard. Keep the minute cron trigger.
4. Configure these bindings in the Worker dashboard. Keep sensitive values as secrets; never commit them to GitHub.

| Variable | Purpose |
| --- | --- |
| `BOT_TOKEN` | Telegram main bot token (secret) |
| `WEBHOOK_SECRET` | Random 24–256 character URL-safe webhook secret (secret) |
| `OWNER_ID` | Owner's numeric Telegram user ID |
| `STORAGE_CHAT_ID` | Private Telegram archive channel ID, with bot administrator/post permission |
| `PUBLIC_BASE_URL` | HTTPS Worker origin |
| `DB` | D1 database binding |

5. Visit the deployed Worker's root URL and activate the Telegram webhook using the configured webhook secret. Send /start to the main Telegram bot.
6. To support managed bots, enable Bot Management Mode for the main bot in BotFather. The main bot manages provisioning and subsequent webhook checks.

## Test
Use Node.js 24 or newer; tests run with the built-in SQLite module and mock Telegram responses. No real broadcasts are sent.

```bash
npm run check
npm test
```

The production Worker has no external runtime package dependencies. `schema.sql` contains empty schema and indexes, not live user records. The fixture and incremental schema files used by the test suite contain no real user data.

## Storage limitations
Telegram retains actual media; D1 retains file IDs, collections and links. No scheduled expiry refers to share links and is not a permanent storage guarantee. Main-bot private archive copies are queued after the disclosed delay. Clone media has no independent archive by default. Telegram bot storage is not end-to-end encrypted. A separate encrypted backup and restoration plan is needed for disaster recovery.

This repository contains source code only. It does not contain live bot tokens, production database IDs, user data, or a database export.


## Google Photos personal export (V4.4.0)
For an existing V4.3 deployment, apply the additive D1 migration `nx-google-photos.sql` before deploying. No existing tables or records need to be replaced. The feature is disabled by default.

1. Enable Google Photos Picker API in your Google Cloud project.
2. Configure the OAuth consent screen and add your own Google account as a test user. Use the single scope `https://www.googleapis.com/auth/photospicker.mediaitems.readonly`.
3. Create a Web application OAuth client with authorized redirect URI `YOUR_HTTPS_WORKER_ORIGIN/google-photos/callback`. The privacy page is at `YOUR_HTTPS_WORKER_ORIGIN/google-photos/privacy`.
4. Configure Worker variables and secrets (do not commit them):

| Name | Value |
| --- | --- |
| GOOGLE_PHOTOS_CLIENT_ID | Web OAuth client ID |
| GOOGLE_PHOTOS_CLIENT_SECRET | Web OAuth client secret (secret) |
| GOOGLE_PHOTOS_KEY | Cryptographically random 32-byte key in 64-character hex format (secret; generate with openssl rand -hex 32) |
| GOOGLE_PHOTOS_ORIGIN | Exact HTTPS Worker origin, no trailing slash |
| GOOGLE_PHOTOS_MODE | owner for initial pilot; unset to disable |

5. The owner can select Import Google Photos from the reply keyboard and open the single-use authorization link in a regular browser. Google lets the account holder pick media. Automatic access to arbitrary albums or the complete library is not provided. After real end-to-end testing and applicable Google verification, public mode may be enabled for consent-based personal exports. Use a verified domain where required.
6. Pilot limits: up to 50 selected items, 20 MiB per file; two items per scheduled iteration. Google videos may be transcoded by the Photos API. Imported items are sent as Telegram documents, and completed collections are recipient-restricted to the importing user by default. The user may explicitly choose public sharing. Main-channel automatic archiving is disabled for Google imports, even on restoration. Ordinary uploads retain existing behavior. No Google passwords or refresh tokens are stored; short-lived access credentials are encrypted and cleared when jobs finish. Photos API session cleanup is best effort. Import cancellation preserves successfully imported files; deletion queues permanent metadata cleanup after seven days and cannot recall copies already delivered to Telegram. Storage is not end-to-end encrypted.
7. This integration is intended for personal, consent-based media export and sharing, not general-purpose hosting/CDN or a substitute for Google Photos.

The test suite uses mocked provider responses, not real Google accounts. Production OAuth configuration and end-to-end transfer testing are required before launch.
