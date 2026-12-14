# Habixa Properties setup

The app uses Supabase for authentication and application data, with no local authentication or listing fallback. Configure both `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` before using account or data features.

Do not put a Supabase service-role key or a Paystack secret in a `VITE_` variable or frontend source. The Paystack secret belongs only in Supabase Edge Function secrets.

## Environment variables

The code reads these exact names:

| Variable | Used by | Setup |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Vite frontend | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Vite frontend | Supabase public anon/publishable key |
| `VITE_PAYSTACK_PUBLIC_KEY` | Vite frontend | Paystack public key; required for checkout |
| `SUPABASE_URL` | Supabase Edge Functions | Supabase provides this in the Edge Function runtime |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Edge Functions | Supabase provides this in the Edge Function runtime; never expose it to the frontend |
| `PAYSTACK_SECRET_KEY` | Payment verification and webhook Edge Functions | Set as a Supabase Edge Function secret |
| `FRONTEND_URL` | Edge Function CORS and admin invitations | Set to the exact frontend origin; admin invitations require it |
| `EXCHANGE_RATE_API_KEY` | `update-exchange-rate` Edge Function | Set as an Edge Function secret; never add it to frontend code or `.env` files |
| `CRON_SECRET` | `update-exchange-rate` Edge Function | Set as an Edge Function secret and store the same value in Supabase Vault for Cron |
| `SITE_URL` | `rss-feed` Edge Function | Set as an Edge Function secret to the site's public base URL |

`.env.example` lists only frontend values and runtime names. Copy it to `.env.local` and fill only the three `VITE_` entries there. Set server secrets as Supabase Edge Function secrets; do not put them in `.env.local`.

## Configure Supabase authentication and the app

From the `project` directory:

1. Create a Supabase project. In **Project Settings → API**, copy the Project URL and the public `anon` key.
2. Copy `.env.example` to `.env.local` and set:

   ```dotenv
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
   VITE_PAYSTACK_PUBLIC_KEY=pk_test_YOUR_PUBLIC_KEY
   ```

   The Supabase URL, anon key, and Paystack `pk_` public key are frontend configuration. Never put a `service_role` key or Paystack `sk_` secret in a `VITE_` variable or frontend source. Restart Vite after changing the env file.
3. Apply the database migrations:

   ```powershell
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

   This pushes the SQL files in `supabase/migrations/`, including the initial schema, property media/storage policies, payments, private listing contacts, and exchange rates. Then run `supabase/auth-setup.sql` separately in the Dashboard **SQL Editor**; it is not in the migrations directory. This script is safe to re-run and configures profile roles, the auth-user trigger, and profile RLS.

   If applying SQL manually instead, run these in order in the SQL Editor: `supabase/migrations/20250915000100_initial_schema.sql`, `supabase/auth-setup.sql`, `supabase/migrations/20261208000100_property_media.sql`, and `supabase/migrations/20261208000200_payments.sql`.
4. In **Authentication → Providers**, enable Email (and Google if you want Google login). For email confirmation, configure Supabase email delivery and leave confirmation enabled; alternatively, disable confirmation only for a controlled local test. In **Authentication → URL Configuration**, set the local Site URL (for example `http://localhost:5173`) and add the local and deployed app URLs to Redirect URLs. Include:

   - `http://localhost:5173/**`
   - `https://YOUR_SITE/**`

   Email verification redirects to `/login`; password recovery redirects to `/reset-password`. Keep email confirmation enabled if you want verified sign-ups.
5. To enable Google, open **Authentication → Providers → Google**, enable the provider, and add the Google OAuth Client ID and Client Secret from Google Cloud Console. In Google Cloud, add the Supabase callback URL shown by the provider settings (usually `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`) as an authorized redirect URI. Save both provider settings.
6. Install dependencies and start the frontend:

   ```powershell
   npm install
   npm run dev
   ```

   Sign up with email or Google. Sessions persist across reloads. New Google users get the Buyer role; email registration can choose Buyer, Seller, or Agent.

### Signup and login smoke test

1. Start the frontend and open the local URL listed in Supabase Redirect URLs.
2. Sign up with a test email and password, selecting a supported role. If email confirmation is enabled, follow the confirmation link before continuing.
3. Log in with that account, refresh the page, and confirm the session remains active. Log out, then log in again to check both flows.
4. In the Supabase Dashboard, confirm the user exists in **Authentication → Users** and has a matching row in `public.profiles`.

### Profiles SQL

The exact profile table, Google/email auth trigger, role constraints, protected profile fields, and RLS policies are in [supabase/auth-setup.sql](./supabase/auth-setup.sql). Run it in the Supabase SQL Editor after creating the project. It is also safe to run after applying the full migration above.

Property listings and conversations are stored in `public.properties`, `public.conversations`, and `public.messages` by the initial schema migration. The follow-up [property media migration](./supabase/migrations/20261208000100_property_media.sql) creates `public.media`, backfills existing listing URLs, synchronizes media rows when listings are saved, and secures the public `property-media` Storage bucket. It allows public reads only for approved listing media and owner reads for their own listings; uploads, updates, and deletes are restricted to each authenticated user's Storage folder. Message reads are limited to active conversation participants.

The [payments migration](./supabase/migrations/20261208000200_payments.sql) creates `public.payments`. Clients can read only their own payment history (admins can read all); only the server-side Edge Functions can create payment records or change their status.

Approved public listings expose the owner's display name, but not owner or agent email addresses or phone numbers. Buyers should contact owners through the in-app messaging flow.

### Exchange-rate updates

The [exchange-rate migration](./supabase/migrations/20261210000200_exchange_rates.sql) creates a publicly readable, client-write-protected `public.exchange_rates` table and schedules `update-exchange-rate` every 15 minutes. Change the single `schedule_expression` value in that migration to adjust the cadence. The Edge Function compares each new USD/NGN rate to the last stored rate, rejects changes above 5%, retains older rows for up to 30 days, and logs failures. The provider URL, Bearer authentication header, and expected `rates.NGN` response field in the function are placeholders to adapt to the selected provider's API.

From the `project` directory, set the Edge Function secrets (replace the values; do not commit them):

```powershell
npx supabase secrets set EXCHANGE_RATE_API_KEY="YOUR_PROVIDER_API_KEY" CRON_SECRET="YOUR_LONG_RANDOM_SECRET" --remote=rvhnwgtqgttnfnqtsici
```

Store the same cron secret in Vault using the Dashboard **SQL Editor** before the first scheduled run:

```sql
select vault.create_secret('YOUR_LONG_RANDOM_SECRET', 'exchange_rate_cron_secret');
```

From PowerShell in the `project` directory, apply and deploy:

```powershell
npx supabase functions deploy update-exchange-rate --remote=rvhnwgtqgttnfnqtsici
npx supabase db push --remote=rvhnwgtqgttnfnqtsici
```

Deploy first, then apply the migration so the scheduled job does not run before its function is deployed.

For a manual test, set `$cronSecret` to your `CRON_SECRET` in PowerShell, then run:

```powershell
Invoke-RestMethod -Method Post `
  -Uri "https://rvhnwgtqgttnfnqtsici.supabase.co/functions/v1/update-exchange-rate" `
  -Headers @{ "x-cron-secret" = $cronSecret } `
  -ContentType "application/json" `
  -Body "{}"
```

The frontend reads the newest table row and refreshes it every five minutes; without a row it uses the marked 1,600 NGN fallback and displays “rate unavailable.” This app polling reads Supabase only and does not call the provider.

### Announcements and RSS feed

The [announcements migration](./supabase/migrations/20261210000300_announcements.sql) creates the draft/published announcements table. Public visitors can read published announcements; only active administrators can manage them in the Admin Dashboard. The RSS function includes those announcements, approved listings, and the latest exchange rate. It reads `SITE_URL` only from Edge Function secrets; do not put it in frontend source.

Set the public site URL, apply the migration, and deploy the public feed function:

```powershell
npx supabase secrets set SITE_URL="https://YOUR_PUBLIC_SITE" --remote=rvhnwgtqgttnfnqtsici
npx supabase db push --remote=rvhnwgtqgttnfnqtsici
npx supabase functions deploy rss-feed --remote=rvhnwgtqgttnfnqtsici
```

Test the feed in PowerShell:

```powershell
$feed = Invoke-WebRequest -Uri "https://rvhnwgtqgttnfnqtsici.supabase.co/functions/v1/rss-feed"
$feed.StatusCode
$feed.Headers["Content-Type"]
$feed.Headers["Cache-Control"]
[xml]$rss = $feed.Content
$rss.rss.channel.title
```

The response is public RSS 2.0 XML and must not contain draft announcements, unapproved properties, or owner/agent contact details.

To set up an administrator, register and verify an account, then promote that account from the SQL Editor:

```sql
update public.profiles
set role = 'admin'
where email = 'your-admin@example.com';
```

The full migration creates listings, storage policies, notifications, messaging, viewing requests, support tickets, payment records, activity logs, and row-level security policies. New listings need administrator approval before public visitors can see them.

After the first administrator is set up, active administrators can invite more administrators from the dashboard. Admin invitations require Supabase Auth email delivery to be configured.

## Enable Paystack

The property owner can set an exact **Booking / Deposit Amount (NGN)** when creating or editing a listing. Checkout is unavailable until this amount is set; the app never guesses a deposit from the listed sale or rental price. Paystack Inline charges this exact amount in NGN. The server converts the Naira amount to kobo and creates a pending row in `public.payments`; the browser callback never marks a payment successful.

### Paystack Dashboard setup

1. Sign in to the Paystack Dashboard and use **Test Mode** while integrating.
2. In **Settings → API Keys & Webhooks**, copy the test **Public Key** (`pk_test_...`) and **Secret Key** (`sk_test_...`).
3. Put only the public key in `project\.env.local`:

   ```dotenv
   VITE_PAYSTACK_PUBLIC_KEY=pk_test_YOUR_PUBLIC_KEY
   ```

4. In the linked Supabase project, store the secret key as an Edge Function secret. Set `FRONTEND_URL` to the exact origin serving the app (for local testing, for example `http://localhost:5173`; use your deployed HTTPS origin for production). Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions; never expose or copy the service-role key into the frontend.

   ```powershell
   npx supabase secrets set PAYSTACK_SECRET_KEY="sk_test_YOUR_SECRET_KEY" FRONTEND_URL="http://localhost:5173"
   ```

5. In **Settings → API Keys & Webhooks → Webhooks**, add this endpoint and save it:

   ```text
   https://YOUR_PROJECT_REF.supabase.co/functions/v1/paystack-webhook
   ```

   Paystack will send events to this URL. The webhook validates `x-paystack-signature` using the server-only secret and processes `charge.success` and `charge.failed`.
6. Deploy the payment functions from `project`:

   ```powershell
   npx supabase functions deploy create-paystack-checkout
   npx supabase functions deploy verify-paystack-payment
   npx supabase functions deploy paystack-webhook
   npx supabase functions deploy delete-account
   npx supabase functions deploy admin-invite-user
   ```

7. Restart the Vite app, sign in with a verified test buyer, and test a property with a configured booking/deposit amount. The listing must be approved and available, and the buyer must not be its owner. Use Paystack’s current test-mode card details and OTP from its test documentation. Confirm the result page and **Dashboard → Transactions** show the server-verified status, and that the matching `public.payments` row is `completed`.
8. Check Supabase **Edge Function Logs** for successful checkout and verification calls, and Paystack’s webhook logs for delivery to `paystack-webhook`.
9. Before accepting real payments, complete Paystack’s account activation/KYC steps. Switch the dashboard to Live Mode, replace the frontend key with the `pk_live_...` public key, update the Supabase secret to the matching `sk_live_...` key, set `FRONTEND_URL` to the deployed HTTPS origin, and confirm the live webhook URL is saved.

Checkout uses Paystack Inline with the public key. The server verifies each returned reference directly with Paystack and checks the amount and NGN currency before setting `public.payments.status`. The webhook independently validates Paystack's HMAC signature and amount/currency before updating status. The dashboard history merges existing legacy `transactions` with new `payments` records.

## Configuration and production build

Without the Supabase variables, the app will not authenticate users or return property data. Apply the migration and deploy the functions before using backend-dependent features.

Build the frontend with:

```powershell
npm run build
```

Real service operation cannot be verified until a Supabase project is configured, the migration and functions are deployed, and Paystack credentials are set in Supabase.
