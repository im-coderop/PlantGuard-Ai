"""Connection test for the AI service.

Run from the project folder:
    .venv\\Scripts\\python.exe -m app.check_ai      (Windows)
    .venv/bin/python -m app.check_ai               (Mac/Linux)
"""
import asyncio
import sys

from . import config
from .ai import AIError, OpenRouterProvider


def mask(key):
    if not key:
        return "(empty - add OPENROUTER_API_KEY to .env)"
    if len(key) < 14:
        return "(looks too short to be a valid key)"
    return f"{key[:8]}...{key[-4:]}"


async def main():
    print("Provider :", config.AI_PROVIDER)
    print("Model    :", config.OPENROUTER_MODEL or "(not set)")
    print("API key  :", mask(config.OPENROUTER_API_KEY))
    try:
        provider = OpenRouterProvider(config.OPENROUTER_API_KEY, config.OPENROUTER_MODEL)
        reply = await provider.converse([{"role": "user", "content": "Reply with the single word OK."}],
                                        "You are a connection test. Reply briefly.")
        print("Result   : SUCCESS. The model replied:", reply[:80])
        return 0
    except AIError as exc:
        print("Result   : FAILED.", exc)
        return 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
