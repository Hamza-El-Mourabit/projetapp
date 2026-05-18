# CodeMentor ENSABM

CodeMentor is an AI-powered programming assistant for CS engineering students, featuring adaptive exercises, intelligent tutoring, automated code review, a prompt engineering lab, and real-time TP session tracking.

## Architecture
- **Backend**: Python, Flask, SQLAlchemy, SQLite, Anthropic API (Claude), psutil+watchdog (monitoring).
- **Frontend**: React, Vite, Recharts.

## Setup Instructions

### 1. Backend Setup
Make sure you have Python 3.11+ installed.

```bash
cd backend
pip install -r requirements.txt
```

Set your Anthropic API Key and run the Flask server:
```bash
# On Windows PowerShell
$env:ANTHROPIC_API_KEY="your_api_key_here"
python app.py
```

### 2. Frontend Setup
Make sure you have Node.js installed.

```bash
cd frontend
npm install
npm start
```

### 3. Usage
The Application will be available at `http://localhost:3000`. You can start exploring the Dashboard, ask the AI Tutor for help, generate personalized exercises, or analyze real-time TP sessions.

Enjoy CodeMentor!
