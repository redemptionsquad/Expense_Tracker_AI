import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import categorizer


def make_transaction(description, amount=-100.0):
    return {
        "description": description,
        "amount": amount,
        "category": "Others",
        "confidence": 40,
        "needsReview": True,
        "categorizationSource": "unknown",
    }


class CategorizerCacheTests(unittest.TestCase):
    def setUp(self):
        self.original_llm = categorizer._call_llm_with_fallback

    def tearDown(self):
        categorizer._call_llm_with_fallback = self.original_llm

    def test_external_cache_wins_over_keyword_rules(self):
        cache = {"swiggy food": "Travel"}
        transactions, updates = categorizer.categorize_transactions_batch(
            [make_transaction("SWIGGY FOOD")],
            {},
            cache=cache,
            collect_updates=True,
        )

        self.assertEqual(transactions[0]["category"], "Travel")
        self.assertEqual(transactions[0]["categorizationSource"], "cache")
        self.assertEqual(updates, {})

    def test_explicit_user_correction_to_others_is_honored(self):
        transactions, _ = categorizer.categorize_transactions_batch(
            [make_transaction("SWIGGY FOOD")],
            {},
            cache={"swiggy food": "Others"},
            collect_updates=True,
        )

        self.assertEqual(transactions[0]["category"], "Others")
        self.assertEqual(transactions[0]["categorizationSource"], "cache")
        self.assertEqual(transactions[0]["confidence"], 100)

    def test_ai_guess_of_others_is_not_persisted(self):
        categorizer._call_llm_with_fallback = lambda *args, **kwargs: '{"0": "Others"}'
        cache = {}
        transactions, updates = categorizer.categorize_transactions_batch(
            [make_transaction("UNKNOWN STORE")],
            {},
            cache=cache,
            collect_updates=True,
        )

        self.assertEqual(transactions[0]["category"], "Others")
        self.assertEqual(transactions[0]["categorizationSource"], "ai")
        self.assertEqual(updates, {})
        self.assertEqual(cache, {})

    def test_valid_ai_category_is_persisted(self):
        categorizer._call_llm_with_fallback = lambda *args, **kwargs: '{"0": "Shopping"}'
        cache = {}
        transactions, updates = categorizer.categorize_transactions_batch(
            [make_transaction("UNKNOWN STORE")],
            {},
            cache=cache,
            collect_updates=True,
        )

        self.assertEqual(transactions[0]["category"], "Shopping")
        self.assertEqual(updates, {"unknown store": "Shopping"})
        self.assertEqual(cache, {"unknown store": "Shopping"})

    def test_invalid_ai_category_is_ignored(self):
        categorizer._call_llm_with_fallback = lambda *args, **kwargs: '{"0": "Not A Category"}'
        cache = {}
        transactions, updates = categorizer.categorize_transactions_batch(
            [make_transaction("UNKNOWN STORE")],
            {},
            cache=cache,
            collect_updates=True,
        )

        self.assertEqual(transactions[0]["category"], "Others")
        self.assertEqual(transactions[0]["categorizationSource"], "unknown")
        self.assertEqual(updates, {})
        self.assertEqual(cache, {})


if __name__ == "__main__":
    unittest.main()
