
from backend.services.receipt_service import ReceiptService
from backend.services.duplicate_service import DuplicateService


sample_data = {
    "merchant_name": "FINMIND Test Store",
    "transaction_date": "2026-12-12",
    "currency": "INR",
    "subtotal": 100.00,
    "tax_amount": 5.00,
    "total_amount": 105.00,
    "category": "Food",
    "payment_method": "UPI",
    "items": [
        {
            "name": "Test Product",
            "quantity": 2,
            "price": 50.00
        }
    ],
    "warnings": []
}

test_receipt_id = "test-receipt-001"
test_image = b"FINMIND_DATABASE_TEST_IMAGE"

image_hash = DuplicateService.generate_hash(test_image)

try:
    result = ReceiptService.save_receipt(
        test_receipt_id,
        image_hash,
        "database_test.jpg",
        sample_data
    )

    print("Receipt saved successfully:", result)

except Exception as error:
    print("Database storage test failed:", error)
