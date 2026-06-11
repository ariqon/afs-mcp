import { NextResponse } from "next/server";
import { getCorpusStats } from "../../../src/afs-search";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "afs-mcp",
    corpus: getCorpusStats(),
  });
}
