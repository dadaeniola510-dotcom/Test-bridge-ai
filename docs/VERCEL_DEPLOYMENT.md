# TASKBRIDGE AI — Vercel deployment

## Architecture
- Runtime: Node.js 22 or newer (repository includes `.nvmrc` and a package engine requirement).
- Frontend: Vite + React SPA, build output `dist`.
- Server endpoints: Vercel Node.js Functions under `api/`.
- Database/auth: Supabase.
- Payments: Bachs hosted checkout for credit purchases and ₦50,000 verification; both are fulfilled only by verified Bachs webhooks.

## Vercel environment variables

Add these in **Project → Settings → Environment Variables** for Preview and Production as appropriate.

| Variable | Scope | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL` | Browser build | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser build | Supabase publishable/legacy anon key |
| `SUPABASE_URL` | Server only | Same Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Privileged server-side database access |
| `BACHS_API_KEY` | Server only | Bachs sandbox key first; live key after approval. Grant `payments:write`, `connected_accounts:write`, `transfers:write`, `payouts:read`, and `payouts:write`. |
| `BACHS_WEBHOOK_SECRET` | Server only | Bachs webhook signing secret |
| `BACHS_ENV` | Server only | `sandbox` or `live` |
| `APP_URL` | Server only | Deployed origin, e.g. `https://taskbridge-ai.vercel.app` |

**Never prefix service-role keys, Bachs API keys, or webhook secrets with `VITE_`.** Vite variables are included in public browser code.

## Bachs setup
1. Start with a Bachs sandbox secret key with `payments:write`, `connected_accounts:write`, `transfers:write`, and `payouts:write` scopes.
2. Set `BACHS_ENV=sandbox` and `BACHS_API_KEY=sk_sandbox_...`.
3. In the Bachs Developer Portal, create a webhook pointing to `https://YOUR_DOMAIN/api/bachs/webhook`.
4. Set the webhook event source to `all` (or include both Payments and Connect), subscribe to `checkout.completed`, `collection.succeeded`, `payout_destination.approved`, `payout.paid`, and `payout.failed`, then copy the endpoint signing secret into `BACHS_WEBHOOK_SECRET`.
5. Deploy and complete a sandbox credit purchase. Confirm the webhook delivery and wallet ledger entry before enabling live payments.
6. After Bachs approves your business, replace the sandbox key with the live key and set `BACHS_ENV=live`. Configure the live webhook and signing secret separately.

The browser return URL is only a display hint. **The signed webhook is the source of truth for wallet crediting and Bachs Connect payout completion.** The webhook checks signature freshness, currency, amount, order status and duplicate fulfillment. Student payouts use Bachs Connect: each student creates a connected account, adds their own bank on a Bachs-hosted `payout_destination` page, and TaskBridge funds the account and creates a payout from the server.

## Supabase Auth
- Set the Site URL to your Vercel production URL.
- Add production and preview URLs to the Supabase Auth redirect allow-list.
- Configure email confirmation and SMTP before inviting students.
- The configured first Owner email is `nancyandersonok908@gmail.com`. Register and verify that address; the database confirmation trigger assigns Owner only after the mailbox is verified. See [Owner bootstrap](OWNER_BOOTSTRAP.md). Do not share OTPs or magic links.

## Deploy
1. Import [dadaeniola510-dotcom/Test-bridge-ai](https://github.com/dadaeniola510-dotcom/Test-bridge-ai) into Vercel.
2. Select branch `main`, framework Vite, build command `npm run build`, and output directory `dist`.
3. Add the environment variables above.
4. Deploy.
5. Add the Bachs webhook after the Vercel domain is known.
6. Test registration, email confirmation, approval/rejection notifications, free applications, credit applications, coupon redemption, support tickets/replies, CV upload access, account closure request/cancellation, Bachs sandbox checkout, and webhook fulfillment with separate student and staff accounts.

## Current boundaries
Bachs credit and verification checkout, plus wallet and verification fulfillment, are implemented as Vercel functions. The database includes training, assessment, task, verification, earnings and withdrawal modules. Bachs Connect onboarding and payout requests are implemented; live transfers require an approved TaskBridge Bachs business account and the required API scopes. Sandbox payouts are simulated. Payout success/failure must be tested with real Bachs sandbox webhook deliveries before live use. Do not open live payment collection until sandbox webhook tests pass. A PWA install prompt and standalone app shell do not by themselves constitute a Google Play release; a signed TWA/Android package, Digital Asset Links association, store listing assets and Play review are separate release steps.
