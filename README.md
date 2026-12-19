# ☁ YASH CLOUD STORAGE · V4.3.0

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
