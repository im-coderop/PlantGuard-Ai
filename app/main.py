"""PlantGuard AI web server: JSON API plus the plain HTML/CSS/JS frontend."""
from typing import Optional

from fastapi import FastAPI, File, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from fastapi.staticfiles import StaticFiles

from . import chat, config, detect, library, scans
from .ai import AIError, check_ai, get_provider

app = FastAPI(title="PlantGuard AI")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_BYTES = 10 * 1024 * 1024
MAX_LABEL = 80


def error(status, message):
    return JSONResponse({"error": message}, status_code=status)


async def read_json(request):
    try:
        return await request.json()
    except ValueError:
        return None


@app.exception_handler(AIError)
async def ai_error_handler(request, exc):
    print(f"[PlantGuard] AI request failed: {exc}  (check http://localhost:5000/api/ai-status)", flush=True)
    return error(exc.status, str(exc))


@app.post("/api/analyze")
async def analyze(image: Optional[UploadFile] = File(None)):
    if image is None:
        return error(400, "Please choose an image to analyze.")
    if image.content_type not in ALLOWED_TYPES:
        return error(400, "Only JPG, PNG or WEBP images are supported.")
    data = await image.read()
    if len(data) > MAX_BYTES:
        return error(400, "Image must be 10 MB or smaller.")

    result = await detect.analyze_upload(data, image.content_type, image.filename or "")
    if result["status"] == "success":
        scan = scans.save_scan(data, image.content_type, image.filename, result)
        result["scanId"] = scan["_id"]
        result["imageUrl"] = scan["imageUrl"]
    return result


@app.post("/api/chat")
async def chat_route(request: Request):
    value, problem = chat.validate_chat_request(await read_json(request))
    if problem:
        return error(400, problem)
    return {"reply": await chat.answer_chat(value)}


@app.post("/api/reports")
async def reports(request: Request):
    body = await read_json(request)
    body = body if isinstance(body, dict) else {}
    plant, disease = body.get("plant"), body.get("disease")

    def valid(v):
        return isinstance(v, str) and v.strip() and len(v) <= MAX_LABEL

    if not (valid(plant) and valid(disease)):
        return error(400, "A plant and disease name are required.")
    target = {"plant": plant.strip(), "disease": disease.strip(), "isHealthy": bool(body.get("isHealthy"))}
    report = await get_provider().generate_report(plant=target["plant"], disease=target["disease"],
                                                  is_healthy=target["isHealthy"])
    return {**target, "report": report}


@app.get("/api/library")
def library_list():
    return library.list_library()


@app.get("/api/library/{item_id}")
def library_item(item_id: str):
    item = library.get_library_item(item_id)
    return item if item else error(404, "Library item not found")


@app.get("/api/scans")
def scans_list(q: Optional[str] = None, plant: Optional[str] = None,
               status: Optional[str] = None, sort: Optional[str] = None):
    return scans.list_scans(q=q, plant=plant, status=status, sort=sort)


@app.get("/api/scans/{scan_id}")
def scan_one(scan_id: str):
    scan = scans.get_scan(scan_id)
    return scan if scan else error(404, "Scan not found")


@app.get("/api/scans/{scan_id}/image")
def scan_image(scan_id: str):
    found = scans.get_image(scan_id)
    if not found:
        return Response(status_code=404)
    data, mime_type = found
    return Response(content=data, media_type=mime_type)


@app.delete("/api/scans/{scan_id}")
def scan_delete(scan_id: str):
    if not scans.delete_scan(scan_id):
        return error(404, "Scan not found")
    return {"message": "Scan deleted"}


@app.delete("/api/scans")
def scans_clear():
    scans.clear_scans()
    return {"message": "History cleared"}


@app.get("/api/ai-status")
async def ai_status():
    return await check_ai()


@app.get("/api/dashboard")
def dashboard():
    return scans.dashboard()


# Static files last, so the API routes above take precedence.
app.mount("/demo-images", StaticFiles(directory=config.DEMO_DIR), name="demo-images")
app.mount("/", StaticFiles(directory=config.FRONTEND_DIR, html=True), name="frontend")
