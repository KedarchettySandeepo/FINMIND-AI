
from backend.services.duplicate_service import DuplicateService


# Simulate two uploads of the same receipt
receipt_image_1 = b"FINMIND_SAMPLE_RECEIPT_001"
receipt_image_2 = b"FINMIND_SAMPLE_RECEIPT_001"

# Simulate a different receipt
receipt_image_3 = b"FINMIND_SAMPLE_RECEIPT_002"

hash_1 = DuplicateService.generate_hash(receipt_image_1)
hash_2 = DuplicateService.generate_hash(receipt_image_2)
hash_3 = DuplicateService.generate_hash(receipt_image_3)

existing_hashes = [hash_1]

print("Receipt 1 hash:", hash_1)
print("Receipt 2 hash:", hash_2)
print("Receipt 3 hash:", hash_3)

print("\nReceipt 2 duplicate:",
      DuplicateService.is_duplicate(hash_2, existing_hashes))

print("Receipt 3 duplicate:",
      DuplicateService.is_duplicate(hash_3, existing_hashes))
