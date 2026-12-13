
from backend.services.receipt_service import ReceiptService

test_hash = "a" * 64

print(
    "Before inserting:",
    ReceiptService.is_duplicate(test_hash)
)
