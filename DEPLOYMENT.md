# Production deployment

This app has two independently deployed parts:

1. **Convex backend** — functions, database, file storage and secrets. Serves data
   to the site and hosts the Paystack webhook at `https://<deployment>.convex.site/paystack/webhook`.
2. **Cloudflare Worker** — the built TanStack Start / Nitro site (SSR + static assets),
   deployed with Wrangler using the root [`wrangler.jsonc`](./wrangler.jsonc).

There is **no server-side secret in the Worker**: `ADMIN_KEY` and
`PAYSTACK_SECRET_KEY` live only on the Convex deployment. The `VITE_*` values are
public URLs baked into the client bundle at **build time**.

Currency is **Ghana Cedis (GHS)**. Product prices are entered in cedis; Paystack
is charged in pesewas (`cedis × 100`, see `toSubunits` in `src/lib/products.ts`).

## Prerequisites

- Node.js + npm (`npm i`; do not use Bun for this project).
- A Convex account and Paystack account.
- A Cloudflare account with Workers/deploy access (`npx wrangler login` or a
  `CLOUDFLARE_API_TOKEN`).
- A strong, random `ADMIN_KEY` of your choosing (it is entered at `/admin`).

> The value in the current `.env.local` is a **DEV** Convex key for
> `https://diligent-rat-701.convex.cloud`. It cannot deploy to production.
> Never copy secrets into a committed file.

## Runbook — do these steps in order

### 1. Get production Convex credentials

Choose one:

```sh
# Recommended for a human operator: browser login, no key in a file
npx convex login
```

Or, for CI/non-interactive use, create a **production deploy key** in the Convex
dashboard and supply it in the environment (it is a secret — never commit it):

```sh
# bash
export CONVEX_DEPLOY_KEY='<PROD deploy key from the Convex dashboard>'
# PowerShell: $env:CONVEX_DEPLOY_KEY = '<PROD deploy key from the Convex dashboard>'
```

Optionally pin the deployment selector (or rely on the `--prod` flags below):

```sh
export CONVEX_DEPLOYMENT='prod:<your-project>'
```

### 2. Deploy the Convex functions to production

From the repository root:

```sh
npx convex deploy --prod
```

This uploads everything in `convex/` (schema, queries, mutations, actions and
the `/paystack/webhook` HTTP route) to the prod deployment. Re-run this command
after every change to `convex/`.

### 3. Set the two Convex-only secrets

```sh
npx convex env set ADMIN_KEY '<your-strong-random-admin-key>' --prod
npx convex env set PAYSTACK_SECRET_KEY 'sk_live_...' --prod   # or sk_test_... while testing
npx convex env list --prod                                     # confirm both names are present
```

- `ADMIN_KEY` is checked by `assertOwner` (`convex/auth.ts`) for `/admin` and all
  admin queries/mutations.
- `PAYSTACK_SECRET_KEY` is used by `convex/paystack.ts` (hosted checkout) and by
  the webhook in `convex/http.ts` to verify the `x-paystack-signature` HMAC-SHA512
  header. Never put it in Vite env vars or Cloudflare Worker vars.

### 4. Seed products and images into the production deployment

A new Convex deployment starts **empty**. Images are stored in **Convex file
storage**, so image URLs from the dev deployment do not carry over — you must
upload each image into prod and then (re-)add the products that reference it.

The admin UI handles this automatically once the site is deployed (Admin →
Products, using the `ADMIN_KEY` from step 3). To seed *before* deploying the
Worker, drive the Convex admin mutations from the CLI. For each product:

```sh
# 1. Ask Convex for a presigned upload URL (returns a URL string)
npx convex run admin:uploadUrl '{"key":"<ADMIN_KEY>"}' --prod

# 2. POST the image bytes to that URL; the response contains a storageId
curl -sS -X POST -H 'Content-Type: image/jpeg' \
  --data-binary '@./images/my-product.jpg' '<UPLOAD_URL_FROM_STEP_1>'

# 3. Turn the storageId into a public URL
npx convex run admin:fileUrl '{"key":"<ADMIN_KEY>","storageId":"<STORAGE_ID>"}' --prod

# 4. Create the product (price in cedis/GHS; omit "id" to insert a new one)
npx convex run products:save '{"key":"<ADMIN_KEY>","slug":"my-product","name":"My Product","category":"Tech","price":250,"image":"<URL_FROM_STEP_3>","blurb":"Short description","stock":10,"active":true}' --prod
```

Notes:

- `products:save` rejects duplicate slugs; pass an `id` to edit an existing row.
- Optional fields: `sku`, `cost`, `lowStock`. Set `active: true` for storefront visibility.
- The storefront merges these Convex rows over the starter catalog in
  `src/lib/products.ts`, and falls back to that catalog if Convex is unreachable.
- Configure payment numbers/account details under **Admin → Settings** after the
  site is live; customers see them at checkout and on order confirmation.

### 5. Build the frontend against the production backend

`VITE_*` variables are injected at **build time**, so they must be set in the
shell *before* `npm run build`. Point both at the prod deployment:

```sh
# bash
VITE_CONVEX_URL='https://<prod>.convex.cloud' \
VITE_CONVEX_SITE_URL='https://<prod>.convex.site' \
npm run build
```

```powershell
# PowerShell
$env:VITE_CONVEX_URL = "https://<prod>.convex.cloud"
$env:VITE_CONVEX_SITE_URL = "https://<prod>.convex.site"
npm run build
```

Do **not** set `ADMIN_KEY`, `PAYSTACK_SECRET_KEY`, `CONVEX_DEPLOY_KEY` or
`CONVEX_DEPLOYMENT` for the frontend build; they are CLI/Convex-only. The dev
values in `.env.local` can otherwise win if the shell variables are absent, so
always set them explicitly. Verify the build is wired to prod:

```sh
# Should print nothing — the old dev deployment must not appear in the bundle
grep -R "diligent-rat-701" .output/public/assets || true
# PowerShell: Select-String -Path ".output\public\assets\*.js" -Pattern "diligent-rat-701" -SimpleMatch
```

The build must produce `.output/public` (static assets) and
`.output/server/index.mjs` (Worker).

### 6. Deploy the Worker to Cloudflare

Authenticate once, then deploy from the repository root:

```sh
npx wrangler login        # or export CLOUDFLARE_API_TOKEN='...'
npx wrangler deploy --config wrangler.jsonc
```

`--config wrangler.jsonc` forces the root config, which sets:

- `name`: `brighteduful-everything-store`
- `main`: `.output/server/index.mjs`
- `assets`: `ASSETS` bound to `.output/public`
- `compatibility_date`: `2026-11-19`, `compatibility_flags`: `["nodejs_compat"]`
- `no_bundle: true` plus `ESModule` rules — Nitro has already bundled the Worker.

> `npm run build` also generates `.wrangler/deploy/config.json`, which points
> plain `npx wrangler deploy` at the equivalent generated
> `.output/server/wrangler.json`. Passing `--config wrangler.jsonc` makes the
> root file authoritative. Validate without deploying or auth using:
> `npx wrangler deploy --dry-run --config wrangler.jsonc`.

The Worker URL is printed by Wrangler. Note: if you later rebuild, re-run
`npx wrangler deploy --config wrangler.jsonc` to publish the new bundle.

### 7. Register the Paystack webhook

In the Paystack dashboard → **Settings → Webhooks** → **Add webhook URL**:

```
https://<prod>.convex.site/paystack/webhook
```

- Use the **`.convex.site`** HTTP-actions domain of the *prod* deployment,
  not `.convex.cloud` and not the dev deployment.
- Subscribe to the **`charge.success`** event (the handler also checks
  `status === "success"` and `currency === "GHS"`).
- The handler verifies `x-paystack-signature` (HMAC-SHA512 with
  `PAYSTACK_SECRET_KEY`) before marking an order paid; `src/routes/order.$id.tsx`
  also verifies the transaction on return as a fallback.

For reference, the dev webhook is
`https://diligent-rat-701.convex.site/paystack/webhook`.

### 8. Verify

- Open the Worker URL: products from prod should load and images should render.
- Log in at `/admin` with `ADMIN_KEY` and confirm products/orders/settings.
- Place a test order (see test mode below) and confirm the order flips to paid
  via the webhook.
- For manual payments (MTN MoMo, Telecel Cash, AirtelTigo Money, bank transfer,
  cash on delivery), confirm the payment details from Admin → Settings appear
  at checkout and that you can mark those orders paid in Admin → Orders.

## Testing Paystack in test mode

Do the whole loop in Paystack **test mode** before go-live:

1. Set `PAYSTACK_SECRET_KEY` to a test key (`sk_test_...`) on the **prod Convex
   deployment** (or use a separate Convex dev deployment for end-to-end tests):
   `npx convex env set PAYSTACK_SECRET_KEY 'sk_test_...' --prod`.
2. Register the webhook in Paystack's **test-mode** webhook settings pointing at
   the `.convex.site` URL from step 7. Paystack keeps test and live webhooks
   separate.
3. Pay with a test card from the Paystack dashboard; no real money moves. The
   server generates the hosted-checkout authorization URL, so no Paystack public
   key is needed in the frontend.
4. Confirm `charge.success` arrives at the webhook (HTTP 200) and the order is
   marked paid.
5. For go-live: set `sk_live_...` with `npx convex env set ... --prod` and add the
   webhook URL again in Paystack's **live** mode.

## Troubleshooting

- **Blank/stale catalog or wrong backend** — the bundle was built with dev
  `VITE_*` values. Rebuild with the prod URLs (step 5) and redeploy (step 6).
- **Webhook returns 500 "PAYSTACK_SECRET_KEY not configured"** — the secret was
  set on a different deployment or omitted `--prod`; re-run step 3 with `--prod`.
- **Webhook returns 400 "Invalid signature"** — the Paystack dashboard webhook
  uses a key from a different Paystack mode than the one stored in Convex.
- **Images missing after seeding** — the image URL refers to dev Convex file
  storage; re-upload the image into prod (step 4) and re-save the product.
- **Convex changes not appearing** — re-run `npx convex deploy --prod` (step 2).
