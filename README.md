# AFS MCP

Fast Model Context Protocol server for Arbetsmiljoverket AFS material.

The runtime does not parse PDFs. PDF files are extracted offline into
`generated/corpus.json`, then indexed into `generated/search-index.json`.
The MCP server loads those static artifacts and answers with cited chunks.

## Tools

- `search_afs`: full-text search over indexed AFS chunks.
- `get_afs_chunk`: fetch one chunk with neighbouring context.
- `list_afs_documents`: list indexed source documents.
- `get_afs_document`: get one document with chunk previews.

## Local Development

```bash
npm install
npm run build:index
npm run dev
```

By default, `npm run build:index` reads the PDFs named in
`scripts/pdf_sources.json` from `~/Downloads`. Use `AFS_PDF_DIR=/path/to/pdfs`
to point it somewhere else.

MCP endpoint:

```text
http://localhost:3000/api/mcp
```

Health endpoint:

```text
http://localhost:3000/api/health
```

Run the MCP inspector:

```bash
npx @modelcontextprotocol/inspector@latest http://localhost:3000 undefined
```

Then choose Streamable HTTP and connect to:

```text
http://localhost:3000/api/mcp
```

## Deploy

Vercel:

```bash
npm run build
```

Then deploy through the Vercel dashboard/Git integration. The Vercel CLI is not
installed in this environment; install it with `npm i -g vercel` if you want
`vercel env pull`, `vercel deploy`, and `vercel logs`.

Railway:

```bash
npm run build
npm run start
```

Use the default `PORT` Railway provides. Next.js reads it automatically.
