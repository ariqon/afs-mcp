import unittest

from extract_pdfs import afs_number


class AmendmentTests(unittest.TestCase):
    def test_amended_regulation_first(self):
        for i, base in enumerate((3, 4, 10, 11), start=1):
            name = f"regel-andring-i-afs2023-{base}-afs2024-{i}.pdf"
            with self.subTest(name=name):
                self.assertEqual(afs_number(name, ""), f"AFS 2024:{i}")

    def test_amendment_first(self):
        name = "regel-afs2025-8-andring-i-afs2023-13.pdf"
        self.assertEqual(afs_number(name, ""), "AFS 2025:8")

    def test_consolidated(self):
        self.assertEqual(afs_number("regel-afs2023-13-konsoliderad.pdf", ""), "AFS 2023:13")

    def test_text_fallback(self):
        self.assertEqual(afs_number("regel.pdf", "AFS 2024:2"), "AFS 2024:2")


if __name__ == "__main__":
    unittest.main()
