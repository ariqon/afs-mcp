export type GdpDocumentKind = "readme" | "openapi" | "table-spec" | "guide" | "other";

export type GdpDocument = {
  id: string;
  title: string;
  fileName: string;
  sourcePath: string;
  language: "sv" | "en" | "mixed";
  kind: GdpDocumentKind;
  sections: number;
};

export type GdpChunk = {
  id: string;
  documentId: string;
  title: string;
  fileName: string;
  sourcePath: string;
  language: "sv" | "en" | "mixed";
  kind: GdpDocumentKind;
  section: string | null;
  text: string;
};

export type GdpTableColumn = {
  entity: string;
  attribute: string;
  endpoint: string;
  columnName: string;
  sampleValues: string[];
};

export type GdpTableSpec = {
  id: string;
  title: string;
  fileName: string;
  sourcePath: string;
  language: "sv" | "en";
  columns: GdpTableColumn[];
};

export type GdpOpenApiSummary = {
  title: string;
  version: string;
  description: string;
  license: {
    name: string;
    url?: string;
  } | null;
  servers: {
    url: string;
    description?: string;
  }[];
  paths: string[];
  schemas: string[];
};

export type GdpCorpus = {
  generatedAt: string;
  sourceRepository: string;
  documents: GdpDocument[];
  chunks: GdpChunk[];
  tableSpecs: GdpTableSpec[];
  openApiSummary: GdpOpenApiSummary;
};

export type GdpSearchHit = {
  chunkId: string;
  documentId: string;
  title: string;
  fileName: string;
  sourcePath: string;
  language: "sv" | "en" | "mixed";
  kind: GdpDocumentKind;
  section: string | null;
  score: number;
  text?: string;
};
