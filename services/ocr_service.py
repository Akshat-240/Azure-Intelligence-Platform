# ============================================================
# services/ocr_service.py
# Azure Computer Vision — OCR / Read API Integration
# ============================================================

import os
import re
import requests
from dotenv import load_dotenv

load_dotenv()

print("=== LOADED NEW OCR SERVICE v2 ===")

AZURE_VISION_ENDPOINT = os.getenv("AZURE_VISION_ENDPOINT", "").rstrip("/")
AZURE_VISION_KEY      = os.getenv("AZURE_VISION_KEY", "")
API_VERSION           = "2024-02-01"

ALLOWED_TYPES = {"image/jpeg", "image/png", "image/bmp", "image/tiff", "image/webp"}
MAX_FILE_SIZE = 4 * 1024 * 1024   # 4 MB


def extract_text(file_bytes: bytes, mime_type: str) -> dict:
    """
    Send image bytes to Azure Computer Vision Read API and extract all text.

    Args:
        file_bytes (bytes): Raw image file bytes.
        mime_type  (str):   MIME type of uploaded file.

    Returns:
        dict: Extracted text, line list, invoice fields, and metadata.
    """

    # ── Validate credentials ─────────────────────────────────
    if not AZURE_VISION_ENDPOINT or not AZURE_VISION_KEY:
        return {"error": True, "message": "Azure Vision credentials not configured. Check .env."}

    # ── Validate input ───────────────────────────────────────
    if not file_bytes:
        return {"error": True, "message": "Empty file received."}

    if len(file_bytes) > MAX_FILE_SIZE:
        return {"error": True, "message": "File exceeds 4 MB limit."}

    if mime_type not in ALLOWED_TYPES:
        return {"error": True, "message": f"Unsupported file type: {mime_type}. Use JPEG, PNG, BMP, TIFF, or WebP."}

    # ── Call Azure Read API ──────────────────────────────────
    url = f"{AZURE_VISION_ENDPOINT}/computervision/imageanalysis:analyze"
    params  = {"api-version": API_VERSION, "features": "read"}
    headers = {
        "Ocp-Apim-Subscription-Key": AZURE_VISION_KEY,
        "Content-Type": mime_type,
    }

    try:
        resp = requests.post(url, params=params, headers=headers, data=file_bytes, timeout=20)
        resp.raise_for_status()
    except requests.exceptions.Timeout:
        return {"error": True, "message": "Request timed out. Azure Vision API did not respond."}
    except requests.exceptions.ConnectionError:
        return {"error": True, "message": "Network error. Check your Azure endpoint URL."}
    except requests.exceptions.HTTPError:
        status = resp.status_code
        msgs = {401: "Authentication failed. Check your Azure Vision API key.",
                403: "Access forbidden. Verify your subscription.",
                429: "Rate limit exceeded. Please wait and retry."}
        return {"error": True, "message": msgs.get(status, f"Azure API error ({status}): {resp.text[:200]}")}

    # ── Parse response ───────────────────────────────────────
    try:
        data        = resp.json()
        read_result = data.get("readResult", {})
        full_text   = read_result.get("content", "")
        blocks      = read_result.get("blocks", [])
    except (ValueError, KeyError):
        return {"error": True, "message": "Unexpected response from Azure Vision API."}

    # ── Extract lines ─────────────────────────────────────────
    lines = []
    for block in blocks:
        for line in block.get("lines", []):
            text = line.get("text", "").strip()
            if text:
                lines.append(text)

    # ── Auto-detect invoice fields ────────────────────────────
    invoice_fields = _extract_invoice_fields(full_text)

    return {
        "error":          False,
        "full_text":      full_text,
        "lines":          lines,
        "line_count":     len(lines),
        "char_count":     len(full_text),
        "word_count":     len(full_text.split()) if full_text else 0,
        "invoice_fields": invoice_fields,
    }


def _extract_invoice_fields(text: str) -> dict:
    """Use regex heuristics to pull common invoice fields from OCR text."""
    fields = {}

    # Invoice / document number
    inv_match = re.search(r'(?:invoice|inv|bill|receipt)\s*[#:nNo.]*\s*([A-Z0-9\-]+)', text, re.IGNORECASE)
    if inv_match:
        fields["invoice_number"] = inv_match.group(1).strip()

    # Total amount (currency)
    amount_match = re.search(r'(?:total|amount|grand total|subtotal|due)[:\s]*[\$₹€£]?\s*([\d,]+\.?\d{0,2})', text, re.IGNORECASE)
    if amount_match:
        fields["amount"] = amount_match.group(1).replace(",", "").strip()

    # Date patterns
    date_match = re.search(
        r'(?:date|dated|issued)[:\s]*'
        r'(\d{1,2}[\-/]\d{1,2}[\-/]\d{2,4}|\d{4}[\-/]\d{2}[\-/]\d{2}|[A-Za-z]+ \d{1,2},? \d{4})',
        text, re.IGNORECASE
    )
    if date_match:
        fields["date"] = date_match.group(1).strip()

    return fields
