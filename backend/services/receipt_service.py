
from database.db import get_db_connection
from backend.services.currency_service import CurrencyService


class ReceiptService:

    currency_service = CurrencyService()

    @staticmethod
    def is_duplicate(image_hash):
        connection = get_db_connection()

        try:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    SELECT receipt_id
                    FROM receipts
                    WHERE image_hash = %s
                    LIMIT 1
                    """,
                    (image_hash,)
                )
                return cursor.fetchone() is not None
        finally:
            connection.close()

    @staticmethod
    def save_receipt(receipt_id, image_hash, filename, data):
        connection = get_db_connection()

        try:
            original_currency = str(
                data.get("currency", "INR")
            ).upper()

            original_total = float(data.get("total_amount") or 0)

            # Calculate INR equivalent
            conversion = ReceiptService.currency_service.convert_to_inr(
                original_total,
                original_currency
            )

            exchange_rate = conversion["exchange_rate"]
            total_amount_inr = conversion["converted_amount"]

            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO receipts (
                        receipt_id,
                        image_hash,
                        filename,
                        merchant_name,
                        transaction_date,
                        currency,
                        subtotal,
                        tax_amount,
                        total_amount,
                        category,
                        payment_method,
                        exchange_rate,
                        total_amount_inr,
                        conversion_updated_at
                    )
                    VALUES (
                        %s, %s, %s, %s, %s, %s,
                        %s, %s, %s, %s, %s, %s, %s,
                        CURRENT_TIMESTAMP
                    )
                    """,
                    (
                        receipt_id,
                        image_hash,
                        filename,
                        data.get("merchant_name"),
                        data.get("transaction_date"),
                        original_currency,
                        data.get("subtotal"),
                        data.get("tax_amount"),
                        original_total,
                        data.get("category"),
                        data.get("payment_method"),
                        exchange_rate,
                        total_amount_inr
                    )
                )

                items = data.get("items", [])

                if items:
                    cursor.executemany(
                        """
                        INSERT INTO receipt_items (
                            receipt_id,
                            item_name,
                            quantity,
                            price
                        )
                        VALUES (%s, %s, %s, %s)
                        """,
                        [
                            (
                                receipt_id,
                                item["name"],
                                item["quantity"],
                                item["price"]
                            )
                            for item in items
                        ]
                    )

            connection.commit()
            return True

        except Exception:
            connection.rollback()
            raise

        finally:
            connection.close()
