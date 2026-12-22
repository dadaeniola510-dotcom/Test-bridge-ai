# TASKBRIDGE AI

**Learn. Qualify. Work.**

TASKBRIDGE AI is a recruitment, AI training, and managed-work platform designed to help Nigerian university students build practical skills, qualify for opportunities, and earn through verified work.

## Product principles

- Secure-by-default authentication and database access.
- Explicit account approval separate from email verification.
- Credit wallet with fractional credits and auditable transactions.
- Transparent coupon discounts, including 100% redemptions.
- Opportunity applications with free or credit-based pricing.
- Role-based operational workspaces.
- Clear student progress across recruitment, training, assignments, and earnings.

## Brand system

- Midnight Navy: `#07142F`
- Electric Blue: `#1247A5`
- Signature Orange: `#FF5A1F`
- White: `#FFFFFF`
- Light Background: `#F5F7FB`
- Dark Surface: `#0D1D3B`
- Muted Text: `#AAB6CC`
- Light Border: `#E3E8F0`

Typography: Manrope for headings, Inter for interface text, IBM Plex Mono for technical labels.

## Repository

Development is on the `main` branch.

The Vite/React application and Supabase foundation are provisioned in the connected **Test bridge ai** project. The current build includes student authentication/workspace, staff operations, credit wallet and coupons, Bachs checkout/webhooks, opportunity applications, training lessons and assessments, managed tasks, earnings withdrawals, private identity verification, support tickets, notifications, private CV uploads, account closure requests, audit logs, owner settings and policy pages.

## Security

Never commit Supabase service-role keys, Bachs API keys, webhook secrets, or other private credentials. Privileged actions must run server-side, with RLS enabled on exposed tables.


## Product modules and deployment

See [Vercel deployment](docs/VERCEL_DEPLOYMENT.md) for required environment variables, Bachs setup, webhook configuration, and Supabase Auth redirect settings. See [Product status](docs/PRODUCT_STATUS.md) for what is implemented versus what still needs production completion.

- Staff workspace: `/admin`
- Student wallet: `/credits`
- Student learning: `/learning`
- Student tasks and earnings: `/tasks`
- Student identity verification: `/verification`
- Support and notifications: `/support`
- Account settings and CV: `/settings`
- Policies: `/legal/privacy`, `/legal/terms`, `/legal/refunds`
- Bachs server endpoints: `/api/bachs/create-checkout`, `/api/bachs/create-verification-checkout`, `/api/bachs/payout-setup`, `/api/bachs/request-payout` and `/api/bachs/webhook`
- Server-side application, task review, assessment, withdrawal and identity evidence endpoints: `/api/applications/apply`, `/api/tasks/review`, `/api/training/assessment`, `/api/withdrawals/manage` and `/api/verification/evidence`
- Vercel SPA/serverless configuration: `vercel.json`

All development continues on `main`. Do not expose server-only keys in browser variables. CI runs frontend build checks and TypeScript checks for Vercel API functions.
