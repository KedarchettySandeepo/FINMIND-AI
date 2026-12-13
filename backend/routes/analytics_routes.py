
from flask import Blueprint, jsonify
from database.db import get_db_connection

analytics_bp = Blueprint("analytics", __name__)


@analytics_bp.route("/api/analytics", methods=["GET"])
def get_analytics():
    """Generate analytics using INR-normalized expense values."""

    connection = get_db_connection()

    try:
        with connection.cursor() as cursor:

            # Use INR equivalent where available.
            # For INR receipts, use the original amount.
            # Foreign receipts without conversion remain NULL.
            inr_amount = """
                CASE
                    WHEN UPPER(currency) = 'INR'
                        THEN total_amount
                    ELSE total_amount_inr
                END
            """

            # 1. Overall expense summary
            cursor.execute(f"""
                SELECT
                    COUNT(*) AS total_receipts,
                    COALESCE(SUM({inr_amount}), 0) AS total_expenses,
                    COALESCE(AVG({inr_amount}), 0) AS average_expense,
                    COALESCE(
                        SUM(
                            CASE
                                WHEN UPPER(currency) = 'INR'
                                    THEN tax_amount
                                WHEN total_amount > 0
                                     AND total_amount_inr IS NOT NULL
                                    THEN tax_amount * exchange_rate
                                ELSE NULL
                            END
                        ), 0
                    ) AS total_tax,
                    SUM(
                        CASE
                            WHEN {inr_amount} IS NULL THEN 1
                            ELSE 0
                        END
                    ) AS unconverted_receipts
                FROM receipts
            """)

            summary = cursor.fetchone()

            # 2. Spending by category
            cursor.execute(f"""
                SELECT
                    category,
                    COUNT(*) AS receipt_count,
                    COALESCE(SUM({inr_amount}), 0) AS total_amount
                FROM receipts
                GROUP BY category
                ORDER BY total_amount DESC
            """)

            category_data = cursor.fetchall()

            # 3. Monthly spending
            cursor.execute(f"""
                SELECT
                    DATE_FORMAT(transaction_date, '%Y-%m') AS month,
                    COUNT(*) AS receipt_count,
                    COALESCE(SUM({inr_amount}), 0) AS total_amount
                FROM receipts
                WHERE transaction_date IS NOT NULL
                GROUP BY DATE_FORMAT(transaction_date, '%Y-%m')
                ORDER BY month ASC
            """)

            monthly_data = cursor.fetchall()

            # 4. Top merchants
            cursor.execute(f"""
                SELECT
                    merchant_name,
                    COUNT(*) AS receipt_count,
                    COALESCE(SUM({inr_amount}), 0) AS total_amount
                FROM receipts
                WHERE merchant_name IS NOT NULL
                GROUP BY merchant_name
                ORDER BY total_amount DESC
                LIMIT 5
            """)

            top_merchants = cursor.fetchall()

            # 5. Recent transactions
            cursor.execute(f"""
                SELECT
                    receipt_id,
                    merchant_name,
                    transaction_date,
                    category,
                    currency,
                    total_amount,
                    {inr_amount} AS total_amount_inr
                FROM receipts
                ORDER BY created_at DESC
                LIMIT 10
            """)

            recent_transactions = cursor.fetchall()

        return jsonify({
            "success": True,
            "currency": "INR",
            "summary": summary,
            "category_breakdown": category_data,
            "monthly_spending": monthly_data,
            "top_merchants": top_merchants,
            "recent_transactions": recent_transactions
        }), 200

    except Exception as error:
        return jsonify({
            "success": False,
            "error": str(error)
        }), 500

    finally:
        connection.close()
