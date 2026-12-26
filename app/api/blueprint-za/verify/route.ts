import { sendMetaPurchaseEvent, blueprintMetaAccessToken, isWithinMetaPurchaseWindow } from "@/lib/meta-capi";
import {
  deliverBlueprintSouthAfricaOrder,
  blueprintSouthAfricaSiteUrl,
  verifyBlueprintSouthAfricaPayment,
  type BlueprintSouthAfricaProvider,
} from "@/lib/blueprint-south-africa";
import { BLUEPRINT } from "@/lib/blueprint-product";

function requestCookie(request: Request, name: string) {
  const cookie = request.headers.get("cookie") || "";
  const entry = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return entry?.slice(name.length + 1);
}

function paymentPage(title: string, content: string) {
  return new Response(`<!doctype html><html lang="en-ZA"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>*{box-sizing:border-box}body{margin:0;padding:24px;background:#fff6f8;color:#2b0a18;font:16px/1.55 system-ui,sans-serif}main{max-width:490px;margin:8vh auto;padding:28px;background:white;border:1px solid #efdbe3;border-radius:22px}h1{margin:0;color:#7a1440;font:bold 32px Georgia,serif}a{color:#7a1440}.download{display:block;margin-top:18px;padding:14px;border-radius:50px;background:#cd174b;color:white;text-align:center;text-decoration:none;font-weight:bold}</style><main>${content}</main></html>`, {
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow", "Content-Type": "text/html; charset=utf-8" },
  });
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const provider = params.get("provider") as BlueprintSouthAfricaProvider;
  const reference = params.get("tx_ref") || params.get("reference") || "";
  const transactionId = params.get("transaction_id") || undefined;
  if (provider !== "flutterwave" && provider !== "kora") {
    return paymentPage("Check payment | Copiwrite", "<h1>Payment check failed</h1><p>Contact <a href=\"mailto:copiwriteteam@gmail.com\">copiwriteteam@gmail.com</a> for help.</p>");
  }
  try {
    const order = await verifyBlueprintSouthAfricaPayment(provider, reference, transactionId, blueprintSouthAfricaSiteUrl(request.url));
    if (!order) {
      return paymentPage("Payment pending | Copiwrite", `<h1>Payment not confirmed yet</h1><p>If your bank says the payment went through, don't pay again. Kora may still be confirming it. We'll email your download link when it is confirmed.</p><p>Need help? <a href="mailto:copiwriteteam@gmail.com">copiwriteteam@gmail.com</a></p><a href="/ai-voice-realism-blueprint-south-africa">Back to the guide</a>`);
    }
    const trackPurchase = isWithinMetaPurchaseWindow(order.paidAt);
    const [emailSent] = await Promise.all([
      deliverBlueprintSouthAfricaOrder(order).then(() => true).catch(() => {
        console.error("Blueprint South Africa receipt failed", reference.slice(0, 12));
        return false;
      }),
      trackPurchase && sendMetaPurchaseEvent({
        pixelId: "1186546504070945",
        accessToken: blueprintMetaAccessToken(),
        eventId: `purchase_${reference}`,
        eventTime: order.paidAt ? Math.floor(Date.parse(order.paidAt) / 1000) : Math.floor(Date.now() / 1000),
        eventSourceUrl: new URL("/ai-voice-realism-blueprint-south-africa", request.url).toString(),
        orderId: reference,
        clientUserAgent: request.headers.get("user-agent") || "",
        clientIpAddress: (request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "").split(",")[0].trim(),
        email: order.email,
        value: order.amount,
        currency: "ZAR",
        contentName: "The AI Voice Realism Blueprint",
        contentIds: [`${BLUEPRINT.id}-za`],
        fbp: requestCookie(request, "_fbp"),
        fbc: requestCookie(request, "_fbc"),
        testEventCode: process.env.BLUEPRINT_META_CAPI_TEST_EVENT_CODE,
      }).catch(() => {
        if (blueprintMetaAccessToken()) console.error("Blueprint South Africa Meta CAPI delivery failed", reference.slice(0, 12));
      }),
    ]);
    const safeDownload = new URL(order.downloadUrl);
    return new Response(`<!doctype html><html lang="en-ZA"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Payment confirmed | Copiwrite</title><style>*{box-sizing:border-box}body{margin:0;padding:24px;background:#fff6f8;color:#2b0a18;font:16px/1.55 system-ui,sans-serif}main{max-width:490px;margin:8vh auto;padding:28px;background:white;border:1px solid #efdbe3;border-radius:22px}h1{margin:0;color:#7a1440;font:bold 32px Georgia,serif}a{color:#7a1440}.download{display:block;margin-top:18px;padding:14px;border-radius:50px;background:#cd174b;color:white;text-align:center;text-decoration:none;font-weight:bold}</style><main><h1>Payment confirmed</h1><p>Your AI Voice Realism Blueprint is ready. The ZIP has your guide and three bonuses.</p><a class="download" href="${safeDownload.pathname}${safeDownload.search.replaceAll("&", "&amp;")}">Download the ZIP</a><p>${emailSent ? "We also sent the download link to your email. Check your spam folder if you don't see it." : "We couldn't confirm the email was sent. You can download your files here now."}</p><p>Need help? <a href="mailto:copiwriteteam@gmail.com">copiwriteteam@gmail.com</a></p><script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");fbq("init","1186546504070945");${trackPurchase ? `fbq("track","Purchase",{value:${order.amount},currency:"ZAR",content_name:"The AI Voice Realism Blueprint",content_ids:["${BLUEPRINT.id}-za"],content_type:"product"},{eventID:${JSON.stringify(`purchase_${reference}`)}});` : ""}</script></main></html>`, {
      headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow", "Content-Type": "text/html; charset=utf-8" },
    });
  } catch {
    console.error("Blueprint South Africa payment verification failed", reference.slice(0, 12));
    return paymentPage("Payment check failed | Copiwrite", "<h1>We couldn't confirm payment</h1><p>If your payment went through, don't pay again. Contact <a href=\"mailto:copiwriteteam@gmail.com\">copiwriteteam@gmail.com</a>.</p>");
  }
}
