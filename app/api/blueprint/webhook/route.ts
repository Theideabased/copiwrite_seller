import { createHmac } from "node:crypto";
import { blueprintPaystackKey, deliver, isBlueprintReference, matches, verify } from "@/lib/blueprint";
import { sendMetaPurchaseEvent } from "@/lib/meta-capi";
import { BLUEPRINT } from "@/lib/blueprint-product";

export async function POST(request: Request) {
  const secret = blueprintPaystackKey();
  if (!secret) return new Response(null, { status: 503 });

  const raw = await request.text();
  const expected = createHmac("sha512", secret).update(raw).digest("hex");
  if (!matches(request.headers.get("x-paystack-signature") || "", expected)) {
    return new Response(null, { status: 403 });
  }

  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  const ref = event?.data?.reference;
  if (event?.event !== "charge.success" || typeof ref !== "string" || !isBlueprintReference(ref)) {
    return new Response("OK");
  }

  try {
    const order = await verify(ref);
    if (order) {
      await Promise.all([
        deliver(order),
        process.env.BLUEPRINT_META_CAPI_ACCESS_TOKEN?.trim() && order.clientUserAgent
          ? sendMetaPurchaseEvent({
            pixelId: "5017256391853401",
            accessToken: process.env.BLUEPRINT_META_CAPI_ACCESS_TOKEN,
            eventId: `purchase_${ref}`,
            eventTime: order.paidAt ? Math.floor(Date.parse(order.paidAt) / 1000) : Math.floor(Date.now() / 1000),
            eventSourceUrl: order.eventSourceUrl,
            orderId: order.ref,
            clientUserAgent: order.clientUserAgent || "",
            clientIpAddress: order.clientIpAddress,
            email: order.email,
            phone: order.phone,
            value: order.amountKobo / 100,
            currency: BLUEPRINT.currency,
            contentName: "The AI Voice Realism Blueprint",
            contentIds: [BLUEPRINT.id],
            fbp: order.fbp,
            fbc: order.fbc,
            testEventCode: process.env.BLUEPRINT_META_CAPI_TEST_EVENT_CODE,
          }).then((sent) => {
            if (!sent) throw new Error("Meta CAPI Purchase was not sent.");
          })
          : Promise.resolve(),
      ]);
      return new Response("OK");
    }
  } catch {
    console.error("Blueprint webhook verification or delivery failed", ref.slice(0, 12));
  }
  return new Response("Retry later", { status: 503 });
}
