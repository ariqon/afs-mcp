import MiniSearch from "minisearch";
import corpus from "../generated/corpus.json";
import miniSearchIndex from "../generated/search-index.json";
import type { AfsChunk, AfsCorpus, AfsDocument, SearchHit } from "./afs-types";

type IndexedChunk = AfsChunk & {
  searchText: string;
};

type SearchOptions = {
  query: string;
  limit?: number;
  documentId?: string;
  includeText?: boolean;
};

const typedCorpus = corpus as AfsCorpus;
const chunksById = new Map(typedCorpus.chunks.map((chunk) => [chunk.id, chunk]));
const docsById = new Map(typedCorpus.documents.map((doc) => [doc.id, doc]));
const chunksByDocument = new Map<string, AfsChunk[]>();

for (const chunk of typedCorpus.chunks) {
  const chunks = chunksByDocument.get(chunk.documentId) ?? [];
  chunks.push(chunk);
  chunksByDocument.set(chunk.documentId, chunks);
}

for (const chunks of chunksByDocument.values()) {
  chunks.sort((a, b) => a.pageStart - b.pageStart || a.id.localeCompare(b.id));
}

const search = MiniSearch.loadJSON<IndexedChunk>(JSON.stringify(miniSearchIndex), {
  fields: ["title", "afsNumber", "heading", "searchText"],
  storeFields: ["id"],
  searchOptions: {
    boost: { title: 2.5, afsNumber: 3, heading: 2, searchText: 1 },
    fuzzy: 0.15,
    prefix: true,
  },
});

export function getCorpusStats() {
  return {
    generatedAt: typedCorpus.generatedAt,
    documents: typedCorpus.documents.length,
    chunks: typedCorpus.chunks.length,
  };
}

export function listDocuments(query?: string): AfsDocument[] {
  const normalized = query?.trim().toLocaleLowerCase("sv-SE");
  if (!normalized) return typedCorpus.documents;

  return typedCorpus.documents.filter((doc) =>
    [doc.id, doc.title, doc.afsNumber ?? "", doc.fileName]
      .join(" ")
      .toLocaleLowerCase("sv-SE")
      .includes(normalized),
  );
}

export function getDocument(documentId: string) {
  const document = docsById.get(documentId);
  if (!document) return null;

  const chunks = (chunksByDocument.get(documentId) ?? []).map((chunk) => ({
    chunkId: chunk.id,
    pages: formatPages(chunk),
    heading: chunk.heading,
    preview: truncate(chunk.text, 280),
  }));

  return { document, chunks };
}

export function getChunk(chunkId: string, context = 1) {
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

export function searchAfs({
  query,
  limit = 8,
  documentId,
  includeText = true,
}: SearchOptions): SearchHit[] {
  const filter = documentId
    ? (result: { id: string }) => chunksById.get(result.id)?.documentId === documentId
    : undefined;

  return search
    .search(query, {
      combineWith: "AND",
      filter,
      boost: { title: 2.5, afsNumber: 3, heading: 2, searchText: 1 },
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
        afsNumber: chunk.afsNumber,
        pages: formatPages(chunk),
        heading: chunk.heading,
        score: Number(hit.score.toFixed(3)),
        ...(includeText ? { text: truncate(chunk.text, 1_800) } : {}),
      };
    })
    .filter((hit): hit is SearchHit => hit !== null);
}

function formatPages(chunk: AfsChunk) {
  return chunk.pageStart === chunk.pageEnd
    ? String(chunk.pageStart)
    : `${chunk.pageStart}-${chunk.pageEnd}`;
}

function truncate(text: string, maxLength: number) {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trim()}...`;
}
