# ============================================================
# services/summarizer_service.py
# Azure AI Language Service — Text Summarization
# ============================================================

import os
import time
import requests
from dotenv import load_dotenv

load_dotenv()

print("=== LOADED NEW SUMMARIZER SERVICE v2 ===")

AZURE_ENDPOINT = os.getenv("AZURE_LANGUAGE_ENDPOINT", "").rstrip("/")
AZURE_KEY      = os.getenv("AZURE_LANGUAGE_KEY", "")
API_VERSION    = "2024-11-15-preview"

def summarize_text(text: str, summary_length: str = "medium") -> dict:
    """
    Calls Azure AI Language for Extractive or Abstractive Summarization.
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

    url = f"{AZURE_ENDPOINT}/language/analyze-text/jobs?api-version={API_VERSION}"
    
    # Map summary length
    summary_length_str = "medium"
    if summary_length == "short":
        summary_length_str = "short"
    elif summary_length == "long":
        summary_length_str = "long"

    payload = {
        "displayName": "Summarization Task",
        "analysisInput": {
            "documents": [
                {
                    "id": "1",
                    "language": "en",
                    "text": text
                }
            ]
        },
        "tasks": [
            {
                "kind": "AbstractiveSummarization",
                "taskName": "summary-task",
                "parameters": {
                    "summaryLength": summary_length_str
                }
            }
        ]
    }

    try:
        # 1. Submit async job
        print(f"[SUMMARIZER] Posting to: {url}")
        print(f"[SUMMARIZER] summaryLength: {summary_length_str}")
        resp = requests.post(url, headers=headers, json=payload, timeout=15)
        if not resp.ok:
            print(f"[SUMMARIZER] POST failed {resp.status_code}: {resp.text}")
            return {"error": True, "message": f"Azure API error ({resp.status_code}): {resp.text[:300]}"}
        
        # 2. Get polling URL from headers
        operation_location = resp.headers.get("operation-location")
        if not operation_location:
            return {"error": True, "message": "Failed to get operation location from Azure."}
        print(f"[SUMMARIZER] Polling: {operation_location}")
            
        # 3. Poll for results
        status = "running"
        result_data = None
        max_retries = 20
        delay = 2
        
        for _ in range(max_retries):
            time.sleep(delay)
            poll_resp = requests.get(operation_location, headers=headers, timeout=10)
            poll_resp.raise_for_status()
            poll_data = poll_resp.json()
            status = poll_data.get("status", "").lower()
            
            if status in ["succeeded", "failed", "cancelled"]:
                result_data = poll_data
                break
                
        if status != "succeeded":
            return {"error": True, "message": f"Summarization failed or timed out. Status: {status}"}
            
        # 4. Extract summary
        tasks = result_data.get("tasks", {})
        items = tasks.get("items", [])
        if not items:
            return {"error": True, "message": "No tasks completed."}
            
        summary_results = items[0].get("results", {}).get("documents", [])
        if not summary_results:
            return {"error": True, "message": "No summaries returned."}
            
        summaries = summary_results[0].get("summaries", [])
        final_summary = " ".join([s.get("text", "") for s in summaries])
        
        return {
            "error": False,
            "summary": final_summary,
            "word_count": len(final_summary.split()),
            "original_word_count": len(text.split())
        }

    except Exception as e:
        return {"error": True, "message": f"Summarization failed: {str(e)}"}
