
from flask import Blueprint, jsonify
from backend.services.anomaly_service import AnomalyService

anomaly_bp = Blueprint("anomalies", __name__)


@anomaly_bp.route("/api/anomalies", methods=["GET"])
def get_anomalies():

    try:
        results = AnomalyService.analyze()

        return jsonify(results), 200

    except Exception as error:

        print("Anomaly detection error:", error)

        return jsonify({
            "success": False,
            "error": "Unable to analyze expenses. Please try again."
        }), 500


@anomaly_bp.route("/api/anomalies/health", methods=["GET"])
def anomaly_health():

    return jsonify({
        "success": True,
        "service": "FINMIND AI Anomaly Detection",
        "status": "operational"
    }), 200
