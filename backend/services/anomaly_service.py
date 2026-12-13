
from collections import defaultdict
from statistics import median
from datetime import date, datetime
import re
import math

from database.db import get_db_connection


class AnomalyService:
    """
    FINMIND AI Expense Anomaly Detection Engine.

    Detects:
    1. Unusually high expenses.
    2. Potential duplicate transactions.
    3. Repeated merchant transactions.
    4. Receipt total inconsistencies.
    5. Receipt item subtotal inconsistencies.

    An anomaly is a warning for human review,
    not proof of fraud.
    """

    HIGH_EXPENSE_MULTIPLIER = 2.5
    MIN_HISTORY_FOR_HIGH_EXPENSE = 3
    REPEAT_MERCHANT_LIMIT = 3
    AMOUNT_TOLERANCE = 1.00

    # ==========================================
    # 1. NORMALIZE MERCHANT NAME
    # ==========================================

    @staticmethod
    def normalize_merchant(name):

        if not name:
            return ""

        return re.sub(
            r"[^a-z0-9]",
            "",
            str(name).lower()
        )

    # ==========================================
    # 2. SAFE FINANCIAL AMOUNT
    # ==========================================

    @staticmethod
    def safe_amount(value):

        try:
            amount = float(value)

            if math.isfinite(amount) and amount >= 0:
                return amount

        except (TypeError, ValueError):
            pass

        return None

    # ==========================================
    # 3. FETCH RECEIPTS
    # ==========================================

    @staticmethod
    def get_receipts():

        connection = get_db_connection()

        try:

            with connection.cursor() as cursor:

                cursor.execute("""
                    SELECT
                        receipt_id,
                        merchant_name,
                        transaction_date,
                        currency,
                        total_amount,
                        total_amount_inr,
                        subtotal,
                        tax_amount,
                        category,
                        payment_method
                    FROM receipts
                    ORDER BY
                        transaction_date ASC,
                        created_at ASC
                """)

                return cursor.fetchall()

        finally:
            connection.close()

    # ==========================================
    # 4. FETCH RECEIPT ITEMS
    # ==========================================

    @staticmethod
    def get_receipt_items():

        connection = get_db_connection()

        try:

            with connection.cursor() as cursor:

                cursor.execute("""
                    SELECT
                        receipt_id,
                        SUM(price) AS item_total,
                        COUNT(*) AS item_count
                    FROM receipt_items
                    GROUP BY receipt_id
                """)

                return {
                    row["receipt_id"]: row
                    for row in cursor.fetchall()
                }

        finally:
            connection.close()

    # ==========================================
    # 5. GET AMOUNT IN INR
    # ==========================================

    @staticmethod
    def get_inr_amount(receipt):

        currency = str(
            receipt.get("currency") or ""
        ).upper()

        if currency == "INR":

            return AnomalyService.safe_amount(
                receipt.get("total_amount")
            )

        return AnomalyService.safe_amount(
            receipt.get("total_amount_inr")
        )

    # ==========================================
    # 6. NORMALIZE TRANSACTION DATE
    # ==========================================

    @staticmethod
    def get_date(receipt):

        value = receipt.get("transaction_date")

        if isinstance(value, datetime):
            return value.date()

        if isinstance(value, date):
            return value

        if isinstance(value, str):

            try:
                return date.fromisoformat(value[:10])

            except ValueError:
                return None

        return None

    # ==========================================
    # 7. DETECT UNUSUALLY HIGH EXPENSES
    # ==========================================

    @classmethod
    def detect_high_expenses(cls, receipts):

        findings = []

        grouped = defaultdict(list)

        valid_receipts = []

        for receipt in receipts:

            amount = cls.get_inr_amount(receipt)

            transaction_date = cls.get_date(receipt)

            if amount is None or transaction_date is None:
                continue

            valid_receipts.append(
                (receipt, amount, transaction_date)
            )

        # Analyze historical expenses chronologically.
        valid_receipts.sort(
            key=lambda item: item[2]
        )

        for receipt, amount, transaction_date in valid_receipts:

            category = receipt.get("category") or "Other"

            history = grouped[category]

            # Require sufficient historical data.
            if len(history) >= cls.MIN_HISTORY_FOR_HIGH_EXPENSE:

                baseline = median(history)

                if baseline > 0:

                    threshold = (
                        baseline * cls.HIGH_EXPENSE_MULTIPLIER
                    )

                    if amount > threshold:

                        multiplier = amount / baseline

                        findings.append({

                            "type": "high_expense",

                            "severity": (
                                "high"
                                if multiplier > 4
                                else "medium"
                            ),

                            "receipt_id": receipt["receipt_id"],

                            "merchant": receipt.get(
                                "merchant_name"
                            ),

                            "category": category,

                            "date": transaction_date.isoformat(),

                            "amount_inr": round(amount, 2),

                            "expected_amount_inr": round(
                                baseline, 2
                            ),

                            "multiplier": round(
                                multiplier, 2
                            ),

                            "message": (
                                f"This {category} expense is unusually high. "
                                f"It is {multiplier:.1f} times the historical "
                                f"median of ₹{baseline:.2f}."
                            )

                        })

            # Add the current transaction after comparing it
            # with previous transactions.
            history.append(amount)

        return findings

    # ==========================================
    # 8. DETECT POSSIBLE DUPLICATES
    # ==========================================

    @classmethod
    def detect_duplicates(cls, receipts):

        findings = []

        groups = defaultdict(list)

        for receipt in receipts:

            merchant = cls.normalize_merchant(
                receipt.get("merchant_name")
            )

            transaction_date = cls.get_date(receipt)

            amount = cls.get_inr_amount(receipt)

            if (
                not merchant
                or transaction_date is None
                or amount is None
            ):
                continue

            key = (
                merchant,
                transaction_date,
                round(amount, 2)
            )

            groups[key].append(receipt)

        for key, matching_receipts in groups.items():

            if len(matching_receipts) < 2:
                continue

            for duplicate in matching_receipts[1:]:

                findings.append({

                    "type": "possible_duplicate",

                    "severity": "high",

                    "receipt_id": duplicate["receipt_id"],

                    "merchant": duplicate.get(
                        "merchant_name"
                    ),

                    "date": key[1].isoformat(),

                    "amount_inr": key[2],

                    "matching_receipt_ids": [
                        item["receipt_id"]
                        for item in matching_receipts
                    ],

                    "message": (
                        "Another receipt has the same normalized merchant, "
                        "transaction date and INR amount. Review both "
                        "receipts before deciding whether this is a duplicate."
                    )

                })

        return findings

    # ==========================================
    # 9. DETECT REPEATED MERCHANT TRANSACTIONS
    # ==========================================

    @classmethod
    def detect_repeated_merchants(cls, receipts):

        findings = []

        groups = defaultdict(list)

        for receipt in receipts:

            merchant = cls.normalize_merchant(
                receipt.get("merchant_name")
            )

            transaction_date = cls.get_date(receipt)

            if not merchant or transaction_date is None:
                continue

            key = (
                merchant,
                transaction_date
            )

            groups[key].append(receipt)

        for key, matching_receipts in groups.items():

            if len(matching_receipts) >= cls.REPEAT_MERCHANT_LIMIT:

                findings.append({

                    "type": "repeated_merchant",

                    "severity": "medium",

                    "merchant": matching_receipts[0].get(
                        "merchant_name"
                    ),

                    "date": key[1].isoformat(),

                    "transaction_count": len(matching_receipts),

                    "receipt_ids": [
                        item["receipt_id"]
                        for item in matching_receipts
                    ],

                    "message": (
                        f"{len(matching_receipts)} transactions were "
                        "recorded for this merchant on the same day."
                    )

                })

        return findings

    # ==========================================
    # 10. DETECT TOTAL MISMATCHES
    # ==========================================

    @classmethod
    def detect_total_mismatches(cls, receipts):

        findings = []

        items_by_receipt = cls.get_receipt_items()

        for receipt in receipts:

            subtotal = cls.safe_amount(
                receipt.get("subtotal")
            )

            tax = cls.safe_amount(
                receipt.get("tax_amount")
            )

            total = cls.safe_amount(
                receipt.get("total_amount")
            )

            if (
                subtotal is None
                or tax is None
                or total is None
            ):
                continue

            expected_total = subtotal + tax

            difference = total - expected_total

            # A higher recorded total may indicate missing charges.
            #
            # A lower total may be caused by discounts,
            # coupons or other adjustments.
            #
            # Therefore, lower totals are not automatically flagged.

            if difference > cls.AMOUNT_TOLERANCE:

                findings.append({

                    "type": "total_mismatch",

                    "severity": "high",

                    "receipt_id": receipt["receipt_id"],

                    "merchant": receipt.get(
                        "merchant_name"
                    ),

                    "amount_inr": cls.get_inr_amount(receipt),

                    "difference": round(difference, 2),

                    "message": (
                        f"Recorded total is ₹{difference:.2f} higher "
                        "than subtotal plus tax. Check for missing "
                        "charges or extraction errors."
                    )

                })

            # ======================================
            # ITEM TOTAL VS SUBTOTAL
            # ======================================

            item_data = items_by_receipt.get(
                receipt["receipt_id"]
            )

            if (
                item_data
                and item_data["item_count"] > 0
            ):

                item_total = cls.safe_amount(
                    item_data["item_total"]
                )

                if item_total is None:
                    continue

                item_difference = item_total - subtotal

                # Only flag when item total exceeds subtotal.
                # A lower subtotal can be caused by discounts.

                if item_difference > cls.AMOUNT_TOLERANCE:

                    findings.append({

                        "type": "item_total_mismatch",

                        "severity": "medium",

                        "receipt_id": receipt["receipt_id"],

                        "merchant": receipt.get(
                            "merchant_name"
                        ),

                        "item_total": round(
                            item_total, 2
                        ),

                        "subtotal": round(
                            subtotal, 2
                        ),

                        "message": (
                            f"Saved item amounts total ₹{item_total:.2f}, "
                            f"but receipt subtotal is ₹{subtotal:.2f}. "
                            "Review item extraction."
                        )

                    })

        return findings

    # ==========================================
    # 11. RUN COMPLETE ANOMALY ANALYSIS
    # ==========================================

    @classmethod
    def analyze(cls):

        receipts = cls.get_receipts()

        findings = []

        # Duplicate detection.
        findings.extend(
            cls.detect_duplicates(receipts)
        )

        # Unusually high expenses.
        findings.extend(
            cls.detect_high_expenses(receipts)
        )

        # Repeated merchant transactions.
        findings.extend(
            cls.detect_repeated_merchants(receipts)
        )

        # Financial consistency checks.
        findings.extend(
            cls.detect_total_mismatches(receipts)
        )

        # Sort by severity.
        severity_order = {
            "high": 0,
            "medium": 1,
            "low": 2
        }

        findings.sort(
            key=lambda item: severity_order.get(
                item.get("severity"),
                3
            )
        )

        high_count = sum(
            item["severity"] == "high"
            for item in findings
        )

        medium_count = sum(
            item["severity"] == "medium"
            for item in findings
        )

        return {

            "success": True,

            "total_receipts_analyzed": len(receipts),

            "total_anomalies": len(findings),

            "high_risk_count": high_count,

            "medium_risk_count": medium_count,

            "anomalies": findings

        }
