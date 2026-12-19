"""Horizon Hotel & Resort: the one made-up hotel this portfolio demo shows.

The web app keeps the same facts in apps/web/lib/hotel.ts.
"""

from __future__ import annotations

from typing import Any

HOTEL: dict[str, Any] = {
    "name": {"en": "Horizon Hotel & Resort", "th": "ฮอไรซัน โฮเทล แอนด์ รีสอร์ท"},
    "bookingCodePrefix": "HZN",
    "location": {"en": "Krabi, Thailand", "th": "กระบี่ ประเทศไทย"},
    "geo": {"lat": 8.0402, "lng": 98.8185},
    "contact": {
        "address": {"en": "99/9 Coastal Road, Krabi, Thailand", "th": "99/9 ถนนเลียบชายฝั่ง จังหวัดกระบี่"},
        "phone": "+66 00 000 0000",
        "email": "stay@yourhotel.example",
    },
    "property": {
        "timezone": "Asia/Bangkok",
        "currency": "THB",
        "checkInTime": "14:00",
        "checkOutTime": "12:00",
        "starRating": 5,
    },
    "locales": ("en", "th"),
    "defaultLocale": "en",
}
