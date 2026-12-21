# First Owner account

The configured first Owner email is **nancyandersonok908@gmail.com**.

1. Register this exact email through TASKBRIDGE AI.
2. Complete the Supabase email confirmation delivered to that mailbox.
3. The Supabase confirmation trigger updates the profile and grants the Owner role only after Supabase records `email_confirmed_at` for this exact address. It also removes the default student role and writes an audit log.
4. Sign in again and open `/admin`. The Owner can assign Admin, Job Poster, Trainer, Recruiter, Task Manager and Finance Manager roles.

Do not share your OTP or magic link with anyone. Complete email verification yourself. Signup metadata is never used to grant Owner access.

If the Supabase project is configured to auto-confirm email at account creation and the confirmation trigger does not run, use the fallback script `supabase/manual/assign-first-owner-after-verification.sql` from a trusted Supabase SQL Editor session. The script refuses to grant Owner unless the exact email exists and is confirmed.
