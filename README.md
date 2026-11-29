# 📝 Листки — приложение для заметок

Fullstack-проект: регистрация, вход (JWT), цветные заметки с закреплением, поиском и фильтром по цвету.

## 🌐 Рабочий сайт

- **Фронтенд:** https://ВАШ-САЙТ.vercel.app   ← вставьте свою ссылку
- **Бэкенд (GET / → 200):** https://ВАШ-API.onrender.com   ← вставьте свою ссылку

> Бесплатный сервер на Render засыпает без активности — первый запрос может идти до минуты.

## Стек
- Frontend: Vite + vanilla JS, деплой на Vercel/Netlify
- Backend: Node.js + Express, деплой на Render
- База данных: PostgreSQL на Supabase
- Авторизация: bcrypt + JWT

## Запуск локально
```bash
# backend
cd backend && cp .env.example .env   # заполнить DATABASE_URL и JWT_SECRET
npm install && npm run dev

# frontend (в другом терминале)
cd frontend && cp .env.example .env
npm install && npm run dev
```

## API
| Метод | Путь | Описание |
|---|---|---|
| GET | `/` | проверка (200) |
| POST | `/api/auth/register` | регистрация |
| POST | `/api/auth/login` | вход |
| GET | `/api/auth/me` | текущий пользователь |
| GET/POST | `/api/notes` | список / создание |
| PUT/DELETE | `/api/notes/:id` | изменение / удаление |

## Переменные окружения
**Render (backend):** `DATABASE_URL`, `JWT_SECRET`, `CLIENT_URL` (адрес фронта без `/` в конце)
**Vercel/Netlify (frontend):** `VITE_API_URL` (адрес бэкенда на Render)
