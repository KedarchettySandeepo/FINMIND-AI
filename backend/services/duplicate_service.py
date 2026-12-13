
import hashlib
from backend.services.receipt_service import ReceiptService


class DuplicateService:

    @staticmethod
    def generate_hash(image_bytes):
        """Generate a unique SHA-256 hash for a receipt image."""
        return hashlib.sha256(image_bytes).hexdigest()

    @staticmethod
    def is_duplicate(image_hash):
        """Check whether this receipt image already exists."""
        return ReceiptService.is_duplicate(image_hash)
