# ============================================================
# services/language_service.py
# Azure AI Language Service — Language Analysis
# ============================================================

import os
import requests
from dotenv import load_dotenv

load_dotenv()

AZURE_ENDPOINT = os.getenv("AZURE_LANGUAGE_ENDPOINT", "").rstrip("/")
AZURE_KEY      = os.getenv("AZURE_LANGUAGE_KEY", "")
API_VERSION    = "2023-04-01"

def analyze_text_nlp(text: str) -> dict:
    """
    Calls Azure AI Language for Language Detection, NER, and Key Phrases.
    """
    if not AZURE_ENDPOINT or not AZURE_KEY:
        return {"error": True, "message": "Azure credentials are not configured. Check .env."}

    text = text.strip()
    if not text:
        return {"error": True, "message": "Input text cannot be empty."}

    headers = {
        "Ocp-Apim-Subscription-Key": AZURE_KEY,
        "Content-Type": "application/json"
    }

    url = f"{AZURE_ENDPOINT}/language/:analyze-text?api-version={API_VERSION}"
    
    # 1. Language Detection
    lang_payload = {
        "kind": "LanguageDetection",
        "analysisInput": {"documents": [{"id": "1", "text": text}]}
    }
    try:
        lang_resp = requests.post(url, headers=headers, json=lang_payload, timeout=10)
        lang_resp.raise_for_status()
        lang_data = lang_resp.json()["results"]["documents"][0]
        detected_lang = lang_data["detectedLanguage"]["name"]
        lang_code = lang_data["detectedLanguage"]["iso6391Name"]
        lang_conf = round(lang_data["detectedLanguage"]["confidenceScore"] * 100, 1)
    except Exception as e:
        return {"error": True, "message": f"Language detection failed: {str(e)}"}

    # 2. Entity Recognition
    ner_payload = {
        "kind": "EntityRecognition",
        "parameters": {"modelVersion": "latest"},
        "analysisInput": {"documents": [{"id": "1", "language": lang_code, "text": text}]}
    }
    try:
        ner_resp = requests.post(url, headers=headers, json=ner_payload, timeout=10)
        ner_resp.raise_for_status()
        ner_docs = ner_resp.json()["results"]["documents"]
        entities = []
        if ner_docs:
            for ent in ner_docs[0].get("entities", []):
                entities.append({
                    "text": ent["text"],
                    "category": ent["category"],
                    "subcategory": ent.get("subcategory", ""),
                    "confidence": round(ent["confidenceScore"] * 100, 1)
                })
    except Exception as e:
        return {"error": True, "message": f"Entity recognition failed: {str(e)}"}

    # 3. Key Phrase Extraction
    kp_payload = {
        "kind": "KeyPhraseExtraction",
        "parameters": {"modelVersion": "latest"},
        "analysisInput": {"documents": [{"id": "1", "language": lang_code, "text": text}]}
    }
    try:
        kp_resp = requests.post(url, headers=headers, json=kp_payload, timeout=10)
        kp_resp.raise_for_status()
        kp_docs = kp_resp.json()["results"]["documents"]
        key_phrases = kp_docs[0].get("keyPhrases", []) if kp_docs else []
    except Exception as e:
        return {"error": True, "message": f"Key phrase extraction failed: {str(e)}"}

    return {
        "error": False,
        "language": detected_lang,
        "language_code": lang_code,
        "language_confidence": lang_conf,
        "entities": entities,
        "key_phrases": key_phrases,
        "char_count": len(text),
        "word_count": len(text.split())
    }
