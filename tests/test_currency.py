
from backend.services.currency_service import CurrencyService

service = CurrencyService()

try:
    result = service.convert_to_inr(2, "USD")
    print("\nCurrency conversion successful!")
    print(result)
except Exception as error:
    print("\nConversion failed:", error)
