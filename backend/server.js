import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pg from 'pg';

const { DATABASE_URL, JWT_SECRET = 'dev-secret-change-me', CLIENT_URL = '*', PORT = 3000 } = process.env;
if (!DATABASE_URL) {
  console.error('Не задана переменная DATABASE_URL');
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: DATABASE_URL,
  ssl: /localhost|127\.0\.0\.1/.test(DATABASE_URL) ? false : { rejectUnauthorized: false },
});

const COLORS = ['butter', 'rose', 'mint', 'sky', 'lilac'];
const origins = CLIENT_URL.split(',').map((s) => s.trim().replace(/\/$/, ''));

const app = express();
app.use(cors({ origin: origins.includes('*') ? true : origins }));
app.use(express.json({ limit: '100kb' }));

const wrap = (fn) => (req, res) => fn(req, res).catch((e) => {
  console.error(e);
  res.status(500).json({ error: 'Ошибка сервера' });
});

const sign = (u) => jwt.sign({ id: u.id }, JWT_SECRET, { expiresIn: '7d' });
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email });

function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  try {
    req.userId = jwt.verify(token, JWT_SECRET).id;
    next();
  } catch {
    res.status(401).json({ error: 'Нужно войти в аккаунт' });
  }
}

// ---------- Проверка работоспособности (сдаётся преподавателю) ----------
app.get('/', (req, res) => res.status(200).json({ status: 'ok', service: 'notes-api' }));

// ---------- Авторизация ----------
app.post('/api/auth/register', wrap(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (name.length < 2) return res.status(400).json({ error: 'Имя — минимум 2 символа' });
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Введите корректный email' });
  if (password.length < 6) return res.status(400).json({ error: 'Пароль — минимум 6 символов' });

  const hash = await bcrypt.hash(password, 10);
  try {
    const { rows } = await pool.query(
      'insert into users (name, email, password_hash) values ($1,$2,$3) returning *',
      [name, email, hash]
    );
    res.status(201).json({ token: sign(rows[0]), user: publicUser(rows[0]) });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Этот email уже зарегистрирован' });
    throw e;
  }
}));

app.post('/api/auth/login', wrap(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const { rows } = await pool.query('select * from users where email=$1', [email]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash)))
    return res.status(401).json({ error: 'Неверный email или пароль' });
  res.json({ token: sign(user), user: publicUser(user) });
}));

app.get('/api/auth/me', auth, wrap(async (req, res) => {
  const { rows } = await pool.query('select * from users where id=$1', [req.userId]);
  if (!rows[0]) return res.status(401).json({ error: 'Пользователь не найден' });
  res.json({ user: publicUser(rows[0]) });
}));

// ---------- Заметки ----------
const cleanNote = (b) => ({
  title: String(b.title || '').slice(0, 120),
  content: String(b.content || '').slice(0, 5000),
  color: COLORS.includes(b.color) ? b.color : 'butter',
  pinned: Boolean(b.pinned),
});

app.get('/api/notes', auth, wrap(async (req, res) => {
  const { rows } = await pool.query(
    'select * from notes where user_id=$1 order by pinned desc, updated_at desc', [req.userId]);
  res.json(rows);
}));

app.post('/api/notes', auth, wrap(async (req, res) => {
  const n = cleanNote(req.body);
  if (!n.title.trim() && !n.content.trim()) return res.status(400).json({ error: 'Заметка пустая' });
  const { rows } = await pool.query(
    'insert into notes (user_id,title,content,color,pinned) values ($1,$2,$3,$4,$5) returning *',
    [req.userId, n.title, n.content, n.color, n.pinned]);
  res.status(201).json(rows[0]);
}));

app.put('/api/notes/:id', auth, wrap(async (req, res) => {
  const n = cleanNote(req.body);
  const { rows } = await pool.query(
    `update notes set title=$1, content=$2, color=$3, pinned=$4, updated_at=now()
     where id=$5 and user_id=$6 returning *`,
    [n.title, n.content, n.color, n.pinned, req.params.id, req.userId]);
  if (!rows[0]) return res.status(404).json({ error: 'Заметка не найдена' });
  res.json(rows[0]);
}));

app.delete('/api/notes/:id', auth, wrap(async (req, res) => {
  const { rowCount } = await pool.query('delete from notes where id=$1 and user_id=$2', [req.params.id, req.userId]);
  if (!rowCount) return res.status(404).json({ error: 'Заметка не найдена' });
  res.status(204).end();
}));

// ---------- Запуск ----------
async function init() {
  await pool.query(`
    create table if not exists users (
      id serial primary key, name text not null, email text unique not null,
      password_hash text not null, created_at timestamptz default now());
    create table if not exists notes (
      id serial primary key, user_id int not null references users(id) on delete cascade,
      title text not null default '', content text not null default '',
      color text not null default 'butter', pinned boolean not null default false,
      created_at timestamptz default now(), updated_at timestamptz default now());
    create index if not exists notes_user_idx on notes(user_id);
  `);
}

init()
  .then(() => app.listen(PORT, () => console.log(`API запущен на порту ${PORT}`)))
  .catch((e) => { console.error('Не удалось подключиться к БД:', e.message); process.exit(1); });
