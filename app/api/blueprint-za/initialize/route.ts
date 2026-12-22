import {
  blueprintSouthAfricaCheckoutReady,
  blueprintSouthAfricaSiteUrl,
  initializeBlueprintSouthAfricaPayment,
  type BlueprintSouthAfricaProvider,
} from "@/lib/blueprint-south-africa";
import {
  blueprintSouthAfricaOfferPrice,
  createBlueprintSouthAfricaOfferSession,
  readBlueprintSouthAfricaOfferSession,
  setBlueprintSouthAfricaOfferCookie,
} from "@/lib/blueprint-south-africa-offer";

const validProviders: BlueprintSouthAfricaProvider[] = ["flutterwave", "kora"];

export async function POST(request: Request) {
  const error = (message: string, status = 400) => Response.json({ message }, { status });
  if (!request.headers.get("content-type")?.startsWith("application/json")) return error("Invalid request.");
  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const provider = body?.provider as BlueprintSouthAfricaProvider;
  if (!name || name.length > 100 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return error("Check your name and email.");
  }
  if (!validProviders.includes(provider)) return error("Choose a payment method.");
  if (!blueprintSouthAfricaCheckoutReady(provider)) return error("That payment method is not configured yet.", 503);
  try {
    const current = readBlueprintSouthAfricaOfferSession(request.headers.get("cookie"));
    const session = current || createBlueprintSouthAfricaOfferSession();
    const amount = blueprintSouthAfricaOfferPrice(session);
    const siteUrl = blueprintSouthAfricaSiteUrl(request.url);
    const payment = await initializeBlueprintSouthAfricaPayment(provider, { name, email }, amount, siteUrl);
    const response = Response.json({ url: payment.checkoutUrl, amount });
    if (!current) setBlueprintSouthAfricaOfferCookie(response.headers, session, request.url);
    return response;
  } catch {
    console.error("Blueprint South Africa checkout initialization failed", provider);
    return error("We couldn't open payment. Please try again.", 502);
  }
}
