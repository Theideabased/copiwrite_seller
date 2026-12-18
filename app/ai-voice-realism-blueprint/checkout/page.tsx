import Script from "next/script";
import { blueprintCheckoutReady, blueprintPaystackKey } from "@/lib/blueprint";
import "@/public/ai-voice-realism-blueprint/purchase-preview.css";
import Checkout from "./checkout";
import styles from "./checkout.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Blueprint checkout", robots: { index: false } };

export default function Page() {
  const testMode = blueprintPaystackKey().startsWith("sk_test_");
  return <>
    <Checkout ready={blueprintCheckoutReady()}>
      <aside
        className={`purchase-preview ${styles.purchasePreview}`}
        id="purchase-preview"
        data-show-samples={testMode}
        aria-label="Purchase notification preview"
        hidden
      >
        <div className="purchase-preview-header">
          <p className="purchase-preview-label">Verified Purchase</p>
          <button type="button" aria-label="Dismiss purchase notification preview">×</button>
        </div>
        <div className="purchase-preview-content">
          <span className="purchase-preview-icon" id="purchase-preview-initial" aria-hidden="true" />
          <div>
            <p id="purchase-preview-buyer" role="status" />
            <p className="purchase-preview-product">AI Voice Realism Blueprint · Test notification</p>
            <p className="purchase-preview-time" id="purchase-preview-time" />
          </div>
        </div>
      </aside>
    </Checkout>
    <Script src="/ai-voice-realism-blueprint/purchase-preview.js?v=5" strategy="afterInteractive" />
  </>;
}
