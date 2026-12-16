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

## Administrator paneli bo'limlari

| Bo'lim | Nima qiladi |
|---|---|
| Xavfsizlik | Parol siyosati, seanslar, bloklash, IP cheklash, avtomatik chiqish |
| Tizim sozlamalari | Umumiy, to'lov va kassa, chek va printer, bildirishnoma, texnik ma'lumot |
| Tizim jurnali | Barcha amallar, filtrlar, statistika, CSV eksport, tozalash |
| Zaxira nusxa | Haqiqiy zaxira (baza + fayllar), tiklash, avtomatik jadval (`server/backups/`) |
| Menyu va kataloglar | Taomlar, retsept bo'yicha tannarx va marja, kategoriya, set, aksiya, modifikator |
| Integratsiyalar | Click, Payme, Telegram va boshqalar. Kalitlar kodda emas, panelda kiritiladi |
| Litsenziya va tarif | Tariflar, filial/foydalanuvchi limitlari, kalit bilan faollashtirish |

Litsenziya kaliti yaratish (sotuvchi uchun): `cd server && npm run license:gen -- professional`.
Kalit imzosi `.env` dagi `LICENSE_SECRET` bilan tekshiriladi.

Tashqi tizimlar uchun API: `GET /api/public/menu`, sarlavhada `X-API-Key` (Integratsiyalar bo'limida yaratiladi).

## Onlayn demo (GitHub Pages)

https://nargizaxon2601.github.io/dasturxon/ — backendsiz demo: ma'lumotlar `client/public/demo-data.json` dan olinadi, o'zgarishlar saqlanmaydi.
Demo ma'lumotni yangilash: server ishlayotganda `node scripts/record-demo.mjs`. `main` ga push qilinganda `.github/workflows/pages.yml` avtomatik joylaydi.
