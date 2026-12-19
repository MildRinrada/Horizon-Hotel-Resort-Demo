# วิธีรันโค้ด

เอกสารนี้สำหรับคนที่จะเปิดเดโมบนเครื่องตัวเอง และรันการตรวจทุกตัว เดโมนี้รันบนเครื่องเดียวเท่านั้น ไม่มีวิธีนำขึ้นเซิร์ฟเวอร์ ถ้าอยากเข้าใจว่าระบบต่อกันอย่างไร อ่านต่อที่ [สถาปัตยกรรม](architecture.md) และ [โครงสร้างโค้ด](code-structure.md)

## สิ่งที่ต้องมี

| โปรแกรม | รุ่น | ใช้ทำอะไร | ที่มาของรุ่น |
|---|---|---|---|
| Python | 3.12 ขึ้นไป | API (FastAPI) | `requires-python` ใน `services/api/pyproject.toml` |
| Node.js | 20.9 ขึ้นไป | หน้าเว็บ Next.js 16 | `engines` ของแพ็กเกจ `next` |
| npm | มากับ Node.js | ติดตั้งแพ็กเกจของหน้าเว็บ | มี `apps/web/package-lock.json` |

ไม่มีฐานข้อมูล ไม่ต้องติดตั้ง PostgreSQL หรือ Redis ข้อมูลทั้งหมดสร้างในหน่วยความจำของ API

## ส่วนประกอบและพอร์ต

| ส่วน | โฟลเดอร์ | พอร์ตปกติ | เปิดที่ |
|---|---|---|---|
| หน้าเว็บ (เว็บแขกและหลังบ้าน) | `apps/web/` | 3200 | http://localhost:3200 |
| API | `services/api/` | 8100 | http://127.0.0.1:8100 |

เบราว์เซอร์คุยกับหน้าเว็บที่พอร์ต 3200 ที่เดียว หน้าเว็บฝั่งเซิร์ฟเวอร์เป็นผู้เรียก API เอง

## ติดตั้งครั้งแรก

### API

```sh
cd services/api
python -m venv .venv
.venv/Scripts/python -m pip install "fastapi>=0.115" "uvicorn[standard]>=0.30" tzdata pyyaml pytest httpx openapi-spec-validator
```

รายชื่อแพ็กเกจมาจาก `services/api/pyproject.toml`: 4 ตัวแรกคือ `dependencies` ส่วน `pytest`, `httpx` และ `openapi-spec-validator` คือกลุ่ม `dev` ที่ชุดทดสอบใช้ ไฟล์นี้กำหนดแค่รุ่นต่ำสุด ไม่ได้ตรึงรุ่น

บน macOS และ Linux ใช้ `python3 -m venv .venv` และเปลี่ยน `.venv/Scripts/python` เป็น `.venv/bin/python` ทุกคำสั่ง

### หน้าเว็บ

```sh
cd apps/web
npm install
```

## เปิดระบบแบบโหมดพัฒนา

เปิด Terminal 2 หน้าต่าง และเปิด API ก่อน เพราะทุกหน้าของเว็บอ่านข้อมูลจาก API

**หน้าต่างที่ 1: API**

```sh
cd services/api
.venv/Scripts/python -m uvicorn app.main:app --reload --port 8100
```

**หน้าต่างที่ 2: หน้าเว็บ**

```sh
cd apps/web
npm run dev
```

`npm run dev` เปิดที่พอร์ต 3200 เอง (`-p 3200` ใน `apps/web/package.json`)

| หน้า | ที่อยู่ |
|---|---|
| หน้าแรก | http://localhost:3200 (พาไป `/en` เพราะภาษาเริ่มต้นใน `apps/web/lib/hotel.ts` คือ `en`) |
| หน้าภาษาไทย | http://localhost:3200/th |
| คู่มือทดลองใช้ | http://localhost:3200/th/demo |
| หลังบ้าน | http://localhost:3200/th/admin |
| เอกสาร API ที่ FastAPI สร้าง | http://127.0.0.1:8100/docs |
| ตรวจว่า API ยังทำงาน | http://127.0.0.1:8100/healthz |

หลังบ้านไม่มีการเข้าสู่ระบบและอ่านได้อย่างเดียว เข้าได้จากลิงก์ ดูระบบหลังบ้าน ในแถบด้านบนของเว็บ (ซ่อนบนจอเล็ก) และจากหน้าคู่มือทดลองใช้

### ตัวช่วย `scripts/run-next.mjs`

คำสั่ง `npm run dev`, `npm run build`, `npm start` และ `npm run typecheck` เรียก Next.js ผ่าน `apps/web/scripts/run-next.mjs` ซึ่งทำ 2 อย่าง

1. ถ้าเครื่องโหลด SWC แบบ native ไม่ได้ (เช่น Windows ที่นโยบายควบคุมแอปบล็อกไฟล์ `.node`) จะสลับไปใช้ SWC แบบ WebAssembly กับ webpack เอง และพิมพ์ `[run-next] native SWC is blocked on this machine` ข้อความนี้ปกติ แค่ build ช้ากว่า Turbopack ถ้าโหลด native ได้ ใช้ Turbopack ตามปกติ
2. ก่อน `build` ทุกครั้ง ลบ `.next/cache/fetch-cache` เพื่อให้ build อ่านข้อมูลจาก API ตามที่เป็นอยู่ตอนนั้น

เรียกตรงพร้อมตัวเลือกของ Next.js ได้ เช่น `node scripts/run-next.mjs dev -p 3201`

## เปิดแบบ build แล้ว

```sh
cd services/api
.venv/Scripts/python -m uvicorn app.main:app --port 8100
```

```sh
cd apps/web
npm run build
npm start
```

- **เปิด API ก่อน `npm run build` เสมอ** build อ่าน API เพื่อสร้างหน้าล่วงหน้า เช่น หน้าห้องพักแต่ละห้อง ถ้า API ไม่ได้เปิด build จะไม่ผ่าน
- ตอน build ต้องต่ออินเทอร์เน็ตได้ เพราะ `next/font/google` ดาวน์โหลดไฟล์ฟอนต์ตอน build แล้วเสิร์ฟจากเว็บเอง (`apps/web/lib/fonts.ts`)
- รัน API แบบ worker เดียว ห้ามใส่ `--workers` มากกว่า 1 เพราะข้อมูลอยู่ในหน่วยความจำของแต่ละ process
- `npm start` เปิดที่พอร์ต 3200 เช่นกัน

## ตัวแปรแวดล้อม

ทุกตัวไม่บังคับ ค่าเริ่มต้นใช้ได้บนเครื่องเดียว ตารางนี้มีเฉพาะตัวที่โค้ดอ่านจริง และไม่มีตัวไหนเป็นความลับ

### ฝั่ง API

API ไม่อ่านไฟล์ `.env` ต้องตั้งเป็นตัวแปรแวดล้อมของ shell ก่อนเปิด uvicorn

| ตัวแปร | ค่าเริ่มต้น | ความหมาย | อ่านที่ |
|---|---|---|---|
| `DEMO_FIXED_D0` | ว่าง | ตรึงวันนี้ของเดโม รูปแบบ `YYYY-MM-DD` ดู [นาฬิกาเดโม](#นาฬิกาเดโมและการรีเซ็ตรายวัน) | `app/core/clock.py` |
| `CORS_ORIGINS` | `http://localhost:3200` | origin ที่อนุญาต คั่นด้วยจุลภาค อนุญาตเฉพาะ `GET` ปกติไม่ต้องตั้ง เพราะเบราว์เซอร์ไม่ได้เรียก API ตรง | `app/main.py` |

### ฝั่งหน้าเว็บ

ตั้งเป็นตัวแปรแวดล้อม หรือคัดลอก `apps/web/.env.example` เป็น `apps/web/.env.local` ซึ่ง Next.js อ่านให้เอง ไฟล์ `.env*` อื่นไม่อยู่ใน Git

| ตัวแปร | ค่าเริ่มต้น | ความหมาย | อ่านที่ |
|---|---|---|---|
| `API_URL` | `http://127.0.0.1:8100` | ที่อยู่ของ API ใช้ทั้งตอน dev, build และ start | `lib/api.ts`, `lib/booking.ts`, `lib/admin-api.ts` |
| `SITE_URL` | `http://localhost:3200` | origin ของลิงก์ canonical และ JSON-LD | `lib/site.ts` |

ไม่มีสวิตช์ปิดโหมดเดโม และไม่มีสวิตช์ให้เครื่องมือค้นหาเก็บเว็บ ทุกหน้าตั้ง `noindex` และ `robots.txt` ห้ามทุกหน้าเสมอ ดู [โหมดเดโม](features/demo-mode.md)

## นาฬิกาเดโมและการรีเซ็ตรายวัน

- **D0 คือวันนี้ตามเวลาโรงแรม** timezone คือ `Asia/Bangkok` จาก `services/api/app/core/hotel.py` โค้ดอ่านเวลาผ่าน `Clock` ใน `services/api/app/core/clock.py` ไม่เรียก `now()` ตรง
- **ทุกวันที่ในข้อมูลตัวอย่างเป็นระยะจาก D0** เช่น พูล วิลล่าเต็มคืน D+14 ถึง D+16 จึงเห็นฉากเดิมทุกวัน
- **รีเซ็ตเมื่อวันเปลี่ยน** `Store` ใน `services/api/app/core/store.py` ตรวจ D0 ทุกครั้งที่มีคำขอ ถ้าวันเปลี่ยนจะสร้างข้อมูลตัวอย่างและเครื่องจองชุดใหม่ทั้งหมด การจอง การกันห้อง และการยกเลิกที่ผู้ทดลองทำไว้หายทั้งหมด
- **เปิด API ใหม่ก็รีเซ็ต** เพราะข้อมูลอยู่ในหน่วยความจำ

ตรึงวันด้วย `DEMO_FIXED_D0` เมื่ออยากได้ข้อมูลชุดเดิมทุกครั้ง

```powershell
# Windows PowerShell
$env:DEMO_FIXED_D0 = "2027-03-18"
.venv/Scripts/python -m uvicorn app.main:app --reload --port 8100
```

```sh
# macOS / Linux
DEMO_FIXED_D0=2027-03-18 .venv/bin/python -m uvicorn app.main:app --reload --port 8100
```

เมื่อตรึงวัน เวลาของ API หยุดที่เที่ยงวันของวันนั้น การกันห้องจึงไม่หมดอายุเอง ชุดทดสอบไม่ใช้ตัวแปรนี้ แต่ตรึงวันเองผ่าน `Clock(..., fixed_d0=...)`

## การตรวจและการทดสอบ

### API

```sh
cd services/api
.venv/Scripts/python -m pytest -q tests
```

ไม่ต้องเปิด API ก่อน ชุดทดสอบเรียกแอปผ่าน `TestClient` และตรึง D0 เอง ใน `tests/integration/test_contract.py` มีการตรวจสัญญา API 3 แบบ

| การตรวจ | ตรวจอะไร |
|---|---|
| `test_spec_is_valid_openapi` | `api/openapi.yaml` ถูกต้องตาม OpenAPI 3.1 (`openapi-spec-validator`) |
| `test_spec_and_api_have_the_same_operations` | ทุก method และ path ในสัญญามีใน API และ API ไม่มีเส้นทางที่สัญญาไม่ได้เขียนไว้ |
| `test_response_matches_spec`, `test_post_matches_spec`, `test_booking_flow_matches_spec` | คำตอบจริงตรงกับ schema ในสัญญา ทั้งภาษาไทยและอังกฤษ |

รายละเอียดชุดทดสอบอื่นอยู่ใน [โครงสร้างโค้ด](code-structure.md)

### หน้าเว็บ

รันทุกคำสั่งที่ `apps/web/`

| คำสั่ง | ตรวจอะไร | หมายเหตุ |
|---|---|---|
| `npm run typecheck` | สร้าง type ของ route แล้วตรวจ TypeScript | เท่ากับ `node scripts/run-next.mjs typegen` ต่อด้วย `tsc --noEmit` |
| `npm run lint` | ESLint ตามชุด `eslint-config-next` | |
| `npm run build` | build สำหรับเปิดแบบ build แล้ว | ต้องเปิด API ก่อน |

### ไฟล์ที่สร้างจากต้นฉบับ

| ต้นฉบับ | คำสั่ง | ไฟล์ที่ได้ |
|---|---|---|
| `api/openapi.yaml` | `npm run gen:api` (ที่ `apps/web/`) | `packages/api-client/schema.d.ts` |

ห้ามแก้ `schema.d.ts` ด้วยมือ แก้ `api/openapi.yaml` แล้วรันคำสั่งใหม่

### ลำดับที่แนะนำหลังแก้โค้ด

1. ถ้าแก้ `api/openapi.yaml` ให้รัน `npm run gen:api`
2. `pytest` ของ API
3. `npm run typecheck`
4. `npm run lint`
5. `npm run build` (เปิด API ไว้)

## เมื่อพอร์ตถูกใช้อยู่

**พอร์ต 8100 ไม่ว่าง:** เปิด API ที่พอร์ตอื่น แล้วบอกหน้าเว็บให้ตามไป

```sh
.venv/Scripts/python -m uvicorn app.main:app --reload --port 8101
```

แล้วตั้ง `API_URL=http://127.0.0.1:8101` ให้หน้าเว็บ ทั้งตอน dev, build และ start

**พอร์ต 3200 ไม่ว่าง:** เรียกตัวช่วยตรงพร้อมพอร์ตใหม่

```sh
node scripts/run-next.mjs dev -p 3201
```

ถ้าเปลี่ยนพอร์ตหน้าเว็บ ให้ตั้ง `SITE_URL` ให้ตรงด้วย

**หาว่าโปรแกรมไหนใช้พอร์ตอยู่**

| ระบบ | คำสั่ง |
|---|---|
| Windows | `netstat -ano \| findstr :8100` แล้วดูเลข PID ท้ายบรรทัด |
| macOS / Linux | `lsof -i :8100` |

## ความต่างระหว่าง Windows กับ macOS / Linux

| เรื่อง | Windows (PowerShell) | macOS / Linux |
|---|---|---|
| สร้าง venv | `python -m venv .venv` | `python3 -m venv .venv` |
| Python ใน venv | `.venv/Scripts/python` | `.venv/bin/python` |
| ตั้งตัวแปรแวดล้อม | `$env:API_URL = "http://127.0.0.1:8101"` แล้วรันคำสั่งถัดไป | `API_URL=http://127.0.0.1:8101 npm run dev` |
| SWC แบบ native ถูกบล็อก | อาจเกิดเมื่อเปิดนโยบายควบคุมแอป ตัวช่วย `run-next.mjs` สลับให้เอง | ไม่พบ |
