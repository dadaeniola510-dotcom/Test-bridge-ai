# TASKBRIDGE AI — product readiness

## Implemented
- Public landing page, student registration/login and student workspace.
- Supabase profile creation, student role, email verification sync, credit wallet, and role-based RLS foundation.
- Staff workspace at `/admin`: student approval, opportunity lifecycle controls, applicant review, credit packages, percentage coupon rules, training programme/lesson/assessment authoring, task assignment/submission review, finance withdrawal review, and Owner-managed staff roles.
- Student learning catalogue at `/learning`, with approved-student enrollment, lesson completion progress and securely graded assessments.
- Owner-only staff role assignment for Admin, Job Poster, Trainer, Recruiter, Task Manager and Finance Manager.
- Coupon configuration for 0–100% discounts, start/expiry, total/per-student redemption limits, minimum spend and eligible packages.
- Server-validated credit purchase orders, Bachs hosted checkout, signed webhook verification and idempotent credit fulfillment.
- Server-side opportunity application flow with account approval checks and atomic credit deduction.
- Managed task workflow: task creation, slot-limited assignment, due dates, student submissions, staff review, and idempotent earning-ledger credit on approval.
- Database modules for training assessments, private verification evidence, student Bachs Connect payout accounts, earnings and withdrawal requests.
- Profile field protection so students cannot edit email verification or account approval fields.
- Student support centre with private ticket submission, staff replies, ticket status tracking and notification inbox.
- Database-generated in-app notifications for account approval/rejection, application status changes, support replies and account-closure request updates.
- Owner/admin support inbox, audit trail and owner-managed platform settings for registration, support email and configurable verification/withdrawal fee defaults.
- Private student CV uploads (PDF/Word, 5 MB limit) with user-scoped storage access and recruiter review permissions; portfolio/LinkedIn profile field.
- Account closure request workflow with student cancellation while pending and staff review states; account deletion is not automatic.
- Public privacy, terms and payments/refunds policy pages (drafts requiring legal review before launch).
- Mobile-first installable PWA manifest, standalone display mode and app-shell service worker.
- Vercel SPA/serverless configuration, environment template and deployment documentation.

## Not yet production-ready
- The first Owner account still needs to register and verify the configured email; see [Owner bootstrap](OWNER_BOOTSTRAP.md).
- Bachs sandbox/live credentials and webhook signing secret must be entered in Vercel. Live collection depends on Bachs approval.
- Lesson completion tracking, assessment authoring, server-side answer-key protection and grading are implemented; sandbox/browser workflow tests remain.
- Bachs payout success/failure, duplicate-event and account-onboarding sandbox tests must be run after the Bachs account and keys are available.
- The ₦50,000 Bachs verification checkout, private identity evidence upload and staff approval/rejection queue are implemented. A full KYC review checklist and browser workflow tests still need completion.
- Student Bachs Connect onboarding, connected-account funding, and server-side bank payout requests are implemented. Live payout tests still require the Bachs business account and sandbox webhook verification.
- Full end-to-end browser testing on real Android/iOS devices, accessibility review and production email deliverability remain required before public launch.
- Privacy, terms and refund policy drafts must be reviewed and approved by qualified Nigerian legal/data-protection advisers before public launch.
- Bachs sandbox/live payment, payout, webhook retry and reconciliation tests remain required after account credentials are available.
- Google Play publication still requires a signed Android/TWA package, Play Console assets, verified domain association and store review; a PWA alone is not a Play Store listing.

Do not advertise items marked not production-ready as active services.
