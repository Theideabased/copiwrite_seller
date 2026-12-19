import { blueprintCheckoutReady } from "@/lib/blueprint";
import Checkout from "./checkout";

export const dynamic = "force-dynamic";
export const metadata = { title: "Blueprint checkout", robots: { index: false } };

export default function Page() {
  return <>
    <Checkout ready={blueprintCheckoutReady()}>{null}</Checkout>
  </>;
}
