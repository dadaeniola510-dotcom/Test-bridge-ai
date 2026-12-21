# First Owner account

The first Owner email configured for TASKBRIDGE AI is **nancyandersonok908@gmail.com**.

1. Register this exact email through the TASKBRIDGE AI registration page.
2. Complete Supabase email confirmation using the message delivered to that mailbox.
3. Do not share the OTP or magic link with anyone. Complete the verification yourself.
4. Once the account exists and `email_confirmed_at` is populated, run `supabase/manual/assign-first-owner-after-verification.sql` in the Supabase SQL Editor (or have a trusted project owner run it).
5. Sign in again and open `/admin`. The Owner can then assign Admin, Job Poster, Trainer, Recruiter, Task Manager and Finance Manager roles.

The script refuses to grant Owner if the account is absent or the email has not been confirmed. Signup metadata is never used to grant roles.
