import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import {
  getChunk,
  getCorpusStats,
  getDocument,
  listDocuments,
  searchAfs,
} from "../../../src/afs-search";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const handler = createMcpHandler(
  (server) => {
    server.tool(
      "search_afs",
      "Search Arbetsmiljoverket AFS regulations and return cited chunks with document, page, and section metadata.",
      {
        query: z.string().min(2).describe("Search query in Swedish or English."),
        limit: z.number().int().min(1).max(20).default(8),
        documentId: z
          .string()
          .optional()
          .describe("Optional document id such as afs2023-10-konsoliderad."),
        includeText: z.boolean().default(true),
      },
      async ({ query, limit, documentId, includeText }) => {
        const results = searchAfs({ query, limit, documentId, includeText });
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({ query, count: results.length, results }, null, 2),
            },
          ],
        };
      },
    );

    server.tool(
      "get_afs_chunk",
      "Fetch one indexed AFS chunk by id, optionally with neighbouring chunks for context.",
      {
        chunkId: z.string().min(1),
        context: z.number().int().min(0).max(4).default(1),
      },
      async ({ chunkId, context }) => {
        const chunk = getChunk(chunkId, context);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(chunk ?? { error: "Chunk not found", chunkId }, null, 2),
            },
          ],
        };
      },
    );

    server.tool(
      "list_afs_documents",
      "List indexed AFS documents, including titles, AFS numbers, document ids, page counts, and chunk counts.",
      {
        query: z
          .string()
          .optional()
          .describe("Optional filter over title, AFS number, or file name."),
      },
      async ({ query }) => {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                { corpus: getCorpusStats(), documents: listDocuments(query) },
                null,
                2,
              ),
            },
          ],
        };
      },
    );

    server.tool(
      "get_afs_document",
      "Get metadata and outline-like chunk list for one AFS document.",
      {
        documentId: z.string().min(1),
      },
      async ({ documentId }) => {
        const document = getDocument(documentId);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(document ?? { error: "Document not found", documentId }, null, 2),
            },
          ],
        };
      },
    );
  },
  {
    capabilities: {
      tools: {},
    },
  },
  {
    basePath: "/api",
    verboseLogs: process.env.MCP_VERBOSE === "1",
  },
);

export { handler as DELETE, handler as GET, handler as POST };
