"""Standalone AI connection test. Run it with: python test_ai_connection.py

It needs no other packages and does not start the web app. It checks, in order:
  1. Can this computer reach the internet at all?
  2. Can it reach OpenRouter, and does your key work there?
  3. Can it reach Google Gemini, and does your key work there?
Your key is typed hidden at the prompt and is never saved or printed.
"""
import getpass
import json
import urllib.error
import urllib.request

TIMEOUT = 20


def call(name, url, method="GET", headers=None, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers=headers or {})
    if data is not None:
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
            text = resp.read().decode("utf-8", "replace")
            print(f"  PASS  {name}: HTTP {resp.status}")
            return True, text
    except urllib.error.HTTPError as e:
        text = e.read().decode("utf-8", "replace")
        print(f"  FAIL  {name}: HTTP {e.code}")
        print(f"        {text[:300]}")
        return False, text
    except Exception as e:
        print(f"  FAIL  {name}: {type(e).__name__}: {e}")
        return False, ""


def main():
    print("\n1) Internet check")
    call("reach google.com", "https://www.google.com", method="HEAD")
    print("  (the openrouter.ai homepage may answer 403 to scripts; that is normal. The API test below is what matters.)")

    print("\n2) OpenRouter")
    key = getpass.getpass("Paste OpenRouter key (hidden, Enter to skip): ").strip()
    if key:
        ok, _ = call("key check", "https://openrouter.ai/api/v1/auth/key",
                     headers={"Authorization": f"Bearer {key}"})
        if ok:
            call("test message (free model)", "https://openrouter.ai/api/v1/chat/completions", method="POST",
                 headers={"Authorization": f"Bearer {key}"},
                 body={"model": "openrouter/free", "messages": [{"role": "user", "content": "Say OK"}]})
    else:
        print("  skipped")

    print("\n3) Google Gemini")
    gkey = getpass.getpass("Paste Gemini key (hidden, Enter to skip): ").strip()
    if gkey:
        ok, _ = call("key check", f"https://generativelanguage.googleapis.com/v1beta/models?key={gkey}")
        if ok:
            call("test message", "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent"
                 f"?key={gkey}", method="POST",
                 body={"contents": [{"parts": [{"text": "Say OK"}]}]})
    else:
        print("  skipped")

    print("\nDone. Send the FAIL lines above (without any key) if something failed.")
    input("Press Enter to close...")


if __name__ == "__main__":
    main()
