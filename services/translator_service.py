# ============================================================
# services/translator_service.py
# Azure Translator Service — REST API Integration
# ============================================================

import os
import uuid
import requests
from dotenv import load_dotenv

load_dotenv()

# ── Azure Translator credentials ─────────────────────────────
AZURE_TRANSLATOR_KEY      = os.getenv("AZURE_TRANSLATOR_KEY", "")
AZURE_TRANSLATOR_REGION   = os.getenv("AZURE_TRANSLATOR_REGION", "eastus")
AZURE_TRANSLATOR_ENDPOINT = os.getenv(
    "AZURE_TRANSLATOR_ENDPOINT",
    "https://api.cognitive.microsofttranslator.com"
).rstrip("/")

API_VERSION = "3.0"

# ── Supported languages map ───────────────────────────────────
SUPPORTED_LANGUAGES = {
    "en": "English",
    "hi": "Hindi",
    "fr": "French",
    "ja": "Japanese",
    "de": "German",
    "es": "Spanish",
    "zh-Hans": "Chinese (Simplified)",
}


def translate_text(text: str, target_lang: str, source_lang: str = "auto") -> dict:
    """
    Translate text using Azure Cognitive Services Translator REST API.

    Args:
        text        (str): Input text to translate (max 10,000 chars).
        target_lang (str): BCP-47 language code for target language (e.g., 'hi').
        source_lang (str): BCP-47 language code for source, or 'auto' for detection.

    Returns:
        dict: Translation result or error details.
    """

    # ── Validate credentials ─────────────────────────────────
    if not AZURE_TRANSLATOR_KEY:
        return {
            "error": True,
            "message": "Azure Translator key is not configured. Check your .env file."
        }

    # ── Validate inputs ──────────────────────────────────────
    text = text.strip()
    if not text:
        return {"error": True, "message": "Input text cannot be empty."}

    if len(text) > 10000:
        return {"error": True, "message": "Text exceeds the 10,000 character limit."}

    if target_lang not in SUPPORTED_LANGUAGES:
        return {"error": True, "message": f"Unsupported target language: '{target_lang}'."}

    # ── Build request ────────────────────────────────────────
    url = f"{AZURE_TRANSLATOR_ENDPOINT}/translate"

    params = {
        "api-version": API_VERSION,
        "to":          target_lang,
        "includeAlignment": "true",
        "includeSentenceLength": "true",
    }

    # Only specify source if not auto-detect
    if source_lang and source_lang.lower() != "auto":
        params["from"] = source_lang

    headers = {
        "Ocp-Apim-Subscription-Key":    AZURE_TRANSLATOR_KEY,
        "Ocp-Apim-Subscription-Region": AZURE_TRANSLATOR_REGION,
        "Content-Type":                 "application/json",
        "X-ClientTraceId":              str(uuid.uuid4()),  # Unique request ID
    }

    payload = [{"text": text}]

    # ── Call Azure API ───────────────────────────────────────
    try:
        response = requests.post(
            url, params=params, headers=headers, json=payload, timeout=15
        )
        response.raise_for_status()

    except requests.exceptions.Timeout:
        return {"error": True, "message": "Request timed out. Azure API did not respond."}
    except requests.exceptions.ConnectionError:
        return {"error": True, "message": "Connection error. Check your network or endpoint URL."}
    except requests.exceptions.HTTPError:
        status = response.status_code
        if status == 401:
            msg = "Authentication failed. Verify your Azure Translator API key."
        elif status == 403:
            msg = "Access forbidden. Check your subscription region setting."
        elif status == 429:
            msg = "Rate limit exceeded. Please wait a moment and try again."
        elif status == 400:
            try:
                err_body = response.json()
                msg = err_body.get("error", {}).get("message", response.text)
            except Exception:
                msg = response.text
        else:
            msg = f"Azure API error ({status}): {response.text[:200]}"
        return {"error": True, "message": msg}

    # ── Parse response ───────────────────────────────────────
    try:
        data       = response.json()
        first      = data[0]
        translation = first["translations"][0]
    except (KeyError, IndexError, ValueError):
        return {"error": True, "message": "Unexpected response format from Azure Translator."}

    translated_text   = translation.get("text", "")
    detected_lang_key = first.get("detectedLanguage", {}).get("language", source_lang)
    detection_score   = first.get("detectedLanguage", {}).get("score", 1.0)

    # Resolve language display names
    detected_lang_name = SUPPORTED_LANGUAGES.get(detected_lang_key, detected_lang_key.upper())
    target_lang_name   = SUPPORTED_LANGUAGES.get(target_lang, target_lang.upper())

    return {
        "error":             False,
        "translated_text":   translated_text,
        "source_lang_code":  detected_lang_key,
        "source_lang_name":  detected_lang_name,
        "target_lang_code":  target_lang,
        "target_lang_name":  target_lang_name,
        "detection_score":   round(detection_score * 100, 1),
        "source_char_count": len(text),
        "result_char_count": len(translated_text),
        "word_count":        len(text.split()),
    }
