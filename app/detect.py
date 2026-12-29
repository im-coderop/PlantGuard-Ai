"""Hybrid detection: a clear filename label skips image analysis; anything else uses vision."""
from . import config
from .ai import get_provider
from .parser import parse_demo_label


async def analyze_upload(image_bytes, mime_type, filename, provider=None):
    provider = provider or get_provider()

    label = parse_demo_label(filename)
    if label:
        report = await provider.generate_report(plant=label["plant"], disease=label["disease"],
                                                is_healthy=label["isHealthy"])
        return {"mode": "demo", "status": "success", **label, "confidence": None, "report": report}

    vision = await provider.identify_from_image(image_bytes, mime_type)
    confidence = vision.get("confidence")
    confident = (vision.get("status") == "success" and vision.get("plant") and vision.get("disease")
                 and isinstance(confidence, (int, float)) and confidence >= config.VISION_CONFIDENCE_THRESHOLD)
    if not confident:
        return {"mode": "vision", "status": "uncertain", "confidence": confidence,
                "message": vision.get("message") or "Unable to confidently identify a plant disease from this image."}

    is_healthy = bool(vision.get("isHealthy")) or vision["disease"].lower() == "healthy"
    report = await provider.generate_report(plant=vision["plant"], disease=vision["disease"], is_healthy=is_healthy)
    return {"mode": "vision", "status": "success", "plant": vision["plant"], "disease": vision["disease"],
            "isHealthy": is_healthy, "confidence": confidence, "report": report}