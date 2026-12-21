import Script from "next/script";
import { blueprintCheckoutReady } from "@/lib/blueprint";
import Checkout from "./checkout";
import "@/public/ai-voice-realism-blueprint/purchase-preview.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Blueprint checkout", robots: { index: false } };

export default function Page() {
  return <>
    <Checkout ready={blueprintCheckoutReady()}>{null}</Checkout>
    <Script src="/ai-voice-realism-blueprint/meta-pixel.js" strategy="afterInteractive" />
    <aside className="purchase-preview" id="purchase-preview" aria-label="Sample purchase notification" hidden>
      <div className="purchase-preview-header">
        <p className="purchase-preview-label">Sample Purchase</p>
        <button type="button" aria-label="Dismiss purchase notification">×</button>
      </div>
      <div className="purchase-preview-content">
        <span className="purchase-preview-icon" id="purchase-preview-initial" aria-hidden="true" />
        <div>
          <p id="purchase-preview-buyer" role="status" />
          <p className="purchase-preview-product">AI Voice Realism Blueprint</p>
          <p className="purchase-preview-time" id="purchase-preview-time" />
        </div>
      </div>
    </aside>
    <Script src="/ai-voice-realism-blueprint/purchase-preview.js?v=9" strategy="afterInteractive" />
  </>;
}
