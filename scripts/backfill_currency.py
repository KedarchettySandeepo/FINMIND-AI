
from database.db import get_db_connection
from backend.services.currency_service import CurrencyService


def backfill_currency():
    currency_service = CurrencyService()
    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT receipt_id, merchant_name, currency, total_amount
                FROM receipts
                WHERE total_amount_inr IS NULL
            """)

            receipts = cursor.fetchall()

        print(f"\nFound {len(receipts)} receipts to process.\n")

        converted = 0
        skipped = 0
        failed = 0

        for receipt in receipts:
            receipt_id = receipt["receipt_id"]
            merchant = receipt["merchant_name"]
            currency = receipt["currency"]
            amount = receipt["total_amount"]

            if not currency:
                print(f"SKIPPED: {merchant} — currency is unknown.")
                skipped += 1
                continue

            try:
                result = currency_service.convert_to_inr(
                    amount,
                    currency
                )

                with connection.cursor() as cursor:
                    cursor.execute("""
                        UPDATE receipts
                        SET exchange_rate = %s,
                            total_amount_inr = %s,
                            conversion_updated_at = CURRENT_TIMESTAMP
                        WHERE receipt_id = %s
                          AND total_amount_inr IS NULL
                    """, (
                        result["exchange_rate"],
                        result["converted_amount"],
                        receipt_id
                    ))

                connection.commit()

                print(
                    f"CONVERTED: {merchant} | "
                    f"{amount} {currency} -> "
                    f"INR {result['converted_amount']}"
                )

                converted += 1

            except Exception as error:
                connection.rollback()
                print(f"FAILED: {merchant} — {error}")
                failed += 1

        print("\n========== BACKFILL SUMMARY ==========")
        print(f"Converted: {converted}")
        print(f"Skipped:   {skipped}")
        print(f"Failed:    {failed}")

    finally:
        connection.close()


if __name__ == "__main__":
    backfill_currency()
