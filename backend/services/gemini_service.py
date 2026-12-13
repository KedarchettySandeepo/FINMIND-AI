
import os
import json
import base64
import re

from datetime import date

from google import genai
from backend.models.receipt import ReceiptData


class GeminiService:

    def __init__(self):
        """Initialize Gemini AI client."""

        api_key = os.getenv("GEMINI_API_KEY")

        if not api_key:
            raise ValueError(
                "GEMINI_API_KEY is missing. Check your .env file."
            )

        self.client = genai.Client(api_key=api_key)

        self.model = os.getenv(
            "GEMINI_MODEL",
            "gemini-3.5-flash-lite"
        )

    @staticmethod
    def validate_transaction_date(extracted_data):
        """
        Validate transaction date.

        Accept only a real calendar date in YYYY-MM-DD format.
        Never replace a missing or invalid date with today's date.
        """

        transaction_date = extracted_data.get("transaction_date")

        if transaction_date in (None, ""):
            extracted_data["transaction_date"] = None
            return extracted_data

        if not isinstance(transaction_date, str):
            extracted_data["transaction_date"] = None
            extracted_data.setdefault("warnings", []).append(
                "Transaction date was not a valid text date."
            )
            return extracted_data

        transaction_date = transaction_date.strip()

        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", transaction_date):
            extracted_data["transaction_date"] = None
            extracted_data.setdefault("warnings", []).append(
                "Transaction date format was invalid. "
                "Expected YYYY-MM-DD."
            )
            return extracted_data

        try:
            date.fromisoformat(transaction_date)

        except ValueError:
            extracted_data["transaction_date"] = None
            extracted_data.setdefault("warnings", []).append(
                "Extracted transaction date is not a valid calendar date."
            )
            return extracted_data

        extracted_data["transaction_date"] = transaction_date

        return extracted_data

    def extract_receipt(self, image_bytes, mime_type):
        """Extract and validate structured expense information."""

        image_base64 = base64.b64encode(
            image_bytes
        ).decode("utf-8")

        prompt = """
You are FINMIND AI, a highly accurate receipt extraction system.

Analyze the provided receipt image carefully.

Return ONLY valid JSON.
Do not include Markdown code fences or explanations.

Required structure:

{
    "merchant_name": "string or null",
    "transaction_date": "YYYY-MM-DD or null",
    "currency": "ISO currency code or null",
    "subtotal": 0.00,
    "tax_amount": 0.00,
    "total_amount": 0.00,
    "category": "Food/Travel/Shopping/Office/Healthcare/Other",
    "payment_method": "string or null",
    "items": [
        {
            "name": "string",
            "quantity": 1,
            "price": 0.00
        }
    ],
    "warnings": []
}

CRITICAL DATE EXTRACTION RULES:

1. Extract the transaction date printed on the receipt.

2. Look specifically for labels such as:
   Date, Transaction Date, Purchase Date, Sale Date.

3. Do NOT use:
   - Image upload date.
   - Current system date.
   - File creation date.
   - File modification date.
   - Receipt processing date.
   - Return-by date.
   - Due date.
   - Warranty date.
   - Previous transaction date.

4. If the receipt contains multiple dates, identify the date
   associated with the actual purchase or transaction.

5. Convert the printed transaction date into YYYY-MM-DD.

6. Carefully distinguish day and month.
   For example:
   12/13/2026 means 2026-12-13 when the receipt
   clearly uses MM/DD/YYYY.
   13/12/2026 means 2026-12-13 when it uses DD/MM/YYYY.

7. Do not guess the date format if it is ambiguous.
   Return null and add a warning.

8. If the printed transaction date is unclear or unreadable,
   return null rather than inventing a date.

9. Never change a printed date to today's date.

OTHER EXTRACTION RULES:

10. Never invent missing information.
11. Use null for missing text or date values.
12. Use numbers for monetary values.
13. Use ISO currency codes such as INR, USD, EUR, CHF.
14. Extract every clearly visible purchased item.
15. Item price must represent the line-item total.
16. Do not confuse subtotal, tax and final total.
17. Add warnings if information is unclear.
18. Return valid JSON only.
"""

        try:
            interaction = self.client.interactions.create(
                model=self.model,
                input=[
                    {
                        "type": "text",
                        "text": prompt
                    },
                    {
                        "type": "image",
                        "data": image_base64,
                        "mime_type": mime_type
                    }
                ]
            )

            output = interaction.output_text

            if not output:
                raise ValueError(
                    "Gemini returned an empty response."
                )

            output = output.strip()

            # Remove Markdown code fences if present
            if output.startswith("```"):
                lines = output.split("\n")

                if lines[0].startswith("```"):
                    lines = lines[1:]

                if lines and lines[-1].strip() == "```":
                    lines = lines[:-1]

                output = "\n".join(lines).strip()

            # Parse JSON
            try:
                extracted_data = json.loads(output)

            except json.JSONDecodeError as error:
                raise ValueError(
                    f"Gemini returned invalid JSON: {output}"
                ) from error

            if not isinstance(extracted_data, dict):
                raise ValueError(
                    "Gemini response must be a JSON object."
                )

            # Ensure warnings is always a list
            if not isinstance(extracted_data.get("warnings"), list):
                extracted_data["warnings"] = []

            # Validate transaction date before Pydantic validation
            extracted_data = self.validate_transaction_date(
                extracted_data
            )

            # Validate extracted data using Pydantic
            validated_receipt = ReceiptData.model_validate(
                extracted_data
            )

            # Return JSON-compatible data
            return validated_receipt.model_dump(mode="json")

        except Exception as error:
            raise RuntimeError(
                f"Receipt extraction failed: {error}"
            ) from error
