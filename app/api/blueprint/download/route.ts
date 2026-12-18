import { downloadBlueprint } from "@/lib/blueprint";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return downloadBlueprint(request);
}
