
import os
import uuid
import math
from datetime import date

from flask import Blueprint, jsonify, request
from database.db import get_db_connection


expense_bp = Blueprint("expenses", __name__)

UPLOAD_FOLDER = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(__file__))),
    "uploads",
    "receipts"
)

IMAGE_EXTENSIONS = [".jpg", ".png", ".webp"]

ALLOWED_CATEGORIES = {
    "Food",
    "Travel",
    "Shopping",
    "Office",
    "Healthcare",
    "Other"
}

SUPPORTED_CURRENCIES = {
    "INR", "USD", "EUR", "GBP", "CHF",
    "CAD", "AUD", "JPY", "CNY", "AED",
    "SGD", "NZD", "HKD", "SAR", "ZAR",
    "KRW", "THB", "MYR", "IDR", "BDT",
    "PKR", "NPR", "LKR", "BRL", "MXN"
}


# --------------------------------------------------
# HELPER FUNCTIONS
# --------------------------------------------------

def get_receipt_image_path(receipt_id):
    """Find locally stored receipt image using UUID."""

    for extension in IMAGE_EXTENSIONS:
        image_path = os.path.join(
            UPLOAD_FOLDER,
            receipt_id + extension
        )

        if os.path.isfile(image_path):
            return image_path

    return None


def add_image_url(receipt):
    """Attach receipt image URL to API response."""

    receipt["image_url"] = (
        f"/receipt-images/{receipt['receipt_id']}"
    )

    return receipt


def validate_receipt_id(receipt_id):
    """Validate and normalize UUID."""

    try:
        return str(uuid.UUID(receipt_id))

    except (ValueError, TypeError, AttributeError):
        return None


def validate_amount(value, field_name):
    """Validate monetary values."""

    if isinstance(value, bool):
        raise ValueError(
            f"{field_name} must be a valid non-negative number"
        )

    try:
        number = float(value)

        if not math.isfinite(number) or number < 0:
            raise ValueError()

        return number

    except (ValueError, TypeError, OverflowError):
        raise ValueError(
            f"{field_name} must be a valid non-negative number"
        )


# --------------------------------------------------
# GET ALL RECEIPTS WITH FILTERS
# --------------------------------------------------

@expense_bp.route("/api/receipts", methods=["GET"])
def get_receipts():

    connection = None

    try:
        connection = get_db_connection()

        query = """
            SELECT
                receipt_id,
                merchant_name,
                transaction_date,
                currency,
                subtotal,
                tax_amount,
                total_amount,

                -- Currency conversion fields
                exchange_rate,
                total_amount_inr,
                conversion_updated_at,

                category,
                payment_method,
                filename,
                created_at

            FROM receipts
            WHERE 1=1
        """

        params = []

        category = request.args.get("category")

        if category:
            query += " AND category = %s"
            params.append(category)

        merchant = request.args.get("merchant")

        if merchant:
            query += " AND merchant_name LIKE %s"
            params.append(f"%{merchant}%")

        start_date = request.args.get("start_date")

        if start_date:
            query += " AND transaction_date >= %s"
            params.append(start_date)

        end_date = request.args.get("end_date")

        if end_date:
            query += " AND transaction_date <= %s"
            params.append(end_date)

        query += " ORDER BY created_at DESC"

        with connection.cursor() as cursor:
            cursor.execute(query, params)
            receipts = cursor.fetchall()

        for receipt in receipts:
            add_image_url(receipt)

        return jsonify({
            "success": True,
            "count": len(receipts),
            "receipts": receipts
        }), 200

    except Exception as error:
        print("Get receipts error:", error)

        return jsonify({
            "success": False,
            "error": "Could not retrieve receipts"
        }), 500

    finally:
        if connection:
            connection.close()


# --------------------------------------------------
# GET ONE RECEIPT WITH ITEMS
# --------------------------------------------------

@expense_bp.route(
    "/api/receipts/<string:receipt_id>",
    methods=["GET"]
)
def get_receipt(receipt_id):

    receipt_id = validate_receipt_id(receipt_id)

    if not receipt_id:
        return jsonify({
            "success": False,
            "error": "Invalid receipt ID"
        }), 400

    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT
                    receipt_id,
                    merchant_name,
                    transaction_date,
                    currency,
                    subtotal,
                    tax_amount,
                    total_amount,

                    exchange_rate,
                    total_amount_inr,
                    conversion_updated_at,

                    category,
                    payment_method,
                    filename,
                    created_at

                FROM receipts
                WHERE receipt_id = %s
            """, (receipt_id,))

            receipt = cursor.fetchone()

            if not receipt:
                return jsonify({
                    "success": False,
                    "error": "Receipt not found"
                }), 404

            cursor.execute("""
                SELECT
                    id,
                    item_name,
                    quantity,
                    price
                FROM receipt_items
                WHERE receipt_id = %s
                ORDER BY id
            """, (receipt_id,))

            receipt["items"] = cursor.fetchall()

        add_image_url(receipt)

        return jsonify({
            "success": True,
            "receipt": receipt
        }), 200

    except Exception as error:
        print("Get receipt details error:", error)

        return jsonify({
            "success": False,
            "error": "Could not retrieve receipt details"
        }), 500

    finally:
        if connection:
            connection.close()


# --------------------------------------------------
# UPDATE RECEIPT AND ITEMS
# --------------------------------------------------

@expense_bp.route(
    "/api/receipts/<string:receipt_id>",
    methods=["PUT"]
)
def update_receipt(receipt_id):

    receipt_id = validate_receipt_id(receipt_id)

    if not receipt_id:
        return jsonify({
            "success": False,
            "error": "Invalid receipt ID"
        }), 400

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "error": "A valid JSON object is required"
        }), 400

    # Allowed receipt fields
    allowed_fields = {
        "merchant_name",
        "transaction_date",
        "currency",
        "subtotal",
        "tax_amount",
        "total_amount",
        "category",
        "payment_method"
    }

    updates = {
        key: data[key]
        for key in allowed_fields
        if key in data
    }

    # Validate merchant name
    if "merchant_name" in updates:

        merchant = updates["merchant_name"]

        if not isinstance(merchant, str) or not merchant.strip():
            return jsonify({
                "success": False,
                "error": "Merchant name cannot be empty"
            }), 400

        updates["merchant_name"] = merchant.strip()

    # Validate category
    if "category" in updates:

        if updates["category"] not in ALLOWED_CATEGORIES:
            return jsonify({
                "success": False,
                "error": "Invalid category"
            }), 400

    # Validate currency
    if "currency" in updates:

        currency = updates["currency"]

        if currency is not None:

            currency = str(currency).strip().upper()

            if currency not in SUPPORTED_CURRENCIES:
                return jsonify({
                    "success": False,
                    "error": (
                        "Unsupported currency code. "
                        "Use INR, USD, CHF, EUR, GBP, etc."
                    )
                }), 400

            updates["currency"] = currency

    # Validate transaction date
    if "transaction_date" in updates:

        transaction_date = updates["transaction_date"]

        if transaction_date in (None, ""):
            updates["transaction_date"] = None

        else:
            if not isinstance(transaction_date, str):
                return jsonify({
                    "success": False,
                    "error": "Date must use YYYY-MM-DD format"
                }), 400

            try:
                updates["transaction_date"] = date.fromisoformat(
                    transaction_date
                )

            except ValueError:
                return jsonify({
                    "success": False,
                    "error": "Invalid date. Use YYYY-MM-DD format."
                }), 400

    # Validate payment method
    if "payment_method" in updates:

        payment_method = updates["payment_method"]

        if payment_method is not None:

            if not isinstance(payment_method, str):
                return jsonify({
                    "success": False,
                    "error": "Invalid payment method"
                }), 400

            updates["payment_method"] = payment_method.strip() or None

    # Validate financial amounts
    for field in (
        "subtotal",
        "tax_amount",
        "total_amount"
    ):

        if field in updates and updates[field] is not None:

            try:
                updates[field] = validate_amount(
                    updates[field],
                    field
                )

            except ValueError as error:
                return jsonify({
                    "success": False,
                    "error": str(error)
                }), 400

    # Validate receipt items
    items = data.get("items")

    if items is not None:

        if not isinstance(items, list):
            return jsonify({
                "success": False,
                "error": "Items must be a list"
            }), 400

        for item in items:

            if not isinstance(item, dict):
                return jsonify({
                    "success": False,
                    "error": "Each item must be an object"
                }), 400

            name = item.get(
                "item_name",
                item.get("name")
            )

            if not isinstance(name, str) or not name.strip():
                return jsonify({
                    "success": False,
                    "error": "Every item must have a valid name"
                }), 400

            try:
                quantity = float(item.get("quantity", 1))

                price = validate_amount(
                    item.get("price"),
                    "Item price"
                )

                if (
                    isinstance(item.get("quantity", 1), bool)
                    or not math.isfinite(quantity)
                    or quantity <= 0
                ):
                    raise ValueError()

                item["quantity"] = quantity
                item["price"] = price
                item["item_name"] = name.strip()

            except (ValueError, TypeError, OverflowError):
                return jsonify({
                    "success": False,
                    "error": (
                        "Each item needs a name, "
                        "positive quantity and non-negative price"
                    )
                }), 400

    # Update database
    connection = None

    try:
        connection = get_db_connection()

        with connection.cursor() as cursor:

            # Confirm receipt exists
            cursor.execute("""
                SELECT receipt_id
                FROM receipts
                WHERE receipt_id = %s
            """, (receipt_id,))

            if not cursor.fetchone():
                return jsonify({
                    "success": False,
                    "error": "Receipt not found"
                }), 404

            # Update receipt information
            if updates:

                assignments = ", ".join(
                    f"{field} = %s"
                    for field in updates
                )

                values = list(updates.values()) + [receipt_id]

                cursor.execute(
                    f"""
                    UPDATE receipts
                    SET {assignments}
                    WHERE receipt_id = %s
                    """,
                    values
                )

                # Original financial data changed:
                # clear conversion to prevent stale INR values.
                if "total_amount" in updates or "currency" in updates:
                    cursor.execute("""
                        UPDATE receipts
                        SET exchange_rate = NULL,
                            total_amount_inr = NULL,
                            conversion_updated_at = NULL
                        WHERE receipt_id = %s
                    """, (receipt_id,))

            # Update receipt items
            if items is not None:

                cursor.execute("""
                    DELETE FROM receipt_items
                    WHERE receipt_id = %s
                """, (receipt_id,))

                for item in items:

                    cursor.execute("""
                        INSERT INTO receipt_items (
                            receipt_id,
                            item_name,
                            quantity,
                            price
                        )
                        VALUES (%s, %s, %s, %s)
                    """, (
                        receipt_id,
                        item["item_name"],
                        item["quantity"],
                        item["price"]
                    ))

        connection.commit()

        return jsonify({
            "success": True,
            "message": "Receipt updated successfully",
            "receipt_id": receipt_id
        }), 200

    except Exception as error:
        if connection:
            connection.rollback()

        print("Update receipt error:", error)

        return jsonify({
            "success": False,
            "error": "Could not update receipt"
        }), 500

    finally:
        if connection:
            connection.close()


# --------------------------------------------------
# DELETE RECEIPT AND IMAGE
# --------------------------------------------------

@expense_bp.route(
    "/api/receipts/<string:receipt_id>",
    methods=["DELETE"]
)
def delete_receipt(receipt_id):

    receipt_id = validate_receipt_id(receipt_id)

    if not receipt_id:
        return jsonify({
            "success": False,
            "error": "Invalid receipt ID"
        }), 400

    connection = None

    try:
        image_path = get_receipt_image_path(receipt_id)

        connection = get_db_connection()

        with connection.cursor() as cursor:

            cursor.execute("""
                SELECT receipt_id
                FROM receipts
                WHERE receipt_id = %s
            """, (receipt_id,))

            if not cursor.fetchone():
                return jsonify({
                    "success": False,
                    "error": "Receipt not found"
                }), 404

            cursor.execute("""
                DELETE FROM receipts
                WHERE receipt_id = %s
            """, (receipt_id,))

        connection.commit()

        # Delete image after successful database deletion
        if image_path and os.path.isfile(image_path):
            try:
                os.remove(image_path)
            except OSError:
                pass

        return jsonify({
            "success": True,
            "message": "Receipt deleted successfully",
            "receipt_id": receipt_id
        }), 200

    except Exception as error:
        if connection:
            connection.rollback()

        print("Delete receipt error:", error)

        return jsonify({
            "success": False,
            "error": "Could not delete receipt"
        }), 500

    finally:
        if connection:
            connection.close()
