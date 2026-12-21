# TASKBRIDGE AI — product readiness

## Implemented
- Public landing page, student registration/login and student workspace.
- Supabase profile creation, student role, email verification sync, credit wallet, and role-based RLS foundation.
- Staff workspace at `/admin`: student approval, opportunity publishing, credit package creation, full percentage coupon rules, training programme and lesson authoring, and basic task publishing.
- Student learning catalogue at `/learning`, with approved-student enrollment and enrolled-only lesson access.
- Owner-only staff role assignment for Admin, Job Poster, Trainer, Recruiter, Task Manager and Finance Manager.
- Coupon configuration for 0–100% discounts, start/expiry, total/per-student redemption limits, minimum spend and eligible packages.
- Server-validated credit purchase orders, Bachs hosted checkout, signed webhook verification and idempotent credit fulfillment.
- Server-side opportunity application flow with account approval checks and atomic credit deduction.
- Managed task workflow: task creation, slot-limited assignment, student submissions, staff review, and idempotent earning-ledger credit on approval.
- Database modules for training assessments, student verification, earnings and withdrawal requests.
- Profile field protection so students cannot edit email verification or account approval fields.
- Vercel SPA/serverless configuration, environment template and deployment documentation.

## Not yet production-ready
- The first Owner account still needs to register and verify the configured email; see [Owner bootstrap](OWNER_BOOTSTRAP.md).
- Bachs sandbox/live credentials and webhook signing secret must be entered in Vercel. Live collection depends on Bachs approval.
- Lesson completion tracking, assessment authoring, server-side answer-key protection and grading are implemented; sandbox/browser workflow tests remain.
- Full KYC review checklist, payout failure/duplicate-event sandbox tests, and expanded role/permission audit still need final workflow testing.
- The ₦50,000 Bachs verification checkout, private identity evidence upload and staff approval/rejection queue are implemented. A full KYC review checklist and browser workflow tests still need completion.
- Student Bachs Connect onboarding, connected-account funding, and server-side bank payout requests are implemented. Live payout tests still require the Bachs business account and sandbox webhook verification.
- Full end-to-end browser testing, accessibility review, production email deliverability, legal/privacy/terms pages, and payment/payout reconciliation tests remain required before public launch.

Do not advertise items marked not production-ready as active services.
