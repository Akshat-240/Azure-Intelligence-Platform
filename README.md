# Azure AI Enterprise Intelligence Platform

A production-grade, multi-user enterprise SaaS dashboard powered by **Microsoft Azure AI Services** and built with **Flask**.

## Features

- 🔐 **Authentication** — User registration, login, and logout with hashed passwords (Flask-Login + Bcrypt)
- 💬 **Sentiment Analysis** — Customer review classification via Azure AI Language
- 🌐 **Translator** — Multi-language translation via Azure Translator API
- 🔍 **OCR Scanner** — Document & invoice text extraction via Azure Computer Vision (v4)
- 🖼️ **Image Intelligence** — AI captioning, object detection & semantic tagging via Azure Computer Vision
- 🏷️ **Image Classifier** — Custom image classification via Azure Custom Vision
- 🗣️ **Entity & Language Analysis** — NER, key phrases, language detection via Azure AI Language
- 📋 **Text Summarizer** — Abstractive summarization via Azure AI Language
- 📊 **Analytics Dashboard** — Real-time usage charts (Chart.js) and PDF report export

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python Flask |
| Database | SQLite (Flask-SQLAlchemy) |
| Auth | Flask-Login + Flask-Bcrypt |
| AI Services | Microsoft Azure AI (Language, Vision, Translator, Custom Vision) |
| Frontend | HTML5, CSS3 (Glassmorphism), Vanilla JS |
| Charts | Chart.js |

## Setup

### 1. Clone the repository
```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git
cd project
```

### 2. Create a virtual environment and install dependencies
```bash
python -m venv venv
venv\Scripts\activate      # Windows
pip install -r requirements.txt
```

### 3. Configure environment variables
Copy the example env file and fill in your Azure credentials:
```bash
copy .env.example .env
```

Edit `.env` with your keys:
```env
AZURE_LANGUAGE_ENDPOINT=https://YOUR_RESOURCE.cognitiveservices.azure.com/
AZURE_LANGUAGE_KEY=YOUR_KEY
AZURE_TRANSLATOR_KEY=YOUR_KEY
AZURE_TRANSLATOR_REGION=YOUR_REGION
AZURE_VISION_ENDPOINT=https://YOUR_RESOURCE.cognitiveservices.azure.com/
AZURE_VISION_KEY=YOUR_KEY
AZURE_CUSTOM_VISION_PREDICTION_KEY=YOUR_KEY
AZURE_CUSTOM_VISION_PREDICTION_ENDPOINT=https://YOUR_RESOURCE-prediction.cognitiveservices.azure.com/
AZURE_CUSTOM_VISION_PROJECT_ID=YOUR_PROJECT_ID
AZURE_CUSTOM_VISION_ITERATION_NAME=Iteration1
SECRET_KEY=your_long_random_secret_key
```

### 4. Run the application
```bash
python app.py
```

Open **http://localhost:5000** in your browser. Sign up for an account to get started.

## Project Structure

```
project/
├── app.py                  # Main Flask application
├── requirements.txt        # Python dependencies
├── .env                    # Environment variables (NOT committed)
├── .env.example            # Template for environment variables
├── database/
│   ├── __init__.py         # DB, Bcrypt, LoginManager setup
│   └── models.py           # User & ActivityLog models
├── auth/
│   └── routes.py           # Login, Signup, Logout blueprint
├── analytics/
│   └── routes.py           # Dashboard & analytics blueprint
├── services/               # Azure AI service integrations
│   ├── sentiment_service.py
│   ├── translator_service.py
│   ├── ocr_service.py
│   ├── vision_service.py
│   ├── classifier_service.py
│   ├── language_service.py
│   └── summarizer_service.py
├── templates/              # Jinja2 HTML templates
└── static/                 # CSS, JS assets
    ├── css/
    └── js/
```
