import { createHash } from "node:crypto";

type MetaPurchaseInput = {
  pixelId: string;
  accessToken: string;
  eventId: string;
  eventTime: number;
  eventSourceUrl: string;
  orderId: string;
  clientUserAgent: string;
  email: string;
  phone?: string;
  clientIpAddress?: string;
  externalId?: string;
  value: number;
  currency: string;
  contentName: string;
  contentIds: string[];
  fbp?: string;
  fbc?: string;
  testEventCode?: string;
};

type MetaStandardEventName = "ViewContent" | "InitiateCheckout";
type MetaStandardInput = {
  pixelId: string;
  accessToken: string;
  eventName: MetaStandardEventName;
  eventId: string;
  eventTime: number;
  eventSourceUrl: string;
  clientUserAgent: string;
  clientIpAddress?: string;
  email?: string;
  phone?: string;
  fbp?: string;
  fbc?: string;
  currency?: string;
  value?: number;
  contentName: string;
  contentIds: string[];
  testEventCode?: string;
};

type MetaPageViewInput = {
  pixelId: string;
  accessToken: string;
  eventId: string;
  eventTime: number;
  eventSourceUrl: string;
  clientUserAgent: string;
  clientIpAddress?: string;
  fbp?: string;
  fbc?: string;
  testEventCode?: string;
};

const API_VERSION = "v26.0";

/** Accepts both env names used for the Blueprint pixel's Conversions API token. */
export function blueprintMetaAccessToken() {
  return (process.env.BLUEPRINT_META_CAPI_ACCESS_TOKEN || process.env.META_CONVERSION_API_TOKEN || "").trim();
}

/**
 * Meta only deduplicates repeats of an event ID for 48 hours, so a buyer reopening the
 * confirmation page later would count as a second sale. Stop sending shortly before that.
 */
export function isWithinMetaPurchaseWindow(paidAt?: string | null) {
  const paid = paidAt ? Date.parse(paidAt) : NaN;
  return !Number.isFinite(paid) || Date.now() - paid < 47 * 60 * 60 * 1000;
}

/** Returns a value only if it has the shape of a Meta fbc/fbp cookie: fb.<n>.<timestamp>.<id>. */
export function metaCookieValue(value: unknown) {
  if (typeof value !== "string") return;
  const trimmed = value.trim();
  return /^fb\.\d\.\d{10,13}\.[A-Za-z0-9_.-]{4,500}$/.test(trimmed) ? trimmed : undefined;
}

/**
 * Returns fbc unchanged, or nothing if its click ID is a placeholder such as "TEST123".
 * Real fbclid values are far longer than 20 characters; Meta flags made-up ones as modified.
 */
export function metaClickId(value: unknown) {
  const fbc = metaCookieValue(value);
  return fbc && fbc.split(".")[3].length >= 20 ? fbc : undefined;
}

export async function sendMetaPurchaseEvent(input: MetaPurchaseInput) {
  const accessToken = input.accessToken.trim();
  if (!accessToken) {
    console.error("Meta CAPI Purchase skipped: access token is not configured");
    return false;
  }
  const eventTime = Number.isFinite(input.eventTime)
    ? Math.floor(input.eventTime)
    : Math.floor(Date.now() / 1000);

  const userData: Record<string, unknown> = {
    em: [createHash("sha256").update(input.email.trim().toLowerCase()).digest("hex")],
    client_user_agent: input.clientUserAgent,
  };
  if (input.phone) {
    const normalizedPhone = input.phone.replace(/\D/g, "");
    if (normalizedPhone) userData.ph = [createHash("sha256").update(normalizedPhone).digest("hex")];
  }
  if (input.externalId?.trim()) {
    userData.external_id = [createHash("sha256").update(input.externalId.trim().toLowerCase()).digest("hex")];
  }
  if (input.clientIpAddress) userData.client_ip_address = input.clientIpAddress;
  if (input.fbp) userData.fbp = input.fbp;
  const fbc = metaClickId(input.fbc);
  if (fbc) userData.fbc = fbc;

  const payload: Record<string, unknown> = {
    data: [{
      event_name: "Purchase",
      event_time: eventTime,
      event_id: input.eventId,
      action_source: "website",
      event_source_url: input.eventSourceUrl,
      user_data: userData,
      custom_data: {
        currency: input.currency,
        value: input.value,
        content_name: input.contentName,
        content_ids: input.contentIds,
        content_type: "product",
        order_id: input.orderId,
      },
    }],
  };
  if (input.testEventCode?.trim()) payload.test_event_code = input.testEventCode.trim();

  const response = await fetch(
    `https://graph.facebook.com/${API_VERSION}/${encodeURIComponent(input.pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    },
  );

  const result = await response.json().catch(() => null);
  if (!response.ok) {
    console.error("Meta CAPI Purchase failed", response.status, result?.error?.code || "unknown");
    throw new Error("Meta CAPI Purchase failed");
  }
  if (result?.events_received !== 1) {
    console.error("Meta CAPI Purchase response did not accept one event", result?.events_received ?? "missing");
    throw new Error("Meta CAPI Purchase was not accepted.");
  }
  console.info("Meta CAPI Purchase accepted", input.eventId.slice(0, 48));

  return true;
}

export async function sendMetaStandardEvent(input: MetaStandardInput) {
  const accessToken = input.accessToken.trim();
  if (!accessToken) {
    console.error(`Meta CAPI ${input.eventName} skipped: access token is not configured`);
    return false;
  }
  const userData: Record<string, unknown> = { client_user_agent: input.clientUserAgent };
  if (input.clientIpAddress) userData.client_ip_address = input.clientIpAddress;
  if (input.fbp) userData.fbp = input.fbp;
  const fbc = metaClickId(input.fbc);
  if (fbc) userData.fbc = fbc;
  if (input.email?.trim()) {
    userData.em = [createHash("sha256").update(input.email.trim().toLowerCase()).digest("hex")];
  }
  if (input.phone) {
    const normalizedPhone = input.phone.replace(/\D/g, "");
    if (normalizedPhone) userData.ph = [createHash("sha256").update(normalizedPhone).digest("hex")];
  }

  const customData: Record<string, unknown> = {
    content_name: input.contentName,
    content_ids: input.contentIds,
    content_type: "product",
  };
  if (typeof input.value === "number" && Number.isFinite(input.value)) customData.value = input.value;
  if (input.currency) customData.currency = input.currency;
  const payload: Record<string, unknown> = {
    data: [{
      event_name: input.eventName,
      event_time: Number.isFinite(input.eventTime) ? Math.floor(input.eventTime) : Math.floor(Date.now() / 1000),
      event_id: input.eventId,
      action_source: "website",
      event_source_url: input.eventSourceUrl,
      user_data: userData,
      custom_data: customData,
    }],
  };
  if (input.testEventCode?.trim()) payload.test_event_code = input.testEventCode.trim();
  const response = await fetch(
    `https://graph.facebook.com/${API_VERSION}/${encodeURIComponent(input.pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    },
  );
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    console.error(`Meta CAPI ${input.eventName} failed`, response.status, result?.error?.code || "unknown");
    throw new Error(`Meta CAPI ${input.eventName} failed`);
  }
  if (result?.events_received !== 1) {
    console.error(`Meta CAPI ${input.eventName} response did not accept one event`, result?.events_received ?? "missing");
    throw new Error(`Meta CAPI ${input.eventName} was not accepted.`);
  }
  console.info(`Meta CAPI ${input.eventName} accepted`, input.eventId.slice(0, 48));
  return true;
}

export async function sendMetaPageViewEvent(input: MetaPageViewInput) {
  const accessToken = input.accessToken.trim();
  if (!accessToken) {
    console.error("Meta CAPI PageView skipped: access token is not configured");
    return false;
  }
  const userData: Record<string, unknown> = {
    client_user_agent: input.clientUserAgent,
  };
  if (input.clientIpAddress) userData.client_ip_address = input.clientIpAddress;
  if (input.fbp) userData.fbp = input.fbp;
  const fbc = metaClickId(input.fbc);
  if (fbc) userData.fbc = fbc;

  const payload: Record<string, unknown> = {
    data: [{
      event_name: "PageView",
      event_time: Number.isFinite(input.eventTime) ? Math.floor(input.eventTime) : Math.floor(Date.now() / 1000),
      event_id: input.eventId,
      action_source: "website",
      event_source_url: input.eventSourceUrl,
      user_data: userData,
    }],
  };
  if (input.testEventCode?.trim()) payload.test_event_code = input.testEventCode.trim();

  const response = await fetch(
    `https://graph.facebook.com/${API_VERSION}/${encodeURIComponent(input.pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    },
  );
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    console.error("Meta CAPI PageView failed", response.status, result?.error?.code || "unknown");
    throw new Error("Meta CAPI PageView failed");
  }
  if (result?.events_received !== 1) {
    console.error("Meta CAPI PageView response did not accept one event", result?.events_received ?? "missing");
    throw new Error("Meta CAPI PageView was not accepted.");
  }
  console.info("Meta CAPI PageView accepted", input.eventId.slice(0, 48));
  return true;
}
