# Copiwrite marketing website

Full-stack Next.js marketing site for Copiwrite.

## Run locally

```bash
npm install
npm run dev
```

The site uses system font stacks and does not contact Google Fonts during development or builds.

## WhatsApp Views-to-Sales landing page

The product page is available at `/sell-on-whatsapp`. It is a short sales letter with no embedded video. The main guide, three bonus PDFs and WhatsApp support are shown beside the purchase offer. Public environment variables configure the product name and optional links:

```env
NEXT_PUBLIC_WHATSAPP_PRODUCT_NAME=WhatsApp Views-to-Sales
NEXT_PUBLIC_WHATSAPP_CHECKOUT_URL=
NEXT_PUBLIC_WHATSAPP_IMPLEMENTATION_URL=
```

The product price is fixed at ₦5,000. When `NEXT_PUBLIC_WHATSAPP_CHECKOUT_URL` is blank, purchase buttons use the built-in Paystack checkout at `/sell-on-whatsapp/checkout`. The paid implementation link stays hidden until its URL is configured. Update `auditSlotsClaimed` in `app/sell-on-whatsapp/offer-config.ts` as eligible buyers claim the 20 audit places; the page and FAQ show the closed state once the count reaches 20. The count is maintained manually.

Add `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_SECRET_KEY`, `PAYSTACK_CALLBACK_URL`, `RESEND_API_KEY`, `CONTACT_FROM`, `CONTACT_REPLY_TO`, and optionally `DELIVERY_ACCESS_SECRET` to `.env.local` and to the Vercel project environment variables. `CONTACT_FROM` must use a domain verified in Resend; replies can still go to a Gmail address through `CONTACT_REPLY_TO`. Use `https://your-domain.com/payment/verify` as the callback URL. The server fixes the product price at ₦5,000 (500,000 kobo), initializes payment with the secret key, and verifies status, amount and currency after Paystack redirects the buyer back.

After verification, each buyer is redirected to a signed private access page for the main guide and three bonus PDFs listed in `lib/whatsapp-product-files.ts`. The verified callback also emails the access link through Resend and sends the purchase to Telegram. Set `DELIVERY_ACCESS_SECRET` to a long random value in production; when omitted, the Paystack secret is used to sign access links.

This product uses the live callback only. After Paystack redirects the buyer to `/payment/verify`, the server verifies the transaction, emails the private guide link and sends Telegram the buyer's name, email, WhatsApp number, Paystack reference, a direct WhatsApp contact button and the buyer's access page. No webhook route is used by this product, leaving the Paystack account webhook available for the other application.

Because these values use `NEXT_PUBLIC_`, they are intentionally visible in the browser. Never put a Telegram token or other secret in these fields.

## Receive contact enquiries in Telegram

The form submits to `app/api/contact/route.ts`. Every validated enquiry is sent directly to the configured Telegram chat using the Telegram Bot API.

For local development, copy `.env.example` to `.env.local` and add:

```env
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_CHAT_ID=your_chat_id
```

The existing `VITE_TELEGRAM_TOKEN` and `VITE_TELEGRAM_CHAT_ID` names are supported as local fallbacks, but the server-only names above are safer and should be used going forward.

Each Telegram message contains the visitor's name, email, company, requested service, budget, and project details.

Without both Telegram values, the form tells visitors to email `info@copiwrite.com` directly. It does not pretend that an enquiry was delivered.

## Deploy with Vercel

1. Push the repository to GitHub.
2. In Vercel, select **Add New → Project** and import the repository.
3. Keep the detected framework as **Next.js** and the root directory as `./`.
4. Before deploying, add these Environment Variables for Production, Preview, and Development:

```text
TELEGRAM_BOT_TOKEN
TELEGRAM_CHAT_ID
```

5. Deploy. Every push to the selected production branch will create a new deployment.

The local `.env` file is not uploaded to Vercel and must remain uncommitted. Configure production values in **Project → Settings → Environment Variables**. Use `.env.local` for local development if you want to mirror Vercel's convention.

Copiwrite is a commercial website. Vercel's Hobby plan is restricted to personal, non-commercial use, so use a Pro project for the production business site. Hobby is suitable for temporary development and testing.

## Production checks

```bash
npm run typecheck
npm run lint
npm run build
```

### AI Voice Realism Blueprint checkout (₦7,000)

All three buy links lead to `/ai-voice-realism-blueprint/checkout`. The server initializes the hosted Paystack checkout for NGN 700,000 kobo and verifies the transaction before granting access. The confirmation page shows the signed ZIP download and whether the download email was sent.

1. In Vercel, set `BLUEPRINT_SITE_URL=https://www.copiwrite.com`. Optionally set `BLUEPRINT_PAYSTACK_CALLBACK_URL=https://www.copiwrite.com/api/blueprint`. The app sends this callback per transaction, so the account's default callback can serve another product.
2. Set `BLUEPRINT_PAYSTACK_SECRET_KEY` to use a dedicated Paystack account, or leave it blank to reuse `PAYSTACK_SECRET_KEY`. Paystack hosted checkout uses the secret server-side. Test with an `sk_test_` key before using a live key.
3. Set `https://www.copiwrite.com/api/blueprint/webhook` as the webhook for that key's mode in Paystack. If the account already sends events to another app, keep that URL and have the existing handler forward Blueprint charge events with the original body and signature, or use a separate Paystack account. The Blueprint handler recognises references beginning with `avp-` and validates Paystack's signature with the configured key. The browser callback also verifies payment and delivers the order independently.
4. Deploy the encrypted `products/blueprint/blueprint.zip.enc`. Copy `BLUEPRINT_BUNDLE_KEY` from your local environment to Vercel so the app can decrypt it. Configure `DELIVERY_ACCESS_SECRET`, `RESEND_API_KEY` and a verified `CONTACT_FROM`. Keep the signing secret stable so previously issued download links keep working.
5. For local webhook and callback tests, point `BLUEPRINT_SITE_URL` at your public HTTPS tunnel and use that origin for the test webhook. Use a test account and verify that the hosted checkout shows ₦7,000, a successful payment opens the confirmation page, and the ZIP link also arrives by email.

Run the Blueprint checks on Node 22.15+ with `node --experimental-strip-types --test scripts/test-blueprint.mjs`.
