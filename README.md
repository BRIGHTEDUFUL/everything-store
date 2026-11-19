# Everything Store

Design and build an e-commerce site that will take almost any product at all. So design for me a universal e-commerce site. Make sure the design is modern and it looks amazing.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/da1eaa2a-493a-4d4c-aebf-338b6c36d890).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Production deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for the full, ordered production runbook: Convex
prod credentials → `npx convex deploy --prod` → set `ADMIN_KEY` and
`PAYSTACK_SECRET_KEY` via `npx convex env set ... --prod` → seed products/images
into prod → `npm run build` with the prod `VITE_CONVEX_URL` →
`npx wrangler deploy --config wrangler.jsonc` → register the Paystack webhook. Copy
[`.env.example`](./.env.example) to `.env.local` for local values; never commit
secrets.

## Payments & deployment setup

Currency: **Ghana Cedis (GHS)**. Paystack amounts are sent in pesewas (`cedis × 100`).

### Convex
The dev deployment is connected via `CONVEX_DEPLOY_KEY` in `.env.local` (gitignored).
Functions are pushed with `npx convex dev --once`.

Secrets live only on the Convex deployment:
```sh
npx convex env set ADMIN_KEY <owner-key>            # already set on dev
npx convex env set PAYSTACK_SECRET_KEY sk_test_...  # set when keys are available
```
The admin key is entered at `/admin` to manage products, orders, stock and settings.

### Paystack
Checkout uses Paystack's hosted page: the server creates the transaction and returns an
`authorization_url`. Register this webhook in the Paystack dashboard (use the **.convex.site** URL, not .convex.cloud):
```
https://<deployment>.convex.site/paystack/webhook
```
Dev deployment: `https://diligent-rat-701.convex.site/paystack/webhook`.
The webhook verifies the `x-paystack-signature` HMAC-SHA512 header before marking an order paid.
`src/routes/order.$id.tsx` also verifies the transaction on return as a fallback.

Test cards: Paystack test mode provides a test card in its dashboard.

### Manual payments
MTN MoMo, Telecel Cash, AirtelTigo Money, Bank Transfer and Cash on Delivery are all supported.
Set the payment numbers/account details under **Admin → Settings** — customers see these on
checkout and on their order confirmation. Admin marks these orders as paid under **Admin → Orders**.

### Cloudflare
`npm run build` produces a Cloudflare Worker (`cloudflare-module` preset) in `.output/`
(`.output/server/index.mjs` plus `.output/public` assets). Deploy from the repository
root with `npx wrangler deploy --config wrangler.jsonc` (see the root `wrangler.jsonc`);
`npx nitro deploy --prebuilt` also works. Requires Cloudflare auth: `npx wrangler login`
or a `CLOUDFLARE_API_TOKEN` environment variable. See [DEPLOYMENT.md](./DEPLOYMENT.md).
