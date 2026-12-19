# โครงสร้างโค้ด

เอกสารนี้สำหรับนักพัฒนาที่จะแก้หรือเพิ่มโค้ด บอกว่าแต่ละส่วนอยู่ที่ไหน กติกาที่โค้ดทำตาม และขั้นตอนเพิ่มหน้าหรือ endpoint ใหม่ ภาพรวมการทำงานอยู่ใน [สถาปัตยกรรม](architecture.md) คำสั่งทั้งหมดอยู่ใน [วิธีรันโค้ด](getting-started.md)

## โฟลเดอร์หลัก

| โฟลเดอร์หรือไฟล์ | มีอะไร |
|---|---|
| `apps/web/` | หน้าเว็บ Next.js (`@horizon-demo/web`): เว็บแขกและหลังบ้านในแอปเดียว |
| `services/api/` | API FastAPI (`horizon-demo-api`) ข้อมูลตัวอย่าง และชุดทดสอบ |
| `api/openapi.yaml` | สัญญา API (OpenAPI 3.1) เป็นต้นฉบับของทุก endpoint |
| `packages/api-client/schema.d.ts` | type ของ API ที่สร้างจาก `api/openapi.yaml` ห้ามแก้ด้วยมือ |
| `docs/` | เอกสารชุดนี้ และภาพหน้าจอใน `docs/images/` |
| `LICENSE` | สงวนลิขสิทธิ์ เปิดให้ดูเพื่อพิจารณาผลงานเท่านั้น |

หน้าเว็บอ้างถึงโฟลเดอร์นอกแอปด้วย path alias ใน `apps/web/tsconfig.json`

| alias | ชี้ไปที่ |
|---|---|
| `@/*` | `apps/web/*` |
| `@api-client/*` | `packages/api-client/*` |

## ฝั่งหน้าเว็บ (apps/web/)

```text
apps/web/
  proxy.ts              พา path ที่ไม่มีภาษาไปที่ภาษาเริ่มต้น
  next.config.ts        cacheComponents, security header, ขนาดรูป
  .env.example          API_URL และ SITE_URL พร้อมค่าเริ่มต้น
  app/
    globals.css         Tailwind, design token ชุดเดียว (:root) และการจับชื่อสีของ Tailwind กับ token
    robots.ts           robots.txt ที่ห้ามทุกหน้า
    api/calendar/       Route Handler GET ปฏิทินราคาสำหรับ client component
    api/admin/[...path]/ Route Handler POST ของหลังบ้าน อนุญาตเฉพาะ path ในรายการ
    [lang]/layout.tsx   เอกสาร HTML ของทุกหน้า
    [lang]/(site)/      เว็บแขก
    [lang]/admin/       หลังบ้าน
  components/
    site/               ชิ้นส่วนของเว็บแขก
    booking/            ชิ้นส่วนของขั้นตอนจองและจัดการการจอง
    admin/              ชิ้นส่วนของหลังบ้าน
  lib/                  ค่าของโรงแรม ตัวเรียก API ภาษา การจัดรูปแบบ metadata
  dictionaries/         en.json, th.json
  scripts/              run-next.mjs
  public/               brand/, media/, payments/
```

### หน้าใน app/[lang]/

| กลุ่ม | หน้า |
|---|---|
| `(site)` เนื้อหา | หน้าแรก `rooms`, `rooms/[slug]`, `offers`, `offers/[slug]`, `dining`, `experiences`, `gallery`, `location`, `contact`, `faq` |
| `(site)` จอง | `book` (เลือกห้อง), `book/extras`, `book/details`, `book/payment`, `book/confirmation/[code]` และ Server Action ใน `book/actions.ts` |
| `(site)` อื่น ๆ | `manage`, `manage/[code]` (จัดการการจอง), `demo` (คู่มือเดโม), `[...rest]` (path ที่ไม่รู้จักไปหน้า not found), `error.tsx`, `not-found.tsx` |
| `admin` | หน้าแรกคือ dashboard, `reservations`, `rates`, `room-chart`, `channels` (5 เมนูในแถบข้าง) |

### components/

| โฟลเดอร์ | มีอะไร |
|---|---|
| `components/site/` | Header, Footer, เมนูมือถือ ปุ่มเปลี่ยนภาษา แถบเดโมกับข้อความผลงาน (`DemoBar.tsx` ส่งออก `DemoBar` และ `PortfolioNote`) โลโก้ การ์ดห้อง แกลเลอรี FAQ รีวิว กรอบรูป ลายใบไม้ ไอคอน และ `ui.tsx` (หัวข้อ Container JSON-LD) |
| `components/booking/` | แถบค้นหา ปฏิทินเลือกวัน เลือกจำนวนคน ขั้นตอนจอง ตัวนับเวลา hold ฟอร์มผู้เข้าพัก สรุปการจอง ฟอร์มค้นหาการจอง ปุ่มส่งที่กดซ้ำไม่ได้ |
| `components/admin/` | แถบข้าง กราฟอัตราเข้าพัก ตารางการจอง แผงรายละเอียดการจอง ตารางราคา ผังห้องพัก ปุ่มลองซิงก์ซ้ำ ส่วน "ลองเอง" (`TryItYourself.tsx`) และ `ui.tsx` |

### lib/

| ไฟล์ | หน้าที่ |
|---|---|
| `hotel.ts` | ค่าของโรงแรมสมมติ (`hotel`) และ type `Locale`, `I18n`, `PaymentMethod` |
| `api.ts` | เรียก API ฝั่ง server สำหรับเนื้อหาและปฏิทินราคา ใช้ `"use cache"` และ `ApiError` |
| `booking.ts` | เรียก API ของการจองฝั่ง server ไม่ cache และ `idempotencyKey()` |
| `admin-api.ts` | เรียก API ของหลังบ้านฝั่ง server ไม่ cache |
| `i18n.ts` | ภาษาปัจจุบัน dictionary `href()` ชื่อโรงแรม `brandName()` และเมนูหลัก `mainNav` |
| `fill.ts` | `fill()` เติมค่าใน `{name}` และ `plural()` ใช้ใน client ได้ |
| `format.ts` | จัดรูปแบบเงิน วันที่ ตัวเลข ไม่คำนวณเงินใหม่ |
| `fonts.ts` | เลือกฟอนต์ด้วย `next/font/google` ที่เดียวของโปรเจกต์ |
| `meta.ts` | `pageMetadata()` title, description, canonical และ hreflang ของแต่ละหน้า |
| `schema.ts` | JSON-LD ของ schema.org จากข้อมูล API และ `hotel` |
| `search.ts` | ค่าค้นหาเริ่มต้นและช่วงวันของปฏิทิน |
| `site.ts` | `SITE_URL` (ค่าเริ่มต้น `http://localhost:3200`) |
| `countries.ts` | รหัสประเทศ ISO สำหรับฟอร์มผู้เข้าพัก |

### ไฟล์อื่น

| ที่อยู่ | มีอะไร |
|---|---|
| `dictionaries/en.json`, `th.json` | คำบนหน้าจอทุกคำ key ต้องตรงกัน |
| `scripts/run-next.mjs` | เรียก Next.js CLI สลับไป SWC แบบ WebAssembly กับ webpack เมื่อเครื่องโหลด SWC แบบ native ไม่ได้ และลบ `.next/cache/fetch-cache` ก่อน build ดู [วิธีรันโค้ด](getting-started.md) |
| `public/brand/` | โลโก้ 3 สี (เขียว ทอง ครีม) favicon และไอคอนขนาด 32 กับ 180 px |
| `public/media/` | รูปที่ทำไว้แล้ว (`.webp`, `.avif`) และ `manifest.json` ที่ API อ่านตอนเริ่ม |
| `public/payments/` | เครื่องหมาย Visa, Mastercard, PromptPay |

## ฝั่ง API (services/api/)

```text
services/api/
  pyproject.toml        แพ็กเกจและค่าตั้ง pytest
  app/
    main.py             สร้างแอป ตัวจัดการ error, CORS, รวม router, /healthz
    api/                router: public.py, booking.py, admin.py
    core/               clock.py, store.py, hotel.py, i18n.py, errors.py
    modules/
      pricing/          domain.py: ฟังก์ชันล้วนของราคา ภาษี ค่าปรับ เงื่อนไข LOS
      booking/          engine.py: BookingEngine
      rates/            service.py: ปฏิทินราคาและราคาเริ่มต้น
      backoffice/       reports, reservations, ari, tape_chart, channels
  seeds/
    demo.py             ข้อมูลโรงแรมตัวอย่าง คลังห้อง และราคา
    operations.py       การจองและงานซิงก์ของหลังบ้าน
  tests/
    unit/               เทสต์ของฟังก์ชันล้วน
    integration/        เทสต์ผ่าน HTTP ด้วย TestClient
```

| โฟลเดอร์ | หน้าที่ | กติกาที่เขียนไว้ในโค้ด |
|---|---|---|
| `app/api/` | รับคำขอ ตรวจรูปข้อมูลด้วย Pydantic เรียกโมดูล ส่งคำตอบ | คำขอส่งได้แค่ id และตัวเลือก ราคา สถานะ และยอดรวม API คิดเองเสมอ |
| `app/core/` | `Clock`, `Store`, `HOTEL`, การเลือกภาษา, `ApiProblem` | ทุกส่วนอ่านเวลาผ่าน `Clock` |
| `app/modules/pricing/` | คำนวณเงินและเวลา | ฟังก์ชันล้วน ไม่มี I/O |
| `app/modules/booking/` | สถานะของ quote hold การจอง และคลังห้อง | คิดราคาใหม่ทุกขั้น เปลี่ยนคลังห้องภายใต้ lock เดียว |
| `app/modules/backoffice/` | ตัวเลขและมุมมองของหลังบ้าน คำนวณจากการจองทั้งหมด | ไม่บันทึกอะไร (โหมดโชว์) การจำลองทำบนสำเนา |
| `seeds/` | สร้างข้อมูลตัวอย่างจาก D0 | ทุกวันที่เป็นระยะจาก D0 ไม่มีวันที่ตายตัว |

## กติกาการเขียนโค้ด

1. **spec ก่อนโค้ด** แก้ `api/openapi.yaml` ก่อนเสมอ แล้วรัน `npm run gen:api` ที่ `apps/web/` เพื่อสร้าง `packages/api-client/schema.d.ts` ใหม่ จากนั้นจึงเขียน route และเพิ่มกรณีใน `services/api/tests/integration/test_contract.py` ซึ่งตรวจคำตอบจริงกับ schema ใน spec และตรวจว่าเส้นทางใน spec กับใน API ตรงกันทุกตัว หน้าเว็บใช้ type จาก `components["schemas"]` ไม่เขียน type ของ API เอง
2. **ค่าของโรงแรมอยู่ใน `lib/hotel.ts` และ `app/core/hotel.py`** ถ้าแก้ค่าที่มีทั้งสองฝั่ง (ชื่อ คำนำหน้ารหัสจอง ภาษา) ต้องแก้ให้ตรงกัน
3. **สีมาจาก token** ค่าสีอยู่ในบล็อก `:root { --t-... }` ต้น `app/globals.css` และบล็อก `@theme inline` จับชื่อสีของ Tailwind เช่น `pine`, `gold`, `paper`, `ink`, `line` เข้ากับตัวแปรเหล่านั้น ในโค้ดใช้ class เช่น `bg-pine` หรือ `text-ink`
4. **คำบนหน้าจอทุกคำอยู่ใน dictionary** เพิ่ม key ทั้งใน `dictionaries/en.json` และ `th.json` ให้ตรงกัน อ่านด้วย `getI18n()` และเติมค่าด้วย `fill()` หรือ `plural()` TypeScript แจ้งเมื่อ `th.json` ขาด key ที่ `en.json` มี แต่ไม่แจ้งเมื่อ `th.json` มี key เกิน จึงต้องระวังเอง
5. **เงินเป็นจำนวนเต็มหน่วยย่อย** API ส่ง `{amount_minor, currency}` หรือฟิลด์ที่ลงท้าย `_minor` Python ใช้ `int` และ `Decimal` เฉพาะระหว่างคำนวณ ห้าม `float` หน้าเว็บไม่คำนวณเงิน จัดรูปแบบด้วยฟังก์ชันใน `lib/format.ts` เช่น `formatMoney()` เท่านั้น
6. **ปัดเศษที่ `round_minor` ที่เดียว** ราคาและภาษีทุกบรรทัดผ่าน `price_stay` หรือ `price_items` ใน `pricing/domain.py`
7. **เปลี่ยนสถานะหรือเงินต้องมี `Idempotency-Key`** ฝั่ง API ห่อการทำงานด้วย `engine.idempotent(key, scope, payload, run)` ฝั่งเว็บสร้าง key ด้วย `idempotencyKey(nonce, payload)` ใน `lib/booking.ts`
8. **ตัวเลขมาจาก API เสมอ** ราคา ห้องว่าง และตัวเลขหลังบ้านคำนวณที่ API จากข้อมูลตัวอย่าง ห้ามพิมพ์ตัวเลขลงในหน้าเว็บ
9. **ข้อความของแขกเป็นข้อมูล ไม่ใช่คำสั่ง** เช่น คำขอพิเศษ แสดงเป็นข้อความธรรมดาผ่าน React เสมอ `dangerouslySetInnerHTML` มีที่เดียวคือ `JsonLd` ใน `components/site/ui.tsx` ซึ่ง escape `<` แล้ว
10. **อ่านเวลาผ่าน `Clock`** โค้ด API ไม่เรียก `datetime.now()` ตรง ใช้ `store.clock` หรือ `now` ที่ inject เข้ามา วันเข้าพักเป็น `date` ตามเวลาโรงแรม เวลาเหตุการณ์เป็น UTC ฝั่งเว็บใช้ `parsePlainDate()` กับวันเข้าพัก
11. **เบราว์เซอร์ไม่เรียก API ตรง** ข้อมูลที่ client component ต้อง fetch เองให้ผ่าน Route Handler ที่ตรวจค่าก่อนส่งต่อ ฟอร์มที่เปลี่ยนสถานะใช้ Server Action

คอมเมนต์ในโค้ดมักอ้าง `plan x.y`, `rule N` หรือ `ADR-xxxx` ซึ่งเป็นเอกสารของโปรเจกต์ต้นฉบับที่ไม่ได้รวมไว้ในเดโมนี้ ให้เชื่อโค้ดและเอกสารชุดนี้

## เพิ่มหน้าใหม่

1. สร้าง `apps/web/app/[lang]/(site)/<ชื่อ>/page.tsx` สำหรับเว็บแขก หรือ `app/[lang]/admin/<ชื่อ>/page.tsx` สำหรับหลังบ้าน
2. เพิ่มคำบนหน้าจอใน `dictionaries/en.json` และ `th.json` ให้ key ตรงกัน แล้วอ่านด้วย `getI18n()`
3. ใส่ `generateMetadata()` ที่เรียก `pageMetadata(locale, "/<ชื่อ>", title, description)` จาก `lib/meta.ts` (ทุกหน้าได้ noindex จาก layout อยู่แล้ว)
4. อ่านข้อมูลผ่านฟังก์ชันใน `lib/api.ts` (เพิ่ม `"use cache"`, `cacheLife` และ `cacheTag` ให้ฟังก์ชันใหม่) หรือ `lib/booking.ts` และ `lib/admin-api.ts` สำหรับข้อมูลที่ไม่ cache
5. ส่วนที่อ่าน `searchParams` หรือข้อมูลที่ไม่ cache ให้แยกเป็น component async แล้วห่อด้วย `<Suspense>` พร้อมโครงหน้าระหว่างรอ
6. ลิงก์ภายในใช้ `href(locale, "/<ชื่อ>")` ถ้าเป็นเมนูหลักของเว็บแขก เพิ่มใน `mainNav` ของ `lib/i18n.ts` และ key ใน `nav` ถ้าเป็นเมนูหลังบ้าน เพิ่มใน `components/admin/AdminSidebar.tsx`
7. รัน `npm run typecheck` (สร้าง type ของ route ใหม่ด้วย) และ `npm run lint`

## เพิ่ม endpoint ใหม่

1. เพิ่ม path และ schema ใน `api/openapi.yaml` ตามแบบที่มี: ชื่อฟิลด์ snake_case เงินเป็น `Money` error เป็น `Problem` และประกาศ `Idempotency-Key` ถ้าเปลี่ยนสถานะหรือเงิน
2. รัน `npm run gen:api` ที่ `apps/web/`
3. เขียน logic ในโมดูลที่ตรงที่สุดใน `app/modules/` การคำนวณเงินใส่ใน `pricing/domain.py` เป็นฟังก์ชันล้วน
4. เพิ่ม route ในไฟล์ของ `app/api/` ที่ตรงกลุ่ม ใช้ dependency ที่มีอยู่ เช่น `Data`, `Lang`, `Engine` และโยน error ด้วย `ApiProblem(status, "CODE", "title")` ถ้าสร้าง router ใหม่ต้อง `include_router` ใน `app/main.py`
5. เขียนเทสต์: ฟังก์ชันล้วนใน `tests/unit/` พฤติกรรมผ่าน HTTP ใน `tests/integration/` และเพิ่มกรณีใน `test_contract.py` (`CASES` สำหรับ GET, `POSTS` สำหรับ POST ของหลังบ้าน หรือเพิ่มใน `test_booking_flow_matches_spec`)
6. ฝั่งเว็บเพิ่มฟังก์ชันเรียกใน `lib/api.ts`, `lib/booking.ts` หรือ `lib/admin-api.ts` โดยใช้ type จาก `@api-client/schema` ถ้าปุ่มในเบราว์เซอร์ของหลังบ้านต้องเรียก ให้เพิ่ม regex ใน `ALLOWED` ของ `app/api/admin/[...path]/route.ts`
7. รัน `pytest` และ `npm run typecheck`

## ชุดทดสอบ

| ไฟล์ | ตรวจอะไร |
|---|---|
| `tests/unit/test_pricing.py` | การปัดเศษ การแตกภาษี (฿20,700 เป็น 17,587 / 1,759 / 1,354) ยอดรวมเท่ากันทุกกรณี เรต Non-refundable `Money` ไม่รับ float ไทม์ไลน์ค่าปรับ และเงื่อนไข LOS |
| `tests/integration/test_public_api.py` | API สาธารณะกับข้อมูลตัวอย่าง: ราคาเริ่มต้น Pool Villa เต็ม D+14 ถึง D+16 ราคาวันเสาร์ ห้องปิดซ่อม การเลือกภาษา รูปแบบ error และทุก route ของ API อยู่ใน spec |
| `tests/integration/test_booking_api.py` | ลำดับการจองครบ ชำระไม่ผ่านแล้วลองใหม่ hold หมดอายุ ราคาเปลี่ยนระหว่าง quote กับ hold Idempotency-Key ห้องสุดท้ายถูกกันครั้งเดียว สิทธิ์เข้าดู กฎ Non-refundable และ OTA การจองตัวอย่างที่ยกเลิกไม่ได้ |
| `tests/integration/test_admin_api.py` | หลังบ้าน: การจองหลักตรงกับเรื่องในข้อมูลตัวอย่าง ไม่มีห้องซ้อนคืน ตัวเลข dashboard สอดคล้องกัน ตัวกรอง ARI ผังห้องพัก งานซิงก์ การจำลองที่ไม่บันทึกอะไร |
| `tests/integration/test_contract.py` | spec ถูกต้องตาม OpenAPI (`test_spec_is_valid_openapi`) เส้นทางใน spec กับใน API ตรงกัน (`test_spec_and_api_have_the_same_operations`) และคำตอบจริงทั้ง GET, POST และทุกขั้นของการจอง ตรงกับ schema ทั้งภาษาไทยและอังกฤษ |

รวม 205 เทสต์ ผ่านทั้งหมด เทสต์ใน `tests/integration/` ตรึง D0 เป็น 2027-03-18 ด้วย `set_store(Store(Clock(...)))` เทสต์การจองใช้นาฬิกาที่เลื่อนเวลาในวันได้ เพื่อทดสอบการหมดอายุ

หน้าเว็บยังไม่มีชุดทดสอบอัตโนมัติ ใช้ `npm run typecheck`, `npm run lint` และ `npm run build` แทน
