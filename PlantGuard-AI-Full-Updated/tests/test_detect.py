import asyncio
import unittest

from app.detect import analyze_upload


class FakeProvider:
    def __init__(self, vision=None):
        self.vision = {"status": "success", "plant": None, "disease": None, "isHealthy": False,
                       "confidence": 0.9, "message": ""} if vision is None else vision
        self.identify_calls = 0
        self.reports = []

    async def identify_from_image(self, data, mime):
        self.identify_calls += 1
        return self.vision

    async def generate_report(self, plant, disease, is_healthy):
        self.reports.append((plant, disease, is_healthy))
        return {"severity": "Low", "overview": "ok"}


def run(coro):
    return asyncio.run(coro)


class DetectionTests(unittest.TestCase):
    def test_clear_demo_filename_skips_vision(self):
        p = FakeProvider()
        r = run(analyze_upload(b"x", "image/jpeg", "Tomato_Early_Blight.jpg", provider=p))
        self.assertEqual(p.identify_calls, 0)
        self.assertEqual(p.reports, [("Tomato", "Early Blight", False)])
        self.assertEqual(r["mode"], "demo")

    def test_unclear_filename_uses_vision(self):
        p = FakeProvider({"status": "success", "plant": "Tomato", "disease": "Late Blight",
                          "isHealthy": False, "confidence": 0.92, "message": ""})
        r = run(analyze_upload(b"x", "image/jpeg", "IMG_1234.jpg", provider=p))
        self.assertEqual(p.identify_calls, 1)
        self.assertEqual(r["mode"], "vision")
        self.assertEqual(r["status"], "success")
        self.assertEqual(p.reports, [("Tomato", "Late Blight", False)])

    def test_low_confidence_is_uncertain(self):
        p = FakeProvider({"status": "success", "plant": "Tomato", "disease": "Late Blight",
                          "isHealthy": False, "confidence": 0.3, "message": ""})
        r = run(analyze_upload(b"x", "image/jpeg", "photo.jpg", provider=p))
        self.assertEqual(r["status"], "uncertain")
        self.assertEqual(p.reports, [])

    def test_model_uncertain_is_not_guessed(self):
        p = FakeProvider({"status": "uncertain", "plant": None, "disease": None, "isHealthy": False,
                          "confidence": 0.1, "message": "Not a leaf."})
        r = run(analyze_upload(b"x", "image/png", "image.png", provider=p))
        self.assertEqual((r["status"], r["message"]), ("uncertain", "Not a leaf."))


if __name__ == "__main__":
    unittest.main()
