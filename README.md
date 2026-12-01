# From Hya — shop

Next.js 16 + TypeScript + Tailwind CSS v4 + Supabase. It deploys to Cloudflare Workers with OpenNext.
It replaces the Jotform pre-order form. See [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) for the analysis.

## Features

- **Storefront**: home, catalog with category and search filters, product pages with option pickers, a cart saved on the device, and checkout (shipping or pick-up).
- **Customer accounts** (optional): sign-up, sign-in, password reset, saved details, and order history with a "sleeping" archive.
- **GCash manual payment**: the store QR code, reference number and receipt upload (compressed in the browser). Rejected proofs can be resubmitted. A shipping fee added later becomes a balance due.
- **Admin**: dashboard, orders (filters, CSV export, fulfillment, tracking, notes, cancel and refund), payment verification queue, products (photos, variants, stock, pre-order), categories, customers, store settings and an activity log.
- **Sleeping data**: a nightly `pg_cron` job (3 AM Manila) puts finished or abandoned orders that have had no activity for 7 days to sleep. It also moves admin logs older than 7 days into a cold table. Any update wakes an order.

## Security model

- Row Level Security is on for every table. The public can read only active catalog rows. Customers can read only their own profile and orders. Admin access is checked with `profiles.role = 'admin'`.
- Orders, payment reviews and cancellations go through Postgres functions that only the server (secret key) can call. Prices and stock are always read from the database, and variant rows are locked (`FOR UPDATE`) so concurrent orders can't oversell.
- Payment receipts are kept in a **private** bucket. Admins view them through short-lived signed URLs.
- Guests open their order with a private token link. They can also find it at `/track` using the order number and email.
- `SUPABASE_SECRET_KEY` is used only on the server and is never sent to the browser.

## First-time setup

1. **Create the database.** In Supabase Dashboard → SQL Editor, run [supabase/migrations/1.sql](supabase/migrations/1.sql).
2. **Set the environment.** Copy `.env.example` to `.env.local` and `.dev.vars`, then fill in the values.
3. **Install and seed.**
   ```bash
   npm install
   npm run seed     # 22 products from the Jotform, with compressed photos
   npm run dev      # http://localhost:3000
   ```
4. **Make yourself admin.** Sign up on the site, then run this in the SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```
5. **Configure the store.** Go to `/admin/settings` and upload the GCash QR code, then set the GCash name and number and the delivery options.
6. **Configure Auth.** In Supabase → Authentication → URL Configuration, set the Site URL to your domain and add `https://<domain>/auth/callback` to the redirect URLs.

## Deploy to Cloudflare

```bash
npx wrangler login
npx wrangler secret put SUPABASE_SECRET_KEY
npm run deploy
```

Set `NEXT_PUBLIC_SITE_URL` to the production URL in `wrangler.jsonc` → `vars`. Then attach a custom domain under Cloudflare → Workers → *from-hya-shop* → Settings → Domains & Routes.

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Local development |
| `npm run build` | Next.js production build |
| `npm run preview` | Build for Cloudflare and run locally in workerd |
| `npm run deploy` | Build and deploy to Cloudflare |
| `npm run seed` | Seed the catalog (`-- --force` re-creates the seeded products) |
| `npm run typecheck` / `npm run lint` | Static checks |
