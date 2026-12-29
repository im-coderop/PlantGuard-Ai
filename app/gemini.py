"""Google Gemini provider (free tier, no credits needed). Same interface as OpenRouterProvider."""
import base64
import json
import logging

import httpx

from .ai import AIError, BAD_REPLY, REPORT_FIELDS, IDENTIFY_FIELDS, assert_fields, parse_json_object

log = logging.getLogger("plantguard.gemini")
BASE = "https://generativelanguage.googleapis.com/v1beta"


def explain_gemini_error(status, detail, model):
    if status in (400, 403):
        return ("Gemini rejected the request. Check GEMINI_API_KEY in .env (create a free key at "
                f"aistudio.google.com). {detail[:160]}").strip()
    if status == 404:
        return f'Gemini model "{model}" was not found. Set GEMINI_MODEL in .env to gemini-3.5-flash-lite.'
    if status == 429:
        return "Gemini free limit reached for now. Wait a minute and try again."
    return f"Gemini returned an error ({status}). {detail[:200]}".strip()


class GeminiProvider:
    name = "gemini"

    def __init__(self, api_key, model, timeout=60.0):
        if not api_key:
            raise AIError("AI is not configured. Add GEMINI_API_KEY to .env, then restart.", 503)
        self.api_key = api_key
        self.model = model or "gemini-3.5-flash-lite"
        self.timeout = timeout

    async def _generate(self, system, contents, json_mode=True, max_tokens=None):
        body = {"contents": contents, "generationConfig": {"temperature": 0.2}}
        if system:
            body["systemInstruction"] = {"parts": [{"text": system}]}
        if json_mode:
            body["generationConfig"]["responseMimeType"] = "application/json"
        if max_tokens:
            body["generationConfig"]["maxOutputTokens"] = max_tokens
        url = f"{BASE}/models/{self.model}:generateContent"
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.post(url, params={"key": self.api_key}, json=body)
        except httpx.TimeoutException:
            raise AIError("The AI request timed out. Check your internet connection and try again.")
        except httpx.HTTPError as exc:
            log.error("Could not connect to Gemini: %r", exc)
            raise AIError(f"Could not connect to Google Gemini ({type(exc).__name__}). Check your internet, "
                          "firewall, antivirus or proxy settings.")
        if response.status_code >= 400:
            try:
                detail = (response.json().get("error") or {}).get("message", "")
            except (ValueError, AttributeError):
                detail = response.text[:200]
            raise AIError(explain_gemini_error(response.status_code, str(detail), self.model), 502)
        try:
            data = response.json()
            text = data["candidates"][0]["content"]["parts"][0]["text"]
        except (ValueError, KeyError, IndexError, TypeError):
            raise AIError(BAD_REPLY)
        if not json_mode:
            if not text.strip():
                raise AIError(BAD_REPLY)
            return text.strip()
        return parse_json_object(text)

    async def converse(self, messages, system_prompt):
        contents = [{"role": "model" if m["role"] == "assistant" else "user",
                     "parts": [{"text": m["content"]}]} for m in messages]
        return await self._generate(system_prompt, contents, json_mode=False, max_tokens=600)

    async def identify_from_image(self, image_bytes, mime_type):
        system = ("You are a plant pathology expert. Look at the leaf image and respond ONLY with a JSON object: "
                  '{"status":"success"|"uncertain","plant":string|null,"disease":string|null,"isHealthy":boolean,'
                  '"confidence":number between 0 and 1,"message":string}. '
                  'Use status "uncertain" with null plant and disease if the image is not a plant leaf, is too unclear, '
                  "or you cannot identify it confidently. Never guess.")
        contents = [{"role": "user", "parts": [
            {"text": "Identify the plant and any disease shown in this leaf image."},
            {"inline_data": {"mime_type": mime_type, "data": base64.b64encode(image_bytes).decode("ascii")}},
        ]}]
        result = await self._generate(system, contents)
        assert_fields(result, IDENTIFY_FIELDS)
        return result

    async def generate_report(self, plant, disease, is_healthy):
        system = ("You are an agronomist writing a clear, practical plant care report. Respond ONLY with a JSON object with "
                  "these keys: overview (string), symptoms (string[]), causes (string[]), severity (one of None, Low, Moderate, "
                  "High, Critical), treatment (string[]), prevention (string[]), watering (string), fertilizer (string), "
                  "sunlight (string), recoveryTime (string), careTips (string[]). Keep each item short and actionable.")
        task = (f'Write a healthy-plant care report for {plant}. Focus on maintenance. Severity must be "None" '
                "and the disease-specific lists may be empty."
                if is_healthy else f"Write the care report for {plant} affected by {disease}.")
        result = await self._generate(system, [{"role": "user", "parts": [{"text": task}]}])
        assert_fields(result, REPORT_FIELDS)
        return result
