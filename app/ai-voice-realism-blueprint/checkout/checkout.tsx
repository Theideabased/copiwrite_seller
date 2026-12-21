"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import Image from "next/image";
import { BLUEPRINT } from "@/lib/blueprint-product";
import { trackBlueprintMetaPixelEvent } from "@/lib/meta-pixel";
import styles from "./checkout.module.css";

export default function Checkout({ ready, children }: { ready: boolean; children: ReactNode }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !ready) return;
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/blueprint", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const data = await response.json();
      if (response.ok && data.url) {
        trackBlueprintMetaPixelEvent("InitiateCheckout", {
          content_name: "The AI Voice Realism Blueprint",
          content_ids: [BLUEPRINT.id],
          content_type: "product",
          value: BLUEPRINT.amountKobo / 100,
          currency: BLUEPRINT.currency,
          num_items: 1,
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
        <b>{BLUEPRINT.priceLabel}</b>
      </div>
      <label>Full name<input name="name" autoComplete="name" maxLength={100} required /></label>
      <label>Email for your guide<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
      {error && <p role="alert">{error}</p>}
      <button disabled={!ready || busy}><LockKeyhole size={17}/>{busy ? "Opening payment…" : `Pay ${BLUEPRINT.priceLabel}`}</button>
      <p>{ready ? "Secure payment through Paystack." :
        <>Checkout is currently unavailable. <a href="mailto:info@copiwrite.com">Contact us</a></>}</p>
    </form>
    {children}
  </main>;
}
