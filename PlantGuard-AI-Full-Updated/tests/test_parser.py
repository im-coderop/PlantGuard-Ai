import unittest
from pathlib import Path

from app.config import DEMO_DIR
from app.parser import parse_demo_label

EXPECTED = {"plant": "Tomato", "disease": "Early Blight", "isHealthy": False}


class ParserTests(unittest.TestCase):
    def test_all_demo_files_parse(self):
        files = [p.name for p in Path(DEMO_DIR).iterdir() if p.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp")]
        self.assertEqual(len(files), 30)
        for name in files:
            self.assertIsNotNone(parse_demo_label(name), name)

    def test_malformed_corn_name(self):
        r = parse_demo_label("Corn northern leaf blightCorn_Northern_Leaf_Blight.jpg")
        self.assertEqual((r["plant"], r["disease"]), ("Corn", "Northern Leaf Blight"))

    def test_repeated_plant_and_multiword_disease(self):
        self.assertEqual(parse_demo_label("Apple_Apple_Scab.jpg")["disease"], "Apple Scab")
        self.assertEqual(parse_demo_label("Apple_Cedar_Apple_Rust.jpg")["disease"], "Cedar Apple Rust")

    def test_compact_plant_name(self):
        r = parse_demo_label("BellPepper_Bacterial_Spot.jpg")
        self.assertEqual((r["plant"], r["disease"]), ("Bell Pepper", "Bacterial Spot"))

    def test_file_manager_noise_is_ignored(self):
        variants = [
            "Tomato_Early_Blight.jpg", "Tomato_Early_Blight_2.jpg", "Tomato_Early_Blight (1).jpg",
            "Tomato_Early_Blight-copy.jpg", "Tomato_Early_Blight-final.jpg", "Tomato_Early_Blight [3].jpg",
            "Tomato Early Blight.jpg", "Tomato_Early_Blight_copy_2.jpg", "Tomato_Early_Blight-final (1).jpeg",
            "Tomato_Early_Blight - Copy.png",
        ]
        for name in variants:
            self.assertEqual(parse_demo_label(name), EXPECTED, name)

    def test_healthy_label(self):
        self.assertTrue(parse_demo_label("Grape_Healthy.jpg")["isHealthy"])

    def test_unclear_names_go_to_vision(self):
        for name in ["IMG_1234.jpg", "photo.jpg", "image.png", "image_1.png", "Tomato_2.jpg", "Tomato_Leaf.jpg", "Unknown.jpg"]:
            self.assertIsNone(parse_demo_label(name), name)


if __name__ == "__main__":
    unittest.main()
