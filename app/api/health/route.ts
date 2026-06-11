import { NextResponse } from "next/server";
import { getCorpusStats } from "../../../src/afs-search";
import { getGdpCorpusStats } from "../../../src/gdp-search";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "afs-gdp-mcp",
    corpus: {
      afs: getCorpusStats(),
      gdp: getGdpCorpusStats(),
    },
  });
}
