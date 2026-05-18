import sys
import os
import json

# Setup env for imports
sys.path.append(os.getcwd())

# Import models and ai_service
from app import app
from ai_service import evaluate_prompt

# Test 1: Direct AI Service call
print("--- [TEST 1] AI SERVICE DIRECT ---")
try:
    test_prompt = "Dis bonjour"
    result = evaluate_prompt(test_prompt)
    print("Success! JSON Result:")
    print(json.dumps(result, indent=2))
except Exception as e:
    print(f"FAILED! Error: {e}")

# Test 2: Flask Route call (Mock ctx)
print("\n--- [TEST 2] FLASK APP CONTEXT ---")
with app.app_context():
    try:
        from models import Prompt, db
        # We simulate a call to the DB or just the logic
        print("Database/App context is OK")
    except Exception as e:
        print(f"FAILED! Error: {e}")
