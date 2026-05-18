import sys
import os
sys.path.append(os.getcwd())
from ai_service import generate_exercise

try:
    print("Testing generate_exercise...")
    result = generate_exercise("Python", "Débutant", "Boucles for")
    print("Success! Result:")
    print(result)
except Exception as e:
    print(f"Error: {e}")
