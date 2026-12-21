import {
  createBlueprintOfferSession,
  readBlueprintOfferSession,
  setBlueprintOfferCookie,
  blueprintOfferPrice,
  BLUEPRINT_OFFER_DURATION_MS,
} from "@/lib/blueprint-offer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!process.env.DELIVERY_ACCESS_SECRET?.trim()) {
    return Response.json({ message: "Offer timer is unavailable." }, { status: 503 });
  }
  const currentSession = readBlueprintOfferSession(request.headers.get("cookie"));
  const session = currentSession || createBlueprintOfferSession();
  const response = Response.json({
    expiresAt: session.expiresAt,
    remainingMs: Math.max(0, session.expiresAt - Date.now()),
    priceKobo: blueprintOfferPrice(session),
    durationMs: BLUEPRINT_OFFER_DURATION_MS,
  }, { headers: { "Cache-Control": "private, no-store" } });
  if (!currentSession) setBlueprintOfferCookie(response.headers, session, request.url);
  return response;
}
