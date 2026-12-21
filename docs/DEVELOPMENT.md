# Development and deployment

## Stack

- React 19 + TypeScript + Vite
- Tailwind CSS 4 (Vite plugin)
- Supabase Auth + PostgreSQL + Row Level Security
- Paystack integration will be implemented server-side in a later phase.

## Local setup

1. Install Node.js 22 or later.
2. Copy \`.env.example\` to \`.env\`.
3. Set \`VITE_SUPABASE_URL\` and \`VITE_SUPABASE_PUBLISHABLE_KEY\` from the Supabase project's API settings.
4. Run \`npm install\`.
5. Run \`npm run dev\`.
6. Run \`npm run build\` before deploying.

Only the Supabase publishable key belongs in browser environment variables. Never place a service-role key, secret API key, or Paystack secret in a \`VITE_*\` variable.

## Connected Supabase project

Project reference: \`fccsyohuwjwbuvyyysqz\` (Test bridge ai).

The first database foundation has been applied to the connected project. It includes:
- Student profiles with account approval kept separate from email verification.
- Student role assignment on account creation.
- Role and permission foundations for owner, admin, recruiter, trainer, finance, task manager, and student.
- Employers and opportunities.
- Decimal credit balances, credit packages, ledger entries, and transaction records.
- Coupons and coupon redemption audit records.
- Applications, notifications, and audit logs.
- RLS enabled across all public tables.

Security decisions:
- Students cannot edit their own account approval state or role.
- Wallet, payment, coupon redemption, and application writes are not exposed as direct client mutations.
- Application creation and wallet deduction will be delivered as a single privileged server-side transaction.
- The first Owner role must be assigned deliberately after the owner's account is created; never grant Owner based on editable signup metadata.

## Current implementation scope

The initial public website, responsive brand system, email/password registration and sign-in forms, and student workspace shell are in place. The workspace reads the signed-in student's profile, wallet balance, published opportunities, and recent applications from Supabase.

Next milestones:
1. Server-side application workflow with atomic credit deduction.
2. Owner/admin workspace, user review queue, role and permission management.
3. Credit package management, Paystack checkout/webhooks, and coupon redemption.
4. Opportunity creation wizard and recruiter pipeline.
5. Training, assessments, managed tasks, submissions, earnings, withdrawals, and notifications.
6. Verification service, storage policies, audit reporting, and end-to-end tests.

## Email verification

Supabase Auth email confirmation must be enabled in the project Auth settings. Signup creates a pending student profile; confirming the email updates the separate \`email_verified_at\` timestamp. Email confirmation does not automatically approve a student.
