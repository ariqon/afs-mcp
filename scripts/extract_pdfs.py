from __future__ import annotations

import hashlib
import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

try:
    import pdfplumber
except ImportError:
    print("pdfplumber is required. Install with: python3 -m pip install pdfplumber", file=sys.stderr)
    raise

ROOT = Path(__file__).resolve().parents[1]
SOURCES_FILE = ROOT / "scripts" / "pdf_sources.json"
OUT_FILE = ROOT / "generated" / "corpus.json"
PDF_DIR = Path(os.environ.get("AFS_PDF_DIR", Path.home() / "Downloads"))


def normalize_text(text: str) -> str:
    text = text.replace("\x00", " ")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def slugify(value: str) -> str:
    value = value.lower()
    for src, dst in {"å": "a", "ä": "a", "ö": "o", "é": "e", "ü": "u"}.items():
        value = value.replace(src, dst)
    value = re.sub(r"[^a-z0-9]+", "-", value)
    return value.strip("-")


def afs_number(file_name: str, text: str) -> str | None:
    # In "...-andring-i-afs2023-11-afs2024-4", the first number
    # identifies the amended regulation, the second the amendment.
    target = re.search(r"(?:andring|ändring)-i-afs20\d{2}-\d+-", file_name, re.I)
    if target:
        amendment = re.match(r"afs(20\d{2})-(\d+)", file_name[target.end():], re.I)
        if amendment:
            return f"AFS {amendment.group(1)}:{amendment.group(2)}"

    match = re.search(r"afs[-\s]*(20\d{2})[-:\s]*(\d+)", file_name, re.I)
    if match:
        return f"AFS {match.group(1)}:{match.group(2)}"
    match = re.search(r"AFS\s+(20\d{2})[:\s](\d+)", text)
    if match:
        return f"AFS {match.group(1)}:{match.group(2)}"
    return None


def doc_kind(file_name: str) -> str:
    lower = file_name.lower()
    if "konsoliderad" in lower:
        return "consolidated"
    if "andring" in lower or "ändring" in lower:
        return "amendment"
    if "paragrafnyckel" in lower or "upphavda" in lower or "uppha" in lower:
        return "key"
    if "afs2023" in lower:
        return "base"
    return "other"


def title_from(file_name: str, first_text: str, number: str | None) -> str:
    title = Path(file_name).stem
    title = re.sub(r"afs(20\d{2})-(\d+)", r"AFS \1:\2", title)
    title = title.replace("andring", "ändring")
    title = title.replace("gransvarden", "gränsvärden")
    title = title.replace("arbetsmiljon", "arbetsmiljön")
    title = title.replace("arbetsmiljosamordning", "arbetsmiljösamordning")
    title = title.replace("arbetsmiljoarbete", "arbetsmiljöarbete")
    title = title.replace("-", " ")
    title = re.sub(r"\s+", " ", title).strip()
    if title:
        title = title[0].upper() + title[1:]
    if number:
        compact_number = number.replace(" ", "")
        compact_title = title.replace(" ", "")
        if compact_number not in compact_title:
            title = f"{title} ({number})"
    return title or re.sub(r"\s+", " ", first_text[:80]).strip()


def heading_from(text: str) -> str | None:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    for line in lines[:10]:
        if re.match(r"^(\d+\s*kap\.|[0-9]+\s*§|Bilaga\s+\d+)", line, re.I):
            return re.sub(r"\s+", " ", line)
    for line in lines[:4]:
        if 8 <= len(line) <= 120 and not line.endswith("."):
            return re.sub(r"\s+", " ", line)
    return None


def chunk_pages(doc_id: str, title: str, number: str | None, pages: list[dict]) -> list[dict]:
    chunks: list[dict] = []
    current_text: list[str] = []
    start_page = 1
    current_size = 0
    max_chars = 2600

    for page in pages:
        page_text = page["text"]
        if not page_text:
            continue
        if current_text and current_size + len(page_text) > max_chars:
            text = normalize_text("\n\n".join(current_text))
            chunks.append(
                {
                    "id": f"{doc_id}#chunk-{len(chunks) + 1:04d}",
                    "documentId": doc_id,
                    "title": title,
                    "afsNumber": number,
                    "pageStart": start_page,
                    "pageEnd": page["page"] - 1,
                    "heading": heading_from(text),
                    "text": text,
                }
            )
            current_text = []
            current_size = 0
            start_page = page["page"]

        current_text.append(page_text)
        current_size += len(page_text)

    if current_text:
        text = normalize_text("\n\n".join(current_text))
        chunks.append(
            {
                "id": f"{doc_id}#chunk-{len(chunks) + 1:04d}",
                "documentId": doc_id,
                "title": title,
                "afsNumber": number,
                "pageStart": start_page,
                "pageEnd": pages[-1]["page"],
                "heading": heading_from(text),
                "text": text,
            }
        )

    return chunks


# These IDs were published before the amendment number parser was fixed.
# Keep existing citations resolvable across full corpus rebuilds.
PUBLISHED_AMENDMENT_IDS = {
    "AFS 2024:1": "afs2023-3-amendment",
    "AFS 2024:2": "afs2023-4-amendment",
    "AFS 2024:3": "afs2023-10-amendment",
    "AFS 2024:4": "afs2023-11-amendment",
}


def extract_pdf(path: Path) -> tuple[dict, list[dict]]:
    with pdfplumber.open(path) as pdf:
        pages = [
            {
                "page": index,
                "text": normalize_text(page.extract_text(x_tolerance=1, y_tolerance=3) or ""),
            }
            for index, page in enumerate(pdf.pages, start=1)
        ]

    joined_head = "\n".join(page["text"] for page in pages[:3])
    number = afs_number(path.name, joined_head)
    base_id = slugify(number.replace(" ", "").replace(":", "-")) if number else slugify(path.stem)
    suffix = doc_kind(path.name)
    doc_id = f"{base_id}-{suffix}" if suffix in {"consolidated", "amendment", "key"} else base_id
    if not number:
        doc_id = slugify(path.stem)

    if suffix == "amendment" and number:
        doc_id = PUBLISHED_AMENDMENT_IDS.get(number, doc_id)

    document = {
        "id": doc_id,
        "title": title_from(path.name, joined_head, number),
        "afsNumber": number,
        "fileName": path.name,
        "pages": len(pages),
        "kind": suffix,
    }
    return document, chunk_pages(doc_id, document["title"], number, pages)


def main() -> None:
    sources = [
        path if path.is_absolute() else PDF_DIR / path
        for path in (Path(value) for value in json.loads(SOURCES_FILE.read_text()))
    ]
    missing = [str(path) for path in sources if not path.exists()]
    if missing:
        print("Missing source PDFs:", *missing, sep="\n- ", file=sys.stderr)
        sys.exit(1)

    documents = []
    chunks = []
    seen_ids: dict[str, int] = {}

    for source in sources:
        document, doc_chunks = extract_pdf(source)
        count = seen_ids.get(document["id"], 0)
        if count:
            old_id = document["id"]
            digest = hashlib.sha1(source.name.encode("utf-8")).hexdigest()[:8]
            document["id"] = f"{old_id}-{digest}"
            for chunk in doc_chunks:
                chunk["id"] = chunk["id"].replace(old_id, document["id"])
                chunk["documentId"] = document["id"]
        seen_ids[document["id"]] = count + 1
        documents.append(document)
        chunks.extend(doc_chunks)

    OUT_FILE.write_text(
        json.dumps(
            {
                "generatedAt": datetime.now(timezone.utc).isoformat(),
                "documents": documents,
                "chunks": chunks,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"Wrote {OUT_FILE} with {len(documents)} documents and {len(chunks)} chunks")


if __name__ == "__main__":
    main()
