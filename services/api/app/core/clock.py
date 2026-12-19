"""Injectable clock (ADR-0004). Code never calls datetime.now() directly.

D0 = today in the property's timezone. Set DEMO_FIXED_D0=YYYY-MM-DD to freeze it
(tests, screenshots compared against mockups which use D0 = 2027-03-18).
"""

from __future__ import annotations

import os
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo


class Clock:
    def __init__(self, tz: str, fixed_d0: date | None = None) -> None:
        self.tz = ZoneInfo(tz)
        self._fixed = fixed_d0

    def now_utc(self) -> datetime:
        if self._fixed is not None:
            # noon property time on the fixed day, so "today" is stable in every timezone
            return datetime(self._fixed.year, self._fixed.month, self._fixed.day, 12, tzinfo=self.tz).astimezone(
                timezone.utc
            )
        return datetime.now(timezone.utc)

    def today(self) -> date:
        return self._fixed or self.now_utc().astimezone(self.tz).date()


def clock_from_env(tz: str) -> Clock:
    raw = os.environ.get("DEMO_FIXED_D0")
    return Clock(tz, date.fromisoformat(raw) if raw else None)
