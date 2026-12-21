import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCipheriv, createHmac } from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";

// Use the same extensionless imports as Next.js when running these files directly.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL("../" + specifier.slice(2) + ".ts", import.meta.url).href, context);
    }
    if (specifier === "./paystack" || specifier === "./blueprint-product") {
      return nextResolve(specifier + ".ts", context);
    }
    return nextResolve(specifier, context);
  },
});
const { blueprintCheckoutReady, start, verify, downloadBlueprint } = await import("../lib/blueprint.ts");
const { GET, POST } = await import("../app/api/blueprint/route.ts");
const { POST: webhook } = await import("../app/api/blueprint/webhook/route.ts");

Object.assign(process.env, {
  BLUEPRINT_SITE_URL: "https://example.org",
  BLUEPRINT_PAYSTACK_CALLBACK_URL: "",
  BLUEPRINT_PAYSTACK_SECRET_KEY: "sk_test_blueprint",
  DELIVERY_ACCESS_SECRET: "mock",
  RESEND_API_KEY: "mock",
  BLUEPRINT_BUNDLE_KEY: "11".repeat(32),
  CONTACT_FROM: "mock@example.org",
});
const zip = Buffer.from("504b0506000000000000000000000000000000000000", "hex");
const nonce = Buffer.alloc(12);
const cipher = createCipheriv("aes-256-gcm", Buffer.from(process.env.BLUEPRINT_BUNDLE_KEY, "hex"), nonce);
const ciphertext = Buffer.concat([cipher.update(zip), cipher.final()]);
const encrypted = Buffer.concat([nonce, cipher.getAuthTag(), ciphertext]);
const root = mkdtempSync(join(tmpdir(), "blueprint-test-"));
const dir = join(root, "products", "blueprint");
mkdirSync(dir, { recursive: true });
test.beforeEach(t => {
  t.mock.method(process, "cwd", () => root);
  writeFileSync(join(dir, "blueprint.zip.enc"), encrypted);
});
test.after(() => rmSync(root, { recursive: true }));

test("Missing product blocks checkout", () => {
  rmSync(join(dir, "blueprint.zip.enc"));
  assert.equal(blueprintCheckoutReady(), false);
});

test("Incorrect bundle key blocks checkout", t => {
  const previous = process.env.BLUEPRINT_BUNDLE_KEY;
  t.after(() => { process.env.BLUEPRINT_BUNDLE_KEY = previous; });
  process.env.BLUEPRINT_BUNDLE_KEY = "22".repeat(32);
  assert.equal(blueprintCheckoutReady(), false);
});

test("Paystack checkout, verification, webhook, confirmation page and ZIP", async t => {
  const buyer = { email: "buyer@example.org", name: "Test Buyer" };
  let payment;
  const receipts = [];
  let changes;
  let emailFails = false;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url === "https://api.resend.com/emails") {
      receipts.push({ body: JSON.parse(init.body), key: init.headers["Idempotency-Key"] });
      return Response.json({ id: "test" }, { status: emailFails ? 500 : 200 });
    }
    assert.equal(init.headers.Authorization, "Bearer sk_test_blueprint");
    if (String(url).endsWith("/initialize")) {
      payment = JSON.parse(init.body);
      return Response.json({ status: true, data: {
        authorization_url: "https://checkout.paystack.com/test",
        reference: payment.reference,
      } });
    }
    assert.ok(String(url).endsWith("/verify/" + payment.reference));
    return Response.json({ status: true, data: {
      reference: payment.reference, amount: 990000, currency: "NGN",
      status: "success", customer: { email: buyer.email },
      metadata: payment.metadata, ...changes,
    } });
  });

  assert.equal(blueprintCheckoutReady(), true);
  assert.equal(await start(buyer, 990000), "https://checkout.paystack.com/test");
  const checkout = await POST(new Request("https://example.org/api/blueprint", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...buyer, amount: 1, currency: "ZAR" }),
  }));
  assert.equal(checkout.status, 200);
  assert.equal(payment.amount, "990000");
  assert.equal(payment.currency, "NGN");
  assert.equal(payment.callback_url, "https://example.org/api/blueprint");
  assert.equal(JSON.parse(payment.metadata).product_id, "ai-voice-realism-blueprint");
  const reference = payment.reference;
  const order = await verify(reference);
  assert.equal(order.email, buyer.email);

  const returnUrl = "https://example.org/api/blueprint?reference=" + reference;
  const page = await (await GET(new Request(returnUrl))).text();
  assert.match(page, /Payment confirmed/);
  assert.match(page, /Download the ZIP/);
  assert.match(page, /sent the download link/);
  for (const ref of ["cwt-other-product", reference]) {
    const payload = JSON.stringify({ event: "charge.success", data: { reference: ref } });
    const signature = createHmac("sha512", "sk_test_blueprint").update(payload).digest("hex");
    const event = provided => new Request("https://example.org/api/blueprint/webhook", {
      method: "POST", headers: { "x-paystack-signature": provided }, body: payload,
    });
    assert.equal((await webhook(event("wrong"))).status, 403);
    assert.equal((await webhook(event(signature))).status, 200);
  }
  assert.equal(receipts.length, 2);
  assert.equal(receipts[0].key, receipts[1].key);
  assert.deepEqual(receipts[0].body.to, [buyer.email]);
  assert.ok(receipts[0].body.text.includes(order.guide));
  assert.ok(receipts[0].body.text.includes("₦9,900"));

  const file = downloadBlueprint(new Request(order.guide));
  assert.equal(file.headers.get("Content-Type"), "application/zip");
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), zip);
  assert.equal(downloadBlueprint(new Request(order.guide + "a")).status, 403);

  emailFails = true;
  const fallback = await (await GET(new Request(returnUrl))).text();
  assert.match(fallback, /couldn’t confirm that the email was sent/);
  assert.match(fallback, /Download the ZIP/);

  for (changes of [{ status: "pending" }, { reference: "other" }, { amount: 500000 },
    { currency: "ZAR" }, { metadata: { product_id: "whatsapp-views-to-sales" } }]) {
    assert.equal(await verify(reference), undefined);
  }
  assert.doesNotMatch(await (await GET(new Request(returnUrl))).text(), /Download the ZIP/);
});
