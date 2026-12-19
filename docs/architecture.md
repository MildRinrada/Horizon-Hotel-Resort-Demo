# สถาปัตยกรรม

เอกสารนี้สำหรับนักพัฒนาที่ต้องการเข้าใจว่าเดโมประกอบด้วยอะไร คำขอเดินผ่านอะไรบ้าง ข้อมูลมาจากไหน และราคาคิดอย่างไร วิธีติดตั้งและเปิดระบบอยู่ใน [วิธีรันโค้ด](getting-started.md)

## ภาพรวม

ระบบเป็นเว็บไซต์ของโรงแรมสมมติสำหรับโชว์ผลงาน มีเว็บของแขก (ดูห้อง จอง จัดการการจอง) และหลังบ้านแบบโหมดโชว์ ทุกส่วนเป็นเดโมเสมอ ไม่มีฐานข้อมูล ข้อมูลทั้งหมดสร้างในหน่วยความจำของ API ทุกวัน

```text
เบราว์เซอร์
   │  หน้าเว็บ, form ของ Server Action, /api/calendar, /api/admin/*
   ▼
หน้าเว็บ Next.js 16 (apps/web, พอร์ต 3200)
   │  server component, Server Action และ Route Handler เรียก API ด้วย fetch ฝั่ง server
   │  ส่ง Accept-Language ตามภาษาของหน้า และ Idempotency-Key เมื่อเปลี่ยนสถานะ
   ▼
API FastAPI บน uvicorn (services/api, พอร์ต 8100, worker เดียว)
   │  router (app/api) → โมดูล (app/modules) → Store
   ▼
Store ในหน่วยความจำ (app/core/store.py)
   └─ ข้อมูลตัวอย่างจาก seeds/demo.py และ seeds/operations.py สร้างใหม่เมื่อ D0 เปลี่ยน
```

**เบราว์เซอร์ไม่เคยเรียก API ตรง** ทุกคำขอผ่าน Next.js ซึ่งมี 3 ทาง

| ทาง | ใช้กับ | ไฟล์ |
|---|---|---|
| server component | อ่านข้อมูลเพื่อแสดงหน้า ทั้งเว็บแขกและหลังบ้าน | `apps/web/lib/api.ts`, `lib/booking.ts`, `lib/admin-api.ts` |
| Server Action | ฟอร์มที่เปลี่ยนสถานะ: กันห้อง จอง ชำระเงินทดสอบ ยกเลิก ค้นหาการจอง | `apps/web/app/[lang]/(site)/book/actions.ts` |
| Route Handler | สิ่งที่ client component ต้อง fetch เอง | `app/api/calendar/route.ts` (GET), `app/api/admin/[...path]/route.ts` (POST) |

ทั้ง 3 ไฟล์ใน `lib/` อ่านที่อยู่ API จาก `API_URL` (ค่าเริ่มต้น `http://127.0.0.1:8100`) ไฟล์ `lib/booking.ts` เขียนกำกับไว้ว่า import ได้เฉพาะ server component และ Server Action เท่านั้น

## ข้อมูลของโรงแรม

ชื่อ ที่ตั้ง ภาษา และคำนำหน้ารหัสจองของโรงแรมสมมติอยู่ในไฟล์คงที่ 2 ไฟล์ ฝั่งละไฟล์

| ฝั่ง | ไฟล์ | มีอะไร |
|---|---|---|
| หน้าเว็บ | `apps/web/lib/hotel.ts` | `hotel` (default export): ชื่อ 2 ภาษา `bookingCodePrefix` ที่ตั้ง โลโก้ `themeColor` `locales` `defaultLocale` `paymentMethods` และ type `Locale`, `I18n`, `PaymentMethod` |
| API | `services/api/app/core/hotel.py` | `HOTEL`: ชื่อ ที่ตั้ง พิกัด ข้อมูลติดต่อ timezone สกุลเงิน เวลาเช็กอินและเช็กเอาต์ ระดับดาว ภาษา |

สองไฟล์นี้เก็บค่าชุดเดียวกัน ถ้าแก้ค่าที่ซ้ำกัน (ชื่อ คำนำหน้ารหัสจอง ภาษา) ต้องแก้ทั้งสองไฟล์ หน้าเว็บส่วนใหญ่อ่านข้อมูลโรงแรมจาก `GET /v1/property` ซึ่ง API สร้างจาก `HOTEL`

## ส่วนที่ 1: หน้าเว็บ

### App Router และ route group

ทุกหน้าอยู่ใต้ `app/[lang]/` โดย `lang` เป็น root segment ของภาษา (`en` หรือ `th` ตาม `hotel.locales` ใน `lib/hotel.ts`)

| ส่วน | โฟลเดอร์ | layout |
|---|---|---|
| เอกสาร HTML | `app/[lang]/layout.tsx` | ใส่ `lang`, ฟอนต์, `themeColor` และ metadata ร่วม รวม `robots: { index: false, follow: false }` ไม่มีกรอบหน้า |
| เว็บแขก | `app/[lang]/(site)/` | ลิงก์ข้ามไปเนื้อหา แถบเดโม Header Footer (`(site)/layout.tsx`) |
| หลังบ้าน | `app/[lang]/admin/` | แถบเดโมของหลังบ้าน แถบข้าง และแถบบน (`admin/layout.tsx`) ใส่ noindex เสมอ |

`proxy.ts` ที่ราก `apps/web` ทำงานก่อนคำขอหน้าเว็บ (ไม่รวม `/api`, `/_next`, `/brand`, `/media`, `robots.txt`, `favicon.ico` และไฟล์ที่มีนามสกุล) ทำอย่างเดียวคือพา path ที่ไม่มีภาษา เช่น `/` หรือ `/rooms` ไปที่ภาษาเริ่มต้น (`hotel.defaultLocale` คือ `en`) ด้วย redirect 307

### ภาษา

- `lib/i18n.ts` อ่านภาษาจาก root param ด้วย `lang()` ของ `next/root-params` (`getLocale()`, `getI18n()`) ภาษาที่ไม่รู้จักได้ 404
- คำบนหน้าจอทุกคำอยู่ใน `dictionaries/en.json` และ `dictionaries/th.json` `lib/i18n.ts` ประกาศ `th` ให้มี type เดียวกับ `en` ถ้า `th.json` ขาด key ใด TypeScript จะแจ้ง
- เนื้อหาที่มาจาก API (ชื่อห้อง คำอธิบาย FAQ) API เลือกภาษาเองจาก header `Accept-Language` ที่หน้าเว็บส่งไป (`negotiate()` ใน `app/core/i18n.py`)

### Cache Components และ Suspense

`next.config.ts` เปิด `cacheComponents: true` หน้าเว็บจึงแยกส่วนที่ cache ได้ออกจากส่วนที่ต้องอ่านทุกคำขอ

- **อ่านแล้ว cache** ฟังก์ชันใน `lib/api.ts` ใช้ `"use cache"` กับ `cacheLife("hours")` สำหรับข้อมูลโรงแรม ห้อง ปฏิทินราคา และโปรโมชัน และ `cacheLife("days")` สำหรับร้านอาหาร กิจกรรม FAQ รีวิว และแกลเลอรี พร้อม `cacheTag`
- **ไม่ cache** `lib/booking.ts` (ค้นหาห้อง quote hold การจอง) และ `lib/admin-api.ts` (หลังบ้าน) ใช้ `cache: "no-store"` เพราะเปลี่ยนทุกนาที
- **Suspense** หน้าที่อ่าน `searchParams` หรือข้อมูลที่ไม่ cache แยกเนื้อหาเป็น component async แล้วห่อด้วย `<Suspense>` ที่มีโครงหน้าระหว่างรอ เช่น `book/page.tsx` และทุกหน้าของหลังบ้าน

ตอน `npm run build` Next.js อ่านข้อมูลจาก API จึงต้องเปิด API ไว้ก่อน `scripts/run-next.mjs` ลบ `.next/cache/fetch-cache` ก่อน build ทุกครั้ง เพื่อให้ได้ข้อมูลของวันนั้น

### Server Action ของการจอง

`app/[lang]/(site)/book/actions.ts` ทำงานฝั่ง server ทั้งหมด ตรวจทุกช่องซ้ำก่อนส่งให้ API (API ตรวจอีกครั้ง) แล้ว `redirect` ไปขั้นถัดไป

| action | เรียก API | ไปต่อที่ |
|---|---|---|
| `holdRoom` | `POST /v1/holds` | `/book/details?hold=...` |
| `submitDetails` | `POST /v1/bookings` | `/book/payment?code=...&t=...` |
| `pay` | `POST /v1/demo/payments/{code}` | `/book/confirmation/{code}?t=...` เมื่อชำระผ่าน |
| `findBooking` | `GET /v1/bookings/{code}?email=...` | `/manage/{code}?t=...` |
| `openSampleBooking` | `GET /v1/demo/guide` แล้ว `GET /v1/bookings/{code}` | หน้าจัดการการจองตัวอย่าง |
| `cancelStay` | `POST /v1/bookings/{code}/cancel` | `/manage/{code}?t=...&done=1` |

`Idempotency-Key` สร้างจาก `idempotencyKey(nonce, payload)` ใน `lib/booking.ts` คือ SHA-256 ของ nonce ที่ได้ตอนแสดงฟอร์ม รวมกับข้อมูลที่ส่ง กดซ้ำจึงได้ key เดิมและผลเดิม แก้ข้อมูลแล้วส่งใหม่จะได้ key ใหม่

![หน้าชำระเงินแบบทดสอบ ขั้นที่ 4 ของการจอง มีปุ่มให้เลือกผลว่าชำระผ่านหรือไม่ผ่าน](images/book-4-payment.webp)

### proxy ของหลังบ้าน

หน้าหลังบ้านอ่านข้อมูลด้วย server component ส่วนปุ่มที่ต้องกดในเบราว์เซอร์ (ดูตัวอย่างผลการแก้ราคา เสนอการย้ายห้อง ลองซิงก์ซ้ำ และการจำลอง) ส่ง POST ไปที่ `app/api/admin/[...path]/route.ts` ซึ่งส่งต่อเฉพาะเมื่อผ่านทุกข้อ

1. `?lang=` เป็นภาษาที่รู้จัก
2. path ตรงกับรายการที่อนุญาต 5 รายการ
3. body ยาวไม่เกิน 4,000 ตัวอักษรและเป็น JSON

| path ที่อนุญาต | ทำอะไร |
|---|---|
| `admin/ari/preview` | ดูว่า Bulk edit จะเปลี่ยนช่องราคากี่ช่อง |
| `admin/tape-chart/suggest` | เสนอการย้ายห้องในผังห้องพัก |
| `admin/channel/sync-jobs/SJ????-????/retry` | ลองงานซิงก์ที่ล้มเหลวซ้ำ (ตัวเลขตาม regex) |
| `demo/simulate/ota-booking` | จำลองการจองจาก OTA |
| `demo/simulate/race` | ทดสอบการจองซ้อนห้องสุดท้าย |

ไม่ผ่านได้ 404, 413 หรือ 400 ตามลำดับ ทุกรายการไม่บันทึกอะไร

## ส่วนที่ 2: API

`services/api/app/main.py` สร้างแอป FastAPI ชื่อ "Horizon Hotel & Resort Demo API" ใส่ตัวจัดการ error แบบ RFC 9457 (`application/problem+json` พร้อม `code`) ตั้ง CORS และรวม router จาก `app/api/`

### router

| ไฟล์ | router | prefix | เนื้อหา |
|---|---|---|---|
| `public.py` | `router` | `/v1` | ข้อมูลโรงแรม ห้อง ปฏิทินราคา โปรโมชัน ร้านอาหาร กิจกรรม FAQ รีวิว แกลเลอรี |
| `booking.py` | `router` | `/v1` | `availability`, `extras`, `quotes`, `holds`, `bookings`, `cancellation-quote`, `cancel` |
| `booking.py` | `demo` | `/v1/demo` | ชำระเงินทดสอบ `payments/{code}` และคู่มือเดโม `guide` |
| `admin.py` | `admin` | `/v1/admin` | dashboard การจอง ARI ผังห้องพัก ช่องทางขาย งานซิงก์ |
| `admin.py` | `demo` | `/v1/demo` | `simulate/ota-booking`, `simulate/race` |

ทุก router ถูก include ใน `app/main.py` เสมอ ไม่มีสวิตช์ปิดเส้นทางหลังบ้านหรือเดโม นอกจากนี้ยังมี `/healthz`, `/docs` และ `/openapi.json` ที่ FastAPI สร้างเอง ต้นฉบับของสัญญาคือ `api/openapi.yaml` ไม่ใช่ `/openapi.json`

### สัญญา API

`api/openapi.yaml` (OpenAPI 3.1 ชื่อ "Horizon Hotel & Resort Demo API" รุ่น `1.0.0-demo`) มีเฉพาะเส้นทางที่ API ทำจริง หน้าเว็บสร้าง type จากไฟล์นี้ด้วย `npm run gen:api` ได้ `packages/api-client/schema.d.ts` ชุดทดสอบ `services/api/tests/integration/test_contract.py` ตรวจ 3 อย่าง

- spec ถูกต้องตามมาตรฐาน OpenAPI (`test_spec_is_valid_openapi` ใช้ openapi-spec-validator)
- เส้นทางและ method ใน spec ตรงกับที่ API เปิดจริงทุกตัว ไม่ขาดไม่เกิน (`test_spec_and_api_have_the_same_operations`)
- คำตอบจริงตรงกับ schema ใน spec ทั้ง GET, POST ของหลังบ้าน และทุกขั้นของการจอง

### โมดูล

| โมดูล | หน้าที่ |
|---|---|
| `app/modules/pricing/domain.py` | ฟังก์ชันล้วน ไม่มี I/O: ปัดเศษ แตกภาษี ราคาเรตลูก ไทม์ไลน์ค่าปรับยกเลิก เงื่อนไข LOS |
| `app/modules/booking/engine.py` | `BookingEngine` ค้นหา quote hold การจอง ชำระเงินทดสอบ ยกเลิก และ Idempotency-Key |
| `app/modules/rates/service.py` | ปฏิทินราคาและราคา "เริ่มต้น" ของห้อง จากเรต `FLEX_BB` |
| `app/modules/backoffice/reports.py` | ตัวเลข dashboard: อัตราเข้าพัก ADR RevPAR รายได้ สัดส่วนช่องทาง และการคาดการณ์ |
| `app/modules/backoffice/reservations.py` | รายการการจอง ตัวกรอง และรายละเอียด |
| `app/modules/backoffice/ari.py` | ตารางราคาและห้องว่าง และตัวอย่างผลของ Bulk edit |
| `app/modules/backoffice/tape_chart.py` | ผังห้องพักและข้อเสนอย้ายห้อง |
| `app/modules/backoffice/channels.py` | สถานะช่องทางขายจำลอง บันทึกการซิงก์ และการจำลอง 2 แบบ ทำงานบนสำเนา |

`app/core/` มีของที่ทุกส่วนใช้: `clock.py` (นาฬิกา), `store.py` (ข้อมูล), `hotel.py` (ค่าของโรงแรม), `i18n.py` (เลือกภาษา), `errors.py` (`ApiProblem`)

ช่องทางขาย (Booking.com, Agoda, Expedia) เป็นของจำลองทั้งหมด ไม่มีตัวเชื่อมต่อหรือค่าตั้งสำหรับ OTA จริง

## ส่วนที่ 3: ข้อมูล

ไม่มีฐานข้อมูล `Store` ใน `app/core/store.py` เป็นที่เก็บเดียว มี 1 ตัวต่อ process

- `Store.data` สร้าง `SeedData` ด้วย `seeds.demo.build(D0)` ครั้งแรกที่ถูกเรียก และสร้างใหม่ทุกครั้งที่ D0 เปลี่ยน D0 คือวันนี้ตามเวลาโรงแรม ตรึงได้ด้วยตัวแปร `DEMO_FIXED_D0`
- `Store.engine` คือ `BookingEngine` ที่ผูกกับ `SeedData` ชุดนั้น เมื่อข้อมูลสร้างใหม่ เครื่องจองก็เริ่มใหม่ quote hold และการจองจากเว็บหายไปด้วย
- ใช้ `threading.Lock` กันการสร้างซ้อน และเครื่องจองใช้ `RLock` ตัวเดียวคุมทุกการเปลี่ยนคลังห้อง

| ไฟล์ | สร้างอะไร |
|---|---|
| `seeds/demo.py` | ห้อง 4 แบบ เรต 2 แบบ (`FLEX_BB`, `NR_RO`) บริการเสริม โปรโมชัน ร้านอาหาร กิจกรรม FAQ รีวิว แกลเลอรี คลังห้องและราคารายวัน 365 วันจาก D0 และห้องปิดซ่อม |
| `seeds/operations.py` | การจองของหลังบ้าน ย้อนหลัง 365 วันและล่วงหน้า 60 วัน งานซิงก์ช่องทาง การจองตัวอย่างหลัก และฉาก Pool Villa เต็ม แล้วหักคืนที่ขายแล้วออกจากคลังห้อง |

ข้อมูลสร้างแบบ deterministic ตาม D0 วันเดียวกันได้ข้อมูลเหมือนกันทุกครั้ง ชื่อแขกเป็นชื่อสมมติ อีเมลเป็น `@example.com` ค่าของโรงแรมอ่านจาก `HOTEL` และเก็บไว้ใน `SeedData.hotel` รูปเป็นไฟล์ที่ทำไว้แล้วใน `apps/web/public/media/` API อ่านรายการรูปจาก `apps/web/public/media/manifest.json`

การจองจากเว็บถูกเพิ่มเข้า `data.ops` ด้วย จึงเห็นในหลังบ้านทันที และเว็บแขกกับหลังบ้านเล่าเรื่องเดียวกัน

## ส่วนที่ 4: ลำดับการจอง

```text
ค้นหา ─▶ quote (30 นาที) ─▶ hold (15 นาที) ─▶ booking pending_payment ─▶ ชำระเงินทดสอบ ─▶ confirmed ─▶ cancelled
                                   │                    │
                                   └─ หมดเวลา: คืนห้อง ──┴─ การจองที่ยังไม่ชำระเป็น expired และหายจากหลังบ้าน
```

1. **ค้นหา** หน้า `/book` เรียก `GET /v1/availability` เครื่องจองตรวจช่วงวัน (ไม่เกิน 30 คืน อยู่ในช่วง 365 วันจาก D0) จำนวนคน (1 ถึง 4 ห้อง อย่างน้อย 1 ผู้ใหญ่ต่อห้อง) แล้วคืน offer ของทุกห้องที่ขายได้ ห้องที่เต็มบอกวันใกล้เคียงที่ยังว่าง `offer_id` ไม่เก็บสถานะ รูปแบบ `slug~PLAN~check_in~check_out~adults~children~rooms` และทุกขั้นคิดราคาใหม่จากมันเสมอ
2. **quote** หน้า `/book/extras` เรียก `GET /v1/extras` และ `POST /v1/quotes` quote เป็นภาพราคา ณ ตอนนั้น อายุ 30 นาที
3. **hold** `holdRoom` เรียก `POST /v1/holds` เครื่องจองคิดราคาใหม่ ถ้าไม่เท่ากับใน quote ตอบ `QUOTE_EXPIRED` แทนการเก็บเงินราคาเก่า จากนั้นตรวจทุกคืนแล้วกันห้องทุกคืนพร้อมกันภายใต้ lock เดียว hold อายุ 15 นาที และค้างพร้อมกันได้ไม่เกิน 200 รายการ
4. **booking** `submitDetails` เรียก `POST /v1/bookings` ได้รหัสจองที่ขึ้นต้นด้วย `HZN-` สถานะ `pending_payment` และ token สำหรับลิงก์เข้าดู หลังบ้านเห็นการจองนี้ทันที แยก 1 รายการต่อห้อง คำตอบของการจองมี `is_demo: true` เสมอ
5. **ชำระเงินทดสอบ** `pay` เรียก `POST /v1/demo/payments/{code}` ผล `failed` คงสถานะ `pending_payment` ให้ลองใหม่ได้จนกว่า hold หมดอายุ ผล `succeeded` ย้ายห้องจากกันไว้เป็นขายแล้ว จัดห้องจริงให้ และเปลี่ยนเป็น `confirmed`
6. **จัดการการจอง** เปิดด้วยรหัสจองคู่กับอีเมล หรือ token ในลิงก์ เทียบแบบ constant time ถ้าไม่ตรงตอบ 404 เสมอ
7. **ยกเลิก** หน้า manage เรียก `GET /v1/bookings/{code}/cancellation-quote` เพื่อแสดงยอดคืนก่อน แล้ว `POST /v1/bookings/{code}/cancel` ยกเลิกออนไลน์ได้เฉพาะการจองช่องทาง direct หรือ phone ที่ `confirmed` และยังไม่ถึงเวลาเช็กอิน การจองตัวอย่างที่หน้าคู่มือเดโมเปิดให้ทุกคนดูยกเลิกไม่ได้เลย เพื่อให้คนถัดไปใช้ได้

hold ที่หมดอายุถูกเก็บกวาดโดย `sweep()` ซึ่งทำงานเมื่อมีคำขอเข้าเครื่องจอง ไม่มีงานเบื้องหลัง

ทุก POST ที่เปลี่ยนสถานะหรือเงิน (`holds`, `bookings`, `cancel`, `demo/payments`) ต้องมี `Idempotency-Key` ยาว 16 ถึง 128 ตัวอักษร key เดิมกับคำขอเดิมได้คำตอบแรกซ้ำ key เดิมกับคำขออื่นได้ `IDEMPOTENCY_KEY_REUSED` key จำไว้ 24 ชั่วโมง

## ส่วนที่ 5: การคิดราคา

| หลัก | รายละเอียด |
|---|---|
| เงินเป็นจำนวนเต็ม | สตางค์ (`amount_minor`) คู่กับ `currency` ทุกที่ ห้าม `float` |
| ราคารวมภาษีแล้ว | ราคาต่อคืนใน `seeds/demo.py` คือยอดที่แขกจ่าย |
| ลำดับภาษี | service charge 10% บนค่าห้อง แล้ว VAT 7% บน (ค่าห้อง + service) ตัวคูณรวม 1.177 |
| ปัดเศษที่เดียว | `round_minor(amount, unit_minor)` แบบ half-up เดโมใช้ `unit_minor=100` คือปัดเป็นบาทเต็ม |
| เรตลูก | `NR_RO` = round(`FLEX_BB` x 0.9) ปัดต่อคืน ไม่รวมอาหารเช้า |

แตกยอดรวมภาษีเป็นบรรทัดด้วย `price_items` ใน `pricing/domain.py`

1. ค่าสุทธิของแต่ละรายการ (ค่าห้อง บริการเสริม) = round(ยอดรวมภาษี / 1.177)
2. service = round(ผลรวมค่าสุทธิ x 10%)
3. VAT = ยอดรวม ลบ ค่าสุทธิ ลบ service เศษจากการปัดไปอยู่บรรทัดนี้ ทุกบรรทัดจึงรวมได้เท่ายอดที่แสดงเสมอ

ตัวอย่างจากเทสต์: ยอด ฿20,700 แตกเป็นค่าห้อง ฿17,587 + service ฿1,759 + VAT ฿1,354

`price_stay` ทำแบบเดียวกันสำหรับการเข้าพักอย่างเดียว ใช้ใน `seeds/operations.py` และ `backoffice/channels.py` ส่วนเครื่องจองและหน้ารายละเอียดการจองของหลังบ้านใช้ `price_items` ตัวเดียวกัน ยอดฝั่งแขกกับหลังบ้านจึงตรงกันทุกสตางค์ หน้าเว็บไม่คำนวณเงินเอง แค่จัดรูปแบบด้วย `lib/format.ts`

**ค่าปรับยกเลิก** (`cancellation_timeline`)

| เรต | ไทม์ไลน์ |
|---|---|
| `FLEX_BB` | ฟรีถึง 23:59 เวลาโรงแรม 3 วันก่อนเช็กอิน จากนั้นปรับ 1 คืนแรกจนถึงเวลาเช็กอิน (14:00) หลังจากนั้นปรับเต็มจำนวน ถ้าจองหลังเส้นตายฟรี ไม่มีขั้นฟรี |
| `NR_RO` | ปรับเต็มจำนวนตั้งแต่จอง ยกเลิกได้แต่ไม่ได้เงินคืน |

ค่าปรับคิดจากค่าห้องเท่านั้น และไม่เกินยอดที่ชำระแล้ว บริการเสริมจึงได้คืนเต็ม

## การตัดสินใจหลัก

| เรื่อง | เลือกแบบนี้ | เหตุผล |
|---|---|---|
| ข้อมูล | หน่วยความจำ สร้างจาก seed | เดโมเปิดได้ทันทีโดยไม่ต้องมีฐานข้อมูล และรีเซ็ตตัวเองทุกวัน |
| สัญญา API | `api/openapi.yaml` เป็นต้นฉบับ สร้าง type ให้หน้าเว็บ และมี contract test | สองฝั่งไม่หลุดกัน |
| เงิน | จำนวนเต็มหน่วยย่อยคู่สกุลเงิน ปัดที่ `round_minor` ที่เดียว | ยอดทุกบรรทัดรวมได้ตรงกันเสมอ |
| ช่วงเข้าพัก | `[check_in, check_out)` เป็นวันที่ตามเวลาโรงแรม เวลาเหตุการณ์เก็บเป็น UTC | วันไม่เลื่อนตามเขตเวลาของผู้ดู |
| ตัวเลข | มาจาก API ทั้งหมด | ราคาที่แสดงเท่ากับราคาที่เก็บ และตัวเลขหลังบ้านคำนวณจากการจองจริงในข้อมูลตัวอย่าง |
| หลังบ้าน | โหมดโชว์: ดูได้ครบ ไม่บันทึกอะไร ไม่มีการเข้าสู่ระบบ | ผู้ชมลองได้ทุกหน้าโดยไม่ทำให้ข้อมูลของคนถัดไปเสีย |

คอมเมนต์ในโค้ดบางจุดอ้าง `ADR-xxxx`, `plan x.y` หรือ `rule N` ซึ่งเป็นเอกสารของโปรเจกต์ต้นฉบับที่ไม่ได้รวมไว้ในเดโมนี้ ให้เชื่อโค้ดและเอกสารชุดนี้

## ข้อจำกัดที่รู้อยู่

- **ข้อมูลหายเมื่อรีสตาร์ตหรือขึ้นวันใหม่** ทุกอย่างอยู่ในหน่วยความจำของ API
- **รัน API ได้ worker เดียว** แต่ละ process มี `Store` ของตัวเอง หลาย worker จะเห็นข้อมูลคนละชุด
- **ผู้เยี่ยมชมทุกคนใช้ข้อมูลชุดเดียวกัน** การจองของคนหนึ่งลดห้องว่างที่คนอื่นเห็น
- **หลังบ้านไม่มีการเข้าสู่ระบบ** ใครเปิดเว็บก็เข้าได้ และบันทึกอะไรไม่ได้ ปุ่มที่เปลี่ยนข้อมูลถูกปิด การดูตัวอย่างและการจำลองทำงานบนสำเนา
- **ไม่มีการส่งอีเมล** หน้ายืนยันให้แขกเก็บลิงก์ไว้หรือใช้หน้าจัดการการจอง
- **ไม่มีการชำระเงินจริง** มีแค่ endpoint ทดสอบ ไม่มีช่องกรอกบัตร ไม่เก็บข้อมูลบัตร
- **ไม่มีการจำกัดคำขอต่อ IP** มีแค่เพดานรวม: hold ค้างไม่เกิน 200 และ quote ไม่เกิน 5,000
- **hold หมดอายุเมื่อมีคำขอเข้ามา** ไม่มีงานเบื้องหลังกวาด
- **เงื่อนไขการขาย (min LOS, CTA, CTD, ปิดขาย) ยังไม่มีในข้อมูล** โค้ดตรวจมีอยู่ (`restriction_violation()`) แต่ข้อมูลตัวอย่างไม่มีเงื่อนไขใดให้ใช้
- **เว็บแขกอาจช้ากว่า API** ข้อมูลที่อ่านผ่าน `lib/api.ts` ถูก cache เป็นชั่วโมงหรือเป็นวัน ส่วนการค้นหาห้อง การจอง และหลังบ้านไม่ cache
