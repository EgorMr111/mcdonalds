# McDonald's Chernivtsi — фан-проект

Неофициальный шуточный сайт. Не связан с McDonald's Corporation и не представляет реальные рестораны или их цены.

## Запуск
1. Установите Node.js 20+.
2. Скопируйте `.env.example` в `.env` и заполните переменные.
3. `npm install`
4. `npm run dev` — frontend; `npm run server` — API.

## Render
Создайте Web Service из репозитория `EgorMr111/mcdonalds`.
Build: `npm install && npm run build`
Start: `npm start`
Добавьте переменные из `.env.example`. Для админки нужны DATABASE_URL, ADMIN_PASSWORD и SESSION_SECRET; для фотографий директора — CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET.
Постоянное хранение фотографий обеспечивается Cloudinary, а контента — PostgreSQL.

## Админка
Откройте `/admin`, войдите с паролем из ADMIN_PASSWORD. Не публикуйте .env и не используйте слабый пароль.
