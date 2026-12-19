"""Locale negotiation for content stored as {"th": ..., "en": ...} (jsonb i18n, plan 9)."""

from __future__ import annotations

from typing import Mapping

from app.core.hotel import HOTEL

SUPPORTED: tuple[str, ...] = tuple(HOTEL["locales"])
DEFAULT: str = HOTEL["defaultLocale"]


def negotiate(accept_language: str | None) -> str:
    """Pick the first supported language from an Accept-Language header (q-values respected)."""
    if not accept_language:
        return DEFAULT
    ranked: list[tuple[float, int, str]] = []
    for i, part in enumerate(accept_language.split(",")):
        bits = part.strip().split(";")
        tag = bits[0].strip().lower().split("-")[0]
        q = 1.0
        for b in bits[1:]:
            if b.strip().startswith("q="):
                try:
                    q = float(b.strip()[2:])
                except ValueError:
                    q = 0.0
        ranked.append((-q, i, tag))
    for _, _, tag in sorted(ranked):
        if tag in SUPPORTED:
            return tag
    return DEFAULT


def t(text: Mapping[str, str] | str | None, lang: str) -> str:
    """Resolve an i18n mapping with fallback to the default language, then any language."""
    if text is None:
        return ""
    if isinstance(text, str):
        return text
    return text.get(lang) or text.get(DEFAULT) or next(iter(text.values()), "")
