import './style.css';

const API = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');
const COLORS = [
  ['butter', 'Жёлтый'], ['rose', 'Розовый'], ['mint', 'Мятный'], ['sky', 'Голубой'], ['lilac', 'Сиреневый'],
];

const state = {
  token: localStorage.getItem('token'),
  user: null, notes: [], q: '', color: 'all', mode: 'login', loading: false,
};
const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.id);
  toast.id = setTimeout(() => t.classList.remove('show'), 2600);
}

async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(API + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Сервер недоступен. Бесплатный сервер просыпается до минуты — повторите попытку.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && state.token) logout(true);
  if (!res.ok) throw new Error(data.error || 'Что-то пошло не так');
  return data;
}

function logout(silent) {
  localStorage.removeItem('token');
  state.token = null; state.user = null; state.notes = [];
  render();
  if (!silent) toast('Вы вышли из аккаунта');
}

// ---------------- Экран входа ----------------
function renderAuth() {
  const reg = state.mode === 'register';
  app.innerHTML = `
  <main class="auth">
    <section class="auth-art" aria-hidden="true">
      <h1 class="brand">Листки</h1>
      <p class="tagline">Мысли, списки и идеи — на цветных листках, которые всегда под рукой.</p>
      <div class="stack">
        <div class="sheet c-butter s1"><b>Купить</b>молоко, кофе, лимоны</div>
        <div class="sheet c-sky s2"><b>Идея</b>Сделать приложение для заметок</div>
        <div class="sheet c-rose s3"><b>Пятница</b>Позвонить маме</div>
        <div class="sheet c-mint s4"><b>Читать</b>Две главы до выходных</div>
      </div>
    </section>
    <section class="auth-form">
      <form id="authForm" novalidate>
        <h2>${reg ? 'Создайте аккаунт' : 'С возвращением'}</h2>
        <p class="muted">${reg ? 'Это займёт полминуты.' : 'Войдите, чтобы увидеть свои заметки.'}</p>
        ${reg ? '<label>Имя<input name="name" autocomplete="name" placeholder="Как вас зовут" required /></label>' : ''}
        <label>Email<input name="email" type="email" autocomplete="email" placeholder="you@mail.com" required /></label>
        <label>Пароль<input name="password" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" placeholder="Минимум 6 символов" required /></label>
        <p class="error" id="authError" role="alert"></p>
        <button class="btn primary" id="authBtn">${reg ? 'Зарегистрироваться' : 'Войти'}</button>
        <p class="switch">${reg ? 'Уже есть аккаунт?' : 'Ещё нет аккаунта?'}
          <button type="button" class="link" id="switchMode">${reg ? 'Войти' : 'Создать'}</button></p>
      </form>
    </section>
  </main>`;

  $('#switchMode').onclick = () => { state.mode = reg ? 'login' : 'register'; renderAuth(); };
  $('#authForm').onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('#authBtn'), err = $('#authError');
    const body = Object.fromEntries(new FormData(e.target));
    err.textContent = '';
    btn.disabled = true; btn.textContent = 'Подождите…';
    try {
      const data = await api(`/api/auth/${reg ? 'register' : 'login'}`, { method: 'POST', body });
      state.token = data.token; state.user = data.user;
      localStorage.setItem('token', data.token);
      await loadNotes();
      toast(`Привет, ${data.user.name}!`);
    } catch (ex) {
      err.textContent = ex.message;
      btn.disabled = false; btn.textContent = reg ? 'Зарегистрироваться' : 'Войти';
    }
  };
}

// ---------------- Главный экран ----------------
async function loadNotes() {
  state.loading = true; render();
  try { state.notes = await api('/api/notes'); }
  catch (e) { toast(e.message); }
  state.loading = false; render();
}

function filtered() {
  const q = state.q.trim().toLowerCase();
  return state.notes.filter((n) =>
    (state.color === 'all' || n.color === state.color) &&
    (!q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)));
}

function noteCard(n) {
  const date = new Date(n.updated_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  return `
  <article class="note c-${n.color}" data-id="${n.id}" tabindex="0" aria-label="Открыть заметку">
    ${n.pinned ? '<span class="pin" title="Закреплена">📌</span>' : ''}
    ${n.title ? `<h3>${esc(n.title)}</h3>` : ''}
    <p>${esc(n.content)}</p>
    <footer><span>${date}</span>
      <button class="icon" data-del="${n.id}" aria-label="Удалить заметку" title="Удалить">🗑</button></footer>
  </article>`;
}

function renderApp() {
  const list = filtered();
  const first = esc(state.user?.name || '');
  app.innerHTML = `
  <header class="top">
    <span class="brand small">Листки</span>
    <div class="search"><input id="search" type="search" placeholder="Найти заметку" value="${esc(state.q)}" aria-label="Поиск" /></div>
    <button class="btn primary" id="newNote">+ Новая заметка</button>
    <button class="btn ghost" id="logout" title="${first}">Выйти</button>
  </header>
  <main class="wrap">
    <div class="hello"><h2>${first ? `Заметки, ${first}` : 'Заметки'}</h2>
      <span class="muted">${state.notes.length ? `Всего: ${state.notes.length}` : ''}</span></div>
    <div class="chips" role="group" aria-label="Фильтр по цвету">
      <button class="chip ${state.color === 'all' ? 'on' : ''}" data-color="all">Все</button>
      ${COLORS.map(([c, l]) => `<button class="chip ${state.color === c ? 'on' : ''}" data-color="${c}"><i class="dot c-${c}"></i>${l}</button>`).join('')}
    </div>
    ${state.loading ? '<p class="empty">Загружаем заметки…</p>'
      : list.length ? `<div class="grid">${list.map(noteCard).join('')}</div>`
      : `<div class="empty"><div class="empty-art">📝</div>
          <h3>${state.notes.length ? 'Ничего не найдено' : 'Пока нет заметок'}</h3>
          <p>${state.notes.length ? 'Измените запрос или сбросьте фильтр.' : 'Создайте первую — она появится здесь.'}</p></div>`}
  </main>`;

  const s = $('#search');
  s.oninput = () => { state.q = s.value; const pos = s.selectionStart; renderApp(); const n = $('#search'); n.focus(); n.setSelectionRange(pos, pos); };
  $('#newNote').onclick = () => openEditor();
  $('#logout').onclick = () => logout();
  app.querySelectorAll('.chip').forEach((b) => (b.onclick = () => { state.color = b.dataset.color; renderApp(); }));
  app.querySelectorAll('.note').forEach((el) => {
    const open = () => openEditor(state.notes.find((n) => n.id == el.dataset.id));
    el.onclick = open;
    el.onkeydown = (e) => { if (e.key === 'Enter' && e.target === el) open(); };
  });
  app.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async (e) => {
    e.stopPropagation();
    if (!confirm('Удалить заметку?')) return;
    try {
      await api(`/api/notes/${b.dataset.del}`, { method: 'DELETE' });
      state.notes = state.notes.filter((n) => n.id != b.dataset.del);
      renderApp(); toast('Заметка удалена');
    } catch (ex) { toast(ex.message); }
  }));
}

// ---------------- Редактор ----------------
function openEditor(note) {
  const n = note || { title: '', content: '', color: 'butter', pinned: false };
  const modal = document.createElement('div');
  modal.className = 'overlay';
  modal.innerHTML = `
  <form class="editor c-${n.color}" role="dialog" aria-modal="true" aria-label="Редактор заметки">
    <input name="title" class="e-title" placeholder="Заголовок" maxlength="120" value="${esc(n.title)}" />
    <textarea name="content" class="e-body" placeholder="Начните писать…" maxlength="5000">${esc(n.content)}</textarea>
    <div class="e-bar">
      <div class="swatches" role="radiogroup" aria-label="Цвет">
        ${COLORS.map(([c, l]) => `<button type="button" class="sw c-${c} ${n.color === c ? 'on' : ''}" data-c="${c}" aria-label="${l}"></button>`).join('')}
      </div>
      <label class="pinbox"><input type="checkbox" name="pinned" ${n.pinned ? 'checked' : ''} /> Закрепить</label>
      <span class="grow"></span>
      <button type="button" class="btn ghost" id="cancel">Отмена</button>
      <button class="btn primary">Сохранить</button>
    </div>
  </form>`;
  document.body.appendChild(modal);
  const form = $('form', modal);
  let color = n.color;
  const close = () => { modal.remove(); document.removeEventListener('keydown', esc_); };
  const esc_ = (e) => e.key === 'Escape' && close();
  document.addEventListener('keydown', esc_);
  modal.onclick = (e) => { if (e.target === modal) close(); };
  $('#cancel', modal).onclick = close;
  modal.querySelectorAll('.sw').forEach((b) => (b.onclick = () => {
    color = b.dataset.c;
    modal.querySelectorAll('.sw').forEach((x) => x.classList.toggle('on', x === b));
    form.className = `editor c-${color}`;
  }));
  (note ? $('.e-body', modal) : $('.e-title', modal)).focus();

  form.onsubmit = async (e) => {
    e.preventDefault();
    const body = { title: form.title.value, content: form.content.value, color, pinned: form.pinned.checked };
    if (!body.title.trim() && !body.content.trim()) return toast('Напишите что-нибудь в заметке');
    try {
      if (note) {
        const upd = await api(`/api/notes/${note.id}`, { method: 'PUT', body });
        state.notes = state.notes.map((x) => (x.id === upd.id ? upd : x));
      } else {
        state.notes.unshift(await api('/api/notes', { method: 'POST', body }));
      }
      state.notes.sort((a, b) => b.pinned - a.pinned || new Date(b.updated_at) - new Date(a.updated_at));
      close(); renderApp(); toast('Заметка сохранена');
    } catch (ex) { toast(ex.message); }
  };
}

function render() { state.token && state.user ? renderApp() : renderAuth(); }

// ---------------- Старт ----------------
(async function init() {
  if (!state.token) return renderAuth();
  app.innerHTML = '<p class="boot">Подключаемся к серверу…</p>';
  try {
    state.user = (await api('/api/auth/me')).user;
    await loadNotes();
  } catch (e) {
    if (state.token) { app.innerHTML = `<p class="boot">${esc(e.message)}</p>`; }
    else renderAuth();
  }
})();
