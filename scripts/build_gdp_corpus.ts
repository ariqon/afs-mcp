import fs from "node:fs";
import path from "node:path";
import MiniSearch from "minisearch";
import type {
  GdpChunk,
  GdpCorpus,
  GdpDocument,
  GdpOpenApiSummary,
  GdpTableColumn,
  GdpTableSpec,
} from "../src/gdp-types";

type IndexedChunk = GdpChunk & {
  searchText: string;
};

const root = path.resolve(import.meta.dirname, "..");
const generatedDir = path.join(root, "generated");
const corpusPath = path.join(generatedDir, "gdp-corpus.json");
const indexPath = path.join(generatedDir, "gdp-search-index.json");
const defaultSourceDir = path.join(root, "data", "gdp-docs");
const sourceRepository = "https://github.com/Gemensamma-data-projektet-GDP/Dokumentation";

function main() {
  const sourceDir = resolveSourceDir();
  if (!sourceDir || !fs.existsSync(sourceDir)) {
    throw new Error(
      `GDP documentation source not found. Pass --source /path/to/Dokumentation or set GDP_DOCS_DIR. Checked ${defaultSourceDir}.`,
    );
  }

  const corpus = buildCorpus(sourceDir);
  fs.mkdirSync(generatedDir, { recursive: true });
  fs.writeFileSync(corpusPath, `${JSON.stringify(corpus, null, 2)}\n`, "utf8");
  fs.writeFileSync(indexPath, `${JSON.stringify(buildSearchIndex(corpus))}\n`, "utf8");
  console.log(
    `Wrote ${corpusPath} with ${corpus.documents.length} documents, ${corpus.chunks.length} chunks, and ${corpus.tableSpecs.length} table specs`,
  );
}

function resolveSourceDir() {
  const sourceFlagIndex = process.argv.indexOf("--source");
  if (sourceFlagIndex >= 0) return path.resolve(process.argv[sourceFlagIndex + 1] ?? "");
  if (process.env.GDP_DOCS_DIR) return path.resolve(process.env.GDP_DOCS_DIR);
  return defaultSourceDir;
}

function buildCorpus(sourceDir: string): GdpCorpus {
  const documents: GdpDocument[] = [];
  const chunks: GdpChunk[] = [];

  for (const fileName of ["README.md", "README.en.md"]) {
    const filePath = path.join(sourceDir, fileName);
    if (!fs.existsSync(filePath)) continue;
    const language = fileName.endsWith(".en.md") ? "en" : "sv";
    addTextDocument({
      documents,
      chunks,
      id: language === "en" ? "readme-en" : "readme-sv",
      title: language === "en" ? "The Joint Data Project README" : "Gemensamma data-projektet README",
      fileName,
      sourcePath: fileName,
      language,
      kind: "readme",
      text: fs.readFileSync(filePath, "utf8"),
    });
  }

  const apiDir = path.join(sourceDir, "Tekniska specifikationer för API");
  const openApiJsonPath = path.join(apiDir, "GDP 2_0.json");
  const openApi = JSON.parse(fs.readFileSync(openApiJsonPath, "utf8")) as Record<string, unknown>;
  const openApiSummary = summarizeOpenApi(openApi);
  addOpenApiDocument({
    documents,
    chunks,
    sourcePath: "Tekniska specifikationer för API/GDP 2_0.json",
    summary: openApiSummary,
  });

  for (const fileName of ["GDP 2_0.yaml", "GDP 2_0.html"]) {
    const filePath = path.join(apiDir, fileName);
    if (!fs.existsSync(filePath)) continue;
    addTextDocument({
      documents,
      chunks,
      id: slugify(`openapi-${fileName}`),
      title: `GDP OpenAPI 2.0 ${path.extname(fileName).slice(1).toUpperCase()}`,
      fileName,
      sourcePath: `Tekniska specifikationer för API/${fileName}`,
      language: "sv",
      kind: "openapi",
      text: cleanText(fs.readFileSync(filePath, "utf8")),
    });
  }

  const tableSpecs = readTableSpecs(sourceDir);
  for (const spec of tableSpecs) {
    const documentId = `table-${spec.id}-${spec.language}`;
    const text = [
      `${spec.title}.`,
      `Kolumner: ${spec.columns.map((column) => column.columnName).join(", ")}.`,
      ...spec.columns.map(
        (column) =>
          `${column.columnName}: entitet ${column.entity}, attribut ${column.attribute}, endpoint ${column.endpoint}, exempel ${column.sampleValues.join(" | ") || "saknas"}.`,
      ),
    ].join("\n");

    addTextDocument({
      documents,
      chunks,
      id: documentId,
      title: spec.title,
      fileName: spec.fileName,
      sourcePath: spec.sourcePath,
      language: spec.language,
      kind: "table-spec",
      text,
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    sourceRepository,
    documents,
    chunks,
    tableSpecs,
    openApiSummary,
  };
}

function addOpenApiDocument({
  documents,
  chunks,
  sourcePath,
  summary,
}: {
  documents: GdpDocument[];
  chunks: GdpChunk[];
  sourcePath: string;
  summary: GdpOpenApiSummary;
}) {
  const id = "openapi-gdp-2-0";
  const fileName = path.basename(sourcePath);
  const sections = [
    {
      section: "API overview",
      text: `${summary.title} version ${summary.version}. ${summary.description}`,
    },
    {
      section: "Servers",
      text: summary.servers
        .map((server) => `${server.url}: ${server.description ?? "Ingen beskrivning"}`)
        .join("\n"),
    },
    {
      section: "Paths",
      text: `OpenAPI paths: ${summary.paths.join(", ")}.`,
    },
    {
      section: "Schemas",
      text: `OpenAPI schemas: ${summary.schemas.join(", ")}.`,
    },
  ];

  documents.push({
    id,
    title: "GDP OpenAPI 2.0",
    fileName,
    sourcePath,
    language: "sv",
    kind: "openapi",
    sections: sections.length,
  });

  chunks.push(
    ...sections.map((section, index) => ({
      id: `${id}#chunk-${String(index + 1).padStart(4, "0")}`,
      documentId: id,
      title: "GDP OpenAPI 2.0",
      fileName,
      sourcePath,
      language: "sv" as const,
      kind: "openapi" as const,
      section: section.section,
      text: section.text,
    })),
  );
}

function addTextDocument({
  documents,
  chunks,
  id,
  title,
  fileName,
  sourcePath,
  language,
  kind,
  text,
}: {
  documents: GdpDocument[];
  chunks: GdpChunk[];
  id: string;
  title: string;
  fileName: string;
  sourcePath: string;
  language: GdpDocument["language"];
  kind: GdpDocument["kind"];
  text: string;
}) {
  const sections = splitIntoSections(text);
  documents.push({
    id,
    title,
    fileName,
    sourcePath,
    language,
    kind,
    sections: sections.length,
  });

  chunks.push(
    ...sections.map((section, index) => ({
      id: `${id}#chunk-${String(index + 1).padStart(4, "0")}`,
      documentId: id,
      title,
      fileName,
      sourcePath,
      language,
      kind,
      section: section.heading,
      text: section.text,
    })),
  );
}

function splitIntoSections(input: string) {
  const text = cleanText(input);
  const markdownParts = text.split(/\n(?=#+\s+)/);
  const rawSections = markdownParts.length > 1 ? markdownParts : chunkText(text, 2600);

  return rawSections
    .map((part) => {
      const lines = part.trim().split("\n");
      const firstLine = lines[0] ?? "";
      const heading = firstLine.startsWith("#")
        ? firstLine.replace(/^#+\s*/, "").trim()
        : null;
      return { heading, text: part.trim() };
    })
    .filter((section) => section.text.length > 0);
}

function chunkText(text: string, maxLength: number) {
  const chunks: string[] = [];
  for (let index = 0; index < text.length; index += maxLength) {
    chunks.push(text.slice(index, index + maxLength));
  }
  return chunks;
}

function summarizeOpenApi(openApi: Record<string, unknown>): GdpOpenApiSummary {
  const info = objectValue(openApi.info);
  const license = objectValue(info.license);
  const servers = Array.isArray(openApi.servers) ? openApi.servers.map(objectValue) : [];
  const paths = objectValue(openApi.paths);
  const schemas = objectValue(objectValue(openApi.components).schemas);

  return {
    title: stringValue(info.title),
    version: stringValue(info.version),
    description: stringValue(info.description),
    license: stringValue(license.name)
      ? {
          name: stringValue(license.name),
          ...(stringValue(license.url) ? { url: stringValue(license.url) } : {}),
        }
      : null,
    servers: servers.map((server) => ({
      url: stringValue(server.url),
      ...(stringValue(server.description) ? { description: stringValue(server.description) } : {}),
    })),
    paths: Object.keys(paths),
    schemas: Object.keys(schemas),
  };
}

function readTableSpecs(sourceDir: string): GdpTableSpec[] {
  const specs: GdpTableSpec[] = [];
  const tableDir = path.join(sourceDir, "Specifikationer för tabellformat");
  const entries = walk(tableDir).filter((filePath) => filePath.endsWith(".csv"));

  for (const filePath of entries) {
    const sourcePath = path.relative(sourceDir, filePath);
    const fileName = path.basename(filePath);
    const language = sourcePath.includes(`${path.sep}English${path.sep}`) ? "en" : "sv";
    const rows = parseCsv(fs.readFileSync(filePath, "utf8"));
    const rowByLabel = new Map(rows.map((row) => [normalizeLabel(row[0] ?? ""), row.slice(1)]));
    const entities = rowByLabel.get(language === "en" ? "entity" : "entitet") ?? [];
    const attributes = rowByLabel.get(language === "en" ? "attribute" : "attribut") ?? [];
    const endpoints = rowByLabel.get("endpoint") ?? [];
    const columnNames = rowByLabel.get(language === "en" ? "column name" : "kolumnnamn") ?? [];
    const sampleRows = rows
      .filter((row) => normalizeLabel(row[0] ?? "").startsWith(language === "en" ? "sample value" : "exempelvärden"))
      .map((row) => row.slice(1));
    const id = tableId(fileName);

    specs.push({
      id,
      title: language === "en" ? `Table format ${id}` : `Tabellformat ${id}`,
      fileName,
      sourcePath,
      language,
      columns: columnNames
        .map((columnName, index): GdpTableColumn | null => {
          const cleanColumnName = columnName.trim();
          if (!cleanColumnName) return null;
          return {
            entity: entities[index]?.trim() ?? "",
            attribute: attributes[index]?.trim() ?? "",
            endpoint: endpoints[index]?.trim() ?? "",
            columnName: cleanColumnName,
            sampleValues: sampleRows
              .map((row) => row[index]?.trim() ?? "")
              .filter((value) => value.length > 0),
          };
        })
        .filter((column): column is GdpTableColumn => column !== null),
    });
  }

  return specs.sort((a, b) => a.sourcePath.localeCompare(b.sourcePath, "sv-SE"));
}

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(fullPath) : [fullPath];
  });
}

function parseCsv(input: string) {
  return input
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map(parseCsvLine);
}

function parseCsvLine(line: string) {
  const cells: string[] = [];
  let current = "";
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];
    if (char === "\"" && quoted && next === "\"") {
      current += "\"";
      index += 1;
    } else if (char === "\"") {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      cells.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }

  cells.push(current.trim());
  return cells;
}

function buildSearchIndex(corpus: GdpCorpus) {
  const miniSearch = new MiniSearch<IndexedChunk>({
    fields: ["title", "fileName", "section", "sourcePath", "searchText"],
    storeFields: ["id"],
    searchOptions: {
      boost: { title: 2.5, fileName: 2, section: 2, sourcePath: 1.5, searchText: 1 },
      fuzzy: 0.15,
      prefix: true,
    },
  });

  miniSearch.addAll(
    corpus.chunks.map((chunk) => ({
      ...chunk,
      searchText: `${chunk.section ?? ""}\n${chunk.text}`,
    })),
  );

  return miniSearch.toJSON();
}

function tableId(fileName: string) {
  return path.basename(fileName, ".csv").replace(/^\d+[a-z]?\./i, "");
}

function normalizeLabel(value: string) {
  return value.replace(/:$/, "").trim().toLocaleLowerCase("sv-SE");
}

function cleanText(value: string) {
  return value
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function slugify(value: string) {
  return value
    .toLocaleLowerCase("sv-SE")
    .replace(/[åä]/g, "a")
    .replace(/ö/g, "o")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function objectValue(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

main();
