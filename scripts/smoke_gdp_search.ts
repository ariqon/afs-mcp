import assert from "node:assert/strict";
import {
  getGdpCorpusStats,
  getGdpOpenApiSummary,
  getGdpTableSpec,
  listGdpDocuments,
  searchGdpDocs,
} from "../src/gdp-search";

const stats = getGdpCorpusStats();
assert.ok(stats.documents >= 4, "GDP corpus should include multiple documentation files");
assert.ok(stats.chunks >= 8, "GDP corpus should include searchable chunks");

const ansokanHits = searchGdpDocs({ query: "ansökningar", limit: 5, includeText: false });
assert.ok(
  ansokanHits.some(
    (hit) => hit.title.toLocaleLowerCase("sv-SE").includes("openapi")
      || hit.title.toLocaleLowerCase("sv-SE").includes("api"),
  ),
  "ansökningar search should find API documentation",
);

const tableSpec = getGdpTableSpec("ansokan");
assert.ok(tableSpec, "ansokan table spec should exist");
assert.ok(
  tableSpec.columns.some((column) => column.columnName === "ansokanDiarienummer"),
  "ansokan table spec should include ansokanDiarienummer",
);

const summary = getGdpOpenApiSummary();
assert.ok(summary.paths.includes("/ansokningar"), "OpenAPI summary should include /ansokningar");
assert.ok(summary.schemas.includes("Ansokan"), "OpenAPI summary should include Ansokan schema");

assert.ok(listGdpDocuments("tabellformat").length > 0, "document listing should filter by title/source");

console.log("GDP search smoke test passed", stats);
