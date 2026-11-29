-- Таблицы создаются автоматически при старте сервера.
-- Этот файл — для справки (можно выполнить в Supabase SQL Editor).
create table if not exists users (
  id serial primary key,
  name text not null,
  email text unique not null,
  password_hash text not null,
  created_at timestamptz default now()
);
create table if not exists notes (
  id serial primary key,
  user_id int not null references users(id) on delete cascade,
  title text not null default '',
  content text not null default '',
  color text not null default 'butter',
  pinned boolean not null default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists notes_user_idx on notes(user_id);
