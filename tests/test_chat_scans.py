import asyncio
import unittest

from app import chat, scans


class ChatTests(unittest.TestCase):
    def test_valid_request_keeps_context(self):
        value, err = chat.validate_chat_request({
            "messages": [{"role": "user", "content": "  Why yellow? "}],
            "context": {"plant": "Tomato", "disease": "Early Blight", "isHealthy": False}})
        self.assertIsNone(err)
        self.assertEqual(value["messages"][0]["content"], "Why yellow?")
        self.assertEqual(value["context"]["plant"], "Tomato")

    def test_rejects_bad_requests(self):
        bad = [
            {}, {"messages": []}, {"messages": [{"role": "system", "content": "x"}]},
            {"messages": [{"role": "user", "content": "x" * 2001}]},
            {"messages": [{"role": "assistant", "content": "hi"}]},
            {"messages": [{"role": "user", "content": "a"}] * 21},
        ]
        for body in bad:
            self.assertIsNotNone(chat.validate_chat_request(body)[1], body)

    def test_system_prompt_ties_to_plant(self):
        p = chat.system_prompt({"plant": "Potato", "disease": "Late Blight", "isHealthy": False})
        self.assertIn("Potato affected by Late Blight", p)
        self.assertIn("same plant", p)

    def test_answer_uses_provider(self):
        class Fake:
            async def converse(self, messages, system):
                return f"ok:{messages[-1]['content']}:{'Potato' in system}"
        value, _ = chat.validate_chat_request({"messages": [{"role": "user", "content": "Fertilizer?"}],
                                               "context": {"plant": "Potato", "disease": "x", "isHealthy": False}})
        self.assertEqual(asyncio.run(chat.answer_chat(value, Fake())), "ok:Fertilizer?:True")


class ScanTests(unittest.TestCase):
    def setUp(self):
        scans.clear_scans()

    def result(self, plant, disease, healthy=False):
        return {"mode": "demo", "plant": plant, "disease": disease, "isHealthy": healthy,
                "confidence": None, "report": {"severity": "Moderate"}}

    def test_save_list_get_delete(self):
        a = scans.save_scan(b"img", "image/jpeg", "Tomato_Early_Blight.jpg", self.result("Tomato", "Early Blight"))
        scans.save_scan(b"img", "image/jpeg", "Grape.jpg", self.result("Grape", "Healthy", True))
        self.assertEqual(len(scans.list_scans()), 2)
        self.assertEqual(len(scans.list_scans(status="healthy")), 1)
        self.assertEqual(len(scans.list_scans(q="grape")), 1)
        self.assertEqual(scans.get_scan(a["_id"])["disease"], "Early Blight")
        self.assertEqual(scans.get_image(a["_id"]), (b"img", "image/jpeg"))
        self.assertTrue(scans.delete_scan(a["_id"]))
        self.assertIsNone(scans.get_scan(a["_id"]))
        self.assertFalse(scans.delete_scan("missing"))

    def test_dashboard_counts(self):
        scans.save_scan(b"i", "image/jpeg", "a.jpg", self.result("Tomato", "Early Blight"))
        scans.save_scan(b"i", "image/jpeg", "b.jpg", self.result("Tomato", "Early Blight"))
        scans.save_scan(b"i", "image/jpeg", "c.jpg", self.result("Grape", "Healthy", True))
        d = scans.dashboard()
        self.assertEqual((d["totalScans"], d["healthyScans"], d["diseasedScans"]), (3, 1, 2))
        self.assertEqual(d["topDisease"], {"name": "Early Blight", "count": 2})
        self.assertEqual(len(d["weekly"]), 7)
        self.assertEqual(d["weekly"][-1]["count"], 3)

    def test_keeps_latest_100(self):
        for _ in range(105):
            scans.save_scan(b"i", "image/jpeg", "a.jpg", self.result("Tomato", "Early Blight"))
        self.assertEqual(scans.dashboard()["totalScans"], 100)


if __name__ == "__main__":
    unittest.main()
