# TechStore

Учебный адаптивный интернет-магазин электроники на HTML, CSS, Vanilla JavaScript и Supabase.

## Запуск
1. Открой `js/supabase.js`.
2. Вставь Project URL и Publishable key из Supabase → Project Settings → API Keys.
3. Открой `index.html` через Live Server в VS Code либо опубликуй проект на GitHub Pages.

## Страницы
- `index.html` — каталог, поиск, фильтры, корзина.
- `cart.html` — корзина и оформление заказа.
- `account.html` — регистрация, вход, история заказов.
- `admin.html` — управление товарами и статусами заказов (только роль admin).

## Изображения
Изображения товаров загружаются из публичного Supabase Storage bucket `products`.

## Безопасность
В браузере используется только Publishable/anon key. Никогда не размещайте `service_role` или secret key в клиентском коде. Защита данных должна обеспечиваться RLS в Supabase.

## Важно
Для назначения администратора используй SQL Editor в Supabase после регистрации нужного аккаунта:
`UPDATE public.profiles SET role = 'admin' WHERE email = 'ТВОЙ_EMAIL';`
Не публикуй тестовые пароли в открытом репозитории.
