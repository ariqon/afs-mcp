import MiniSearch from "minisearch";
import corpus from "../generated/gdp-corpus.json";
import type { GdpChunk, GdpCorpus, GdpDocument, GdpSearchHit, GdpTableSpec } from "./gdp-types";

type IndexedChunk = GdpChunk & {
  searchText: string;
};

type SearchOptions = {
  query: string;
  limit?: number;
  documentId?: string;
  kind?: GdpDocument["kind"];
  language?: GdpDocument["language"];
  includeText?: boolean;
};

const typedCorpus = corpus as GdpCorpus;
const chunksById = new Map(typedCorpus.chunks.map((chunk) => [chunk.id, chunk]));
const docsById = new Map(typedCorpus.documents.map((doc) => [doc.id, doc]));
const chunksByDocument = new Map<string, GdpChunk[]>();

for (const chunk of typedCorpus.chunks) {
  const chunks = chunksByDocument.get(chunk.documentId) ?? [];
  chunks.push(chunk);
  chunksByDocument.set(chunk.documentId, chunks);
}

for (const chunks of chunksByDocument.values()) {
  chunks.sort((a, b) => a.id.localeCompare(b.id, "sv-SE"));
}

const search = new MiniSearch<IndexedChunk>({
  fields: ["title", "fileName", "section", "sourcePath", "searchText"],
  storeFields: ["id"],
  searchOptions: {
    boost: { title: 2.5, fileName: 2, section: 2, sourcePath: 1.5, searchText: 1 },
    fuzzy: 0.15,
    prefix: true,
  },
});

search.addAll(
  typedCorpus.chunks.map((chunk) => ({
    ...chunk,
    searchText: `${chunk.section ?? ""}\n${chunk.text}`,
  })),
);

export function getGdpCorpusStats() {
  return {
    generatedAt: typedCorpus.generatedAt,
    sourceRepository: typedCorpus.sourceRepository,
    documents: typedCorpus.documents.length,
    chunks: typedCorpus.chunks.length,
    tableSpecs: typedCorpus.tableSpecs.length,
  };
}

export function listGdpDocuments(query?: string): GdpDocument[] {
  const normalized = query?.trim().toLocaleLowerCase("sv-SE");
  if (!normalized) return typedCorpus.documents;

  return typedCorpus.documents.filter((doc) =>
    [doc.id, doc.title, doc.fileName, doc.sourcePath, doc.kind, doc.language]
      .join(" ")
      .toLocaleLowerCase("sv-SE")
      .includes(normalized),
  );
}

export function getGdpDocument(documentId: string) {
  const document = docsById.get(documentId);
  if (!document) return null;

  const chunks = (chunksByDocument.get(documentId) ?? []).map((chunk) => ({
    chunkId: chunk.id,
    section: chunk.section,
    preview: truncate(chunk.text, 280),
  }));

  return { document, chunks };
}

export function getGdpChunk(chunkId: string, context = 1) {
  const chunk = chunksById.get(chunkId);
  if (!chunk) return null;

  const siblings = chunksByDocument.get(chunk.documentId) ?? [];
  const index = siblings.findIndex((candidate) => candidate.id === chunkId);
  const start = Math.max(0, index - context);
  const end = Math.min(siblings.length, index + context + 1);

  return {
    document: docsById.get(chunk.documentId),
    requested: chunk,
    context: siblings.slice(start, end),
  };
}

export function searchGdpDocs({
  query,
  limit = 8,
  documentId,
  kind,
  language,
  includeText = true,
}: SearchOptions): GdpSearchHit[] {
  const filter = (result: { id: string }) => {
    const chunk = chunksById.get(result.id);
    if (!chunk) return false;
    if (documentId && chunk.documentId !== documentId) return false;
    if (kind && chunk.kind !== kind) return false;
    if (language && chunk.language !== language) return false;
    return true;
  };

  return search
    .search(query, {
      combineWith: "AND",
      filter,
      boost: { title: 2.5, fileName: 2, section: 2, sourcePath: 1.5, searchText: 1 },
      prefix: true,
      fuzzy: 0.15,
    })
    .slice(0, limit)
    .map((hit) => {
      const chunk = chunksById.get(String(hit.id));
      if (!chunk) return null;

      return {
        chunkId: chunk.id,
        documentId: chunk.documentId,
        title: chunk.title,
        fileName: chunk.fileName,
        sourcePath: chunk.sourcePath,
        language: chunk.language,
        kind: chunk.kind,
        section: chunk.section,
        score: Number(hit.score.toFixed(3)),
        ...(includeText ? { text: truncate(chunk.text, 1_800) } : {}),
      };
    })
    .filter((hit): hit is GdpSearchHit => hit !== null);
}

export function getGdpOpenApiSummary() {
  return typedCorpus.openApiSummary;
}

export function getGdpTableSpec(query: string): GdpTableSpec | null {
  const normalized = query.trim().toLocaleLowerCase("sv-SE");
  if (!normalized) return null;

  return (
    typedCorpus.tableSpecs.find((spec) =>
      [
        spec.id,
        spec.title,
        spec.fileName,
        spec.sourcePath,
        spec.language,
        ...spec.columns.flatMap((column) => [
          column.entity,
          column.attribute,
          column.endpoint,
          column.columnName,
        ]),
      ]
        .join(" ")
        .toLocaleLowerCase("sv-SE")
        .includes(normalized),
    ) ?? null
  );
}

function truncate(text: string, maxLength: number) {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trim()}...`;
}
