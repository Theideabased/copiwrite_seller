import { blueprintCheckoutReady, deliver, normalizeCheckoutPhone, start, verify } from "@/lib/blueprint";
import { randomUUID } from "node:crypto";
import { BLUEPRINT } from "@/lib/blueprint-product";
import {
  blueprintOfferPrice,
  createBlueprintOfferSession,
  readBlueprintOfferSession,
  setBlueprintOfferCookie,
} from "@/lib/blueprint-offer";
import { sendMetaPageViewEvent, sendMetaPurchaseEvent, blueprintMetaAccessToken, isWithinMetaPurchaseWindow, metaClickId, metaCookieValue } from "@/lib/meta-capi";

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
  const error = (message: string, status = 400) => Response.json({ message }, { status });
  if (!request.headers.get("content-type")?.startsWith("application/json")) return error("Invalid request.");
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const rawPhone = typeof body?.phone === "string" ? body.phone.trim() : "";
  const phone = normalizeCheckoutPhone(rawPhone);
  if (!name || name.length > 100 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return error("Check your name and email.");
  if (rawPhone && !phone) return error("Check your WhatsApp number, or leave it blank. Start foreign numbers with +.");
  if (!blueprintCheckoutReady()) return error("Checkout is temporarily unavailable.", 503);
  try {
    const session = readBlueprintOfferSession(request.headers.get("cookie")) || createBlueprintOfferSession();
    const amountKobo = blueprintOfferPrice(session);
    const forwardedFor = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "";
    const response = Response.json({
      url: await start({ name, email, phone }, amountKobo, {
        fbp: metaCookieValue(requestCookie(request, "_fbp")) || metaCookieValue(body?.fbp),
        fbc: metaClickId(requestCookie(request, "_fbc")) || metaClickId(body?.fbc),
        clientIpAddress: forwardedFor.split(",")[0].trim(),
        clientUserAgent: request.headers.get("user-agent") || "",
      }),
      priceKobo: amountKobo,
    });
    if (!readBlueprintOfferSession(request.headers.get("cookie"))) {
      setBlueprintOfferCookie(response.headers, session, request.url);
    }
    return response;
  } catch {
    console.error("Blueprint Paystack checkout failed");
    return error("We couldn't open payment. Please try again.", 502);
  }
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const ref = params.get("reference") || "";
  const headers = {
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow",
    "Content-Type": "text/html; charset=utf-8",
  };
  try {
    const order = await verify(ref);
    if (order) {
      const forwardedFor = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "";
      const trackPurchase = isWithinMetaPurchaseWindow(order.paidAt);
      const pageViewEventId = `bpv_${randomUUID()}`;
      const [emailSent] = await Promise.all([
        deliver(order).then(() => true).catch(() => {
          console.error("Blueprint receipt failed", ref.slice(0, 12));
          return false;
        }),
        trackPurchase && sendMetaPurchaseEvent({
          pixelId: "1186546504070945",
          accessToken: blueprintMetaAccessToken(),
          eventId: `purchase_${ref}`,
          eventTime: order.paidAt ? Math.floor(Date.parse(order.paidAt) / 1000) : Math.floor(Date.now() / 1000),
          eventSourceUrl: order.eventSourceUrl,
          orderId: order.ref,
          clientUserAgent: order.clientUserAgent || request.headers.get("user-agent") || "",
          email: order.email,
          phone: order.phone,
          clientIpAddress: order.clientIpAddress || forwardedFor.split(",")[0].trim(),
          value: order.amountKobo / 100,
          currency: BLUEPRINT.currency,
          contentName: "The AI Voice Realism Blueprint",
          contentIds: [BLUEPRINT.id],
          fbp: order.fbp || requestCookie(request, "_fbp"),
          fbc: metaClickId(order.fbc) || requestCookie(request, "_fbc"),
          testEventCode: process.env.BLUEPRINT_META_CAPI_TEST_EVENT_CODE,
        }).then(() => true).catch(() => {
          if (blueprintMetaAccessToken()) {
            console.error("Blueprint Meta CAPI delivery failed", ref.slice(0, 12));
          }
          return false;
        }),
        sendMetaPageViewEvent({
          pixelId: "1186546504070945",
          accessToken: blueprintMetaAccessToken(),
          eventId: pageViewEventId,
          eventTime: Math.floor(Date.now() / 1000),
          eventSourceUrl: order.eventSourceUrl,
          clientUserAgent: request.headers.get("user-agent") || "",
          clientIpAddress: forwardedFor.split(",")[0].trim(),
          fbp: requestCookie(request, "_fbp"),
          fbc: requestCookie(request, "_fbc"),
          testEventCode: process.env.BLUEPRINT_META_CAPI_TEST_EVENT_CODE,
        }).catch(() => false),
      ]);
      const guide = new URL(order.guide);
      const download = guide.pathname + guide.search.replaceAll("&", "&amp;");
      const eventId = `purchase_${ref}`;
      return new Response(`<!doctype html>
        <html lang="en-NG">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width,initial-scale=1">
          <title>Payment confirmed | Copiwrite</title>
          <style>
            * { box-sizing: border-box; }
            body { margin: 0; padding: clamp(16px, 6vw, 64px); background: #fff6f8; color: #2b0a18; font: 16px/1.55 system-ui, sans-serif; }
            main { max-width: 490px; margin: auto; padding: clamp(20px, 6vw, 34px); background: white; border: 1px solid #efdbe3; border-radius: 22px; }
            h1 { margin: 0; color: #7a1440; font: bold clamp(28px, 7vw, 38px) Georgia, serif; }
            a { color: #7a1440; }
            .download { display: block; padding: 14px 18px; border-radius: 50px; background: #cd174b; color: white; text-align: center; text-decoration: none; font-weight: bold; }
            .help { margin-bottom: 0; font-size: 14px; }
          </style>
        </head>
        <body><main>
          <h1>Payment confirmed</h1>
          <p>Your AI Voice Realism Blueprint is ready. The ZIP contains the guide, prompts and three bonuses.</p>
          <a class="download" href="${download}">Download the ZIP</a>
          <p>${emailSent
            ? "We’ve also sent the download link to the email address you entered at checkout. Check your spam folder if you don’t see it."
            : "We couldn’t confirm that the email was sent. You can download your files here now."}</p>
          <p class="help">Need help? <a href="mailto:copiwriteteam@gmail.com">copiwriteteam@gmail.com</a></p>
        </main>
        <script>
          !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");
          fbq("init","1186546504070945");
          fbq("trackSingle","1186546504070945","PageView",{},{eventID:${JSON.stringify(pageViewEventId)}});
          ${trackPurchase ? `fbq("trackSingle","1186546504070945","Purchase",{value:${order.amountKobo / 100},currency:"NGN",content_name:"The AI Voice Realism Blueprint",content_ids:["ai-voice-realism-blueprint"],content_type:"product"},{eventID:${JSON.stringify(eventId)}});` : ""}
        </script>
        </body></html>`, { headers });
    }
  } catch {
    console.error("Blueprint verification unavailable");
  }
  return new Response(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Check payment | Copiwrite</title><body style="max-width:30rem;margin:10vh auto;padding:20px;font:18px/1.5 system-ui;color:#551632">
    <h1>Payment unconfirmed</h1><p>If you paid, please don't pay again. Check your email or refresh this page in a minute.</p>
    <p>Need help? <a href="mailto:copiwriteteam@gmail.com">copiwriteteam@gmail.com</a></p>
    <a href="/ai-voice-realism-blueprint/checkout">Back to checkout</a></body></html>`,
    { headers });
}
