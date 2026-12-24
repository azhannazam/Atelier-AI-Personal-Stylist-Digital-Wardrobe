# Atelier AI service (optional)

Background removal for wardrobe photos, using [rembg](https://github.com/danielgatis/rembg) (MIT) and the U²-Net models (Apache-2.0). It runs on your CPU, needs no API key, and photos never leave your computer.

Atelier works without this service. When it isn't running, photos are kept as they are and Settings shows "Background removal: not available".

## Run with Docker (recommended)

```bash
docker compose --profile ai up -d ai-service
```

## Run with Python 3.10–3.12

```bash
cd ai-service
python -m venv .venv
.venv\Scripts\activate        # Windows  (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
uvicorn main:app --port 8001
```

The first start downloads the model (about 5 MB for `u2netp`). Set `REMBG_MODEL=u2net` or `isnet-general-use` for higher quality at the cost of speed. Keep `BG_REMOVAL_URL="http://127.0.0.1:8001"` in the app's `.env`.

## API

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/health` | — | `{"ok": true, "model": "u2netp"}` |
| POST | `/remove-background` | multipart `file` (JPEG/PNG/WebP, ≤ 12 MB) | PNG with transparency; 413 too large, 415 not an image |

Bind it to localhost only; it has no authentication because only the Atelier server calls it.
