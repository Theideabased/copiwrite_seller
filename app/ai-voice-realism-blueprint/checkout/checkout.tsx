"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import Image from "next/image";
import { BLUEPRINT } from "@/lib/blueprint-product";
import { trackBlueprintMetaPixelEvent } from "@/lib/meta-pixel";
import styles from "./checkout.module.css";

export default function Checkout({ ready, children }: { ready: boolean; children: ReactNode }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [priceKobo, setPriceKobo] = useState<number>(BLUEPRINT.amountKobo);

  useEffect(() => {
    let active = true;
    let expiresAt = 0;
    const timer = setInterval(() => {
      if (expiresAt && Date.now() >= expiresAt) setPriceKobo(1_850_000);
    }, 1000);
    const refreshOffer = async () => {
      try {
        const response = await fetch("/api/blueprint/offer-session", { cache: "no-store" });
        if (!response.ok) return;
        const offer = await response.json();
        if (!active) return;
        expiresAt = offer.expiresAt;
        setPriceKobo(offer.priceKobo);
      } catch {
        // The server still validates the signed offer session at payment start.
      }
    };
    void refreshOffer();
    return () => {
      active = false;
      if (timer) clearInterval(timer);
    };
  }, []);

  const priceLabel = `₦${(priceKobo / 100).toLocaleString("en-NG")}`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !ready) return;
    const body: Record<string, unknown> = Object.fromEntries(new FormData(event.currentTarget));
    const cookie = (name: string) => document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`))?.[1];
    let savedFbc: string | undefined;
    try { savedFbc = window.localStorage.getItem("copiwrite_fbc") || undefined; } catch { /* storage blocked */ }
    body.fbc = cookie("_fbc") || savedFbc;
    body.fbp = cookie("_fbp");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/blueprint", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const data = await response.json();
      if (response.ok && data.url) {
        const actualPriceKobo = Number(data.priceKobo) || priceKobo;
        if (actualPriceKobo !== priceKobo) {
          setPriceKobo(actualPriceKobo);
          setError(`The three-hour offer has ended. The price is now ₦${(actualPriceKobo / 100).toLocaleString("en-NG")}. Review the new price and click Pay again.`);
          setBusy(false);
          return;
        }
        setPriceKobo(actualPriceKobo);
        const initiateCheckoutId = `bpe_${crypto.randomUUID()}`;
        trackBlueprintMetaPixelEvent("InitiateCheckout", {
          content_name: "The AI Voice Realism Blueprint",
          content_ids: [BLUEPRINT.id],
          content_type: "product",
          value: actualPriceKobo / 100,
          currency: BLUEPRINT.currency,
          num_items: 1,
        }, initiateCheckoutId, {
          email: typeof body.email === "string" ? body.email : undefined,
          phone: typeof body.phone === "string" ? body.phone : undefined,
        });
        return window.location.assign(data.url);
      }
      setError(data.message || "Please try again.");
    } catch {
      setError("Check your connection and try again.");
    }
    setBusy(false);
  }

  return <main className={styles.page}>
    <form className={styles.panel} onSubmit={submit}>
      <a href="/ai-voice-realism-blueprint"><ArrowLeft size={16}/> Back to the guide</a>
      <h1>Checkout</h1>
      <div className={styles.summary}>
        <Image src="/ai-voice-realism-blueprint/blueprint-bundle.jpg" alt="" width={76} height={76} unoptimized />
        <strong>The AI Voice Realism Blueprint<small>Guide + 3 bonuses</small></strong>
        <b>{priceLabel}</b>
      </div>
      <label>Full name<input name="name" autoComplete="name" maxLength={100} required /></label>
      <label>Email for your guide<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
      <label>WhatsApp number (optional)<input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0801 234 5678" maxLength={24} /></label>
      {error && <p role="alert">{error}</p>}
      <button disabled={!ready || busy}><LockKeyhole size={17}/>{busy ? "Opening payment…" : `Pay ${priceLabel}`}</button>
      <p>{ready ? "Secure payment through Paystack." :
        <>Checkout is currently unavailable. <a href="mailto:info@copiwrite.com">Contact us</a></>}</p>
    </form>
    {children}
  </main>;
}
