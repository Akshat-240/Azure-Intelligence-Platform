# ============================================================
# app.py — Azure AI Enterprise Intelligence Platform
# Main Flask application entry point with Auth & Analytics
# ============================================================

import os
from flask import Flask, render_template, request, jsonify, redirect, url_for
from dotenv import load_dotenv
from flask_login import login_required, current_user

# Import Services
from services.sentiment_service import analyze_sentiment
from services.translator_service import translate_text
from services.ocr_service        import extract_text
from services.vision_service     import analyze_image
from services.classifier_service import classify_image
from services.language_service   import analyze_text_nlp
from services.summarizer_service import summarize_text

# Import Database & Auth
from database import db, bcrypt, login_manager
from database.models import ActivityLog
from auth.routes import auth_bp
from analytics.routes import analytics_bp

# Load environment variables from .env
load_dotenv()

# ── Flask App Initialization ─────────────────────────────────
app = Flask(__name__)
app.secret_key = os.getenv("SECRET_KEY", "dev-secret-key-change-in-prod")

# Configure SQLite DB
basedir = os.path.abspath(os.path.dirname(__file__))
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///' + os.path.join(basedir, 'site.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# Initialize extensions
db.init_app(app)
bcrypt.init_app(app)
login_manager.init_app(app)

# Register Blueprints
app.register_blueprint(auth_bp)
app.register_blueprint(analytics_bp)

# Create Database Tables if they don't exist
with app.app_context():
    db.create_all()

def log_activity(module_name, input_summary, result_summary):
    """Helper to log activity to the database if user is authenticated."""
    if current_user.is_authenticated:
        try:
            log = ActivityLog(
                user_id=current_user.id,
                module_name=module_name,
                input_summary=input_summary[:190] if input_summary else None,
                result_summary=result_summary[:190] if result_summary else None
            )
            db.session.add(log)
            db.session.commit()
        except Exception as e:
            print(f"Error logging activity: {e}")

# ── Root Route ───────────────────────────────────────────────
@app.route("/")
def index():
    """Redirect to the main dashboard or login."""
    if current_user.is_authenticated:
        return redirect(url_for('analytics.dashboard'))
    return redirect(url_for('auth.login'))

# ── Sentiment Analysis Page & API ────────────────────────────
@app.route("/sentiment")
@login_required
def sentiment_page():
    return render_template("sentiment.html")

@app.route("/api/sentiment", methods=["POST"])
@login_required
def sentiment_api():
    if not request.is_json:
        return jsonify({"error": True, "message": "Request must be JSON."}), 400
    data = request.get_json(silent=True)
    if not data or "text" not in data:
        return jsonify({"error": True, "message": "Missing 'text' field."}), 400
    text = data.get("text", "").strip()
    if not text:
        return jsonify({"error": True, "message": "Text cannot be empty."}), 400

    result = analyze_sentiment(text)
    if result.get("error"):
        return jsonify(result), 500
        
    log_activity("Sentiment Analysis", text, f"Sentiment: {result.get('sentiment')}")
    return jsonify(result), 200

# ── Translator Page & API ────────────────────────────────────
@app.route("/translator")
@login_required
def translator_page():
    return render_template("translator.html")

@app.route("/api/translate", methods=["POST"])
@login_required
def translate_api():
    if not request.is_json:
        return jsonify({"error": True, "message": "Request must be JSON."}), 400
    data = request.get_json(silent=True)
    if not data or "text" not in data:
        return jsonify({"error": True, "message": "Missing 'text' field."}), 400

    text        = data.get("text", "").strip()
    target_lang = data.get("target_lang", "en").strip()
    source_lang = data.get("source_lang", "auto").strip()

    if not text:
        return jsonify({"error": True, "message": "Text cannot be empty."}), 400

    result = translate_text(text, target_lang, source_lang)
    if result.get("error"):
        return jsonify(result), 500
        
    log_activity("Translator", f"To {target_lang}: {text}", "Translation successful")
    return jsonify(result), 200

# ── OCR Page & API ───────────────────────────────────────────
@app.route("/ocr")
@login_required
def ocr_page():
    return render_template("ocr.html")

@app.route("/api/ocr", methods=["POST"])
@login_required
def ocr_api():
    if "image" not in request.files:
        return jsonify({"error": True, "message": "No image file provided."}), 400
    file = request.files["image"]
    if not file or file.filename == "":
        return jsonify({"error": True, "message": "Empty file received."}), 400

    result = extract_text(file.read(), file.mimetype)
    if result.get("error"):
        return jsonify(result), 500
        
    log_activity("OCR Scanner", file.filename, f"Extracted {result.get('word_count')} words")
    return jsonify(result), 200

# ── Vision Page & API ────────────────────────────────────────
@app.route("/vision")
@login_required
def vision_page():
    return render_template("vision.html")

@app.route("/api/vision", methods=["POST"])
@login_required
def vision_api():
    if "image" not in request.files:
        return jsonify({"error": True, "message": "No image file provided."}), 400
    file = request.files["image"]
    if not file or file.filename == "":
        return jsonify({"error": True, "message": "Empty file received."}), 400

    result = analyze_image(file.read(), file.mimetype)
    if result.get("error"):
        return jsonify(result), 500
        
    log_activity("Image Intelligence", file.filename, result.get("caption", "No caption"))
    return jsonify(result), 200

# ── Classifier Page & API ────────────────────────────────────
@app.route("/classifier")
@login_required
def classifier_page():
    return render_template("classifier.html")

@app.route("/api/classify", methods=["POST"])
@login_required
def classify_api():
    if "image" not in request.files:
        return jsonify({"error": True, "message": "No image file provided."}), 400
    file = request.files["image"]
    if not file or file.filename == "":
        return jsonify({"error": True, "message": "Empty file received."}), 400

    result = classify_image(file.read(), file.mimetype)
    if result.get("error"):
        return jsonify(result), 500
        
    log_activity("Image Classifier", file.filename, f"Top class: {result.get('top_class')}")
    return jsonify(result), 200

# ── Language Analysis Page & API ─────────────────────────────
@app.route("/language-analysis")
@login_required
def language_analysis_page():
    return render_template("language_analysis.html")

@app.route("/api/language-analysis", methods=["POST"])
@login_required
def language_analysis_api():
    if not request.is_json:
        return jsonify({"error": True, "message": "Request must be JSON."}), 400
    data = request.get_json(silent=True)
    if not data or "text" not in data:
        return jsonify({"error": True, "message": "Missing 'text' field."}), 400
    text = data.get("text", "").strip()
    if not text:
        return jsonify({"error": True, "message": "Text cannot be empty."}), 400
        
    result = analyze_text_nlp(text)
    if result.get("error"):
        return jsonify(result), 500
        
    log_activity("Language Analysis", text, f"Lang: {result.get('language')}, {len(result.get('entities', []))} entities")
    return jsonify(result), 200

# ── Summarizer Page & API ────────────────────────────────────
@app.route("/summarizer")
@login_required
def summarizer_page():
    return render_template("summarizer.html")

@app.route("/api/summarizer", methods=["POST"])
@login_required
def summarizer_api():
    if not request.is_json:
        return jsonify({"error": True, "message": "Request must be JSON."}), 400
    data = request.get_json(silent=True)
    if not data or "text" not in data:
        return jsonify({"error": True, "message": "Missing 'text' field."}), 400
    text = data.get("text", "").strip()
    if not text:
        return jsonify({"error": True, "message": "Text cannot be empty."}), 400
    summary_length = data.get("length", "medium").strip()
    
    result = summarize_text(text, summary_length)
    if result.get("error"):
        return jsonify(result), 500
        
    log_activity("Text Summarizer", text, f"Summarized to {result.get('word_count')} words")
    return jsonify(result), 200

# ── Run Application ──────────────────────────────────────────
if __name__ == "__main__":
    debug_mode = os.getenv("FLASK_DEBUG", "True").lower() == "true"
    app.run(
        host="0.0.0.0",
        port=5000,
        debug=debug_mode
    )
