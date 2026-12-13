
from backend.services.gemini_service import GeminiService


def test_valid_date():
    data = {"transaction_date": "2026-12-12", "warnings": []}

    result = GeminiService.validate_transaction_date(data)

    assert result["transaction_date"] == "2026-12-12"


def test_invalid_date():
    data = {"transaction_date": "2026-02-30", "warnings": []}

    result = GeminiService.validate_transaction_date(data)

    assert result["transaction_date"] is None
    assert len(result["warnings"]) > 0


def test_missing_date():
    data = {"transaction_date": None, "warnings": []}

    result = GeminiService.validate_transaction_date(data)

    assert result["transaction_date"] is None


def test_wrong_format():
    data = {"transaction_date": "12/12/2026", "warnings": []}

    result = GeminiService.validate_transaction_date(data)

    assert result["transaction_date"] is None


if __name__ == "__main__":
    test_valid_date()
    test_invalid_date()
    test_missing_date()
    test_wrong_format()

    print("All transaction date validation tests passed!")
