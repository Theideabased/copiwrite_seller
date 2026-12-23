"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import Image from "next/image";
import { trackBlueprintMetaPixelEvent } from "@/lib/meta-pixel";
import styles from "./checkout.module.css";

type Provider = "flutterwave" | "kora";

export default function Checkout({ providers }: { providers: Record<Provider, boolean> }) {
  const [provider, setProvider] = useState<Provider>(providers.flutterwave ? "flutterwave" : "kora");
  const [amount, setAmount] = useState(185);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let expiresAt = 0;
    const timer = setInterval(() => {
      if (expiresAt && Date.now() >= expiresAt) setAmount(295);
    }, 1000);
    void fetch("/api/blueprint-za/offer-session", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const offer = await response.json();
        if (!active) return;
        expiresAt = offer.expiresAt;
        setAmount(offer.amount);
      })
      .catch(() => undefined);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !providers[provider]) return;
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/blueprint-za/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, provider }),
      });
      const result = await response.json();
      if (response.ok && result.url) {
        if (result.amount !== amount) {
          setAmount(result.amount);
          setError(`The three-hour offer has ended. The price is now R${result.amount}. Review the price and click again.`);
          setBusy(false);
          return;
        }
        const initiateCheckoutId = `bpe_${crypto.randomUUID()}`;
        trackBlueprintMetaPixelEvent("InitiateCheckout", {
          value: result.amount,
          currency: "ZAR",
          content_name: "The AI Voice Realism Blueprint",
          content_ids: ["ai-voice-realism-blueprint-za"],
          content_type: "product",
          num_items: 1,
        }, initiateCheckoutId, {
          email: typeof body.email === "string" ? body.email : undefined,
          phone: typeof body.phone === "string" ? body.phone : undefined,
        });
        return window.location.assign(result.url);
      }
      setError(result.message || "We couldn't open payment. Please try again.");
    } catch {
      setError("Check your connection and try again.");
    }
    setBusy(false);
  }

  return <main className={styles.page}>
    <form className={styles.panel} onSubmit={submit}>
      <a href="/ai-voice-realism-blueprint-south-africa"><ArrowLeft size={16}/> Back to the guide</a>
      <h1>Checkout</h1>
      <div className={styles.summary}>
        <Image src="/ai-voice-realism-blueprint-south-africa/blueprint-bundle.jpg" alt="" width={76} height={76} unoptimized />
        <strong>The AI Voice Realism Blueprint<small>Guide + 3 bonuses</small></strong>
        <b>R{amount}</b>
      </div>
      <label>Full name<input name="name" type="text" autoComplete="name" maxLength={100} required /></label>
      <label>Email for your guide<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
      <fieldset className={styles.methods}>
        <legend>How would you like to pay?</legend>
        <label className={styles.method}>
          <input type="radio" name="payment-provider" checked={provider === "flutterwave"} onChange={() => setProvider("flutterwave")} disabled={!providers.flutterwave} />
          <span>Card or other payment methods<small>{providers.flutterwave ? "Secure checkout with Flutterwave" : "Add the Flutterwave test key to enable"}</small></span>
        </label>
        <label className={styles.method}>
          <input type="radio" name="payment-provider" checked={provider === "kora"} onChange={() => setProvider("kora")} disabled={!providers.kora} />
          <span>Instant EFT<small>{providers.kora ? "Pay through your South African bank with Kora" : "Add the Kora test key to enable"}</small></span>
        </label>
      </fieldset>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <button disabled={busy || !providers[provider]}><LockKeyhole size={17}/>{busy ? "Opening secure payment…" : `Pay R${amount}`}</button>
      <p>{providers.flutterwave || providers.kora ? "Your guide will be ready after payment is confirmed." : "Add the test API keys to your environment to start testing."}</p>
    </form>
  </main>;
}
