export type AfsDocument = {
  id: string;
  title: string;
  afsNumber: string | null;
  fileName: string;
  pages: number;
  kind: "consolidated" | "amendment" | "base" | "key" | "other";
};

export type AfsChunk = {
  id: string;
  documentId: string;
  title: string;
  afsNumber: string | null;
  pageStart: number;
  pageEnd: number;
  heading: string | null;
  text: string;
};

export type AfsCorpus = {
  generatedAt: string;
  documents: AfsDocument[];
  chunks: AfsChunk[];
};

export type SearchHit = {
  chunkId: string;
  documentId: string;
  title: string;
  afsNumber: string | null;
  pages: string;
  heading: string | null;
  score: number;
  text?: string;
};
