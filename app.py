
import os

from flask import Flask, jsonify, render_template
from werkzeug.exceptions import RequestEntityTooLarge

# ==========================================
# 1. PROJECT PATHS
# ==========================================

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

TEMPLATE_DIR = os.path.join(
    BASE_DIR,
    "frontend",
    "templates"
)

STATIC_DIR = os.path.join(
    BASE_DIR,
    "frontend",
    "static"
)

# ==========================================
# 2. FLASK CONFIGURATION
# ==========================================

app = Flask(
    __name__,
    template_folder=TEMPLATE_DIR,
    static_folder=STATIC_DIR,
    static_url_path="/static"
)

# Maximum uploaded receipt size: 10 MB
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024

app.config["JSON_SORT_KEYS"] = False

# ==========================================
# 3. IMPORT API BLUEPRINTS
# ==========================================

from backend.routes.receipt_routes import receipt_bp
from backend.routes.expense_routes import expense_bp
from backend.routes.analytics_routes import analytics_bp
from backend.routes.report_routes import report_bp
from backend.routes.anomaly_routes import anomaly_bp

# ==========================================
# 4. REGISTER BLUEPRINTS
# ==========================================

app.register_blueprint(receipt_bp)
app.register_blueprint(expense_bp)
app.register_blueprint(analytics_bp)
app.register_blueprint(report_bp)
app.register_blueprint(anomaly_bp)

# ==========================================
# 5. MAIN DASHBOARD
# ==========================================

@app.route("/", methods=["GET"])
def home():
    return render_template("index.html")


# ==========================================
# 6. RECEIPT UPLOAD PAGE
# ==========================================

@app.route("/upload", methods=["GET"])
def upload():
    return render_template("upload.html")


# ==========================================
# 7. EXPENSES PAGE
# ==========================================

@app.route("/expenses", methods=["GET"])
def expenses():
    return render_template("expenses.html")


# ==========================================
# 8. ANALYTICS PAGE
# ==========================================

@app.route("/analytics", methods=["GET"])
def analytics():
    return render_template("analytics.html")


# ==========================================
# 9. EXPENSE INTELLIGENCE PAGE
# ==========================================

@app.route("/anomalies", methods=["GET"])
def anomalies():
    return render_template("anomalies.html")


# ==========================================
# 10. REPORTS PAGE
# ==========================================

@app.route("/reports", methods=["GET"])
def reports():
    return render_template("reports.html")


# ==========================================
# 11. SETTINGS PAGE
# ==========================================

@app.route("/settings", methods=["GET"])
def settings():
    return render_template("settings.html")


# ==========================================
# 12. INDIVIDUAL RECEIPT DETAILS
# ==========================================

@app.route("/receipt/<string:receipt_id>", methods=["GET"])
def receipt_detail(receipt_id):
    return render_template(
        "receipt_detail.html",
        receipt_id=receipt_id
    )


# ==========================================
# 13. API HEALTH CHECK
# ==========================================

@app.route("/api/health", methods=["GET"])
def health_check():
    return jsonify({
        "success": True,
        "application": "FINMIND AI",
        "status": "operational",
        "version": "1.0"
    }), 200


# ==========================================
# 14. API INFORMATION
# ==========================================

@app.route("/api", methods=["GET"])
def api_info():
    return jsonify({
        "success": True,
        "application": "FINMIND AI",
        "message": "FINMIND AI backend is running.",
        "available_modules": [
            "Receipt Processing",
            "Expense Management",
            "Analytics",
            "Reports",
            "Expense Intelligence"
        ]
    }), 200


# ==========================================
# 15. FILE SIZE ERROR HANDLER
# ==========================================

@app.errorhandler(RequestEntityTooLarge)
def handle_file_too_large(error):
    return jsonify({
        "success": False,
        "error": "File size exceeds the 10 MB limit."
    }), 413


# ==========================================
# 16. PAGE NOT FOUND
# ==========================================

@app.errorhandler(404)
def page_not_found(error):
    if (
        getattr(error, "description", "") and
        (
            error.request if hasattr(error, "request") else False
        )
    ):
        pass

    return jsonify({
        "success": False,
        "error": "Requested resource was not found."
    }), 404


# ==========================================
# 17. INTERNAL SERVER ERROR
# ==========================================

@app.errorhandler(500)
def internal_server_error(error):
    app.logger.exception("Internal server error")

    return jsonify({
        "success": False,
        "error": "An internal server error occurred."
    }), 500


# ==========================================
# 18. APPLICATION ENTRY POINT
# ==========================================

if __name__ == "__main__":

    print("=" * 50)
    print("          FINMIND AI")
    print("     Intelligent Expense Management")
    print("=" * 50)

    print("Dashboard:             http://127.0.0.1:5000/")
    print("Upload Receipt:        http://127.0.0.1:5000/upload")
    print("Expenses:              http://127.0.0.1:5000/expenses")
    print("Analytics:              http://127.0.0.1:5000/analytics")
    print("Expense Intelligence:  http://127.0.0.1:5000/anomalies")
    print("Reports:                http://127.0.0.1:5000/reports")
    print("Health Check:           http://127.0.0.1:5000/api/health")

    print("=" * 50)

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )
