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
  value: number;
  currency: string;
  contentName: string;
  contentIds: string[];
  fbp?: string;
  fbc?: string;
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

const API_VERSION = "v25.0";

export async function sendMetaPurchaseEvent(input: MetaPurchaseInput) {
  const accessToken = input.accessToken.trim();
  if (!accessToken) return false;
  const eventTime = Number.isFinite(input.eventTime)
    ? Math.floor(input.eventTime)
    : Math.floor(Date.now() / 1000);

  const userData: Record<string, unknown> = {
    em: [createHash("sha256").update(input.email.trim().toLowerCase()).digest("hex")],
    client_user_agent: input.clientUserAgent,
  };
  if (input.fbp) userData.fbp = input.fbp;
  if (input.fbc) userData.fbc = input.fbc;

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

  if (!response.ok) {
    const result = await response.json().catch(() => null);
    console.error("Meta CAPI Purchase failed", response.status, result?.error?.code || "unknown");
    throw new Error("Meta CAPI Purchase failed");
  }

  return true;
}

export async function sendMetaPageViewEvent(input: MetaPageViewInput) {
  const accessToken = input.accessToken.trim();
  if (!accessToken) return false;
  const userData: Record<string, unknown> = {
    client_user_agent: input.clientUserAgent,
  };
  if (input.clientIpAddress) userData.client_ip_address = input.clientIpAddress;
  if (input.fbp) userData.fbp = input.fbp;
  if (input.fbc) userData.fbc = input.fbc;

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
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    console.error("Meta CAPI PageView failed", response.status, result?.error?.code || "unknown");
    throw new Error("Meta CAPI PageView failed");
  }
  return true;
}
