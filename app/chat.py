"""Plant Doctor chat: request validation and a plant-aware system prompt."""
from .ai import get_provider

MAX_MESSAGES = 20
MAX_CHARS = 2000
MAX_LABEL = 80


def validate_chat_request(body):
    """Returns (value, None) or (None, error_message)."""
    messages = body.get("messages") if isinstance(body, dict) else None
    if not isinstance(messages, list) or not (1 <= len(messages) <= MAX_MESSAGES):
        return None, f"Send between 1 and {MAX_MESSAGES} messages."
    for m in messages:
        ok = (isinstance(m, dict) and m.get("role") in ("user", "assistant")
              and isinstance(m.get("content"), str) and m["content"].strip()
              and len(m["content"]) <= MAX_CHARS)
        if not ok:
            return None, f"Each message needs a role and text under {MAX_CHARS:,} characters."
    if messages[-1]["role"] != "user":
        return None, "The last message must be from the user."

    context = None
    ctx = body.get("context")
    if isinstance(ctx, dict) and isinstance(ctx.get("plant"), str) and ctx["plant"].strip():
        disease = ctx.get("disease") if isinstance(ctx.get("disease"), str) else ""
        context = {"plant": ctx["plant"].strip()[:MAX_LABEL], "disease": disease.strip()[:MAX_LABEL],
                   "isHealthy": bool(ctx.get("isHealthy"))}

    return {"messages": [{"role": m["role"], "content": m["content"].strip()} for m in messages],
            "context": context}, None


def system_prompt(context):
    base = ("You are PlantGuard AI's Plant Doctor, a friendly and practical plant health expert. "
            "Give clear, actionable advice in plain text, using short paragraphs or simple numbered steps. "
            "Keep answers under 200 words unless the user asks for more detail. "
            "If a question is unrelated to plants or gardening, politely say you only help with plant care.")
    if not context:
        return (base + " No plant has been identified in this chat yet. If the user describes symptoms, "
                "help them and suggest uploading a photo for a diagnosis.")
    if context["isHealthy"]:
        status = f"The plant under discussion was identified as a healthy {context['plant']}."
    else:
        status = f"The plant under discussion was identified as {context['plant']} affected by {context['disease']}."
    return (f"{base} {status} Treat every follow-up question as being about this same plant "
            "unless the user clearly changes the subject.")


async def answer_chat(value, provider=None):
    provider = provider or get_provider()
    return await provider.converse(value["messages"], system_prompt(value["context"]))
