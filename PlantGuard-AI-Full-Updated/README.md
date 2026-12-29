# PlantGuard AI

Plant disease detection, an AI Plant Doctor chat, care reports, scan history, a dashboard and a built-in demo library.

Python backend (FastAPI) + plain HTML, CSS and JavaScript frontend with Tailwind CSS. No Node.js, no npm, no database.

## Run it on Windows (double-click)

1. Install **Python 3.10 or newer** from python.org. Tick **"Add python.exe to PATH"** during setup.
2. Double-click **server.bat**.
   - The first time, it creates `.env` and opens it in Notepad. Paste your OpenRouter key after `OPENROUTER_API_KEY=`, save, and double-click `server.bat` again.
   - After that it installs everything from `requirements.txt` into a local `.venv` folder, starts the server, and opens **http://localhost:5000** in your browser.
3. Keep the black window open while you use the app. Close it to stop the server.

Get an OpenRouter key at openrouter.ai. `OPENROUTER_MODEL` defaults to the free model `google/gemma-4-31b-it:free`, so no credits are needed. You can also use `openrouter/free` or any vision model ID from openrouter.ai/models.

## Run it on Mac or Linux

```
cp .env.example .env          # then add your key to .env
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python -m uvicorn app.main:app --port 5000
```

Open http://localhost:5000.

## Features

- **Home**: hero, features, how it works, and a **demo library slideshow**. It shows one built-in image at a time (from `demo-images/`), with arrows, dots and automatic rotation. Press **Try Demo** to open its report.
- **Detect**: upload a photo, or try a demo. Clearly labelled filenames (for example `Tomato_Early_Blight.jpg`) are read directly (Demo Mode, no image analysis). Anything else goes to the AI vision model (AI Vision Mode).
- **Plant Doctor**: chat about plant care. Attach a photo in the chat to identify the plant; follow-up questions stay about that plant.
- **History**: search, filter, reopen, delete and clear scans. Reports export to PDF.
- **Library**: browse the examples and open any full report.
- **Dashboard**: totals, weekly activity, health breakdown, scans by plant, recent activity.

## Project layout

```
server.bat            Double-click to install dependencies and start the app
requirements.txt      Python packages
.env.example          Settings template (copy to .env)
app/                  Backend
  main.py             API routes and static file serving
  ai.py               AI provider layer (OpenRouter; add others here)
  detect.py           Demo vs Vision routing
  parser.py           Reads plant and disease from filenames
  library.py          Demo library from demo-images/
  chat.py             Plant Doctor prompts and validation
  scans.py            In-memory scan history
  config.py           Settings loaded from .env
frontend/             Web app (HTML, CSS, JavaScript, Tailwind)
demo-images/          Built-in example images
tests/                Automated tests
```

## Tests

```
.venv\Scripts\python.exe -m unittest discover -s tests -t .
```
(Mac/Linux: `.venv/bin/python -m unittest discover -s tests -t .`)

## Notes

- Scan history is kept in memory (the latest 100 scans). It resets when the server restarts.
- Keep `.env` private. It holds your API key. Never share or upload it.
- Reports are AI-generated guidance, not a professional diagnosis.

## Troubleshooting the AI

If the app says the AI service could not be reached, or AI results never appear, run the connection test from the project folder:

```
.venv\Scripts\python.exe -m app.check_ai
```

It prints the model and a masked key, then either `SUCCESS` or the exact reason for the failure.
