import {
  deliverBlueprintSouthAfricaOrder,
  blueprintSouthAfricaSiteUrl,
  verifyBlueprintSouthAfricaPayment,
  verifyKoraWebhookSignature,
} from "@/lib/blueprint-south-africa";

export async function POST(request: Request) {
  const secret = (process.env.BLUEPRINT_KORA_SECRET_KEY || process.env.BLUEPRINT_ZA_KORA_SECRET_KEY)?.trim() || "";
  const signature = request.headers.get("x-korapay-signature") || "";
  const payload = await request.json().catch(() => null);
  if (!secret || !payload?.data || !verifyKoraWebhookSignature(payload.data, signature, secret)) {
    return Response.json({ received: false }, { status: 401 });
  }
  if (payload.event !== "charge.success" || typeof payload.data.reference !== "string") {
    return Response.json({ received: true });
  }
  try {
    const order = await verifyBlueprintSouthAfricaPayment(
      "kora",
      payload.data.reference,
      undefined,
      blueprintSouthAfricaSiteUrl(request.url),
    );
    if (order) await deliverBlueprintSouthAfricaOrder(order);
    return Response.json({ received: true });
  } catch {
    console.error("Blueprint South Africa Kora webhook handling failed");
    return Response.json({ received: false }, { status: 500 });
  }
}
