
import os
import io
import json
import uuid
from datetime import datetime, timedelta, date

import pymysql
from PIL import Image
from flask import Blueprint, request, jsonify, send_file
from werkzeug.utils import secure_filename

from backend.services.gemini_service import GeminiService
from backend.services.duplicate_service import DuplicateService
from backend.services.receipt_service import ReceiptService
from database.db import get_db_connection


receipt_bp = Blueprint("receipts", __name__)

BASE_FOLDER = os.path.dirname(
    os.path.dirname(os.path.dirname(__file__))
)

UPLOAD_FOLDER = os.path.join(BASE_FOLDER, "uploads", "receipts")
PENDING_FOLDER = os.path.join(BASE_FOLDER, "uploads", "processed")

MAX_FILE_SIZE = 10 * 1024 * 1024
PENDING_EXPIRY_MINUTES = 30

ALLOWED_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp"
}

ALLOWED_EXTENSIONS = {".jpg", ".png", ".webp"}


def cleanup_pending(token):
    """Remove temporary image and metadata."""
    for suffix in (".json", ".jpg", ".png", ".webp"):
        path = os.path.join(PENDING_FOLDER, token + suffix)
        if os.path.isfile(path):
            os.remove(path)


def validate_receipt_data(data):
    """Validate edited receipt data before saving."""

    if not isinstance(data, dict):
        raise ValueError("Invalid receipt data.")

    merchant = str(data.get("merchant_name") or "").strip()
    currency = str(data.get("currency") or "").strip().upper()

    if not merchant:
        raise ValueError("Merchant name is required.")

    if not currency or len(currency) != 3 or not currency.isalpha():
        raise ValueError("Please enter a valid 3-letter currency code.")

    transaction_date = data.get("transaction_date")

    if transaction_date:
        try:
            date.fromisoformat(str(transaction_date))
        except ValueError:
            raise ValueError("Transaction date must use YYYY-MM-DD format.")

    def amount(value, field_name):
        try:
            number = float(value)
        except (TypeError, ValueError):
            raise ValueError(f"{field_name} must be a valid number.")

        if number < 0:
            raise ValueError(f"{field_name} cannot be negative.")

        return number

    data["merchant_name"] = merchant
    data["currency"] = currency
    data["subtotal"] = amount(data.get("subtotal", 0), "Subtotal")
    data["tax_amount"] = amount(data.get("tax_amount", 0), "Tax")
    data["total_amount"] = amount(data.get("total_amount", 0), "Total")

    items = data.get("items", [])

    if not isinstance(items, list):
        raise ValueError("Receipt items must be a list.")

    cleaned_items = []

    for item in items:
        if not isinstance(item, dict):
            raise ValueError("Invalid receipt item.")

        name = str(item.get("name") or "").strip()

        if not name:
            raise ValueError("Every item must have a name.")

        try:
            quantity = float(item.get("quantity", 1))
            price = float(item.get("price", 0))
        except (TypeError, ValueError):
            raise ValueError("Item quantity and price must be numbers.")

        if quantity <= 0 or price < 0:
            raise ValueError("Item quantity must be positive and price cannot be negative.")

        cleaned_items.append({
            "name": name,
            "quantity": quantity,
            "price": price
        })

    data["items"] = cleaned_items
    return data


# --------------------------------------------------
# ANALYZE RECEIPT — DOES NOT SAVE TO DATABASE
# --------------------------------------------------

@receipt_bp.route("/api/receipts/analyze", methods=["POST"])
def analyze_receipt():

    if "receipt" not in request.files:
        return jsonify({
            "success": False,
            "error": "No receipt file provided."
        }), 400

    file = request.files["receipt"]

    if not file.filename:
        return jsonify({
            "success": False,
            "error": "No file selected."
        }), 400

    mime_type = file.mimetype

    if mime_type not in ALLOWED_TYPES:
        return jsonify({
            "success": False,
            "error": "Only JPG, PNG and WEBP images are supported."
        }), 400

    image_bytes = file.read()

    if not image_bytes:
        return jsonify({
            "success": False,
            "error": "Uploaded file is empty."
        }), 400

    if len(image_bytes) > MAX_FILE_SIZE:
        return jsonify({
            "success": False,
            "error": "File exceeds 10 MB limit."
        }), 413

    try:
        with Image.open(io.BytesIO(image_bytes)) as image:
            if image.format not in {"JPEG", "PNG", "WEBP"}:
                raise ValueError("Unsupported image format.")
            image.verify()

    except Exception:
        return jsonify({
            "success": False,
            "error": "Invalid or corrupted image file."
        }), 400

    try:
        image_hash = DuplicateService.generate_hash(image_bytes)

        if ReceiptService.is_duplicate(image_hash):
            return jsonify({
                "success": False,
                "duplicate": True,
                "error": "This receipt has already been uploaded."
            }), 409

    except Exception:
        return jsonify({
            "success": False,
            "error": "Could not check duplicate receipt. Database unavailable."
        }), 503

    os.makedirs(PENDING_FOLDER, exist_ok=True)

    token = str(uuid.uuid4())
    extension = ALLOWED_TYPES[mime_type]
    original_name = secure_filename(file.filename) or "receipt"

    image_path = os.path.join(PENDING_FOLDER, token + extension)
    metadata_path = os.path.join(PENDING_FOLDER, token + ".json")

    try:
        # Save image temporarily, not as a receipt.
        with open(image_path, "wb") as output_file:
            output_file.write(image_bytes)

        metadata = {
            "token": token,
            "image_hash": image_hash,
            "filename": original_name,
            "extension": extension,
            "mime_type": mime_type,
            "created_at": datetime.utcnow().isoformat()
        }

        with open(metadata_path, "w", encoding="utf-8") as metadata_file:
            json.dump(metadata, metadata_file)

        gemini = GeminiService()
        extracted_data = gemini.extract_receipt(image_bytes, mime_type)

        return jsonify({
            "success": True,
            "message": "Receipt analyzed. Review the details before saving.",
            "upload_token": token,
            "filename": original_name,
            "extracted_data": extracted_data
        }), 200

    except Exception as error:
        cleanup_pending(token)

        return jsonify({
            "success": False,
            "error": str(error)
        }), 500


# --------------------------------------------------
# CONFIRM RECEIPT — SAVE AFTER USER REVIEW
# --------------------------------------------------

@receipt_bp.route("/api/receipts/confirm", methods=["POST"])
def confirm_receipt():

    payload = request.get_json(silent=True) or {}

    token = payload.get("upload_token")
    data = payload.get("extracted_data")

    try:
        token = str(uuid.UUID(str(token)))
    except (ValueError, TypeError, AttributeError):
        return jsonify({
            "success": False,
            "error": "Invalid or missing upload token."
        }), 400

    metadata_path = os.path.join(PENDING_FOLDER, token + ".json")

    if not os.path.isfile(metadata_path):
        return jsonify({
            "success": False,
            "error": "This pending receipt was not found. Please upload it again."
        }), 404

    try:
        with open(metadata_path, "r", encoding="utf-8") as metadata_file:
            metadata = json.load(metadata_file)

        created_at = datetime.fromisoformat(metadata["created_at"])

        if datetime.utcnow() - created_at > timedelta(minutes=PENDING_EXPIRY_MINUTES):
            cleanup_pending(token)
            return jsonify({
                "success": False,
                "error": "This review session expired. Please upload the receipt again."
            }), 410

        extension = metadata["extension"]

        if extension not in ALLOWED_EXTENSIONS:
            raise ValueError("Invalid pending image format.")

        pending_image = os.path.join(PENDING_FOLDER, token + extension)

        if not os.path.isfile(pending_image):
            raise ValueError("Pending receipt image is missing.")

        data = validate_receipt_data(data)

        # Recheck duplicates immediately before saving.
        if ReceiptService.is_duplicate(metadata["image_hash"]):
            cleanup_pending(token)
            return jsonify({
                "success": False,
                "duplicate": True,
                "error": "This receipt has already been uploaded."
            }), 409

        os.makedirs(UPLOAD_FOLDER, exist_ok=True)

        receipt_id = str(uuid.uuid4())
        final_path = os.path.join(UPLOAD_FOLDER, receipt_id + extension)

        # Move image into final storage, then save the database record.
        os.replace(pending_image, final_path)

        try:
            ReceiptService.save_receipt(
                receipt_id=receipt_id,
                image_hash=metadata["image_hash"],
                filename=metadata["filename"],
                data=data
            )

        except Exception:
            if os.path.isfile(final_path):
                os.remove(final_path)
            raise

        # Remove temporary metadata after successful save.
        if os.path.isfile(metadata_path):
            os.remove(metadata_path)

        return jsonify({
            "success": True,
            "message": "Receipt reviewed and saved successfully.",
            "receipt_id": receipt_id,
            "filename": metadata["filename"],
            "image_url": f"/receipt-images/{receipt_id}",
            "extracted_data": data
        }), 200

    except pymysql.err.IntegrityError as error:
        if error.args and error.args[0] == 1062:
            cleanup_pending(token)
            return jsonify({
                "success": False,
                "duplicate": True,
                "error": "This receipt has already been uploaded."
            }), 409

        return jsonify({
            "success": False,
            "error": "Database integrity error."
        }), 500

    except ValueError as error:
        return jsonify({
            "success": False,
            "error": str(error)
        }), 400

    except Exception as error:
        return jsonify({
            "success": False,
            "error": str(error)
        }), 500


# --------------------------------------------------
# VIEW SAVED RECEIPT IMAGE
# --------------------------------------------------

@receipt_bp.route("/receipt-images/<receipt_id>", methods=["GET"])
def view_receipt_image(receipt_id):

    try:
        receipt_id = str(uuid.UUID(receipt_id))
    except (ValueError, AttributeError):
        return jsonify({
            "success": False,
            "error": "Invalid receipt ID."
        }), 400

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:
            cursor.execute(
                """
                SELECT receipt_id
                FROM receipts
                WHERE receipt_id = %s
                LIMIT 1
                """,
                (receipt_id,)
            )
            receipt = cursor.fetchone()

        if not receipt:
            return jsonify({
                "success": False,
                "error": "Receipt not found."
            }), 404

    except Exception:
        return jsonify({
            "success": False,
            "error": "Could not access receipt database."
        }), 503

    finally:
        if connection:
            connection.close()

    for extension in ALLOWED_EXTENSIONS:
        image_path = os.path.join(
            UPLOAD_FOLDER,
            receipt_id + extension
        )

        if os.path.isfile(image_path):
            mime_type = {
                ".jpg": "image/jpeg",
                ".png": "image/png",
                ".webp": "image/webp"
            }[extension]

            return send_file(
                image_path,
                mimetype=mime_type,
                as_attachment=False,
                conditional=True
            )

    return jsonify({
        "success": False,
        "error": "Receipt image file not found."
    }), 404
