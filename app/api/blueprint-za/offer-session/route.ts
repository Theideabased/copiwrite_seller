import {
  BLUEPRINT_ZA_OFFER_DURATION_MS,
  blueprintSouthAfricaOfferPrice,
  createBlueprintSouthAfricaOfferSession,
  readBlueprintSouthAfricaOfferSession,
  setBlueprintSouthAfricaOfferCookie,
} from "@/lib/blueprint-south-africa-offer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!process.env.DELIVERY_ACCESS_SECRET?.trim()) {
    return Response.json({ message: "Offer timer is unavailable." }, { status: 503 });
  }
  const currentSession = readBlueprintSouthAfricaOfferSession(request.headers.get("cookie"));
  const session = currentSession || createBlueprintSouthAfricaOfferSession();
  const response = Response.json({
    expiresAt: session.expiresAt,
    remainingMs: Math.max(0, session.expiresAt - Date.now()),
    amount: blueprintSouthAfricaOfferPrice(session),
    durationMs: BLUEPRINT_ZA_OFFER_DURATION_MS,
  }, { headers: { "Cache-Control": "private, no-store" } });
  if (!currentSession) setBlueprintSouthAfricaOfferCookie(response.headers, session, request.url);
  return response;
}
