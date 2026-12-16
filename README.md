# Dasturxon — restoran boshqaruv tizimi

Restoran va kafelar uchun universal boshqaruv tizimi: buyurtmalar, oshxona, yetkazib berish, ombor, hisobotlar.

## Texnologiyalar

| Qism | Texnologiya |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, react-i18next (UZ / RU / EN) |
| Backend | Node.js, Express, TypeScript, JWT autentifikatsiya, bcrypt |
| Ma'lumotlar bazasi | SQLite (lokal sinov) yoki PostgreSQL, Knex orqali |

## Ishga tushirish

Talab: Node.js 22 yoki yangiroq.

```bash
npm install          # ildiz papkada (concurrently)
npm run install:all  # server va client paketlari
cp server/.env.example server/.env
npm run dev          # server: http://localhost:4000, sayt: http://localhost:5173
```

Birinchi ishga tushishda jadvallar va demo foydalanuvchilar avtomatik yaratiladi.

## Demo foydalanuvchilar

Hamma uchun parol: `demo123`. Kirish sahifasida rol kartochkasini bossangiz, login avtomatik to'ldiriladi.

| Rol | Login |
| --- | --- |
| Administrator | admin |
| Menejer | menejer |
| Kassir | kassir |
| Ofitsiant | ofitsiant |
| Oshxona | oshxona |
| Omborchi | omborchi |
| Kuryer | kuryer |
| Mijoz | mijoz |

## API

| Metod | Manzil | Vazifasi |
| --- | --- | --- |
| GET | /api/health | server holati |
| POST | /api/auth/login | `{ login, password, remember }` → `{ token, user }` |
| GET | /api/auth/me | joriy foydalanuvchi (Bearer token) |

## PostgreSQL bilan ishlash

`server/.env` faylida `DB_CLIENT=pg` va `DATABASE_URL` ni o'rnating.

## Tayyor ekranlar

- [x] Kirish sahifasi (til tanlash, login, parolni ko'rsatish/yashirish, "Meni eslab qolish", rollar)
