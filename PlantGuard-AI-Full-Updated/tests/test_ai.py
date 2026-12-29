import unittest

from app.ai import explain_http_error


class ErrorMessageTests(unittest.TestCase):
    def test_bad_key(self):
        self.assertIn("API key", explain_http_error(401, "", "m"))

    def test_no_credits(self):
        self.assertIn("no credits", explain_http_error(402, "", "m"))

    def test_model_not_found_names_the_model(self):
        self.assertIn("some/model", explain_http_error(404, "no endpoints", "some/model"))

    def test_rate_limit(self):
        self.assertIn("rate limit", explain_http_error(429, "", "m"))


if __name__ == "__main__":
    unittest.main()


class AiStatusTests(unittest.TestCase):
    def test_missing_key_gives_clear_instruction(self):
        import asyncio
        from app import config
        from app.ai import check_ai
        original = config.OPENROUTER_API_KEY
        config.OPENROUTER_API_KEY = ""
        try:
            status = asyncio.run(check_ai())
        finally:
            config.OPENROUTER_API_KEY = original
        self.assertFalse(status["keyConfigured"])
        self.assertIn(".env", status["message"])


class GeminiTests(unittest.TestCase):
    def test_gemini_error_messages(self):
        from app.gemini import explain_gemini_error
        self.assertIn("GEMINI_API_KEY", explain_gemini_error(400, "API key not valid", "m"))
        self.assertIn("free limit", explain_gemini_error(429, "", "m"))

    def test_provider_selected_by_setting(self):
        from app import config
        from app.ai import get_provider
        from app.gemini import GeminiProvider
        original = (config.AI_PROVIDER, config.GEMINI_API_KEY)
        config.AI_PROVIDER, config.GEMINI_API_KEY = "gemini", "k"
        try:
            self.assertIsInstance(get_provider(), GeminiProvider)
        finally:
            config.AI_PROVIDER, config.GEMINI_API_KEY = original
