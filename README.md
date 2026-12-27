# StaKd: 365 savings challenge

A mobile-friendly starter for the personal 365-number savings challenge.

## Included
- Email/password sign-up and sign-in via Supabase Auth
- 365 selectable amounts (₹1–₹365); each amount is unique per account
- Contribution proof upload + mandatory Transaction ID / UTR / URN
- Contributions start as `pending`; only `approved` contributions count toward the total
- Login-day count and consecutive-day streak
- Contribution history and progress dashboard
- Private Supabase Storage bucket for uploaded proof

## Important: this is a starter, not a deployed service
The app cannot send emails or verify bank/UPI settlement until you connect and configure your own Supabase project and an email provider. A screenshot and UTR are evidence for manual review, not bank confirmation. The admin approval workflow and email notification functions must be configured server-side before production use.

## Setup
1. Create a project at https://supabase.com/
2. In Supabase SQL Editor, run `supabase/schema.sql`.
3. In Supabase Authentication settings, enable Email provider and configure your site URL / redirect URLs.
4. Copy `.env.example` to `.env` and fill in your Supabase Project URL and anon/public key.
5. Install Node.js, then run:
   ```bash
   npm install
   npm run dev
   ```
6. Open the local URL printed by Vite.

## Production checklist
- Deploy the frontend to Vercel or Netlify and add the two VITE_ environment variables.
- Configure SMTP/custom email in Supabase Auth for verification and password reset messages.
- Add a trusted server-side admin review function / admin role. Never put a service-role key in the browser.
- Add server-side email notifications (e.g. Resend) for pre-contribution reminders and approved/rejected contribution receipts. Configure scheduled reminders with a cron service / Supabase scheduled function.
- Add server-side validation to prevent duplicate transaction references across users if required by your verification policy. The starter schema currently enforces global uniqueness on `transaction_ref`.
- Add admin-only access to private proof screenshots and an audit trail for review decisions.
- Configure backups and test RLS policies before using real financial records.

## Challenge math
The target is the sum of 1 through 365 = ₹66,795.

## Approving payments
In the Supabase dashboard, open Table Editor > contributions, check the proof in Storage > payment-proofs, then set `status` to `approved` or `rejected`.
