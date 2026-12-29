"""AI provider layer. Gemini and OpenRouter are used in turns; each falls back to the other on failure."""
import base64
import json
import logging
import threading

import httpx

from . import config

log = logging.getLogger("plantguard.ai")

ENDPOINT = "https://openrouter.ai/api/v1/chat/completions"
REPORT_FIELDS = ["overview", "symptoms", "causes", "severity", "treatment", "prevention",
                 "watering", "fertilizer", "sunlight", "recoveryTime", "careTips"]
IDENTIFY_FIELDS = ["status", "plant", "disease", "isHealthy", "confidence", "message"]
UNREACHABLE = "The AI service could not be reached. Please try again."
BAD_REPLY = "The AI returned an unexpected response. Please try again."


def explain_http_error(status, detail, model):
    """Turns an OpenRouter error status into a message the user can act on."""
    if status == 401:
        return "OpenRouter rejected the API key. Check OPENROUTER_API_KEY in .env, then restart the server."
    if status == 402:
        return "This OpenRouter account has no credits left. Use a free model (its name ends in ':free') or add credits."
    if status == 404:
        return f'Model "{model}" is not available for image input. Check OPENROUTER_MODEL in .env. ({detail[:160]})'
    if status == 429:
        return "The free model is busy (rate limit). Wait a minute and try again, or set another model in .env."
    return f"OpenRouter returned an error ({status}). {detail[:200]}".strip()


class AIError(Exception):
    def __init__(self, message, status=502):
        super().__init__(message)
        self.status = status


def parse_json_object(text):
    """Models sometimes wrap JSON in prose or code fences, so take the outermost braces."""
    if not isinstance(text, str):
        raise AIError(BAD_REPLY)
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end < start:
        raise AIError(BAD_REPLY)
    try:
        return json.loads(text[start:end + 1])
    except json.JSONDecodeError:
        raise AIError(BAD_REPLY)


def assert_fields(obj, fields):
    missing = [f for f in fields if f not in obj]
    if missing:
        raise AIError(BAD_REPLY)


class OpenRouterProvider:
    name = "openrouter"

    def __init__(self, api_key, model, timeout=60.0):
        if not api_key:
            raise AIError("AI is not configured. Add your OpenRouter key to .env, then restart.", 503)
        if not model:
            raise AIError("AI is not configured. Set OPENROUTER_MODEL in .env, then restart.", 503)
        self.api_key = api_key
        self.model = model
        self.timeout = timeout

    async def _request(self, messages, json_mode=True, max_tokens=None):
        body = {"model": self.model, "messages": messages, "temperature": 0.2}
        if json_mode:
            body["response_format"] = {"type": "json_object"}
        if max_tokens:
            body["max_tokens"] = max_tokens
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "X-Title": "PlantGuard AI",
        }
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.post(ENDPOINT, json=body, headers=headers)
        except httpx.TimeoutException:
            raise AIError("The AI request timed out. Check your internet connection and try again.")
        except httpx.HTTPError as exc:
            log.error("Could not connect to OpenRouter: %r", exc)
            raise AIError(connection_help(exc))
        if response.status_code >= 400:
            try:
                detail = (response.json().get("error") or {}).get("message", "")
            except (ValueError, AttributeError):
                detail = response.text[:200]
            raise AIError(explain_http_error(response.status_code, str(detail), self.model), 502)
        try:
            data = response.json()
        except ValueError:
            raise AIError(BAD_REPLY)
        choices = data.get("choices") or [{}]
        content = (choices[0].get("message") or {}).get("content")
        if not json_mode:
            if not isinstance(content, str) or not content.strip():
                raise AIError(BAD_REPLY)
            return content.strip()
        return parse_json_object(content)

    async def converse(self, messages, system_prompt):
        return await self._request(
            [{"role": "system", "content": system_prompt}, *messages], json_mode=False, max_tokens=600)

    async def identify_from_image(self, image_bytes, mime_type):
        data_url = f"data:{mime_type};base64," + base64.b64encode(image_bytes).decode("ascii")
        result = await self._request([
            {"role": "system", "content": (
                "You are a plant pathology expert. Look at the leaf image and respond ONLY with a JSON object: "
                '{"status":"success"|"uncertain","plant":string|null,"disease":string|null,"isHealthy":boolean,'
                '"confidence":number between 0 and 1,"message":string}. '
                'Use status "uncertain" with null plant and disease if the image is not a plant leaf, is too unclear, '
                "or you cannot identify it confidently. Never guess.")},
            {"role": "user", "content": [
                {"type": "text", "text": "Identify the plant and any disease shown in this leaf image."},
                {"type": "image_url", "image_url": {"url": data_url}},
            ]},
        ])
        assert_fields(result, IDENTIFY_FIELDS)
        return result

    async def generate_report(self, plant, disease, is_healthy):
        task = (f'Write a healthy-plant care report for {plant}. Focus on maintenance. Severity must be "None" '
                "and the disease-specific lists may be empty."
                if is_healthy else f"Write the care report for {plant} affected by {disease}.")
        result = await self._request([
            {"role": "system", "content": (
                "You are an agronomist writing a clear, practical plant care report. Respond ONLY with a JSON object with "
                "these keys: overview (string), symptoms (string[]), causes (string[]), severity (one of None, Low, Moderate, "
                "High, Critical), treatment (string[]), prevention (string[]), watering (string), fertilizer (string), "
                "sunlight (string), recoveryTime (string), careTips (string[]). Keep each item short and actionable.")},
            {"role": "user", "content": task},
        ])
        assert_fields(result, REPORT_FIELDS)
        return result


def connection_help(exc):
    return (f"Could not connect to OpenRouter ({type(exc).__name__}). Check your internet, firewall, antivirus "
            "or proxy settings. Open http://localhost:5000/api/ai-status to see the details.")


class AlternatingProvider:
    """Takes turns between the configured providers. If the provider whose turn it is fails, the other is tried."""
    name = "both"

    def __init__(self, providers):
        self.providers = providers
        self._turn = 0
        self._lock = threading.Lock()

    def _order(self):
        with self._lock:
            start = self._turn % len(self.providers)
            self._turn += 1
        return self.providers[start:] + self.providers[:start]

    async def _call(self, method, *args):
        last_error = None
        for provider in self._order():
            try:
                return await getattr(provider, method)(*args)
            except AIError as exc:
                log.warning("%s failed, trying the other provider: %s", provider.name, exc)
                last_error = exc
        raise last_error

    async def converse(self, messages, system_prompt):
        return await self._call("converse", messages, system_prompt)

    async def identify_from_image(self, image_bytes, mime_type):
        return await self._call("identify_from_image", image_bytes, mime_type)

    async def generate_report(self, plant, disease, is_healthy):
        return await self._call("generate_report", plant, disease, is_healthy)


_cache = {"signature": None, "provider": None}


def _build_provider():
    choice = config.AI_PROVIDER
    if choice not in ("both", "openrouter", "gemini"):
        raise AIError(f'Unknown AI_PROVIDER "{choice}". Use both, openrouter or gemini.', 503)
    providers = []
    if choice in ("both", "openrouter") and config.OPENROUTER_API_KEY:
        providers.append(OpenRouterProvider(config.OPENROUTER_API_KEY, config.OPENROUTER_MODEL))
    if choice in ("both", "gemini") and config.GEMINI_API_KEY:
        from .gemini import GeminiProvider
        providers.append(GeminiProvider(config.GEMINI_API_KEY, config.GEMINI_MODEL))
    if not providers:
        raise AIError("AI is not configured. Add OPENROUTER_API_KEY and/or GEMINI_API_KEY to .env, then restart.", 503)
    return providers[0] if len(providers) == 1 else AlternatingProvider(providers)


def get_provider():
    signature = (config.AI_PROVIDER, config.OPENROUTER_API_KEY, config.OPENROUTER_MODEL,
                 config.GEMINI_API_KEY, config.GEMINI_MODEL)
    if _cache["signature"] != signature:
        _cache["provider"] = _build_provider()
        _cache["signature"] = signature
    return _cache["provider"]


async def check_openrouter():
    key = config.OPENROUTER_API_KEY
    result = {"provider": "openrouter", "model": config.OPENROUTER_MODEL, "keyConfigured": bool(key),
              "reachable": False, "keyValid": False, "message": ""}
    if not key:
        result["message"] = "No OpenRouter key found. Paste it after OPENROUTER_API_KEY= in .env, then restart server.bat."
        return result
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.get("https://openrouter.ai/api/v1/auth/key",
                                        headers={"Authorization": f"Bearer {key}"})
    except httpx.HTTPError as exc:
        result["message"] = connection_help(exc)
        return result
    result["reachable"] = True
    if response.status_code == 200:
        result["keyValid"] = True
        result["message"] = "OpenRouter is reachable and the key is valid."
    elif response.status_code == 401:
        result["message"] = "OpenRouter says this key is invalid. Create a new key at openrouter.ai and paste it into .env."
    else:
        result["message"] = f"OpenRouter answered with status {response.status_code}."
    return result


async def check_gemini():
    key = config.GEMINI_API_KEY
    result = {"provider": "gemini", "model": config.GEMINI_MODEL, "keyConfigured": bool(key),
              "reachable": False, "keyValid": False, "message": ""}
    if not key:
        result["message"] = "No Gemini key found. Paste it after GEMINI_API_KEY= in .env, then restart server.bat."
        return result
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.get("https://generativelanguage.googleapis.com/v1beta/models", params={"key": key})
    except httpx.HTTPError as exc:
        result["message"] = f"Could not reach Google Gemini ({type(exc).__name__}). Check your internet or firewall."
        return result
    result["reachable"] = True
    if response.status_code == 200:
        result["keyValid"] = True
        result["message"] = "Google Gemini is reachable and the key is valid."
    else:
        result["message"] = f"Gemini answered with status {response.status_code}. Check GEMINI_API_KEY in .env."
    return result


async def check_ai():
    """Used by /api/ai-status: checks every provider that has a key."""
    providers = []
    if config.OPENROUTER_API_KEY:
        providers.append(await check_openrouter())
    if config.GEMINI_API_KEY:
        providers.append(await check_gemini())
    if not providers:
        providers.append({"provider": "none", "keyConfigured": False, "reachable": False, "keyValid": False,
                          "message": "No API key found. Paste OPENROUTER_API_KEY and/or GEMINI_API_KEY into .env, then restart server.bat."})
    return {"providers": providers, "message": " | ".join(p["message"] for p in providers)}