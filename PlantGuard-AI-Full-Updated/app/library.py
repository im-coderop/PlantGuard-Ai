"""Built-in demo library, read from the demo-images folder. Labels come from filenames only."""
import re
import urllib.parse

from . import config
from .parser import parse_demo_label

IMAGE_FILE = re.compile(r"\.(jpe?g|png|webp)$", re.IGNORECASE)


def list_library():
    if not config.DEMO_DIR.is_dir():
        return []
    items = []
    for path in config.DEMO_DIR.iterdir():
        if not path.is_file() or not IMAGE_FILE.search(path.name):
            continue
        label = parse_demo_label(path.name)
        if label:
            items.append({
                "id": path.name,
                "image": "/demo-images/" + urllib.parse.quote(path.name),
                **label,
            })
    items.sort(key=lambda i: (i["plant"].lower(), i["disease"].lower()))
    return items


def get_library_item(item_id):
    return next((item for item in list_library() if item["id"] == item_id), None)
