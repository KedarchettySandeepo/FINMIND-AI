
from datetime import date
from typing import Optional, Literal

from pydantic import BaseModel, Field, ConfigDict, field_validator


class ReceiptItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1)
    quantity: float = Field(gt=0)
    price: float = Field(ge=0)


class ReceiptData(BaseModel):
    model_config = ConfigDict(extra="forbid")

    merchant_name: Optional[str] = None
    transaction_date: Optional[date] = None
    currency: Optional[str] = None

    subtotal: Optional[float] = Field(default=None, ge=0)
    tax_amount: Optional[float] = Field(default=None, ge=0)
    total_amount: Optional[float] = Field(default=None, ge=0)

    category: Literal[
        "Food",
        "Travel",
        "Shopping",
        "Office",
        "Healthcare",
        "Other"
    ]

    payment_method: Optional[str] = None

    items: list[ReceiptItem] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)

    @field_validator("currency")
    @classmethod
    def validate_currency(cls, value):
        if value is not None:
            value = value.upper()
            if len(value) != 3 or not value.isalpha():
                raise ValueError("Currency must be a 3-letter ISO code")
        return value
