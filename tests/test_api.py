import unittest

from fastapi.testclient import TestClient

from app.main import app


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_library_lists_all_demo_images(self):
        items = self.client.get("/api/library").json()
        self.assertEqual(len(items), 30)
        self.assertTrue(items[0]["image"].startswith("/demo-images/"))

    def test_library_item_404(self):
        self.assertEqual(self.client.get("/api/library/none.jpg").status_code, 404)

    def test_demo_image_is_served(self):
        name = self.client.get("/api/library").json()[0]["id"]
        self.assertEqual(self.client.get("/demo-images/" + name.replace(" ", "%20")).status_code, 200)

    def test_analyze_validation(self):
        r = self.client.post("/api/analyze")
        self.assertEqual(r.status_code, 400)
        r = self.client.post("/api/analyze", files={"image": ("a.txt", b"x", "text/plain")})
        self.assertEqual(r.status_code, 400)

    def test_chat_and_report_validation(self):
        self.assertEqual(self.client.post("/api/chat", json={}).status_code, 400)
        self.assertEqual(self.client.post("/api/reports", json={}).status_code, 400)

    def test_dashboard_and_history_shape(self):
        d = self.client.get("/api/dashboard").json()
        for key in ("totalScans", "healthyScans", "diseasedScans", "weekly", "recent", "byPlant"):
            self.assertIn(key, d)
        self.assertEqual(self.client.get("/api/scans").status_code, 200)

    def test_frontend_is_served(self):
        self.assertIn("PlantGuard", self.client.get("/").text)


if __name__ == "__main__":
    unittest.main()
