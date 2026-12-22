import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { BLUEPRINT } from "./blueprint-product";
import { blueprintBundleReady, blueprintDownloadUrl } from "./blueprint";
import { BLUEPRINT_ZA_INTRO_PRICE, BLUEPRINT_ZA_REGULAR_PRICE } from "./blueprint-south-africa-offer";

export type BlueprintSouthAfricaProvider = "flutterwave" | "kora";
export type BlueprintSouthAfricaOrder = {
  reference: string;
  provider: BlueprintSouthAfricaProvider;
  email: string;
  amount: number;
  paidAt?: string;
  downloadUrl: string;
};

const secretFor = (provider: BlueprintSouthAfricaProvider) =>
  (provider === "flutterwave"
    ? process.env.BLUEPRINT_FLUTTERWAVE_SECRET_KEY || process.env.BLUEPRINT_ZA_FLUTTERWAVE_SECRET_KEY
    : process.env.BLUEPRINT_KORA_SECRET_KEY || process.env.BLUEPRINT_ZA_KORA_SECRET_KEY)?.trim() || "";

export function blueprintSouthAfricaCheckoutReady(provider: BlueprintSouthAfricaProvider) {
  return Boolean(secretFor(provider) && blueprintBundleReady() && process.env.DELIVERY_ACCESS_SECRET?.trim() &&
    process.env.RESEND_API_KEY?.trim() && process.env.CONTACT_FROM?.trim());
}

export function blueprintSouthAfricaSiteUrl(requestUrl: string) {
  const configured = (process.env.BLUEPRINT_SITE_URL || process.env.BLUEPRINT_ZA_SITE_URL)?.trim();
  const url = new URL(configured || new URL(requestUrl).origin);
  if (url.username || url.password || url.search || url.hash || (url.protocol !== "https:" && url.hostname !== "localhost")) {
    throw new Error("South Africa site URL is invalid.");
  }
  return url.origin;
}

function referenceFor(provider: BlueprintSouthAfricaProvider, amount: number) {
  return `bza-${provider === "flutterwave" ? "flw" : "kora"}-${amount}-${randomBytes(12).toString("hex")}`;
}

async function responseJson(response: Response) {
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) {
    console.error("Blueprint ZA payment API failed", response.status);
    throw new Error("Payment provider request failed.");
  }
  return body as Record<string, unknown>;
}

export async function initializeBlueprintSouthAfricaPayment(
  provider: BlueprintSouthAfricaProvider,
  customer: { name: string; email: string },
  amount: number,
  siteUrl: string,
) {
  if (!blueprintSouthAfricaCheckoutReady(provider)) throw new Error("Payment provider is not configured.");
  if (amount !== BLUEPRINT_ZA_INTRO_PRICE && amount !== BLUEPRINT_ZA_REGULAR_PRICE) throw new Error("Invalid offer amount.");
  const secret = secretFor(provider);
  const reference = referenceFor(provider, amount);
  const returnUrl = new URL("/api/blueprint-za/verify", siteUrl);
  returnUrl.searchParams.set("provider", provider);

  if (provider === "flutterwave") {
    const response = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        tx_ref: reference,
        amount,
        currency: "ZAR",
        redirect_url: returnUrl.href,
        customer: { name: customer.name, email: customer.email },
        customizations: {
          title: "AI Voice Realism Blueprint",
          description: "The AI Voice Realism Blueprint and three bonuses",
        },
        meta: { product_id: `${BLUEPRINT.id}-za`, offer_amount: amount },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    const body = await responseJson(response);
    const data = body.data as Record<string, unknown> | undefined;
    const checkoutUrl = typeof data?.link === "string" ? data.link : "";
    if (!checkoutUrl || new URL(checkoutUrl).hostname !== "checkout.flutterwave.com") {
      throw new Error("Flutterwave did not return a valid checkout link.");
    }
    return { reference, checkoutUrl };
  }

  const webhookUrl = new URL("/api/blueprint-za/webhook/kora", siteUrl).href;
  const response = await fetch("https://api.korapay.com/merchant/api/v1/charges/initialize", {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount,
      currency: "ZAR",
      reference,
      redirect_url: returnUrl.href,
      notification_url: webhookUrl,
      narration: "AI Voice Realism Blueprint",
      channels: ["pay_with_bank"],
      default_channel: "pay_with_bank",
      merchant_bears_cost: true,
      customer: { name: customer.name, email: customer.email },
      metadata: { product: `${BLUEPRINT.id}-za`, offer: String(amount) },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  const body = await responseJson(response);
  const data = body.data as Record<string, unknown> | undefined;
  const checkoutUrl = typeof data?.checkout_url === "string" ? data.checkout_url : "";
  if (!body.status || !checkoutUrl || new URL(checkoutUrl).hostname !== "checkout.korapay.com") {
    throw new Error("Kora did not return a valid checkout link.");
  }
  return { reference, checkoutUrl };
}

function amountFromReference(reference: string, provider: BlueprintSouthAfricaProvider) {
  const prefix = provider === "flutterwave" ? "bza-flw-" : "bza-kora-";
  const match = new RegExp(`^${prefix}(185|295)-[a-f0-9]{24}$`).exec(reference);
  return match ? Number(match[1]) : undefined;
}

export async function verifyBlueprintSouthAfricaPayment(
  provider: BlueprintSouthAfricaProvider,
  reference: string,
  transactionId?: string,
  siteUrl?: string,
): Promise<BlueprintSouthAfricaOrder | undefined> {
  const expectedAmount = amountFromReference(reference, provider);
  const secret = secretFor(provider);
  if (!expectedAmount || !secret || !process.env.DELIVERY_ACCESS_SECRET?.trim()) return;

  let data: Record<string, unknown> | undefined;
  if (provider === "flutterwave") {
    if (!transactionId || !/^\d+$/.test(transactionId)) return;
    const response = await fetch(`https://api.flutterwave.com/v3/transactions/${transactionId}/verify`, {
      headers: { Authorization: `Bearer ${secret}` }, cache: "no-store", signal: AbortSignal.timeout(12000),
    });
    const body = await responseJson(response);
    data = body.data as Record<string, unknown> | undefined;
    if (data?.status !== "successful" || data.tx_ref !== reference) return;
  } else {
    const response = await fetch(`https://api.korapay.com/merchant/api/v1/charges/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${secret}` }, cache: "no-store", signal: AbortSignal.timeout(12000),
    });
    const body = await responseJson(response);
    data = body.data as Record<string, unknown> | undefined;
    if (!body.status || data?.status !== "success" || data.reference !== reference) return;
  }

  const amount = Number(data?.amount);
  const currency = data?.currency;
  const customer = data?.customer as Record<string, unknown> | undefined;
  const email = typeof customer?.email === "string" ? customer.email.trim().toLowerCase() : "";
  if (!Number.isFinite(amount) || amount !== expectedAmount || currency !== "ZAR" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
  const deliveryBaseUrl = siteUrl || process.env.BLUEPRINT_SITE_URL?.trim() || process.env.BLUEPRINT_ZA_SITE_URL?.trim() || "https://www.copiwrite.com";
  return {
    reference,
    provider,
    email,
    amount,
    paidAt: typeof data?.created_at === "string" ? data.created_at : undefined,
    downloadUrl: blueprintDownloadUrl(reference, deliveryBaseUrl),
  };
}

export async function deliverBlueprintSouthAfricaOrder(order: BlueprintSouthAfricaOrder) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `blueprint-za-${order.reference}`,
    },
    body: JSON.stringify({
      from: process.env.CONTACT_FROM,
      to: [order.email],
      reply_to: process.env.CONTACT_REPLY_TO,
      subject: "Your AI Voice Realism Blueprint is ready",
      html: `<div style="font:16px/1.5 Arial,sans-serif;color:#2b0a18"><h2 style="color:#7a1440">Your AI Voice Realism Blueprint is ready</h2><p>Thank you for your R${order.amount} payment. Download the ZIP to get the guide, prompts and three bonuses.</p><a href="${order.downloadUrl.replaceAll("&", "&amp;")}" style="display:inline-block;background:#cd174b;color:white;padding:14px 24px;border-radius:32px;font-weight:bold;text-decoration:none">Download the ZIP</a><p>Keep this email so you can download your files again.</p><p>Need help? <a href="mailto:copiwriteteam@gmail.com">copiwriteteam@gmail.com</a></p></div>`,
      text: `Thank you for your R${order.amount} payment. Download your guide, prompts and three bonuses here:\n\n${order.downloadUrl}\n\nNeed help? Email copiwriteteam@gmail.com.`,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("South Africa purchase email failed.");
}

export function verifyKoraWebhookSignature(data: unknown, signature: string, secret: string) {
  if (!signature || !secret) return false;
  const expected = createHmac("sha256", secret).update(JSON.stringify(data)).digest("hex");
  const suppliedBuffer = Buffer.from(signature, "hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  return suppliedBuffer.length === expectedBuffer.length && suppliedBuffer.length > 0 &&
    timingSafeEqual(suppliedBuffer, expectedBuffer);
}
