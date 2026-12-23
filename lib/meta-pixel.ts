"use client";

type MetaPixelEventName = "InitiateCheckout" | "Purchase";

type MetaPixelEventData = {
  value: number;
  currency: "NGN" | "ZAR";
  content_name: string;
  content_ids: string[];
  content_type: "product";
  num_items: number;
};

type MetaPixel = {
  (
    command: "track",
    eventName: MetaPixelEventName,
    data: MetaPixelEventData,
    options?: { eventID: string },
  ): void;
  (
    command: "trackSingle",
    pixelId: string,
    eventName: MetaPixelEventName,
    data: MetaPixelEventData,
    options?: { eventID: string },
  ): void;
};

declare global {
  interface Window {
    fbq?: MetaPixel;
  }
}

export const whatsappPixelEventData: MetaPixelEventData = {
  value: 5_000,
  currency: "NGN",
  content_name: "WhatsApp Views-to-Sales",
  content_ids: ["whatsapp-views-to-sales"],
  content_type: "product",
  num_items: 1,
};

export function trackMetaPixelEvent(
  eventName: MetaPixelEventName,
  eventId: string,
) {
  if (typeof window === "undefined" || typeof window.fbq !== "function") return false;
  window.fbq("track", eventName, whatsappPixelEventData, { eventID: eventId });
  return true;
}

export function trackBlueprintMetaPixelEvent(
  eventName: MetaPixelEventName,
  data: MetaPixelEventData,
  eventId: string,
  customer?: { email?: string; phone?: string },
) {
  if (typeof window === "undefined") return false;
  const pixel = window.fbq;
  const pixelReady = typeof pixel === "function";
  if (pixelReady) pixel("trackSingle", "5017256391853401", eventName, data, { eventID: eventId });
  if (eventName === "InitiateCheckout") {
    void fetch("/api/meta/event", {
      method: "POST",
      credentials: "same-origin",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventName,
        eventId,
        eventSourceUrl: window.location.origin + window.location.pathname,
        value: data.value,
        currency: data.currency,
        email: customer?.email,
        phone: customer?.phone,
      }),
    }).catch(() => undefined);
  }
  return pixelReady;
}
