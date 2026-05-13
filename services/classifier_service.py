# ============================================================
# services/classifier_service.py
# Azure Custom Vision — Image Classification
# ============================================================

import os
import requests
from dotenv import load_dotenv

load_dotenv()

print("=== LOADED NEW CLASSIFIER SERVICE v2 ===")

# Custom Vision prediction credentials
CV_PREDICTION_KEY      = os.getenv("CUSTOM_VISION_PREDICTION_KEY") or os.getenv("AZURE_CUSTOM_VISION_PREDICTION_KEY", "")
CV_PREDICTION_ENDPOINT = os.getenv("CUSTOM_VISION_ENDPOINT") or os.getenv("AZURE_CUSTOM_VISION_PREDICTION_ENDPOINT", "")
CV_PREDICTION_ENDPOINT = CV_PREDICTION_ENDPOINT.rstrip("/")
CV_PROJECT_ID          = os.getenv("CUSTOM_VISION_PROJECT_ID") or os.getenv("AZURE_CUSTOM_VISION_PROJECT_ID", "")
CV_ITERATION_NAME      = os.getenv("CUSTOM_VISION_PUBLISHED_NAME") or os.getenv("AZURE_CUSTOM_VISION_ITERATION_NAME", "Iteration1")

# Recyclable waste categories (also used as fallback demo labels)
CATEGORIES = ["Plastic", "Paper", "Glass", "Metal", "Organic Waste", "Other"]

ALLOWED_TYPES = {"image/jpeg", "image/png", "image/bmp", "image/gif", "image/webp"}
MAX_FILE_SIZE = 4 * 1024 * 1024


def classify_image(file_bytes: bytes, mime_type: str) -> dict:
    """
    Classify an image using Azure Custom Vision Prediction API.

    Args:
        file_bytes (bytes): Raw image bytes.
        mime_type  (str):   MIME type of the image.

    Returns:
        dict: Classification predictions with confidence scores.
    """

    # ── Validate credentials ─────────────────────────────────
    if not CV_PREDICTION_KEY or not CV_PREDICTION_ENDPOINT or not CV_PROJECT_ID:
        return {
            "error": True,
            "message": "Azure Custom Vision credentials not configured. Check .env.",
            "demo": True,
        }

    # ── Validate input ───────────────────────────────────────
    if not file_bytes:
        return {"error": True, "message": "Empty file received."}

    if len(file_bytes) > MAX_FILE_SIZE:
        return {"error": True, "message": "File exceeds 4 MB limit."}

    if mime_type not in ALLOWED_TYPES:
        return {"error": True, "message": f"Unsupported type: {mime_type}."}

    # ── Build request ────────────────────────────────────────
    url = (
        f"{CV_PREDICTION_ENDPOINT}/customvision/v3.0/Prediction"
        f"/{CV_PROJECT_ID}/classify/iterations/{CV_ITERATION_NAME}/image"
    )
    headers = {
        "Prediction-Key": CV_PREDICTION_KEY,
        "Content-Type":   "application/octet-stream",
    }

    print("=== CUSTOM VISION DEBUG ===")
    print(f"Endpoint:       {CV_PREDICTION_ENDPOINT}")
    print(f"Project ID:     {CV_PROJECT_ID}")
    print(f"Published Name: {CV_ITERATION_NAME}")
    print(f"Final URL:      {url}")
    print("===========================")

    # ── Call API ─────────────────────────────────────────────
    try:
        resp = requests.post(url, headers=headers, data=file_bytes, timeout=20)
        resp.raise_for_status()
    except requests.exceptions.Timeout:
        return {"error": True, "message": "Request timed out."}
    except requests.exceptions.ConnectionError:
        return {"error": True, "message": "Network error. Check your Custom Vision endpoint."}
    except requests.exceptions.HTTPError:
        status = resp.status_code
        raw = resp.text
        print(f"[CLASSIFIER] HTTP {status} error: {raw}")
        msgs = {
            401: "Authentication failed. Check your Custom Vision Prediction Key.",
            404: f"Project or iteration not found (404). Azure says: {raw[:300]}",
            429: "Rate limit exceeded.",
        }
        return {"error": True, "message": msgs.get(status, f"Azure API error ({status}): {raw[:300]}")}

    # ── Parse response ───────────────────────────────────────
    try:
        data        = resp.json()
        predictions = data.get("predictions", [])
    except (ValueError, KeyError):
        return {"error": True, "message": "Unexpected response format from Custom Vision."}

    # Sort by probability descending
    predictions.sort(key=lambda x: x.get("probability", 0), reverse=True)

    formatted = [
        {
            "tag":        p.get("tagName", "Unknown"),
            "confidence": round(p.get("probability", 0) * 100, 1),
        }
        for p in predictions
    ]

    top = formatted[0] if formatted else {"tag": "Unknown", "confidence": 0}

    return {
        "error":       False,
        "top_class":   top["tag"],
        "top_conf":    top["confidence"],
        "predictions": formatted[:6],
    }
