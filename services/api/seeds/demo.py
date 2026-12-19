"""Seed story for the demo property (plan 20.4): the single source of truth for every demo page.

All dates are offsets from D0 (today, property time; ADR-0004). Money is int satang (ADR-0001).
Hotel name and contact details come from app/core/hotel.py.
Images: `url` stays None until a licensed photo exists (rule 31; docs/assets-license.md).
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

from app.core.hotel import HOTEL
from app.modules.pricing.domain import derive_rate
from seeds import operations

REPO_ROOT = Path(__file__).resolve().parents[3]
B = 100  # one baht in satang

I18n = dict[str, str]


def tr(en: str, th: str) -> I18n:
    return {"en": en, "th": th}


# photos listed in apps/web/public/media/manifest.json; a key without a photo keeps its placeholder
MEDIA_MANIFEST = REPO_ROOT / "apps" / "web" / "public" / "media" / "manifest.json"
_PHOTOS: dict[str, dict[str, Any]] = (
    json.loads(MEDIA_MANIFEST.read_text(encoding="utf-8")) if MEDIA_MANIFEST.exists() else {}
)


def media(key: str, alt_en: str, alt_th: str, *tags: str) -> dict[str, Any]:
    """One photo slot. The same key may be used in several places (gallery and offers reuse room photos)."""
    photo = _PHOTOS.get(key, {})
    return {"key": key, "url": photo.get("url"), "alt": tr(alt_en, alt_th), "tags": list(tags),
            "width": photo.get("width"), "height": photo.get("height")}


def media_or(key: str, alt_en: str, alt_th: str, fallback: tuple[str, str, str], *tags: str) -> dict[str, Any]:
    """Like media(), but while the photo for `key` is not made yet, show an existing photo instead.

    Only for mood shots (experiences, venues), never for room types: a guest must not see another room.
    The fallback carries its own alt text, so the alt always describes the picture on screen.
    """
    if key in _PHOTOS or fallback[0] not in _PHOTOS:
        return media(key, alt_en, alt_th, *tags)
    return media(*fallback, *tags)


# ---------------------------------------------------------------- catalog

ROOM_TYPES: list[dict[str, Any]] = [
    {
        "slug": "deluxe-garden",
        "name": tr("Deluxe Garden", "ดีลักซ์ การ์เด้น"),
        "tagline": tr("Calm rooms that open onto the gardens", "ห้องพักเงียบสงบที่เปิดออกสู่สวน"),
        "description": tr(
            "Floor-to-ceiling doors open onto a terrace shaded by frangipani. Warm teak, crisp linen "
            "and a rain shower make this the easy choice for couples and short escapes.",
            "ประตูกระจกสูงจรดเพดานเปิดออกสู่ระเบียงใต้ร่มลีลาวดี ไม้สักโทนอุ่น ผ้าปูที่นอนเนื้อดี "
            "และฝักบัวแบบเรนชาวเวอร์ เหมาะกับคู่รักและการพักผ่อนช่วงสั้น",
        ),
        "size_sqm": 42,
        "view": tr("Garden view", "วิวสวน"),
        "view_key": "garden",
        "bed_config": tr("King or Twin", "เตียงคิงหรือเตียงคู่"),
        "max_adults": 3,
        "max_children": 1,
        "max_occupancy": 3,
        "units": 24,
        "room_numbers": [str(n) for n in range(101, 125)],
        "amenities": ["wifi", "air_conditioning", "smart_tv", "safe", "coffee_tea", "minibar", "rain_shower",
                      "hair_dryer", "bathrobe", "terrace"],
        "flex_nightly": 6_900 * B,
        "saturday_nightly": None,
        "sort_order": 2,
        "media": [
            media("room/deluxe-garden/1", "Deluxe Garden bedroom opening onto a tropical garden terrace",
                  "ห้องนอนดีลักซ์ การ์เด้นที่เปิดออกสู่ระเบียงสวนเขตร้อน", "bedroom"),
            media("room/deluxe-garden/2", "Garden terrace with two lounge chairs", "ระเบียงสวนพร้อมเก้าอี้พักผ่อนสองตัว", "terrace"),
            media("room/deluxe-garden/3", "Bathroom with rain shower", "ห้องน้ำพร้อมฝักบัวเรนชาวเวอร์", "bathroom"),
        ],
    },
    {
        "slug": "ocean-view-suite",
        "name": tr("Ocean View Suite", "โอเชียน วิว สวีท"),
        "tagline": tr("A separate living room facing the Andaman Sea", "ห้องนั่งเล่นแยกสัดส่วน หันหน้าสู่ทะเลอันดามัน"),
        "description": tr(
            "A suite with a separate living room and a long balcony facing the limestone islands. "
            "Watch the light change over the sea from the deep soaking tub.",
            "สวีทที่มีห้องนั่งเล่นแยก และระเบียงยาวหันหน้าสู่เกาะหินปูน "
            "ชมแสงที่เปลี่ยนไปบนผืนทะเลได้จากอ่างแช่ตัวขนาดใหญ่",
        ),
        "size_sqm": 68,
        "view": tr("Ocean view", "วิวทะเล"),
        "view_key": "ocean",
        "bed_config": tr("King", "เตียงคิง"),
        "max_adults": 3,
        "max_children": 1,
        "max_occupancy": 3,
        "units": 14,
        "room_numbers": [f"OS{n:02d}" for n in range(1, 15)],
        "amenities": ["wifi", "air_conditioning", "smart_tv", "safe", "coffee_tea", "minibar", "bathtub",
                      "rain_shower", "hair_dryer", "bathrobe", "balcony", "living_room"],
        "flex_nightly": 11_900 * B,
        "saturday_nightly": None,
        "sort_order": 3,
        "media": [
            media("room/ocean-view-suite/1", "Ocean View Suite bedroom with sea view balcony",
                  "ห้องนอนโอเชียน วิว สวีทพร้อมระเบียงวิวทะเล", "bedroom"),
            media("room/ocean-view-suite/2", "Suite living room facing the sea", "ห้องนั่งเล่นของสวีทที่หันหน้าสู่ทะเล", "living"),
            media("room/ocean-view-suite/3", "Soaking tub by the window", "อ่างแช่ตัวริมหน้าต่าง", "bathroom"),
        ],
    },
    {
        "slug": "pool-villa",
        "name": tr("Pool Villa", "พูล วิลล่า"),
        "tagline": tr("A private retreat in tropical calm", "ที่พักส่วนตัวท่ามกลางความสงบแห่งป่าเขตร้อน"),
        "description": tr(
            "A spacious villa with a private pool, surrounded by lush tropical gardens. Designed for "
            "complete privacy, it pairs contemporary comfort with the slow rhythm of the coast.",
            "วิลล่ากว้างขวางพร้อมสระว่ายน้ำส่วนตัว รายล้อมด้วยสวนเขตร้อน ออกแบบเพื่อความเป็นส่วนตัวอย่างแท้จริง "
            "ผสานความสะดวกสบายร่วมสมัยเข้ากับจังหวะชีวิตที่เนิบช้าของชายฝั่ง",
        ),
        "size_sqm": 120,
        "view": tr("Private pool, garden view", "สระส่วนตัว วิวสวน"),
        "view_key": "pool_garden",
        "bed_config": tr("King", "เตียงคิง"),
        "max_adults": 3,
        "max_children": 1,
        "max_occupancy": 3,
        "units": 8,
        "room_numbers": [f"PV{n:02d}" for n in range(1, 9)],
        "amenities": ["wifi", "air_conditioning", "smart_tv", "safe", "coffee_tea", "minibar", "bathtub",
                      "rain_shower", "hair_dryer", "bathrobe", "private_pool", "outdoor_shower"],
        "flex_nightly": 18_900 * B,
        "saturday_nightly": 21_500 * B,
        "sort_order": 1,
        "featured": True,
        "media": [
            media("room/pool-villa/1", "Pool Villa with private pool and tropical garden",
                  "พูล วิลล่าพร้อมสระว่ายน้ำส่วนตัวและสวนเขตร้อน", "exterior", "pool"),
            media("room/pool-villa/2", "Pool Villa bedroom with garden view", "ห้องนอนพูล วิลล่าวิวสวน", "bedroom"),
            media("room/pool-villa/3", "Freestanding bathtub beside an orchid", "อ่างอาบน้ำแบบตั้งอิสระข้างกล้วยไม้", "bathroom"),
        ],
    },
    {
        "slug": "two-bedroom-residence",
        "name": tr("Two-Bedroom Residence", "ทู เบดรูม เรสซิเดนซ์"),
        "tagline": tr("Room for the whole family, above the sea", "พื้นที่สำหรับทั้งครอบครัว เหนือทะเล"),
        "description": tr(
            "Two king bedrooms, a dining table for six and a wide sea-facing terrace. "
            "Made for families and friends travelling together.",
            "ห้องนอนเตียงคิงสองห้อง โต๊ะอาหารสำหรับหกคน และระเบียงกว้างหันหน้าสู่ทะเล "
            "เหมาะกับครอบครัวและกลุ่มเพื่อนที่เดินทางด้วยกัน",
        ),
        "size_sqm": 180,
        "view": tr("Ocean view", "วิวทะเล"),
        "view_key": "ocean",
        "bed_config": tr("2 King beds", "เตียงคิง 2 เตียง"),
        "max_adults": 4,
        "max_children": 2,
        "max_occupancy": 5,
        "units": 2,
        "room_numbers": ["R01", "R02"],
        "amenities": ["wifi", "air_conditioning", "smart_tv", "safe", "coffee_tea", "minibar", "bathtub",
                      "rain_shower", "hair_dryer", "bathrobe", "balcony", "living_room", "kitchenette"],
        "flex_nightly": 28_900 * B,
        "saturday_nightly": None,
        "sort_order": 4,
        "media": [
            media("room/two-bedroom-residence/1", "Residence living and dining area facing the sea",
                  "พื้นที่นั่งเล่นและรับประทานอาหารของเรสซิเดนซ์ที่หันหน้าสู่ทะเล", "living"),
            media("room/two-bedroom-residence/2", "Second bedroom with king bed", "ห้องนอนที่สองพร้อมเตียงคิง", "bedroom"),
        ],
    },
]

RATE_PLANS: list[dict[str, Any]] = [
    {
        "code": "FLEX_BB",
        "name": tr("Flexible with breakfast", "ยืดหยุ่น รวมอาหารเช้า"),
        "meal_plan": "breakfast",
        "is_public": True,
        "derive": None,
        "cancellation": {"type": "flexible", "free_days_before": 3},
    },
    {
        "code": "NR_RO",
        "name": tr("Non-refundable, save 10%", "ไม่คืนเงิน ประหยัด 10%"),
        "meal_plan": "room_only",
        "is_public": True,
        "derive": {"parent": "FLEX_BB", "percent_off": "0.10"},  # ADR-0009
        "cancellation": {"type": "non_refundable"},
    },
]

# Optional extras of the booking flow (/book/extras). Sample prices of the demo hotel, incl. taxes like the
# room rates (ADR-0003); the engine multiplies them out for the stay, the UI never does (rule 29).
EXTRAS: list[dict[str, Any]] = [
    {
        "code": "airport_transfer",
        "name": tr("Private airport transfer on arrival", "รถรับจากสนามบินแบบส่วนตัว ขาเข้า"),
        "description": tr("A car for up to 3 guests with luggage. Your driver meets you in the arrivals hall.",
                          "รถหนึ่งคันสำหรับผู้เข้าพักไม่เกิน 3 ท่านพร้อมสัมภาระ คนขับรอรับที่โถงผู้โดยสารขาเข้า"),
        "unit": "per_room",
        "amount": 1_400 * 100,
        "icon": "car",
    },
    {
        "code": "breakfast",
        "name": tr("Breakfast at Saffron House", "อาหารเช้าที่แซฟฟรอน เฮาส์"),
        "description": tr("Add breakfast to a room-only rate, every morning of your stay.",
                          "เพิ่มอาหารเช้าให้เรตที่ไม่รวมอาหาร ทุกเช้าตลอดการเข้าพัก"),
        "unit": "per_adult_per_night",
        "amount": 450 * 100,
        "only_meal_plan": "room_only",
        "icon": "coffee",
    },
    {
        "code": "celebration",
        "name": tr("Celebration set-up", "จัดห้องสำหรับโอกาสพิเศษ"),
        "description": tr("Flowers, a cake and a handwritten card waiting in your room on arrival.",
                          "ดอกไม้ เค้ก และการ์ดเขียนมือ เตรียมไว้ในห้องก่อนคุณมาถึง"),
        "unit": "per_booking",
        "amount": 2_500 * 100,
        "icon": "gift",
    },
]

FACILITIES = [
    ("infinity_pool", tr("Infinity pool", "สระอินฟินิตี้")),
    ("spa", tr("Spa", "สปา")),
    ("fitness", tr("Fitness", "ฟิตเนส")),
    ("kids_club", tr("Kids club", "คิดส์คลับ")),
    ("beach_shuttle", tr("Beach shuttle", "รถรับส่งไปชายหาด")),
    ("airport_transfer", tr("Airport transfer", "รถรับส่งสนามบิน")),
]

NEARBY = [
    {"name": tr("Krabi International Airport", "ท่าอากาศยานนานาชาติกระบี่"), "travel_minutes": 35, "mode": "car", "kind": "airport"},
    {"name": tr("Ao Nang Beach", "หาดอ่าวนาง"), "travel_minutes": 10, "mode": "car", "kind": "beach"},
    {"name": tr("Railay Beach", "หาดไร่เลย์"), "travel_minutes": 20, "mode": "boat", "kind": "beach"},
    {"name": tr("Phi Phi Islands", "หมู่เกาะพีพี"), "travel_minutes": 45, "mode": "boat", "kind": "island"},
]

# ---------------------------------------------------------------- content

VENUES = [
    {
        "slug": "saffron-house",
        "name": tr("Saffron House", "แซฟฟรอน เฮาส์"),
        "cuisine": tr("Southern Thai & seafood", "อาหารใต้และซีฟู้ด"),
        "description": tr(
            "Family recipes from the Andaman coast, cooked over charcoal and served on an open terrace "
            "under the trees. Breakfast is served here every morning.",
            "สูตรอาหารพื้นบ้านจากชายฝั่งอันดามัน ปรุงบนเตาถ่าน เสิร์ฟบนระเบียงเปิดโล่งใต้ร่มไม้ "
            "และเป็นห้องอาหารเช้าทุกวัน",
        ),
        "hours": {"open": "06:30", "close": "22:30"},
        "dress_code": None,
        "media": [media("venue/saffron-house/1", "Open-air terrace restaurant under the trees",
                        "ห้องอาหารระเบียงเปิดโล่งใต้ร่มไม้", "dining"),
                  media("venue/saffron-house/2", "Prawns in a golden curry, served in a clay pot",
                        "กุ้งในน้ำแกงสีทอง เสิร์ฟในหม้อดิน", "dish")],
    },
    {
        "slug": "cliff-table",
        "name": tr("Cliff Table", "คลิฟ เทเบิล"),
        "cuisine": tr("Mediterranean grill", "อาหารเมดิเตอร์เรเนียนย่าง"),
        "description": tr(
            "Grilled catch of the day and wood-fired vegetables at tables set along the cliff edge, "
            "timed for the sunset.",
            "ปลาสดประจำวันย่างและผักอบเตาฟืน บนโต๊ะริมหน้าผา จัดเวลาให้ตรงกับพระอาทิตย์ตก",
        ),
        "hours": {"open": "17:30", "close": "23:00"},
        "dress_code": tr("Smart casual", "สมาร์ทแคชวล"),
        "media": [media_or("venue/cliff-table/1", "Dinner tables along the cliff edge at blue hour",
                           "โต๊ะอาหารค่ำริมหน้าผาหลังพระอาทิตย์ตก",
                           ("gallery/3", "Southern Thai dishes on the dining terrace",
                            "อาหารใต้บนระเบียงห้องอาหาร"), "dining", "evening"),
                  media("venue/cliff-table/2", "Charred octopus with rocket on a speckled plate",
                        "หมึกสายย่างกับผักร็อกเก็ตบนจานเซรามิก", "dish")],
    },
]

# page order: the Experiences page lays these out in turn (wide, pair, wide)
EXPERIENCES = [
    {
        "slug": "longtail-island-hopping",
        "name": tr("Private longtail island hopping", "ล่องเรือหางยาวส่วนตัวเที่ยวเกาะ"),
        "category": "excursion",
        "description": tr(
            "Hidden bays and emerald islands at your own pace, with a private longtail boat and captain.",
            "อ่าวลับและเกาะน้ำทะเลสีมรกตตามจังหวะของคุณเอง ด้วยเรือหางยาวส่วนตัวพร้อมคนขับ",
        ),
        "duration_minutes": 300,
        "media": [media_or("experience/longtail/1", "Longtail boat in a turquoise bay below limestone cliffs",
                           "เรือหางยาวในอ่าวน้ำใสใต้หน้าผาหินปูน",
                           ("gallery/5", "Limestone islands seen from the edge of the pool",
                            "เกาะหินปูนที่มองเห็นจากขอบสระว่ายน้ำ"), "sea")],
    },
    {
        "slug": "spa-rituals",
        "name": tr("Horizon Spa Rituals", "พิธีกรรมสปาแห่งฮอไรซัน"),
        "category": "spa",
        "description": tr(
            "Holistic treatments inspired by Thai healing traditions and the island's natural elements.",
            "ทรีตเมนต์แบบองค์รวมที่ได้แรงบันดาลใจจากภูมิปัญญาการบำบัดแบบไทยและธรรมชาติของเกาะ",
        ),
        "duration_minutes": 90,
        "featured": True,
        "media": [media("experience/spa/1", "Guest resting on a spa bed in a garden pavilion, a frangipani in her hair",
                        "แขกนอนพักบนเตียงสปาในศาลากลางสวน มีดอกลีลาวดีทัดผม", "spa")],
    },
    {
        "slug": "thai-cooking-class",
        "name": tr("Southern Thai cooking class", "คลาสสอนทำอาหารใต้"),
        "category": "culture",
        "description": tr(
            "Visit the morning market with our chef, then cook four southern Thai dishes together.",
            "เดินตลาดเช้ากับเชฟ แล้วลงมือทำอาหารใต้สี่เมนูด้วยกัน",
        ),
        "duration_minutes": 240,
        "media": [media("experience/cooking/1", "Chilli paste in a granite mortar beside lemongrass, galangal and shallots",
                        "พริกแกงในครกหินข้างตะไคร้ ข่า และหอมแดง", "culture")],
    },
    {
        "slug": "sunset-dining",
        "name": tr("Sunset dining at the cliff", "ดินเนอร์ยามอาทิตย์อัสดงริมหน้าผา"),
        "category": "dining",
        "description": tr(
            "A private table on the cliff as the sun sinks into the Andaman horizon.",
            "โต๊ะส่วนตัวริมหน้าผา ขณะดวงอาทิตย์ลับขอบฟ้าอันดามัน",
        ),
        "duration_minutes": 150,
        "media": [media_or("venue/cliff-table/1", "Dinner tables along the cliff edge at blue hour",
                           "โต๊ะอาหารค่ำริมหน้าผาหลังพระอาทิตย์ตก",
                           ("gallery/3", "Southern Thai dishes on the dining terrace",
                            "อาหารใต้บนระเบียงห้องอาหาร"), "dining")],
    },
]

# location section: an illustrated coast map when made, a sea-view photo until then
LOCATION_MEDIA = media_or(
    "location/map/1", "Illustrated map of the coast with the resort and nearby islands",
    "แผนที่ภาพวาดชายฝั่ง ที่ตั้งรีสอร์ทและเกาะใกล้เคียง",
    ("gallery/1", "Infinity pool terrace on an early morning", "ระเบียงสระอินฟินิตี้ยามเช้าตรู่"), "map")

# contact page: the open-air reception when made, a resort photo until then
CONTACT_MEDIA = media_or(
    "contact/reception/1", "Open-air reception pavilion with rattan lanterns and a sea view",
    "ศาลาต้อนรับแบบเปิดโล่ง โคมหวาย และวิวทะเล",
    ("gallery/2", "Suite doorway opening onto the limestone islands", "ประตูห้องสวีทที่เปิดออกสู่เกาะหินปูน"), "reception")

# dining page banner
DINING_MEDIA = media_or("dining/hero/1", "Table for two on a seaside terrace facing the limestone islands",
                        "โต๊ะสำหรับสองท่านบนระเบียงริมทะเล หันหน้าสู่เกาะหินปูน",
                        ("gallery/3", "Southern Thai dishes on the dining terrace", "อาหารใต้บนระเบียงห้องอาหาร"), "dining")

# pictures for named page slots (property.page_media)
PAGE_MEDIA = {
    "faq_hero": media("gallery/1", "Infinity pool terrace with views of the Andaman Sea",
                      "ระเบียงสระอินฟินิตี้ที่มองเห็นทะเลอันดามัน", "resort"),
    # a team member at reception when made; the reception photo until then
    "faq_help": media_or("faq/concierge/1", "A smiling member of our team at the open-air reception",
                         "พนักงานของเรายิ้มต้อนรับที่ศาลาต้อนรับแบบเปิดโล่ง",
                         ("contact/reception/1", "Open-air reception pavilion with rattan lanterns and a sea view",
                          "ศาลาต้อนรับแบบเปิดโล่ง โคมหวาย และวิวทะเล"), "reception"),
}

# Gallery order follows the page mosaic (blocks of 8: wide, side, tall, two small, wide, two halves).
# The last tag is the filter category (resort, room, dining, spa, experience); "view" marks sea views
# that the Location page shows as a strip.
GALLERY = [
    media("gallery/1", "Infinity pool terrace with views of the Andaman Sea",
          "ระเบียงสระอินฟินิตี้ที่มองเห็นทะเลอันดามัน", "resort"),
    media("gallery/2", "Suite doorway opening onto the limestone islands",
          "ประตูห้องสวีทที่เปิดออกสู่เกาะหินปูน", "room"),
    media("gallery/6", "A garden path to the villas at night", "ทางเดินในสวนสู่วิลล่ายามค่ำคืน", "resort"),
    media("gallery/3", "Southern Thai dishes on the dining terrace", "อาหารใต้บนระเบียงห้องอาหาร", "dining"),
    media("gallery/4", "Spa rituals with herbal compresses", "สปาพร้อมลูกประคบสมุนไพร", "spa"),
    media("experience/longtail/1", "A longtail boat in a turquoise bay below limestone cliffs",
          "เรือหางยาวในอ่าวน้ำใสใต้หน้าผาหินปูน", "view", "experience"),
    media("venue/cliff-table/1", "Dinner along the cliff edge at blue hour", "มื้อค่ำริมหน้าผาหลังพระอาทิตย์ตก", "dining"),
    media("room/pool-villa/2", "Pool Villa bedroom with garden view", "ห้องนอนพูล วิลล่าวิวสวน", "room"),
    media("gallery/5", "Limestone islands seen from the edge of the pool",
          "เกาะหินปูนที่มองเห็นจากขอบสระว่ายน้ำ", "view", "resort"),
    media("experience/spa/1", "Resting after a treatment in the garden spa pavilion",
          "พักผ่อนหลังทรีตเมนต์ในศาลาสปากลางสวน", "spa"),
    media("room/two-bedroom-residence/1", "Residence living and dining area facing the sea",
          "พื้นที่นั่งเล่นและรับประทานอาหารของเรสซิเดนซ์ที่หันหน้าสู่ทะเล", "room"),
    media("experience/cooking/1", "Fresh herbs and chilli paste for the cooking class",
          "สมุนไพรสดและพริกแกงสำหรับคลาสทำอาหาร", "experience"),
    media("room/deluxe-garden/2", "Garden terrace with two lounge chairs", "ระเบียงสวนพร้อมเก้าอี้พักผ่อนสองตัว", "room"),
    media("venue/saffron-house/1", "Breakfast terrace above the sea", "ระเบียงอาหารเช้าเหนือทะเล", "view", "dining"),
    media("room/ocean-view-suite/2", "Suite living room facing the sea", "ห้องนั่งเล่นของสวีทที่หันหน้าสู่ทะเล", "room"),
    media("room/two-bedroom-residence/2", "Second bedroom of the Residence at dusk",
          "ห้องนอนที่สองของเรสซิเดนซ์ยามพลบค่ำ", "room"),
]

FAQS = [
    {
        "category": "stay",
        "question": tr("What are the check-in and check-out times?", "เช็กอินและเช็กเอาต์กี่โมง"),
        "answer": tr(
            "Check-in is from {check_in_time} and check-out is by {check_out_time} ({timezone_label}). "
            "Ask us about early check-in or late check-out; we confirm on the day, subject to availability.",
            "เช็กอินได้ตั้งแต่ {check_in_time} และเช็กเอาต์ภายใน {check_out_time} ({timezone_label}) "
            "หากต้องการเช็กอินก่อนหรือเช็กเอาต์ช้า แจ้งเราได้ โดยจะยืนยันในวันเข้าพักตามห้องว่าง",
        ),
    },
    {
        "category": "travel",
        "question": tr("Do you offer airport transfers?", "มีบริการรถรับส่งสนามบินไหม"),
        "answer": tr(
            "Yes. Private transfers from {airport} can be added while booking or requested afterwards from "
            "Manage booking. The drive takes about {airport_minutes} minutes.",
            "มีบริการ สามารถเพิ่มรถรับส่งส่วนตัวจาก{airport}ได้ตอนจอง หรือขอภายหลังที่หน้าจัดการการจอง "
            "ใช้เวลาเดินทางประมาณ {airport_minutes} นาที",
        ),
    },
    {
        "category": "family",
        "question": tr("Are children welcome?", "พาเด็กมาพักได้ไหม"),
        "answer": tr(
            "Yes. Children of all ages are welcome. Tell us their ages when you search so we only show rooms "
            "that fit your family. The kids club is open daily.",
            "ได้ เรายินดีต้อนรับเด็กทุกวัย กรุณาระบุอายุเด็กตอนค้นหาห้อง ระบบจะแสดงเฉพาะห้องที่รองรับครอบครัวของคุณได้ "
            "และมีคิดส์คลับเปิดทุกวัน",
        ),
    },
    {
        "category": "family",
        "question": tr("Is the Pool Villa pool suitable for young children?", "สระของพูล วิลล่าเหมาะกับเด็กเล็กไหม"),
        "answer": tr(
            "The private pools have no shallow end and are not fenced. Children must be supervised at all times; "
            "we can install a temporary pool fence on request at no charge.",
            "สระส่วนตัวไม่มีส่วนตื้นและไม่มีรั้วกั้น เด็กต้องอยู่ในความดูแลของผู้ใหญ่ตลอดเวลา "
            "เราติดตั้งรั้วกั้นสระชั่วคราวให้ได้โดยไม่มีค่าใช้จ่าย เพียงแจ้งล่วงหน้า",
        ),
    },
    {
        "category": "policy",
        "question": tr("What is your cancellation policy?", "นโยบายการยกเลิกเป็นอย่างไร"),
        "answer": tr(
            "It depends on the rate you choose. Flexible rates can be cancelled free of charge until 23:59 "
            "(Thailand time) {free_days} days before arrival; after that the first night is charged, and a "
            "no-show is charged in full. Non-refundable rates cannot be cancelled or changed. Your exact "
            "deadline and amounts are shown before you pay.",
            "ขึ้นกับเรตที่เลือก เรตยืดหยุ่นยกเลิกได้ฟรีถึง 23:59 น. (เวลาประเทศไทย) {free_days} วันก่อนวันเข้าพัก "
            "หลังจากนั้นคิดค่าคืนแรก และหากไม่มาเข้าพักคิดเต็มจำนวน เรตไม่คืนเงินยกเลิกหรือแก้ไขไม่ได้ "
            "วันเวลาและยอดเงินที่แน่นอนจะแสดงให้เห็นก่อนชำระเงิน",
        ),
    },
    {
        "category": "stay",
        "question": tr("Is parking available?", "มีที่จอดรถไหม"),
        "answer": tr("Yes, free covered parking is available for guests.", "มีที่จอดรถในร่มสำหรับแขกโดยไม่มีค่าใช้จ่าย"),
    },
]

REVIEWS = [
    {
        "author_name": "Natalie T.",
        "country": "TH",
        "rating": 5,
        "title": tr("Breathtaking views", "วิวสวยจนลืมหายใจ"),
        "body": tr(
            "Breathtaking views, warm Thai hospitality and real attention to detail. We can't wait to return.",
            "วิวสวยมาก บริการอบอุ่นแบบไทย และใส่ใจทุกรายละเอียด อยากกลับไปอีก",
        ),
        "stayed_months_ago": 1,
        "language": "en",
    },
    {
        "author_name": "James W.",
        "country": "GB",
        "rating": 5,
        "title": tr("The villa was stunning", "วิลล่าสวยมาก"),
        "body": tr(
            "The villa was stunning, the staff were wonderful and the island trip was perfectly arranged.",
            "วิลล่าสวยมาก พนักงานน่ารัก และทริปเที่ยวเกาะจัดได้ลงตัว",
        ),
        "stayed_months_ago": 2,
        "language": "en",
    },
    {
        "author_name": "Emily H.",
        "country": "AU",
        "rating": 4,
        "title": tr("Sunset dinner was the highlight", "ดินเนอร์ยามเย็นคือไฮไลต์"),
        "body": tr(
            "A lovely blend of luxury and authentic Thai charm. Breakfast got busy at weekends, "
            "but the sunset dinner at the cliff was the highlight of our trip.",
            "ผสมผสานความหรูหรากับเสน่ห์แบบไทยได้ลงตัว อาหารเช้าช่วงสุดสัปดาห์คนค่อนข้างเยอะ "
            "แต่ดินเนอร์ริมหน้าผาตอนพระอาทิตย์ตกคือไฮไลต์ของทริป",
        ),
        "stayed_months_ago": 3,
        "language": "en",
    },
]


def offers(d0: date) -> list[dict[str, Any]]:
    return [
        {
            "slug": "horizon-escape",
            "title": tr("Horizon Escape Package", "แพ็กเกจ ฮอไรซัน เอสเคป"),
            "summary": tr(
                "A fully indulgent island retreat with privileges for a more memorable stay.",
                "การพักผ่อนริมทะเลแบบเต็มอิ่ม พร้อมสิทธิพิเศษที่ทำให้ทริปน่าจดจำยิ่งขึ้น",
            ),
            "body": tr(
                "Stay two nights or more in any room type and enjoy a room upgrade on arrival "
                "(subject to availability), daily breakfast for two and a spa credit to use during your stay.",
                "พักตั้งแต่สองคืนขึ้นไปในห้องประเภทใดก็ได้ รับสิทธิ์อัปเกรดห้องเมื่อเช็กอิน (ขึ้นกับห้องว่าง) "
                "อาหารเช้าสำหรับสองท่านทุกวัน และเครดิตสปาใช้ได้ระหว่างเข้าพัก",
            ),
            "perks": [
                {"key": "upgrade", "label": tr("Room upgrade", "อัปเกรดห้อง"),
                 "media": media("room/ocean-view-suite/1", "Suite bedroom with a sea view balcony", "ห้องนอนสวีทพร้อมระเบียงวิวทะเล", "perk")},
                {"key": "breakfast", "label": tr("Daily breakfast", "อาหารเช้าทุกวัน"),
                 "media": media("venue/saffron-house/1", "Breakfast terrace above the sea", "ระเบียงอาหารเช้าเหนือทะเล", "perk")},
                {"key": "spa_credit", "label": tr("฿3,000 spa credit", "เครดิตสปา ฿3,000"),
                 "media": media("gallery/4", "Spa rituals with herbal compresses", "สปาพร้อมลูกประคบสมุนไพร", "perk")},
            ],
            "valid_to": d0 + timedelta(days=196),
            "rate_plan_code": None,
            "terms": tr(
                "Minimum two nights. Upgrade subject to availability on arrival. Spa credit has no cash value.",
                "พักขั้นต่ำสองคืน อัปเกรดขึ้นกับห้องว่างในวันเช็กอิน เครดิตสปาไม่สามารถแลกเป็นเงินสด",
            ),
            "featured": True,
            "media": [media("gallery/5", "Limestone islands seen from the edge of the pool", "เกาะหินปูนที่มองเห็นจากขอบสระว่ายน้ำ", "offer")],
        },
        {
            "slug": "book-direct",
            "title": tr("Book direct benefits", "สิทธิพิเศษเมื่อจองตรง"),
            "summary": tr(
                "Book on this website and get the best available rate plus a welcome drink and late check-out on request.",
                "จองผ่านเว็บไซต์นี้ รับราคาดีที่สุด พร้อมเครื่องดื่มต้อนรับ และขอเช็กเอาต์ช้าได้",
            ),
            "body": tr(
                "Our lowest public rates are always here. Late check-out until 14:00 is confirmed on the day, "
                "subject to availability.",
                "ราคาสาธารณะที่ต่ำที่สุดของเราอยู่ที่นี่เสมอ เช็กเอาต์ช้าถึง 14:00 น. ยืนยันในวันเข้าพักตามห้องว่าง",
            ),
            "perks": [
                {"key": "best_rate", "label": tr("Best rate guarantee", "รับประกันราคาดีที่สุด")},
                {"key": "welcome_drink", "label": tr("Welcome drink", "เครื่องดื่มต้อนรับ")},
                {"key": "late_checkout", "label": tr("Late check-out on request", "ขอเช็กเอาต์ช้าได้")},
            ],
            "valid_to": None,
            "rate_plan_code": None,
            "terms": tr("Applies to bookings made on this website.", "ใช้กับการจองผ่านเว็บไซต์นี้"),
            "media": [media("room/deluxe-garden/2", "Garden terrace with iced tea", "ระเบียงสวนพร้อมชาเย็น", "offer")],
        },
        {
            "slug": "non-refundable",
            "title": tr("Non-refundable, save 10%", "ไม่คืนเงิน ประหยัด 10%"),
            "summary": tr(
                "Sure of your dates? Pay in full when you book and save 10% on the flexible rate.",
                "มั่นใจในวันเดินทางแล้ว ชำระเต็มจำนวนตอนจอง ประหยัด 10% จากเรตยืดหยุ่น",
            ),
            "body": tr(
                "Room only. Cannot be cancelled, changed or refunded.",
                "เฉพาะห้องพัก ไม่รวมอาหารเช้า ยกเลิก แก้ไข หรือขอคืนเงินไม่ได้",
            ),
            "perks": [{"key": "save", "label": tr("Save 10%", "ประหยัด 10%")}],
            "valid_to": None,
            "rate_plan_code": "NR_RO",
            "terms": tr("Full prepayment at booking.", "ชำระเต็มจำนวนตอนจอง"),
            "media": [media("gallery/1", "Infinity pool terrace in the early morning", "ระเบียงสระอินฟินิตี้ยามเช้าตรู่", "offer")],
        },
    ]


# ---------------------------------------------------------------- daily ARI


@dataclass
class InventoryDay:
    total: int
    sold: int = 0
    held: int = 0
    stop_sell: bool = False

    @property
    def available(self) -> int:
        return 0 if self.stop_sell else max(self.total - self.sold - self.held, 0)


@dataclass
class SeedData:
    d0: date
    hotel: dict[str, Any]
    room_types: list[dict[str, Any]]
    rate_plans: list[dict[str, Any]]
    extras: list[dict[str, Any]] = field(default_factory=list)
    # (room_type_slug, date) -> InventoryDay
    inventory: dict[tuple[str, date], InventoryDay] = field(default_factory=dict)
    # (rate_plan_code, room_type_slug, date) -> nightly amount incl. taxes, satang
    rates: dict[tuple[str, str, date], int] = field(default_factory=dict)
    out_of_order: list[dict[str, Any]] = field(default_factory=list)
    offers: list[dict[str, Any]] = field(default_factory=list)
    venues: list[dict[str, Any]] = field(default_factory=list)
    experiences: list[dict[str, Any]] = field(default_factory=list)
    faqs: list[dict[str, Any]] = field(default_factory=list)
    reviews: list[dict[str, Any]] = field(default_factory=list)
    gallery: list[dict[str, Any]] = field(default_factory=list)
    location_media: dict[str, Any] | None = None
    contact_media: dict[str, Any] | None = None
    dining_media: dict[str, Any] | None = None
    page_media: dict[str, dict[str, Any]] = field(default_factory=dict)
    facilities: list[tuple[str, I18n]] = field(default_factory=list)
    nearby: list[dict[str, Any]] = field(default_factory=list)
    horizon_days: int = 365
    ops: operations.Operations = field(default_factory=operations.Operations)


SATURDAY = 5  # date.weekday()


def nightly_rate(rt: dict[str, Any], plan_code: str, day: date) -> int:
    """Seed price of one night, incl. taxes (20.4): Flexible, Saturday premium, Non-refundable derived (ADR-0009)."""
    flex = rt["saturday_nightly"] if (rt["saturday_nightly"] and day.weekday() == SATURDAY) else rt["flex_nightly"]
    if plan_code == "FLEX_BB":
        return flex
    plan = next(p for p in RATE_PLANS if p["code"] == plan_code)
    return derive_rate(flex, percent_off=Decimal(plan["derive"]["percent_off"]))


def build(d0: date, horizon_days: int = 365, now_utc: datetime | None = None) -> SeedData:
    if now_utc is None:  # noon property time, like the frozen demo clock
        now_utc = datetime.combine(d0, time(12, 0), tzinfo=ZoneInfo(HOTEL["property"]["timezone"])).astimezone(timezone.utc)
    data = SeedData(
        d0=d0,
        hotel=HOTEL,
        room_types=ROOM_TYPES,
        rate_plans=RATE_PLANS,
        extras=EXTRAS,
        offers=offers(d0),
        venues=VENUES,
        experiences=EXPERIENCES,
        faqs=FAQS,
        reviews=REVIEWS,
        gallery=GALLERY,
        location_media=LOCATION_MEDIA,
        contact_media=CONTACT_MEDIA,
        dining_media=DINING_MEDIA,
        page_media=PAGE_MEDIA,
        facilities=FACILITIES,
        nearby=NEARBY,
        horizon_days=horizon_days,
    )
    for rt in ROOM_TYPES:
        for i in range(horizon_days + 1):
            day = d0 + timedelta(days=i)
            data.inventory[(rt["slug"], day)] = InventoryDay(total=rt["units"])
            for plan in RATE_PLANS:
                data.rates[(plan["code"], rt["slug"], day)] = nightly_rate(rt, plan["code"], day)

    # 20.4: OS03 out of order D0 .. D+5 -> one fewer Ocean View Suite to sell
    data.out_of_order.append({"room": "OS03", "room_type": "ocean-view-suite", "from": d0, "to": d0 + timedelta(days=6)})
    for i in range(0, 6):
        data.inventory[("ocean-view-suite", d0 + timedelta(days=i))].total -= 1

    # back-office story (20.4): a year of stays behind us, 60 days ahead; it also fills the Pool Villas
    # on nights D+14..D+16, and every future stay is taken off what the guest site can sell
    data.ops = operations.generate(
        d0=d0, now_utc=now_utc, tz=HOTEL["property"]["timezone"], prefix=HOTEL["bookingCodePrefix"],
        room_types=ROOM_TYPES, nightly_rate=nightly_rate, out_of_order=data.out_of_order, inventory=data.inventory,
    )
    operations.apply_to_inventory(data.ops, data.inventory, d0)
    return data
