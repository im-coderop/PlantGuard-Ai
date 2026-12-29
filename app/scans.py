"""Scan history kept in server memory (latest 100). No database; resets when the server restarts."""
import threading
import time
from collections import Counter
from datetime import date, datetime, timedelta

MAX_SCANS = 100
DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

_lock = threading.Lock()
_records = []  # oldest first
_images = {}   # id -> (bytes, mime_type)
_counter = 0


def _public(record):
    return {**record, "imageUrl": f"/api/scans/{record['_id']}/image"}


def save_scan(image_bytes, mime_type, original_name, result):
    global _counter
    with _lock:
        _counter += 1
        record = {
            "_id": f"{int(time.time() * 1000)}-{_counter}",
            "mode": result["mode"],
            "plant": result["plant"],
            "disease": result["disease"],
            "isHealthy": bool(result["isHealthy"]),
            "severity": result["report"].get("severity"),
            "confidence": result.get("confidence"),
            "report": result["report"],
            "originalFileName": original_name,
            "createdAt": datetime.now().isoformat(timespec="milliseconds"),
        }
        _records.append(record)
        _images[record["_id"]] = (image_bytes, mime_type)
        while len(_records) > MAX_SCANS:
            _images.pop(_records.pop(0)["_id"], None)
        return _public(record)


def list_scans(q=None, plant=None, status=None, sort=None):
    with _lock:
        out = list(_records)
    if plant:
        out = [s for s in out if s["plant"] == plant]
    if status == "healthy":
        out = [s for s in out if s["isHealthy"]]
    elif status == "diseased":
        out = [s for s in out if not s["isHealthy"]]
    if q:
        needle = q.lower()
        out = [s for s in out if any(needle in (s.get(k) or "").lower()
                                     for k in ("plant", "disease", "originalFileName"))]
    out.sort(key=lambda s: s["createdAt"], reverse=(sort != "oldest"))
    return [_public(s) for s in out[:200]]


def get_scan(scan_id):
    with _lock:
        record = next((s for s in _records if s["_id"] == scan_id), None)
    return _public(record) if record else None


def get_image(scan_id):
    with _lock:
        return _images.get(scan_id)


def delete_scan(scan_id):
    with _lock:
        index = next((i for i, s in enumerate(_records) if s["_id"] == scan_id), None)
        if index is None:
            return False
        _records.pop(index)
        _images.pop(scan_id, None)
        return True


def clear_scans():
    with _lock:
        _records.clear()
        _images.clear()


def dashboard():
    with _lock:
        records = list(_records)
    total = len(records)
    healthy = sum(1 for s in records if s["isHealthy"])
    by_plant = Counter(s["plant"] for s in records).most_common(8)
    by_disease = Counter(s["disease"] for s in records if not s["isHealthy"]).most_common(8)

    per_day = Counter(datetime.fromisoformat(s["createdAt"]).date() for s in records)
    today = date.today()
    weekly = []
    for offset in range(6, -1, -1):
        day = today - timedelta(days=offset)
        weekly.append({"day": DAYS[day.weekday()], "date": day.isoformat(), "count": per_day.get(day, 0)})

    return {
        "totalScans": total,
        "healthyScans": healthy,
        "diseasedScans": total - healthy,
        "topDisease": {"name": by_disease[0][0], "count": by_disease[0][1]} if by_disease else None,
        "byPlant": [{"name": n, "value": v} for n, v in by_plant],
        "byDisease": [{"name": n, "value": v} for n, v in by_disease],
        "weekly": weekly,
        "recent": [_public(s) for s in reversed(records[-6:])],
    }
