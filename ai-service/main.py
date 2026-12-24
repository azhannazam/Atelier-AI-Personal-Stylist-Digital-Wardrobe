"""
Atelier optional AI service: background removal for wardrobe photos.

Free & open source: rembg (MIT) with the U2-Net family of models (Apache-2.0),
running locally on CPU. No API keys, nothing leaves this machine.

Endpoints
  GET  /health             -> {"ok": true, "model": "..."}
  POST /remove-background  -> multipart "file" (JPEG/PNG/WebP, <= 12 MB) -> PNG with transparency
"""
import io
import os

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import JSONResponse, Response
from PIL import Image, UnidentifiedImageError
from rembg import new_session, remove

MODEL = os.environ.get("REMBG_MODEL", "u2netp")  # small (~5 MB) and fast on CPU; "u2net" or "isnet-general-use" for higher quality
MAX_BYTES = int(os.environ.get("MAX_UPLOAD_MB", "12")) * 1024 * 1024
MAX_SIDE = 1600
ALLOWED = {"JPEG", "PNG", "WEBP"}

app = FastAPI(title="Atelier AI service", docs_url=None, redoc_url=None)
session = new_session(MODEL)


@app.get("/health")
def health():
    return {"ok": True, "model": MODEL}


@app.post("/remove-background")
async def remove_background(file: UploadFile = File(...)):
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="File too large")
    try:
        img = Image.open(io.BytesIO(data))
        if img.format not in ALLOWED:
            raise HTTPException(status_code=415, detail="Unsupported image type")
        img.load()
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=415, detail="Not a valid image")
    img = img.convert("RGBA")
    img.thumbnail((MAX_SIDE, MAX_SIDE))
    out = remove(img, session=session, post_process_mask=True)
    buf = io.BytesIO()
    out.save(buf, format="PNG", optimize=True)
    return Response(content=buf.getvalue(), media_type="image/png")


@app.exception_handler(Exception)
async def unhandled(_, exc):  # never leak stack traces
    return JSONResponse(status_code=500, content={"detail": "Background removal failed"})
