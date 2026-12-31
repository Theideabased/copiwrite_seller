import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import { addBuyerToMailerLite } from "./mailerlite";
import { initializePaystackCheckout, metadataRecord, verifyPaystackTransaction } from "./paystack";
import { BLUEPRINT } from "./blueprint-product";
import {
  BLUEPRINT_INTRO_PRICE_KOBO,
  BLUEPRINT_LEGACY_PRICE_KOBO,
  BLUEPRINT_REGULAR_PRICE_KOBO,
} from "./blueprint-offer";

const title = "The AI Voice Realism Blueprint";
const checkoutPath = "/ai-voice-realism-blueprint/checkout";
const referencePattern = /^avp-[a-f0-9]{32}$/;
// Buyers can still use previously issued download links.
const legacyDownloadReference = /^av[kf](?:[a-f0-9]{46}|[a-f0-9]{56})$/;
const southAfricaDownloadReference = /^bza-(?:flw|kora)-(?:185|295)-[a-f0-9]{24}$/;

export function blueprintPaystackKey() {
  const key = (process.env.BLUEPRINT_PAYSTACK_SECRET_KEY || process.env.PAYSTACK_SECRET_KEY)?.trim() || "";
  return /^sk_(test|live)_[a-z0-9]+$/i.test(key) ? key : "";
}

function callbackUrl() {
  const address = process.env.BLUEPRINT_PAYSTACK_CALLBACK_URL?.trim();
  const site = process.env.BLUEPRINT_SITE_URL?.trim();
  if (address ? !URL.canParse(address) : !site || !URL.canParse(site)) return;
  const url = address ? new URL(address) : new URL("/api/blueprint", site);
  const localTest = blueprintPaystackKey().startsWith("sk_test_") &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.username || url.password || url.hash || url.search || url.pathname !== "/api/blueprint") return;
  if (url.protocol === "https:" || (localTest && url.protocol === "http:")) return url;
}

export function blueprintCheckoutReady() {
  return Boolean(blueprintPaystackKey() && callbackUrl() && blueprintZip() &&
    process.env.DELIVERY_ACCESS_SECRET && process.env.RESEND_API_KEY && process.env.CONTACT_FROM);
}

export function matches(a: string, b: string) {
  const actual = Buffer.from(a);
  const expected = Buffer.from(b);
  return actual.length > 0 && actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function isBlueprintReference(reference: string) {
  return referencePattern.test(reference);
}

export function normalizeNigerianPhone(value: string) {
  const digits = value.replace(/\D/g, "");
  const national = digits.startsWith("234") ? digits.slice(3) : digits.startsWith("0") ? digits.slice(1) : digits;
  return /^\d{10}$/.test(national) ? `234${national}` : "";
}

/** Accepts Nigerian numbers in any common format, and foreign numbers written with a leading +. */
export function normalizeCheckoutPhone(value: string) {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+") && !digits.startsWith("234")) return /^[1-9]\d{7,14}$/.test(digits) ? digits : "";
  return normalizeNigerianPhone(trimmed);
}

export async function start(
  customer: { email: string; name: string; phone: string },
  amountKobo: number,
  attribution: { fbp?: string; fbc?: string; clientIpAddress?: string; clientUserAgent?: string },
) {
  const callback = callbackUrl();
  if (!callback || !blueprintCheckoutReady()) throw new Error("Blueprint checkout is unavailable.");
  if (amountKobo !== BLUEPRINT_INTRO_PRICE_KOBO && amountKobo !== BLUEPRINT_REGULAR_PRICE_KOBO) {
    throw new Error("Invalid blueprint offer price.");
  }
  const reference = "avp-" + randomBytes(16).toString("hex");
  const payment = await initializePaystackCheckout(blueprintPaystackKey(), {
    email: customer.email,
    amount: String(amountKobo),
    currency: BLUEPRINT.currency,
    reference,
    callback_url: callback.href,
    metadata: JSON.stringify({
      product_id: BLUEPRINT.id,
      offer_amount_kobo: amountKobo,
      buyer_name: customer.name,
      buyer_phone: customer.phone,
      fbp: attribution.fbp,
      fbc: attribution.fbc,
      client_ip_address: attribution.clientIpAddress,
      client_user_agent: attribution.clientUserAgent,
      cancel_action: new URL(checkoutPath, callback).href,
    }),
  });
  if (payment.reference !== reference) throw new Error("Unexpected Paystack reference.");
  return payment.authorizationUrl;
}

export async function verify(ref: string) {
  const key = blueprintPaystackKey();
  const callback = callbackUrl();
  if (!isBlueprintReference(ref) || !key || !callback || !process.env.DELIVERY_ACCESS_SECRET) return;
  const { data } = await verifyPaystackTransaction(ref, key);
  const email = data?.customer?.email?.trim();
  const metadata = metadataRecord(data?.metadata);
  const amountKobo = metadata.offer_amount_kobo == null ? Number(data?.amount) : Number(metadata.offer_amount_kobo);
  const allowedAmounts = [BLUEPRINT_INTRO_PRICE_KOBO, BLUEPRINT_REGULAR_PRICE_KOBO, ...BLUEPRINT_LEGACY_PRICE_KOBO];
  if (!email || data?.status !== "success" || data.reference !== ref ||
      data.currency !== BLUEPRINT.currency || data.amount !== amountKobo ||
      !allowedAmounts.includes(amountKobo) ||
      metadata.product_id !== BLUEPRINT.id) return;
  const guide = new URL("/api/blueprint/download", callback);
  guide.searchParams.set("ref", ref);
  guide.searchParams.set("key", downloadKey(ref));
  const metadataString = (key: string) => typeof metadata[key] === "string" ? metadata[key] as string : undefined;
  return {
    ref,
    email,
    name: metadataString("buyer_name"),
    phone: metadataString("buyer_phone"),
    fbp: metadataString("fbp"),
    fbc: metadataString("fbc"),
    clientIpAddress: metadataString("client_ip_address"),
    clientUserAgent: metadataString("client_user_agent"),
    guide: guide.href,
    paidAt: data.paid_at,
    amountKobo,
    priceLabel: `₦${(amountKobo / 100).toLocaleString("en-NG")}`,
    eventSourceUrl: new URL("/api/blueprint", callback).toString(),
  };
}

export async function deliver(order: NonNullable<Awaited<ReturnType<typeof verify>>>) {
  // Browser return and webhook can arrive together. Use the same Resend key and payload.
  const result = await fetch("https://api.resend.com/emails", {
    method: "POST", signal: AbortSignal.timeout(8000),
    headers: {
      Authorization: "Bearer " + process.env.RESEND_API_KEY,
      "Content-Type": "application/json", "Idempotency-Key": "blueprint-" + order.ref,
    },
    body: JSON.stringify({
      from: process.env.CONTACT_FROM, to: [order.email], reply_to: process.env.CONTACT_REPLY_TO,
      subject: "Your copy of " + title,
      html: `<div style="font:16px/1.5 Arial,sans-serif;color:#2b0a18">
        <h2 style="color:#7a1440">Your AI Voice Realism Blueprint is ready</h2>
        <p>Thank you for your ${order.priceLabel} payment. Download the ZIP and unzip it to find your guide, prompts and three bonuses.</p>
        <a href="${order.guide.replaceAll("&", "&amp;")}" style="display:inline-block;background:#cd174b;color:white;padding:14px 24px;border-radius:32px;font-weight:bold;text-decoration:none">Download the ZIP</a>
        <p>Keep this email so you can download your files again.</p>
        <p>Need help? <a href="mailto:copiwriteteam@gmail.com">copiwriteteam@gmail.com</a></p>
      </div>`,
      text: `Thank you for your ${order.priceLabel} payment. Download and unzip your guide, prompts and three bonuses here:\n\n` + order.guide +
        "\n\nNeed help? Email copiwriteteam@gmail.com.\n\nCopiwrite",
    }),
  });
  if (!result.ok) throw new Error("Email delivery failed");
  await addBuyerToMailerLite(order);
}

function blueprintZip() {
  const key = process.env.BLUEPRINT_BUNDLE_KEY?.trim() || "";
  if (!/^[a-f0-9]{64}$/i.test(key)) return;
  try {
    const encrypted = readFileSync(join(process.cwd(), "products", "blueprint", "blueprint.zip.enc"));
    // Format: 12-byte GCM nonce, 16-byte authentication tag, then ciphertext.
    const decipher = createDecipheriv("aes-256-gcm", Buffer.from(key, "hex"), encrypted.subarray(0, 12));
    decipher.setAuthTag(encrypted.subarray(12, 28));
    return Buffer.concat([decipher.update(encrypted.subarray(28)), decipher.final()]);
  } catch {
    return;
  }
}

export function blueprintBundleReady() {
  return Boolean(blueprintZip());
}

function downloadKey(ref: string) {
  return createHmac("sha256", process.env.DELIVERY_ACCESS_SECRET!)
    .update("blueprint-download:" + ref).digest("hex");
}

export function blueprintDownloadUrl(reference: string, baseUrl: string) {
  if (!isBlueprintReference(reference) && !legacyDownloadReference.test(reference) && !southAfricaDownloadReference.test(reference)) {
    throw new Error("Invalid blueprint download reference.");
  }
  const url = new URL("/api/blueprint/download", baseUrl);
  url.searchParams.set("ref", reference);
  url.searchParams.set("key", downloadKey(reference));
  return url.href;
}

export function downloadBlueprint(request: Request) {
  const params = new URL(request.url).searchParams;
  const ref = params.get("ref") || "";
  const key = params.get("key") || "";
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex, nofollow",
    "Referrer-Policy": "no-referrer",
  };
  if (!process.env.DELIVERY_ACCESS_SECRET || (!isBlueprintReference(ref) && !legacyDownloadReference.test(ref) && !southAfricaDownloadReference.test(ref)) ||
      !matches(downloadKey(ref), key)) {
    return new Response("Please use the download link in your purchase email.", { status: 403, headers });
  }
  const file = blueprintZip();
  if (!file) {
    return new Response("Download temporarily unavailable. Please contact copiwriteteam@gmail.com.", { status: 503, headers });
  }
  return new Response(new Uint8Array(file), { headers: {
    ...headers,
    "Content-Type": "application/zip",
    "Content-Disposition": 'attachment; filename="AI-Voice-Realism-Blueprint.zip"',
    "Content-Length": String(file.byteLength),
  } });
}
