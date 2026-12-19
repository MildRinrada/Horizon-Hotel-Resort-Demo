# ที่มาและ license ของรูป ฟอนต์ และไลบรารี

โค้ดและเนื้อหาของโปรเจกต์นี้สงวนสิทธิ์ ให้ดูเป็นผลงานเท่านั้น ดู [LICENSE](../LICENSE) ส่วนฟอนต์ ไลบรารี และภาพจากภายนอกในตารางด้านล่างใช้ license ของเจ้าของแต่ละราย

## รูปภาพ

| ไฟล์ที่ใช้บนเว็บ | ที่มา | License / สิทธิ์ |
|---|---|---|
| `apps/web/public/brand/logo-{green,gold,cream}-240.webp`, `icon-32.png`, `icon-180.png`, `favicon.ico` | โลโก้โรงแรมสมมุติ สร้างด้วย AI โดยเจ้าของโปรเจกต์ มีสามสี เขียว ทอง และครีม | ใช้เฉพาะในผลงานนี้ ตาม [LICENSE](../LICENSE) |
| `apps/web/public/media/hero-home-{768,1280,1916}.{avif,webp}` | ภาพหลักหน้าแรก สร้างด้วย AI โดยเจ้าของโปรเจกต์ | ใช้เฉพาะในผลงานนี้ ตาม [LICENSE](../LICENSE) |
| `apps/web/public/media/leaf-shadow.webp` | เงาใบปาล์มบนพื้นสีเขียวสน สร้างด้วย AI โดยเจ้าของโปรเจกต์ | ใช้เฉพาะในผลงานนี้ ตาม [LICENSE](../LICENSE) |
| `apps/web/public/media/**/*.webp` ที่อยู่ใน `manifest.json` (ภาพห้อง ห้องอาหาร ประสบการณ์ แกลเลอรี แผนที่ ภาพหน้าติดต่อเราและคำถาม) ยกเว้นสองไฟล์ด้านล่าง | สร้างด้วย AI โดยเจ้าของโปรเจกต์ | ใช้เฉพาะในผลงานนี้ ตาม [LICENSE](../LICENSE) |
| `apps/web/public/media/venue/saffron-house/2.webp` | Pexels "Prawns in a Bowl" (https://www.pexels.com/photo/prawns-in-a-bowl-16273763/) ช่างภาพ Nadin Sh ตัดเป็นสัดส่วน 3:2 | Pexels License: ใช้เชิงพาณิชย์บนเว็บได้ ไม่ต้องให้เครดิต แก้ไขได้ |
| `apps/web/public/media/venue/cliff-table/2.webp` | Pexels "Gourmet Grilled Octopus Dish in Fine Dining Setting" (https://www.pexels.com/photo/gourmet-grilled-octopus-dish-in-fine-dining-setting-39022474/) ช่างภาพ Deane Bayas ตัดเป็นสัดส่วน 3:2 | Pexels License เช่นเดียวกัน |
| `apps/web/public/payments/{promptpay,visa,mastercard}.webp` | โลโก้ทางการของเจ้าของแบรนด์ ย่อขนาด ไม่ได้แก้รูปทรงหรือสี | เครื่องหมายการค้าของ Visa, Mastercard และ PromptPay (สมาคมธนาคารไทย) ใช้เป็นเครื่องหมายรับชำระตามแนวทางเจ้าของแบรนด์ แสดงคู่กับคำว่า "โหมดทดสอบ" เสมอ |

ลายใบปาล์มบนพื้นกระดาษไม่ใช่ไฟล์ภาพ วาดด้วยโค้ดใน `apps/web/components/site/Botanical.tsx`

## ฟอนต์

โหลดผ่าน `next/font/google` ใน `apps/web/lib/fonts.ts` ไฟล์ฟอนต์ถูกดาวน์โหลดตอน build และส่งจากเว็บเอง

| ฟอนต์ | ที่มา | ผู้ออกแบบ | License |
|---|---|---|---|
| Cormorant Garamond | Google Fonts | Christian Thalmann | SIL OFL 1.1 |
| Noto Serif Thai | Google Fonts | Google | SIL OFL 1.1 |
| Inter | Google Fonts | Rasmus Andersson | SIL OFL 1.1 |
| IBM Plex Sans Thai | Google Fonts | IBM | SIL OFL 1.1 |

## ไลบรารี

| ไลบรารี | ใช้ที่ | License |
|---|---|---|
| Next.js | `apps/web` | MIT |
| React, React DOM | `apps/web` | MIT |
| Tailwind CSS | `apps/web` | MIT |
| ไอคอน `lucide-react` (Lucide Contributors) | `apps/web` | ISC |
| FastAPI | `services/api` | MIT |
| Uvicorn | `services/api` | BSD-3-Clause |
| PyYAML | `services/api` | MIT |
| tzdata | `services/api` | Apache-2.0 |

เวอร์ชันที่ใช้ดูได้ใน `apps/web/package.json` และ `services/api/pyproject.toml`
