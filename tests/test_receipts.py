
import requests
import os

API_URL = "http://127.0.0.1:5000/api/receipts/upload"

IMAGE_PATH = "uploads/receipts/sample.png"

if not os.path.exists(IMAGE_PATH):
    raise FileNotFoundError(
        f"Receipt image not found: {IMAGE_PATH}"
    )

with open(IMAGE_PATH, "rb") as image:
    response = requests.post(
        API_URL,
        files={
            "receipt": (
                "sample.jpg",
                image,
                "image/jpeg"
            )
        },
        timeout=120
    )

print("HTTP Status:", response.status_code)
print("Response:")

try:
    print(response.json())
except ValueError:
    print(response.text)
