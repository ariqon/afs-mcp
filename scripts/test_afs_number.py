import unittest

from pathlib import Path
from unittest.mock import patch

from extract_pdfs import afs_number, extract_pdf


class AmendmentTests(unittest.TestCase):
    def test_amended_regulation_first(self):
        for i, base in enumerate((3, 4, 10, 11), start=1):
            name = f"regel-andring-i-afs2023-{base}-afs2024-{i}.pdf"
            with self.subTest(name=name):
                self.assertEqual(afs_number(name, ""), f"AFS 2024:{i}")

    @patch("extract_pdfs.pdfplumber.open")
    def test_reimport_preserves_published_ids(self, open_pdf):
        page = open_pdf.return_value.__enter__.return_value.pages[0]
        open_pdf.return_value.__enter__.return_value.pages = [page]
        for i, base in enumerate((3, 4, 10, 11), start=1):
            number = f"AFS 2024:{i}"
            page.extract_text.return_value = number + "\nFöreskrift om ändring"
            path = Path(f"regel-andring-i-afs2023-{base}-afs2024-{i}.pdf")
            doc, chunks = extract_pdf(path)
            expected = f"afs2023-{base}-amendment"
            self.assertEqual(doc["id"], expected)
            self.assertEqual(doc["afsNumber"], number)
            self.assertEqual(chunks[0]["id"], expected + "#chunk-0001")
            self.assertEqual(chunks[0]["afsNumber"], number)

    def test_amendment_first(self):
        name = "regel-afs2025-8-andring-i-afs2023-13.pdf"
        self.assertEqual(afs_number(name, ""), "AFS 2025:8")

    def test_consolidated(self):
        self.assertEqual(afs_number("regel-afs2023-13-konsoliderad.pdf", ""), "AFS 2023:13")

    def test_text_fallback(self):
        self.assertEqual(afs_number("regel.pdf", "AFS 2024:2"), "AFS 2024:2")


if __name__ == "__main__":
    unittest.main()
