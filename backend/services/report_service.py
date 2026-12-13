
import os
import csv
import io

from datetime import datetime
from decimal import Decimal

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)


class ReportService:

    @staticmethod
    def get_receipts():
        """Retrieve all receipts and their purchased items."""

        from database.db import get_db_connection

        connection = get_db_connection()

        try:
            with connection.cursor() as cursor:

                cursor.execute("""
                    SELECT *
                    FROM receipts
                    ORDER BY transaction_date DESC, created_at DESC
                """)

                receipts = cursor.fetchall()

                for receipt in receipts:
                    cursor.execute("""
                        SELECT item_name, quantity, price
                        FROM receipt_items
                        WHERE receipt_id = %s
                        ORDER BY id
                    """, (receipt["receipt_id"],))

                    receipt["items"] = cursor.fetchall()

            return receipts

        finally:
            connection.close()

    @staticmethod
    def generate_csv():
        """Generate a CSV expense report."""

        receipts = ReportService.get_receipts()

        output = io.StringIO()
        writer = csv.writer(output)

        writer.writerow([
            "Receipt ID",
            "Merchant",
            "Date",
            "Category",
            "Currency",
            "Subtotal",
            "Tax",
            "Total",
            "Payment Method",
            "Item Name",
            "Quantity",
            "Item Price"
        ])

        for receipt in receipts:

            if receipt["items"]:
                for item in receipt["items"]:
                    writer.writerow([
                        receipt["receipt_id"],
                        receipt["merchant_name"],
                        receipt["transaction_date"],
                        receipt["category"],
                        receipt["currency"],
                        receipt["subtotal"],
                        receipt["tax_amount"],
                        receipt["total_amount"],
                        receipt["payment_method"],
                        item["item_name"],
                        item["quantity"],
                        item["price"]
                    ])

            else:
                writer.writerow([
                    receipt["receipt_id"],
                    receipt["merchant_name"],
                    receipt["transaction_date"],
                    receipt["category"],
                    receipt["currency"],
                    receipt["subtotal"],
                    receipt["tax_amount"],
                    receipt["total_amount"],
                    receipt["payment_method"],
                    "",
                    "",
                    ""
                ])

        return output.getvalue()

    @staticmethod
    def generate_pdf():
        """Generate a professional PDF expense report."""

        receipts = ReportService.get_receipts()

        output = io.BytesIO()

        document = SimpleDocTemplate(
            output,
            pagesize=A4,
            rightMargin=18 * mm,
            leftMargin=18 * mm,
            topMargin=18 * mm,
            bottomMargin=18 * mm
        )

        styles = getSampleStyleSheet()

        title_style = ParagraphStyle(
            "ReportTitle",
            parent=styles["Title"],
            fontSize=22,
            textColor=colors.HexColor("#24245A"),
            spaceAfter=8
        )

        subtitle_style = ParagraphStyle(
            "ReportSubtitle",
            parent=styles["Normal"],
            fontSize=9,
            textColor=colors.grey,
            spaceAfter=16
        )

        elements = []

        elements.append(
            Paragraph("FINMIND AI", title_style)
        )

        elements.append(
            Paragraph(
                "Expense Intelligence Report",
                subtitle_style
            )
        )

        elements.append(
            Paragraph(
                f"Generated on: {datetime.now().strftime('%d %B %Y, %I:%M %p')}",
                styles["Normal"]
            )
        )

        elements.append(Spacer(1, 12))

        # Calculate totals separately by currency
        currency_totals = {}

        for receipt in receipts:
            currency = receipt["currency"] or "Unknown"
            currency_totals[currency] = (
                currency_totals.get(currency, Decimal("0"))
                + Decimal(str(receipt["total_amount"] or 0))
            )

        summary_data = [
            ["Total Receipts", str(len(receipts))]
        ]

        for currency, amount in currency_totals.items():
            summary_data.append([
                f"Total Expenses ({currency})",
                f"{amount:,.2f}"
            ])

        summary_table = Table(
            summary_data,
            colWidths=[85 * mm, 70 * mm]
        )

        summary_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F1F2FA")),
            ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor("#24245A")),
            ("FONTNAME", (0, 0), (-1, -1), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 10),
            ("PADDING", (0, 0), (-1, -1), 9),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.white),
        ]))

        elements.append(summary_table)
        elements.append(Spacer(1, 20))

        elements.append(
            Paragraph("Receipt Details", styles["Heading2"])
        )

        table_data = [[
            "Date",
            "Merchant",
            "Category",
            "Currency",
            "Total"
        ]]

        for receipt in receipts:
            table_data.append([
                str(receipt["transaction_date"] or ""),
                str(receipt["merchant_name"] or ""),
                str(receipt["category"] or ""),
                str(receipt["currency"] or ""),
                str(receipt["total_amount"] or "0")
            ])

        details_table = Table(
            table_data,
            colWidths=[27 * mm, 48 * mm, 28 * mm, 22 * mm, 25 * mm],
            repeatRows=1
        )

        details_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#24245A")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.lightgrey),
            ("PADDING", (0, 0), (-1, -1), 6),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ]))

        elements.append(details_table)

        document.build(elements)

        output.seek(0)
        return output.getvalue()
