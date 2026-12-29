"""Reads a plant and disease name from an uploaded filename (Demo Mode)."""
import os
import re

KNOWN_PLANTS = [
    "Apple", "Banana", "Bell Pepper", "Cherry", "Corn", "Grape", "Guava", "Mango",
    "Orange", "Papaya", "Peach", "Potato", "Squash", "Strawberry", "Tomato",
]

# Words that describe the photo rather than the disease.
TRAILING_NOISE = {"photo", "photos", "image", "img", "copy", "sample", "test", "leaf", "leaves", "plant", "unknown"}

_STRIP_BRACKETS = re.compile(r"\s*[(\[{][^)\]}]*[)\]}]\s*$")
_STRIP_COPY = re.compile(r"[\s_-]+(copy|final)$", re.IGNORECASE)
_STRIP_NUMBER = re.compile(r"[\s_-]+\d+$")


def _compact(text):
    return re.sub(r"\s+", "", text)


def _title_case(text):
    return " ".join(word[:1].upper() + word[1:].lower() for word in text.split())


def _repair_glued(stem):
    """'Corn northern leaf blightCorn_Northern_Leaf_Blight' -> 'Corn_Northern_Leaf_Blight'."""
    for plant in KNOWN_PLANTS:
        pattern = re.compile(r"[a-z]" + re.escape(_compact(plant)) + "_")
        last = -1
        for match in pattern.finditer(stem):
            last = match.start() + 1
        if last > 0:
            return stem[last:]
    return stem


def _strip_noise(stem):
    """Removes '(1)', '[2]', '_3', '-copy' and '-final' until nothing changes."""
    text = stem
    while True:
        previous = text
        text = _STRIP_BRACKETS.sub("", text)
        text = _STRIP_COPY.sub("", text)
        text = _STRIP_NUMBER.sub("", text)
        text = text.strip()
        if text == previous:
            return text


def normalize_filename(filename):
    stem = os.path.splitext(os.path.basename(filename))[0]
    text = _strip_noise(_repair_glued(stem))
    text = re.sub(r"[_-]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def _split_plant(text):
    head = text.lower()
    for plant in sorted(KNOWN_PLANTS, key=len, reverse=True):
        spaced = plant.lower()
        packed = _compact(plant).lower()
        length = 0
        if head.startswith(spaced):
            length = len(spaced)
        elif head.startswith(packed):
            length = len(packed)
        if not length:
            continue
        rest = text[length:]
        if rest and not rest.startswith(" "):
            continue  # "Cornish" is not "Corn"
        return plant, rest.strip()
    return None


def parse_demo_label(filename):
    """Returns {'plant', 'disease', 'isHealthy'} or None when the name is not clear enough."""
    if not filename:
        return None
    split = _split_plant(normalize_filename(filename))
    if not split:
        return None
    plant, rest = split
    words = rest.split()
    while words and words[-1].lower() in TRAILING_NOISE:
        words.pop()
    disease = _title_case(" ".join(words))
    if len(disease) < 3 or re.search(r"\d", disease):
        return None
    return {"plant": plant, "disease": disease, "isHealthy": disease.lower() == "healthy"}
