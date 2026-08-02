# BigQuery Release Notes Pulse & Tweet Studio ⚡

A modern web application built with **Python Flask** and **Vanilla HTML5/CSS3/JS** that live-fetches Google Cloud's BigQuery release notes XML feed and provides an interactive studio to format, preview, and post updates directly to X (Twitter).

![BigQuery Release Pulse Banner](https://img.shields.io/badge/BigQuery-Release%20Pulse-4285F4?style=for-the-badge&logo=googlecloud&logoColor=white)
![Flask](https://img.shields.io/badge/Backend-Flask-000000?style=for-the-badge&logo=flask&logoColor=white)
![CSS3](https://img.shields.io/badge/UI-Glassmorphism-1572B6?style=for-the-badge&logo=css3&logoColor=white)

---

## 🌟 Key Features

- **Live Feed Parsing**: Ingests `https://docs.cloud.google.com/feeds/bigquery-release-notes.xml` directly from Google Cloud.
- **Refresh with Spinner**: Instant manual refresh button with real-time fetch indicator and cache management.
- **Tweet Studio Modal**: Select any specific release update and customize a tweet with:
  - 4 Style Presets (*🚀 Announcement*, *💡 Takeaway*, *🛠️ Tech Focus*, *⚡ Short*)
  - Character counter & progress bar (280-char limit indicator)
  - Quick hashtag chips (`#BigQuery`, `#GoogleCloud`, `#DataEngineering`, `#GCP`)
  - One-click **"Tweet on X"** intent launcher
- **Search & Tag Filtering**: Instant search across keywords, feature stages (GA, Preview), and topic tags (SQL, Pipelines, Storage, Security).
- **Dark Glassmorphic UI**: High-end responsive interface designed with Google Cloud color accents and micro-animations.

---

## 🛠️ Local Development Setup

### Prerequisites
- Python 3.9+ installed

### Steps

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/bigquery-release-notes-app.git
   cd bigquery-release-notes-app
   ```

2. **Create and activate virtual environment:**
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate  # On Windows: .venv\Scripts\activate
   ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Run the Flask server:**
   ```bash
   python app.py
   ```
   Open your browser at `http://127.0.0.1:5050`.

---

## 🚀 Deployment Options

### Option 1: Render / Railway / Fly.io (Free & Easy)
1. Push your repository to GitHub.
2. Connect your repo to **Render** or **Railway**.
3. Set the Start Command:
   ```bash
   gunicorn app:app --bind 0.0.0.0:$PORT
   ```

### Option 2: Google Cloud Run (Recommended for GCP Ecosystem)
Build and deploy using Google Cloud SDK:
```bash
gcloud run deploy bigquery-release-pulse \
  --source . \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated
```

---

## 📄 License
[MIT License](LICENSE)
