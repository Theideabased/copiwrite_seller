import { sendMetaPageViewEvent, blueprintMetaAccessToken } from "@/lib/meta-capi";

function requestCookie(request: Request, name: string) {
  const cookie = request.headers.get("cookie") || "";
  const entry = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  if (!entry) return;
  try {
    return decodeURIComponent(entry.slice(name.length + 1));
  } catch {
    return entry.slice(name.length + 1);
  }
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ received: false }, { status: 415 });
  }
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ received: false }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const eventId = typeof body?.eventId === "string" ? body.eventId : "";
  const sourceUrl = typeof body?.eventSourceUrl === "string" ? body.eventSourceUrl : "";
  if (!/^bpv_[a-z0-9-]{10,70}$/i.test(eventId)) {
    return Response.json({ received: false }, { status: 400 });
  }

  let page: URL;
  try {
    page = new URL(sourceUrl);
  } catch {
    return Response.json({ received: false }, { status: 400 });
  }
  const siteOrigin = new URL(request.url).origin;
  const allowedPage = /^\/ai-voice-realism-blueprint(?:-south-africa)?(?:\/checkout|\/preview)?\/?$/;
  if (page.origin !== siteOrigin || !allowedPage.test(page.pathname)) {
    return Response.json({ received: false }, { status: 400 });
  }

  try {
    const sent = await sendMetaPageViewEvent({
      pixelId: "5017256391853401",
      accessToken: blueprintMetaAccessToken(),
      eventId,
      eventTime: Math.floor(Date.now() / 1000),
      eventSourceUrl: page.href,
      clientUserAgent: request.headers.get("user-agent") || "",
      clientIpAddress: (request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "").split(",")[0].trim(),
      fbp: requestCookie(request, "_fbp"),
      fbc: requestCookie(request, "_fbc"),
      testEventCode: process.env.BLUEPRINT_META_CAPI_TEST_EVENT_CODE,
    });
    return Response.json({ received: sent }, {
      status: sent ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json({ received: false }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
