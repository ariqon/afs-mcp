import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import {
  getChunk,
  getCorpusStats,
  getDocument,
  listDocuments,
  searchAfs,
} from "../../../src/afs-search";
import {
  getGdpChunk,
  getGdpCorpusStats,
  getGdpDocument,
  getGdpOpenApiSummary,
  getGdpTableSpec,
  listGdpDocuments,
  searchGdpDocs,
} from "../../../src/gdp-search";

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

    server.tool(
      "search_gdp_docs",
      "Search GDP standard documentation and return cited chunks from README, OpenAPI specs, and table format specifications.",
      {
        query: z.string().min(2).describe("Search query in Swedish or English."),
        limit: z.number().int().min(1).max(20).default(8),
        documentId: z.string().optional().describe("Optional GDP document id."),
        kind: z
          .enum(["readme", "openapi", "table-spec", "guide", "other"])
          .optional()
          .describe("Optional document kind filter."),
        language: z.enum(["sv", "en", "mixed"]).optional().describe("Optional language filter."),
        includeText: z.boolean().default(true),
      },
      async ({ query, limit, documentId, kind, language, includeText }) => {
        const results = searchGdpDocs({ query, limit, documentId, kind, language, includeText });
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
      "get_gdp_chunk",
      "Fetch one indexed GDP documentation chunk by id, optionally with neighbouring chunks for context.",
      {
        chunkId: z.string().min(1),
        context: z.number().int().min(0).max(4).default(1),
      },
      async ({ chunkId, context }) => {
        const chunk = getGdpChunk(chunkId, context);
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
      "list_gdp_documents",
      "List indexed GDP documentation files, including titles, source paths, languages, kinds, and chunk counts.",
      {
        query: z
          .string()
          .optional()
          .describe("Optional filter over title, file name, source path, kind, or language."),
      },
      async ({ query }) => {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                { corpus: getGdpCorpusStats(), documents: listGdpDocuments(query) },
                null,
                2,
              ),
            },
          ],
        };
      },
    );

    server.tool(
      "get_gdp_document",
      "Get metadata and outline-like chunk list for one GDP documentation file.",
      {
        documentId: z.string().min(1),
      },
      async ({ documentId }) => {
        const document = getGdpDocument(documentId);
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

    server.tool(
      "get_gdp_openapi_summary",
      "Get a structured summary of the GDP OpenAPI 2.0 documentation: title, version, license, servers, paths, and schemas.",
      {},
      async () => {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(getGdpOpenApiSummary(), null, 2),
            },
          ],
        };
      },
    );

    server.tool(
      "get_gdp_table_spec",
      "Look up one GDP table format specification by table id, title, file name, entity, attribute, endpoint, or column name.",
      {
        query: z
          .string()
          .min(1)
          .describe("Examples: ansokan, person, ansokanDiarienummer, decidedFunding."),
      },
      async ({ query }) => {
        const spec = getGdpTableSpec(query);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(spec ?? { error: "Table spec not found", query }, null, 2),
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
