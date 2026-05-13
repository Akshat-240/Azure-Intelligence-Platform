# ============================================================
# services/vision_service.py
# Azure Computer Vision — Image Analysis (Caption, Objects, Tags)
# ============================================================

import os
import requests
from dotenv import load_dotenv

load_dotenv()

print("=== LOADED NEW VISION SERVICE v2 ===")

AZURE_VISION_ENDPOINT = os.getenv("AZURE_VISION_ENDPOINT", "").rstrip("/")
AZURE_VISION_KEY      = os.getenv("AZURE_VISION_KEY", "")
API_VERSION           = "2024-02-01"

ALLOWED_TYPES = {"image/jpeg", "image/png", "image/bmp", "image/tiff", "image/webp"}
MAX_FILE_SIZE = 4 * 1024 * 1024   # 4 MB


def analyze_image(file_bytes: bytes, mime_type: str) -> dict:
    """
    Analyze an image using Azure Computer Vision Image Analysis API.
    Extracts: AI caption, dense captions, detected objects, and tags.

    Args:
        file_bytes (bytes): Raw image bytes.
        mime_type  (str):   MIME type of image.

    Returns:
        dict: Vision analysis result with caption, objects, and tags.
    """

    # ── Validate credentials ─────────────────────────────────
    if not AZURE_VISION_ENDPOINT or not AZURE_VISION_KEY:
        return {"error": True, "message": "Azure Vision credentials not configured. Check .env."}

    if not file_bytes:
        return {"error": True, "message": "Empty file received."}

    if len(file_bytes) > MAX_FILE_SIZE:
        return {"error": True, "message": "File exceeds 4 MB limit."}

    if mime_type not in ALLOWED_TYPES:
        return {"error": True, "message": f"Unsupported type: {mime_type}. Use JPEG, PNG, BMP, TIFF, or WebP."}

    # ── Build request ────────────────────────────────────────
    url = f"{AZURE_VISION_ENDPOINT}/computervision/imageanalysis:analyze"
    params = {
        "api-version": API_VERSION,
        "features":    "caption,objects,tags",
        "language":    "en",
    }
    headers = {
        "Ocp-Apim-Subscription-Key": AZURE_VISION_KEY,
        "Content-Type": "application/octet-stream",
    }
    print(f"[VISION] URL: {url}")
    print(f"[VISION] api-version: {API_VERSION}")

    # ── Call API ─────────────────────────────────────────────
    try:
        resp = requests.post(url, params=params, headers=headers, data=file_bytes, timeout=20)
        resp.raise_for_status()
    except requests.exceptions.Timeout:
        return {"error": True, "message": "Request timed out. Azure Vision API did not respond."}
    except requests.exceptions.ConnectionError:
        return {"error": True, "message": "Network error. Check your Azure endpoint URL."}
    except requests.exceptions.HTTPError:
        status = resp.status_code
        print(f"[VISION] HTTP error {status}: {resp.text}")
        msgs = {
            401: "Authentication failed. Check your Azure Vision API key.",
            403: "Access forbidden. Verify subscription and region.",
            429: "Rate limit exceeded. Please wait and retry.",
        }
        return {"error": True, "message": msgs.get(status, f"Azure API error ({status}): {resp.text[:300]}")}

    # ── Parse ────────────────────────────────────────────────
    try:
        data = resp.json()
    except ValueError:
        return {"error": True, "message": "Invalid JSON response from Azure Vision API."}

    # Primary caption
    cap_block  = data.get("captionResult", {})
    caption    = cap_block.get("text", "No caption generated.")
    cap_conf   = round(cap_block.get("confidence", 0) * 100, 1)

    # Dense captions (skip gracefully if not in response)
    dense = []
    for dc in data.get("denseCaptionsResult", {}).get("values", [])[:5]:
        dense.append({
            "text":       dc.get("text", ""),
            "confidence": round(dc.get("confidence", 0) * 100, 1),
        })

    # Detected objects
    objects = []
    for obj in data.get("objectsResult", {}).get("values", []):
        tag = obj.get("tags", [{}])[0]
        objects.append({
            "name":       tag.get("name", "Unknown"),
            "confidence": round(tag.get("confidence", 0) * 100, 1),
            "bbox":       obj.get("boundingBox", {}),
        })

    # Image tags
    tags = []
    for t in data.get("tagsResult", {}).get("values", []):
        if t.get("confidence", 0) > 0.5:
            tags.append({
                "name":       t.get("name", ""),
                "confidence": round(t.get("confidence", 0) * 100, 1),
            })

    # Image metadata
    meta = data.get("metadata", {})

    return {
        "error":          False,
        "caption":        caption,
        "caption_conf":   cap_conf,
        "dense_captions": dense,
        "objects":        objects,
        "tags":           tags[:12],        # top 12 tags
        "object_count":   len(objects),
        "tag_count":      len(tags),
        "image_width":    meta.get("width", 0),
        "image_height":   meta.get("height", 0),
    }
