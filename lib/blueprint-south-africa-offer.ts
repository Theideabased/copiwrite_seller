import { createHmac, timingSafeEqual } from "node:crypto";

export const BLUEPRINT_ZA_OFFER_COOKIE = "blueprint_za_offer";
export const BLUEPRINT_ZA_OFFER_DURATION_MS = 3 * 60 * 60 * 1000;
export const BLUEPRINT_ZA_OFFER_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
export const BLUEPRINT_ZA_INTRO_PRICE = 185;
export const BLUEPRINT_ZA_REGULAR_PRICE = 295;

export type BlueprintSouthAfricaOfferSession = { startedAt: number; expiresAt: number };

function sign(payload: string) {
  const secret = process.env.DELIVERY_ACCESS_SECRET?.trim();
  if (!secret) throw new Error("Offer signing is unavailable.");
  return createHmac("sha256", secret).update("blueprint-za-offer:" + payload).digest("hex");
}

export function createBlueprintSouthAfricaOfferSession(now = Date.now()): BlueprintSouthAfricaOfferSession {
  return { startedAt: now, expiresAt: now + BLUEPRINT_ZA_OFFER_DURATION_MS };
}

export function encodeBlueprintSouthAfricaOfferSession(session: BlueprintSouthAfricaOfferSession) {
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readBlueprintSouthAfricaOfferSession(cookieHeader: string | null) {
  const cookie = cookieHeader?.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${BLUEPRINT_ZA_OFFER_COOKIE}=`));
  if (!cookie) return;
  const [payload, suppliedSignature] = cookie.slice(BLUEPRINT_ZA_OFFER_COOKIE.length + 1).split(".");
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
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Partial<BlueprintSouthAfricaOfferSession>;
    if (!Number.isSafeInteger(session.startedAt) || !Number.isSafeInteger(session.expiresAt)) return;
    if (session.expiresAt !== session.startedAt! + BLUEPRINT_ZA_OFFER_DURATION_MS) return;
    if (session.startedAt! > Date.now() + 60_000 || Date.now() - session.startedAt! > BLUEPRINT_ZA_OFFER_COOKIE_MAX_AGE * 1000) return;
    return { startedAt: session.startedAt!, expiresAt: session.expiresAt! };
  } catch {
    return;
  }
}

export function blueprintSouthAfricaOfferPrice(session: BlueprintSouthAfricaOfferSession, now = Date.now()) {
  return now < session.expiresAt ? BLUEPRINT_ZA_INTRO_PRICE : BLUEPRINT_ZA_REGULAR_PRICE;
}

export function setBlueprintSouthAfricaOfferCookie(headers: Headers, session: BlueprintSouthAfricaOfferSession, requestUrl: string) {
  const secure = new URL(requestUrl).protocol === "https:" ? "; Secure" : "";
  headers.append("Set-Cookie", `${BLUEPRINT_ZA_OFFER_COOKIE}=${encodeBlueprintSouthAfricaOfferSession(session)}; Path=/; Max-Age=${BLUEPRINT_ZA_OFFER_COOKIE_MAX_AGE}; HttpOnly; SameSite=Lax${secure}`);
}
