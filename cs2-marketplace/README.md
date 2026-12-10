# SkinApex CS2 Marketplace

Next.js marketplace for buying and selling CS2 skins with wallet balance, P2P or trade-bot delivery, offers, and admin tools.

## Development

```bash
cd cs2-marketplace
pnpm install
cp .env.example .env.local
pnpm dev
```

Open http://localhost:3000

## Required environment (production)

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | PostgreSQL (required in production) |
| `SESSION_SECRET` | Session cookie signing |
| `NEXT_PUBLIC_BASE_URL` | Public site URL |
| `ALLOWED_AUTH_ORIGINS` | Steam OAuth redirect allowlist |
| `ADMIN_STEAM_IDS` | Comma-separated admin Steam IDs |

See `.env.example` for optional: WebSocket, cron, trade bot, email, withdrawals.

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Development server |
| `pnpm build` | Production build |
| `pnpm start` | Production server |
| `pnpm check:prod` | Preflight env validation |
| `pnpm test` | Run unit tests |
| `pnpm trade-bot` | Steam trade bot worker |
| `pnpm ws-server` | WebSocket live sync |
| `pnpm ship saved-filters` | Deploy script alias |

## Deploy (server)

```bash
bash scripts/deploy.sh saved-filters
```

Runs production preflight, build, and `pm2 restart all`.

## Cron (required for P2P delivery)

Every 5 minutes on the server:

```bash
# .env.local must include CRON_SECRET
chmod +x scripts/cron-maintenance.sh
CRON_SECRET='your_secret' BASE_URL='https://skinapex.net' bash scripts/cron-maintenance.sh
```

Add to crontab:

```cron
*/5 * * * * CRON_SECRET='your_secret' BASE_URL='https://skinapex.net' /path/to/cron-maintenance.sh >> /var/log/skinapex-cron.log 2>&1
```

This endpoint:
- Sends **delivery reminders** to sellers (~30 min before deadline)
- **Expires** undelivered sales and refunds buyers

## Health

`GET /api/health` returns `{ ok, database, checks[] }` without secrets. Each `checks` item is `ok`, `warning`, or `missing` (database, session, auth origins, cron, WebSocket, admin, trade bot, email, deposits, withdrawals). Use after deploy and in uptime monitoring; HTTP **503** when required production items are missing.

## Crypto deposits (NOWPayments)

Server environment only. Do not put these in client code or a `NEXT_PUBLIC_` variable.

| Variable | Purpose |
|----------|---------|
| `NOWPAYMENTS_ENABLED` | `"true"` turns deposits on. Anything else keeps the "coming soon" dialog. |
| `NOWPAYMENTS_API_KEY` | API key from the NOWPayments dashboard |
| `NOWPAYMENTS_IPN_SECRET` | IPN secret generated in Payment Settings |
| `NOWPAYMENTS_SANDBOX` | Defaults to sandbox. Set `"false"` only for live payments. |
| `DEPOSIT_MIN_USD` / `DEPOSIT_MAX_USD` | Optional. Defaults are 5 and 2000. |

`NEXT_PUBLIC_BASE_URL` must be the public site origin. The invoice callback is `https://<site>/api/deposits/nowpayments/ipn`.

Sandbox signup is [account-sandbox.nowpayments.io](https://account-sandbox.nowpayments.io). The sandbox API is not kept in sync with production. A first end-to-end test:

1. In the sandbox dashboard, add an outcome wallet, create an API key, and generate an IPN secret. Copy the secret immediately; it is not shown again.
2. Put the four `NOWPAYMENTS_*` values in the server environment with `NOWPAYMENTS_ENABLED=true` and `NOWPAYMENTS_SANDBOX=true`. Restart the app. The `deposits` table is created on the first database query.
3. In NOWPayments → Payment Settings, set the IPN callback URL to `https://<your-domain>/api/deposits/nowpayments/ipn`. Each invoice also sends that URL as `ipn_callback_url`. NOWPayments cannot call localhost. Whitelist `51.89.194.21`, `51.75.77.69`, `138.201.172.58`, and `65.21.158.36` if a firewall blocks them.
4. Sign in, open Deposit Funds, enter at least 5 USD, and continue. The NOWPayments invoice opens in a new tab. Finish the sandbox payment there. No real crypto is sent.
5. The dialog polls `GET /api/deposits/<id>` every few seconds. A `finished` payment converts the confirmed USD into TRY with the live Frankfurter rate (the same source as the price display, rounded to kuruş) and credits that TRY amount once. The dialog shows an estimate before payment and the credited TRY amount after. If that rate is missing or older than one hour, the deposit is held for review and is not credited at 1:1. `partially_paid` is left for an admin under Deposits needing review and is not credited.

The `case` field that simulates `success`, `failed`, and `partially_paid` belongs to `POST /v1/payment` in the sandbox docs, not to the invoice used here. To exercise those statuses without paying, send a signed IPN to the webhook after creating a deposit, or create a sandbox payment with `case` using the same `order_id`.

Withdrawals are unchanged.

## Trade bot mode

When `TRADE_BOT_ENABLED=true`:

1. Seller creates listing → status `pending_deposit`
2. Seller sends item to bot (`STEAM_BOT_TRADE_URL`)
3. Bot worker accepts deposit → listing goes `active`
4. On purchase, bot sends offer to buyer automatically

Run bot: `pnpm trade-bot` (PM2: `skinapex-trade-bot` in `ecosystem.config.cjs`)

## Email notifications

Optional — configure one of:

- `RESEND_API_KEY` + `EMAIL_FROM`
- `EMAIL_WEBHOOK_URL` (JSON POST with `{ to, subject, text }`)
- `ADMIN_EMAIL` for admin alerts

In-app notifications always work; email sends when user profile has an email.
