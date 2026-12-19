"""Phase 1 data access: an in-memory store built from the seed story.

Phase 2 replaces this with PostgreSQL repositories (plan 9); services only talk to `Store`,
so routes and services do not change. The store rebuilds itself when D0 rolls over,
which mirrors the nightly demo reset (plan 8.6).
"""

from __future__ import annotations

import threading
from datetime import date

from app.core.clock import Clock, clock_from_env
from app.core.hotel import HOTEL
from app.modules.booking.engine import BookingEngine
from seeds import demo as seed


class Store:
    def __init__(self, clock: Clock) -> None:
        self.clock = clock
        self._lock = threading.Lock()
        self._data: seed.SeedData | None = None
        self._engine: BookingEngine | None = None

    @property
    def data(self) -> seed.SeedData:
        today = self.clock.today()
        with self._lock:
            if self._data is None or self._data.d0 != today:
                self._data = seed.build(today, now_utc=self.clock.now_utc())
            return self._data

    @property
    def engine(self) -> BookingEngine:
        """Quotes, holds and guest bookings live next to the day's data and reset with it."""
        data = self.data
        with self._lock:
            if self._engine is None or self._engine.data is not data:
                self._engine = BookingEngine(data, self.clock.now_utc)
            return self._engine

    @property
    def today(self) -> date:
        return self.data.d0


_store: Store | None = None


def get_store() -> Store:
    global _store
    if _store is None:
        _store = Store(clock_from_env(HOTEL["property"]["timezone"]))
    return _store


def set_store(store: Store) -> None:
    """For tests."""
    global _store
    _store = store
