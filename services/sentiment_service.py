# ============================================================
# services/sentiment_service.py
# Azure AI Language Service — Sentiment Analysis Integration
# ============================================================

import os
import requests
from dotenv import load_dotenv

load_dotenv()

# ── Azure credentials loaded from .env ──────────────────────
AZURE_ENDPOINT = os.getenv("AZURE_LANGUAGE_ENDPOINT", "").rstrip("/")
AZURE_KEY      = os.getenv("AZURE_LANGUAGE_KEY", "")

# Azure Language API version
API_VERSION = "2023-04-01"


def analyze_sentiment(text: str) -> dict:
    """
    Calls the Azure AI Language Sentiment Analysis REST API.

    Args:
        text (str): Customer review text to analyze.

    Returns:
        dict: Parsed sentiment result or error details.
    """

    # ── Validate credentials ─────────────────────────────────
    if not AZURE_ENDPOINT or not AZURE_KEY:
        return {
            "error": True,
            "message": "Azure credentials are not configured. Please check your .env file."
        }

    # ── Validate input ───────────────────────────────────────
    text = text.strip()
    if not text:
        return {
            "error": True,
            "message": "Input text cannot be empty."
        }

    if len(text) > 5120:
        return {
            "error": True,
            "message": "Text exceeds the 5,120 character limit. Please shorten your input."
        }

    # ── Build request ────────────────────────────────────────
    url = f"{AZURE_ENDPOINT}/language/:analyze-text?api-version={API_VERSION}"

    headers = {
        "Ocp-Apim-Subscription-Key": AZURE_KEY,
        "Content-Type": "application/json"
    }

    payload = {
        "kind": "SentimentAnalysis",
        "parameters": {
            "modelVersion": "latest",
            "opinionMining": True        # Enable aspect-based opinion mining
        },
        "analysisInput": {
            "documents": [
                {
                    "id":       "1",
                    "language": "en",
                    "text":     text
                }
            ]
        }
    }

    # ── Call Azure API ───────────────────────────────────────
    try:
        response = requests.post(url, headers=headers, json=payload, timeout=15)
        response.raise_for_status()
    except requests.exceptions.Timeout:
        return {"error": True, "message": "Request timed out. Azure API did not respond in time."}
    except requests.exceptions.ConnectionError:
        return {"error": True, "message": "Connection error. Check your network or Azure endpoint URL."}
    except requests.exceptions.HTTPError as e:
        status = response.status_code
        if status == 401:
            msg = "Authentication failed. Verify your Azure API key."
        elif status == 429:
            msg = "Rate limit exceeded. Please wait and try again."
        else:
            msg = f"Azure API error ({status}): {response.text}"
        return {"error": True, "message": msg}

    # ── Parse response ───────────────────────────────────────
    try:
        data = response.json()
        doc  = data["results"]["documents"][0]
    except (KeyError, IndexError, ValueError):
        return {"error": True, "message": "Unexpected response format from Azure API."}

    # ── Extract sentiment & scores ───────────────────────────
    sentiment        = doc.get("sentiment", "unknown").capitalize()
    confidence       = doc.get("confidenceScores", {})
    positive_score   = round(confidence.get("positive", 0) * 100, 1)
    neutral_score    = round(confidence.get("neutral",  0) * 100, 1)
    negative_score   = round(confidence.get("negative", 0) * 100, 1)

    # ── Extract opinion sentences ────────────────────────────
    sentences = []
    for sentence in doc.get("sentences", []):
        sentence_data = {
            "text":      sentence.get("text", ""),
            "sentiment": sentence.get("sentiment", "").capitalize(),
            "scores": {
                "positive": round(sentence.get("confidenceScores", {}).get("positive", 0) * 100, 1),
                "neutral":  round(sentence.get("confidenceScores", {}).get("neutral",  0) * 100, 1),
                "negative": round(sentence.get("confidenceScores", {}).get("negative", 0) * 100, 1),
            },
            "opinions": []
        }

        # Extract aspect-level opinions
        for assessment in sentence.get("targets", []):
            opinion = {
                "aspect":     assessment.get("text", ""),
                "sentiment":  assessment.get("sentiment", "").capitalize(),
                "assessments": [a.get("text", "") for a in assessment.get("relations", [])]
            }
            sentence_data["opinions"].append(opinion)

        sentences.append(sentence_data)

    return {
        "error":          False,
        "sentiment":      sentiment,
        "positive_score": positive_score,
        "neutral_score":  neutral_score,
        "negative_score": negative_score,
        "sentences":      sentences,
        "word_count":     len(text.split()),
        "char_count":     len(text)
    }
