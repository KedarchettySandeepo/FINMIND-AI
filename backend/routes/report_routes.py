
from flask import Blueprint, jsonify, send_file
from backend.services.report_service import ReportService

import io


report_bp = Blueprint("reports", __name__)


@report_bp.route("/api/reports/csv", methods=["GET"])
def download_csv():

    try:
        csv_data = ReportService.generate_csv()

        return send_file(
            io.BytesIO(csv_data.encode("utf-8-sig")),
            mimetype="text/csv",
            as_attachment=True,
            download_name="FINMIND_Expense_Report.csv"
        )

    except Exception as error:
        return jsonify({
            "success": False,
            "error": str(error)
        }), 500


@report_bp.route("/api/reports/pdf", methods=["GET"])
def download_pdf():

    try:
        pdf_data = ReportService.generate_pdf()

        return send_file(
            io.BytesIO(pdf_data),
            mimetype="application/pdf",
            as_attachment=True,
            download_name="FINMIND_Expense_Report.pdf"
        )

    except Exception as error:
        return jsonify({
            "success": False,
            "error": str(error)
        }), 500
