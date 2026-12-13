
import requests
from datetime import datetime, timedelta


class CurrencyService:
    API_URL = "https://open.er-api.com/v6/latest/{}"

    def __init__(self):
        self.cache = {}
        self.cache_expiry = {}

    def get_exchange_rate(self, from_currency, to_currency="INR"):
        from_currency = from_currency.upper()
        to_currency = to_currency.upper()

        if from_currency == to_currency:
            return 1.0

        cache_key = f"{from_currency}_{to_currency}"

        # Use cached rate for 24 hours
        if (
            cache_key in self.cache
            and datetime.now() < self.cache_expiry[cache_key]
        ):
            return self.cache[cache_key]

        try:
            response = requests.get(
                self.API_URL.format(from_currency),
                timeout=10
            )
            response.raise_for_status()

            data = response.json()

            if data.get("result") != "success":
                raise ValueError("Exchange rate API returned an error.")

            rate = data["rates"].get(to_currency)

            if rate is None:
                raise ValueError(
                    f"Exchange rate unavailable: {from_currency} to {to_currency}"
                )

            rate = float(rate)

            self.cache[cache_key] = rate
            self.cache_expiry[cache_key] = (
                datetime.now() + timedelta(hours=24)
            )

            return rate

        except requests.RequestException as error:
            raise RuntimeError(
                f"Unable to fetch exchange rate: {error}"
            ) from error

    def convert_to_inr(self, amount, currency):
        amount = float(amount)
        currency = currency.upper()

        rate = self.get_exchange_rate(currency, "INR")
        converted_amount = round(amount * rate, 2)

        return {
            "original_amount": round(amount, 2),
            "original_currency": currency,
            "exchange_rate": rate,
            "converted_amount": converted_amount,
            "converted_currency": "INR"
        }
