import { blueprintCheckoutReady, deliver, start, verify } from "@/lib/blueprint";

export async function POST(request: Request) {
  const error = (message: string, status = 400) => Response.json({ message }, { status });
  if (!request.headers.get("content-type")?.startsWith("application/json")) return error("Invalid request.");
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 100 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return error("Check your name and email.");
  if (!blueprintCheckoutReady()) return error("Checkout is temporarily unavailable.", 503);
  try {
    return Response.json({ url: await start({ name, email }) });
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
      const emailSent = await deliver(order).then(() => true).catch(() => {
        console.error("Blueprint receipt failed", ref.slice(0, 12));
        return false;
      });
      const guide = new URL(order.guide);
      const download = guide.pathname + guide.search.replaceAll("&", "&amp;");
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
        </main></body></html>`, { headers });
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
