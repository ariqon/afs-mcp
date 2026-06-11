import fs from "node:fs";
import path from "node:path";
import MiniSearch from "minisearch";
import type { AfsChunk, AfsCorpus } from "../src/afs-types";

type IndexedChunk = AfsChunk & {
  searchText: string;
};

const root = path.resolve(import.meta.dirname, "..");
const corpusPath = path.join(root, "generated", "corpus.json");
const indexPath = path.join(root, "generated", "search-index.json");

const corpus = JSON.parse(fs.readFileSync(corpusPath, "utf8")) as AfsCorpus;

const miniSearch = new MiniSearch<IndexedChunk>({
  fields: ["title", "afsNumber", "heading", "searchText"],
  storeFields: ["id"],
  searchOptions: {
    boost: { title: 2.5, afsNumber: 3, heading: 2, searchText: 1 },
    fuzzy: 0.15,
    prefix: true,
  },
});

miniSearch.addAll(
  corpus.chunks.map((chunk) => ({
    ...chunk,
    searchText: `${chunk.heading ?? ""}\n${chunk.text}`,
  })),
);

fs.writeFileSync(indexPath, JSON.stringify(miniSearch.toJSON()), "utf8");
console.log(`Wrote ${indexPath} for ${corpus.chunks.length} chunks`);
