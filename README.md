# AFS + GDP MCP

En snabb MCP-server för att söka i Arbetsmiljöverkets AFS-föreskrifter och
dokumentation för Gemensamma data-projektet (GDP).

Servern är byggd för att vara billig och snabb i drift: den läser inte PDF:er
eller källfiler när en fråga kommer in. Allt material extraheras i förväg till
JSON och indexeras med MiniSearch. I körning laddar MCP-servern bara färdiga
indexfiler och returnerar träffar med metadata, sidnummer och chunk-id.

Publik endpoint:

```text
https://afs-mcp-amber.vercel.app/api/mcp
```

Statuskontroll:

```text
https://afs-mcp-amber.vercel.app/api/health
```

## Vad den innehåller

AFS-delen bygger på Arbetsmiljöverkets AFS-PDF:er, bland annat AFS 2023:1-15
samt ändringsföreskrifter och paragrafnycklar. PDF:erna extraheras till:

- `generated/corpus.json`
- `generated/search-index.json`

GDP-delen bygger på GDP-dokumentation, OpenAPI-specifikationer och tabellformat.
Den extraheras till:

- `generated/gdp-corpus.json`
- `generated/gdp-search-index.json`

De genererade filerna är incheckade för att servern ska kunna driftsättas direkt
utan att behöva ha PDF:erna eller GDP-källrepot tillgängliga i produktion.

## MCP-verktyg

### AFS

| Verktyg | Användning |
| --- | --- |
| `search_afs` | Sök i AFS-materialet och få träffar med dokument, AFS-nummer, sidor och textutdrag. |
| `get_afs_chunk` | Hämta en specifik AFS-chunk med valfri kontext runt omkring. |
| `list_afs_documents` | Lista indexerade AFS-dokument. |
| `get_afs_document` | Visa metadata och chunk-översikt för ett AFS-dokument. |

### GDP

| Verktyg | Användning |
| --- | --- |
| `search_gdp_docs` | Sök i GDP README, OpenAPI och tabellformat. |
| `get_gdp_chunk` | Hämta en specifik GDP-chunk med kontext. |
| `list_gdp_documents` | Lista indexerade GDP-dokument. |
| `get_gdp_document` | Visa metadata och chunk-översikt för ett GDP-dokument. |
| `get_gdp_openapi_summary` | Sammanfatta GDP OpenAPI: paths, schemas, servers, version och licens. |
| `get_gdp_table_spec` | Slå upp tabellformat via id, filnamn, entitet, attribut, endpoint eller kolumn. |

## Exempel på frågor

Exempel på sådant en MCP-klient kan fråga:

```text
Sök i AFS efter "systematiskt arbetsmiljöarbete" och visa relevanta paragrafer.
```

```text
Vilka regler finns om medicinska kontroller?
```

```text
Sök i GDP-dokumentationen efter "ansokanDiarienummer".
```

```text
Visa OpenAPI-sammanfattningen för GDP.
```

Om klienten exponerar MCP-verktyg direkt kan du anropa exempelvis:

```json
{
  "name": "search_afs",
  "arguments": {
    "query": "medicinska kontroller",
    "limit": 5,
    "includeText": true
  }
}
```

## Lokal körning

Installera beroenden:

```bash
npm install
```

Starta utvecklingsservern:

```bash
npm run dev
```

Lokal MCP-endpoint:

```text
http://localhost:3000/api/mcp
```

Lokal health check:

```text
http://localhost:3000/api/health
```

## Testa med MCP Inspector

Kör:

```bash
npx @modelcontextprotocol/inspector@latest http://localhost:3000 undefined
```

Välj transporten `Streamable HTTP` och anslut till:

```text
http://localhost:3000/api/mcp
```

Därifrån kan du lista tools och prova `search_afs`, `search_gdp_docs` och de
andra verktygen.

## Bygga om index

Det behövs inte för vanlig drift, eftersom indexfilerna redan finns i
`generated/`. Bygg bara om index om källmaterialet ändras.

### AFS

Som standard läser scriptet PDF-filerna i `scripts/pdf_sources.json` från
`~/Downloads`.

```bash
npm run build:index
```

Om PDF:erna ligger någon annanstans:

```bash
AFS_PDF_DIR=/path/to/pdfs npm run build:index
```

### GDP

Som standard läser GDP-scriptet från `data/gdp-docs`.

```bash
npm run build:gdp-index
```

Eller ange en explicit källa:

```bash
npm run build:gdp-index -- --source /path/to/Gemensamma-data-projektet-GDP/Dokumentation
```

Det går också att använda miljövariabel:

```bash
GDP_DOCS_DIR=/path/to/Dokumentation npm run build:gdp-index
```

## Kvalitetskontroller

Kör söktester:

```bash
npm run test:search
npm run test:gdp-search
```

Kör TypeScript, build och lint:

```bash
npm run typecheck
npm run build
npm run lint
```

## Driftsättning

Projektet är en Next.js-app med en MCP route på `/api/mcp`.

### Vercel

Rekommenderat för den här servern:

```bash
npm run build
```

Deploya sedan via Vercels GitHub-integration eller CLI:

```bash
npx -p vercel vercel --prod
```

### Railway

Railway fungerar också:

```bash
npm run build
npm run start
```

Railway sätter `PORT` automatiskt, och Next.js läser den.

## Teknisk struktur

```text
app/api/mcp/route.ts       MCP endpoint och tool-definitioner
app/api/health/route.ts    Enkel status-endpoint
src/afs-search.ts          Söklogik för AFS
src/gdp-search.ts          Söklogik för GDP
scripts/extract_pdfs.py    PDF -> AFS corpus
scripts/build_index.ts     AFS corpus -> MiniSearch-index
scripts/build_gdp_corpus.ts GDP docs -> corpus och MiniSearch-index
generated/                 Färdigbyggda runtime-index
```

## Begränsningar

- Svaren är sökresultat ur indexerat källmaterial, inte juridisk rådgivning.
- PDF-extraktion kan missa layoutdetaljer i komplexa tabeller.
- Indexet är bara så aktuellt som de källfiler som senast byggdes in.

## Licens och källmaterial

Koden i detta repo kan användas som en öppen MCP-implementation. Kontrollera
alltid villkor för respektive källmaterial om du återpublicerar eller bygger
vidare på innehållet.
