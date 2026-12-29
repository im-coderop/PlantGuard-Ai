@echo off
title PlantGuard AI
cd /d "%~dp0"

echo ==============================================
echo   PlantGuard AI - starting up
echo ==============================================

where python >nul 2>nul
if errorlevel 1 goto nopython

if not exist ".env" copy ".env.example" ".env" >nul
if exist ".env" echo Settings file .env is ready.

findstr /b /r "OPENROUTER_API_KEY=." ".env" >nul 2>nul
if not errorlevel 1 goto venv
findstr /b /r "GEMINI_API_KEY=." ".env" >nul 2>nul
if not errorlevel 1 goto venv
goto askkey

:askkey
echo.
echo No AI key found in .env.
echo Paste your OpenRouter API key and press Enter.
echo It is saved only to .env on this computer.
echo To skip, just press Enter and add a key to .env by hand later.
set "PG_KEY="
set /p "PG_KEY=API key: "
if "%PG_KEY%"=="" goto venv
powershell -NoProfile -Command "$lines = Get-Content -LiteralPath '.env'; $lines = $lines -replace '^OPENROUTER_API_KEY=.*', ('OPENROUTER_API_KEY=' + $env:PG_KEY); Set-Content -LiteralPath '.env' -Value $lines -Encoding ASCII"
set "PG_KEY="
echo Key saved to .env.
goto venv

:venv
if exist ".venv\Scripts\python.exe" goto install
echo.
echo [1/3] Creating a virtual environment...
python -m venv .venv
if errorlevel 1 goto fail

:install
echo.
echo [2/3] Installing dependencies from requirements.txt. The first run takes about a minute.
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check -q -r requirements.txt
if errorlevel 1 goto fail

echo.
echo [3/3] Starting the server.
echo.
echo   Open in your browser: http://localhost:5000
echo   Check the AI connection: http://localhost:5000/api/ai-status
echo   Keep this window open while you use the app. Press Ctrl+C to stop.
echo.
start "" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:5000"
".venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 5000
pause
exit /b 0

:nopython
echo.
echo Python is not installed.
echo Install Python 3.10 or newer from https://www.python.org/downloads/
echo During setup, tick "Add python.exe to PATH", then run this file again.
echo.
pause
exit /b 1

:fail
echo.
echo Setup failed. Read the messages above, fix the problem, then run this file again.
pause
exit /b 1
