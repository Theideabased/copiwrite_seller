import { blueprintPaystackKey, isBlueprintReference } from "@/lib/blueprint";
import { BLUEPRINT } from "@/lib/blueprint-product";
import { metadataRecord } from "@/lib/paystack";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cacheHeaders = {
  "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
  "X-Content-Type-Options": "nosniff",
};

type PaystackTransaction = {
  status?: string;
  reference?: string;
  amount?: number;
  currency?: string;
  created_at?: string;
  metadata?: unknown;
};

export async function GET() {
  const key = blueprintPaystackKey();
  if (!key || !key.startsWith("sk_live_")) {
    return Response.json({ purchases: [] }, { headers: cacheHeaders });
  }

  const from = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const query = new URLSearchParams({ status: "success", perPage: "100", page: "1", from });

  try {
    const response = await fetch(`https://api.paystack.co/transaction?${query}`, {
      headers: { Authorization: `Bearer ${key}`, "Cache-Control": "no-cache" },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return Response.json({ purchases: [] }, { status: 502 });

    const result = await response.json();
    const transactions: PaystackTransaction[] = Array.isArray(result?.data) ? result.data : [];
    const purchases = transactions
      .filter((transaction) =>
        transaction.status === "success" &&
        typeof transaction.reference === "string" &&
        isBlueprintReference(transaction.reference) &&
        transaction.amount === BLUEPRINT.amountKobo &&
        transaction.currency === BLUEPRINT.currency &&
        metadataRecord(transaction.metadata).product_id === BLUEPRINT.id &&
        typeof transaction.created_at === "string" &&
        Number.isFinite(Date.parse(transaction.created_at)),
      )
      .sort((a, b) => Date.parse(b.created_at!) - Date.parse(a.created_at!))
      .slice(0, 15)
      .map((transaction) => ({ createdAt: transaction.created_at }));

    return Response.json({ purchases }, { headers: cacheHeaders });
  } catch {
    return Response.json({ purchases: [] }, { status: 502 });
  }
}
