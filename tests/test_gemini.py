
from dotenv import load_dotenv
from google import genai
import os

load_dotenv(override=True)

api_key = os.getenv("GEMINI_API_KEY")
model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

if not api_key:
    raise ValueError("GEMINI_API_KEY missing from .env")

client = genai.Client(api_key=api_key)

try:
    interaction = client.interactions.create(
        model=model,
        input="Reply with exactly: FINMIND AI CONNECTED"
    )

    print("Gemini connection successful!")
    print(interaction.output_text)

except Exception as error:
    print("Gemini connection failed:")
    print(error)
