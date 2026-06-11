import { getCorpusStats, listDocuments, searchAfs } from "../src/afs-search";

const stats = getCorpusStats();
console.log("Corpus:", stats);
console.log("Documents containing medicinska:", listDocuments("medicinska").length);

const queries = ["systematiskt arbetsmiljöarbete", "medicinska kontroller", "luftvägsexponering"];

for (const query of queries) {
  const hits = searchAfs({ query, limit: 3, includeText: false });
  console.log(`\nQuery: ${query}`);
  for (const hit of hits) {
    console.log(`- ${hit.chunkId} | ${hit.afsNumber ?? "no AFS"} | pages ${hit.pages} | score ${hit.score}`);
  }
}
