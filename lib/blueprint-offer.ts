import { createHmac, timingSafeEqual } from "node:crypto";

export const BLUEPRINT_OFFER_COOKIE = "blueprint_offer";
export const BLUEPRINT_OFFER_DURATION_MS = 3 * 60 * 60 * 1000;
export const BLUEPRINT_OFFER_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
export const BLUEPRINT_INTRO_PRICE_KOBO = 490_000;
export const BLUEPRINT_REGULAR_PRICE_KOBO = 1_850_000;
// Keep old amounts valid when a buyer returns to complete an already-started checkout.
export const BLUEPRINT_LEGACY_PRICE_KOBO = [700_000, 1_500_000, 590_000, 1_650_000, 990_000, 2_250_000, 790_000] as const;

export type BlueprintOfferSession = {
  startedAt: number;
  expiresAt: number;
};

function sign(value: string) {
  const secret = process.env.DELIVERY_ACCESS_SECRET?.trim();
  if (!secret) throw new Error("Offer signing is unavailable.");
  return createHmac("sha256", secret).update("blueprint-offer:" + value).digest("hex");
}

export function createBlueprintOfferSession(now = Date.now()): BlueprintOfferSession {
  return { startedAt: now, expiresAt: now + BLUEPRINT_OFFER_DURATION_MS };
}

export function encodeBlueprintOfferSession(session: BlueprintOfferSession) {
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readBlueprintOfferSession(cookieHeader: string | null): BlueprintOfferSession | undefined {
  const cookie = cookieHeader?.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${BLUEPRINT_OFFER_COOKIE}=`));
  if (!cookie) return;
  const token = cookie.slice(BLUEPRINT_OFFER_COOKIE.length + 1);
  const [payload, suppliedSignature] = token.split(".");
  if (!payload || !suppliedSignature || !/^[a-f0-9]{64}$/i.test(suppliedSignature)) return;
  let expectedSignature: string;
  try {
    expectedSignature = sign(payload);
  } catch {
    return;
  }
  const supplied = Buffer.from(suppliedSignature, "hex");
  const expected = Buffer.from(expectedSignature, "hex");
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return;
  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Partial<BlueprintOfferSession>;
    if (!Number.isSafeInteger(session.startedAt) || !Number.isSafeInteger(session.expiresAt)) return;
    if (session.expiresAt !== session.startedAt! + BLUEPRINT_OFFER_DURATION_MS) return;
    if (session.startedAt! > Date.now() + 60_000 || Date.now() - session.startedAt! > BLUEPRINT_OFFER_COOKIE_MAX_AGE * 1000) return;
    return { startedAt: session.startedAt!, expiresAt: session.expiresAt! };
  } catch {
    return;
  }
}

export function blueprintOfferPrice(session: BlueprintOfferSession, now = Date.now()) {
  return now < session.expiresAt ? BLUEPRINT_INTRO_PRICE_KOBO : BLUEPRINT_REGULAR_PRICE_KOBO;
}

export function setBlueprintOfferCookie(headers: Headers, session: BlueprintOfferSession, requestUrl: string) {
  const secure = new URL(requestUrl).protocol === "https:" ? "; Secure" : "";
  headers.append("Set-Cookie", `${BLUEPRINT_OFFER_COOKIE}=${encodeBlueprintOfferSession(session)}; Path=/; Max-Age=${BLUEPRINT_OFFER_COOKIE_MAX_AGE}; HttpOnly; SameSite=Lax${secure}`);
}
