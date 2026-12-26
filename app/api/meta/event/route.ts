import { sendMetaStandardEvent, blueprintMetaAccessToken } from "@/lib/meta-capi";
import { normalizeNigerianPhone } from "@/lib/blueprint";

type EventName = "ViewContent" | "InitiateCheckout";

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ received: false }, { status: 415 });
  }
  const origin = request.headers.get("origin");
  const requestOrigin = new URL(request.url).origin;
  if (origin && origin !== requestOrigin) return Response.json({ received: false }, { status: 403 });
  const body = await request.json().catch(() => null);
  const eventName = body?.eventName as EventName;
  const eventId = typeof body?.eventId === "string" ? body.eventId : "";
  const eventSourceUrl = typeof body?.eventSourceUrl === "string" ? body.eventSourceUrl : "";
  if ((eventName !== "ViewContent" && eventName !== "InitiateCheckout") || !/^bpe_[a-z0-9-]{10,70}$/i.test(eventId)) {
    return Response.json({ received: false }, { status: 400 });
  }

  let page: URL;
  try {
    page = new URL(eventSourceUrl);
  } catch {
    return Response.json({ received: false }, { status: 400 });
  }
  const isSouthAfrica = page.pathname.startsWith("/ai-voice-realism-blueprint-south-africa");
  const landingPath = isSouthAfrica ? "/ai-voice-realism-blueprint-south-africa" : "/ai-voice-realism-blueprint";
  const checkoutPath = `${landingPath}/checkout`;
  const allowedPath = eventName === "ViewContent"
    ? page.pathname === landingPath || page.pathname === `${landingPath}/preview`
    : page.pathname === checkoutPath;
  if (page.origin !== requestOrigin || !allowedPath) return Response.json({ received: false }, { status: 400 });

  const currency = isSouthAfrica ? "ZAR" : "NGN";
  const value = Number(body?.value);
  const allowedValues = isSouthAfrica ? [185, 295] : [7900, 18500];
  if (eventName === "InitiateCheckout" && (!allowedValues.includes(value) || body?.currency !== currency)) {
    return Response.json({ received: false }, { status: 400 });
  }
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : undefined;
  const phone = typeof body?.phone === "string" && !isSouthAfrica
    ? normalizeNigerianPhone(body.phone)
    : undefined;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ received: false }, { status: 400 });
  const forwardedFor = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "";
  const cookie = request.headers.get("cookie") || "";
  const readCookie = (name: string) => {
    const entry = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
    return entry?.slice(name.length + 1);
  };

  try {
    const received = await sendMetaStandardEvent({
      pixelId: "5017256391853401",
      accessToken: blueprintMetaAccessToken(),
      eventName,
      eventId,
      eventTime: Math.floor(Date.now() / 1000),
      eventSourceUrl: page.href,
      clientUserAgent: request.headers.get("user-agent") || "",
      clientIpAddress: forwardedFor.split(",")[0].trim(),
      email,
      phone,
      fbp: readCookie("_fbp"),
      fbc: readCookie("_fbc"),
      value: eventName === "InitiateCheckout" ? value : undefined,
      currency: eventName === "InitiateCheckout" ? currency : undefined,
      contentName: "The AI Voice Realism Blueprint",
      contentIds: [isSouthAfrica ? "ai-voice-realism-blueprint-za" : "ai-voice-realism-blueprint"],
      testEventCode: process.env.BLUEPRINT_META_CAPI_TEST_EVENT_CODE,
    });
    return Response.json({ received }, { status: received ? 200 : 503, headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ received: false }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
