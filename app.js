(() => {
  'use strict';

  const KEY = 'fullbody.v1';
  const EX = window.EXERCISES;
  const PROG = window.PROGRAM;
  const FALLBACK_IMG = 'img/icon.jpg';

  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const dstr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => dstr(new Date());
  const toDate = s => new Date(s + 'T12:00:00');
  const fmtW = w => (w === '' || w == null || isNaN(w)) ? '' : String(Math.round(w * 100) / 100).replace('.', ',');
  const parseNum = s => { const v = parseFloat(String(s).replace(',', '.')); return isNaN(v) ? '' : v; };
  const repRange = ex => { const m = String(ex.reps).match(/(\d+)\D+(\d+)/); return m ? [+m[1], +m[2]] : [8, 12]; };
  const e1rm = (w, r) => r > 0 ? w * (1 + r / 30) : w;
  const MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const fmtDate = s => { const d = toDate(s); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };

  const ICON = {
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    chev: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    minus: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    fire: '<svg viewBox="0 0 24 24"><path d="M12 22c4 0 7-2.7 7-7 0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-2 2-5 5-5 8 0 4.3 3 7 7 7z"/></svg>',
    list: '<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    warn: '<svg viewBox="0 0 24 24"><path d="M12 3l10 18H2L12 3zM12 10v4M12 17.5h.01"/></svg>',
    bolt: '<svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/></svg>',
    muscle: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M12 4v12M6 11l6 6 6-6M5 20h14"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path d="M12 20V8M6 13l6-6 6 6M5 4h14"/></svg>',
    reset: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/></svg>'
  };

  /* ================= Storage ================= */
  const defaults = () => ({ v: 1, logs: {}, drafts: {}, settings: { rest: 90, step: 2.5 }, lastDay: 0 });
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v) {
        const d = defaults();
        return { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) } };
      }
    } catch (e) { /* ignore */ }
    return defaults();
  }
  let S = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Не удалось сохранить данные'); } };

  // Попросить постоянное хранилище (меньше шансов, что iOS удалит данные)
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  /* ================= Log helpers ================= */
  const logsOf = id => (S.logs[id] || []);
  const todayLog = id => logsOf(id).find(l => l.date === today());
  const lastLog = id => { const a = logsOf(id).filter(l => l.date !== today()); return a[a.length - 1]; };
  const latestLog = id => { const a = logsOf(id); return a[a.length - 1]; };
  const maxW = l => l && l.sets.length ? Math.max(...l.sets.map(s => +s.w || 0)) : 0;
  const bestW = id => Math.max(0, ...logsOf(id).map(maxW));
  const bestE1 = id => Math.max(0, ...logsOf(id).flatMap(l => l.sets.map(s => e1rm(+s.w || 0, +s.r || 0))));
  const setsStr = l => l.sets.map(s => `${fmtW(s.w)}×${s.r}`).join(', ');

  function readyToProgress(id, n) {
    const last = lastLog(id); if (!last) return false;
    const [, hi] = repRange(EX[id]);
    return last.sets.length >= n && last.sets.every(s => +s.r >= hi);
  }

  function getDraft(id, n) {
    const t = today();
    const d = S.drafts[id];
    if (d && d.date === t) return d;
    const tl = todayLog(id), last = lastLog(id);
    let sets = [];
    if (tl) {
      sets = tl.sets.map(s => ({ w: s.w, r: s.r, done: true }));
      while (sets.length < n) sets.push({ w: sets[sets.length - 1].w, r: '', done: false });
    } else {
      for (let i = 0; i < n; i++) {
        const ls = last ? (last.sets[i] || last.sets[last.sets.length - 1]) : null;
        sets.push({ w: ls ? ls.w : '', r: '', done: false });
      }
    }
    S.drafts[id] = { date: t, sets };
    // чистим старые черновики
    for (const k in S.drafts) if (S.drafts[k].date !== t) delete S.drafts[k];
    save();
    return S.drafts[id];
  }

  function commit(id, day) {
    const d = S.drafts[id]; if (!d) return;
    const t = today();
    const done = d.sets.filter(s => s.done).map(s => ({ w: +s.w || 0, r: +s.r || 0 }));
    const arr = S.logs[id] = S.logs[id] || [];
    const i = arr.findIndex(l => l.date === t);
    if (done.length) {
      const entry = { date: t, day, sets: done };
      if (i >= 0) arr[i] = entry; else arr.push(entry);
      S.lastDay = day;
    } else if (i >= 0) arr.splice(i, 1);
    arr.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    if (!arr.length) delete S.logs[id];
    save();
  }

  function pickDay() {
    const t = today();
    for (const id in S.logs) { const l = S.logs[id].find(x => x.date === t); if (l && l.day) return l.day; }
    return S.lastDay ? (S.lastDay % 3) + 1 : 1;
  }

  function allDates() {
    const set = new Set();
    for (const id in S.logs) S.logs[id].forEach(l => set.add(l.date));
    return [...set].sort();
  }

  /* ================= UI helpers ================= */
  let toastT;
  function toast(msg) {
    const el = $('#toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200);
  }
  const img = (src, alt = '') => `<img src="${src}" alt="${esc(alt)}" loading="lazy" onerror="this.onerror=null;this.src='${FALLBACK_IMG}'">`;

  function chart(points, w = 340, h = 150) {
    if (points.length < 2) return '<div class="empty">График появится после 2-й тренировки</div>';
    const p = { l: 30, r: 14, t: 16, b: 22 };
    const vals = points.map(x => x.v);
    let mn = Math.min(...vals), mx = Math.max(...vals);
    if (mn === mx) { mn -= 5; mx += 5; }
    const pad = (mx - mn) * .15; mn = Math.max(0, mn - pad); mx += pad;
    const X = i => p.l + i * (w - p.l - p.r) / (points.length - 1);
    const Y = v => p.t + (1 - (v - mn) / (mx - mn)) * (h - p.t - p.b);
    const line = points.map((pt, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(pt.v).toFixed(1)}`).join('');
    const area = `${line}L${X(points.length - 1)},${h - p.b}L${X(0)},${h - p.b}Z`;
    const grid = [0, .5, 1].map(k => { const v = mn + (mx - mn) * k, y = Y(v); return `<line x1="${p.l}" x2="${w - p.r}" y1="${y}" y2="${y}" stroke="#1d1d20" stroke-width="1"/><text x="${p.l - 6}" y="${y + 3}" text-anchor="end">${Math.round(v)}</text>`; }).join('');
    const dots = points.map((pt, i) => `<circle cx="${X(i)}" cy="${Y(pt.v)}" r="${i === points.length - 1 ? 4.5 : 3}" fill="${i === points.length - 1 ? '#ff1e2d' : '#000'}" stroke="#ff1e2d" stroke-width="2"/>`).join('');
    const labels = [0, points.length - 1].map(i => `<text x="${X(i)}" y="${h - 5}" text-anchor="${i ? 'end' : 'start'}">${fmtDate(points[i].d)}</text>`).join('');
    return `<svg class="chart" viewBox="0 0 ${w} ${h}">
      <defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff1e2d" stop-opacity=".35"/><stop offset="1" stop-color="#ff1e2d" stop-opacity="0"/></linearGradient>
      <filter id="gl"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
      ${grid}<path d="${area}" fill="url(#ga)" stroke="none"/>
      <path d="${line}" stroke="#ff1e2d" stroke-width="2.5" fill="none" filter="url(#gl)"/>${dots}${labels}</svg>`;
  }

  function spark(vals) {
    if (vals.length < 2) return '<svg class="spark" viewBox="0 0 70 30"><line x1="2" x2="68" y1="15" y2="15" stroke="#2a2a2e" stroke-width="2" stroke-dasharray="3 4"/></svg>';
    let mn = Math.min(...vals), mx = Math.max(...vals); if (mn === mx) { mn -= 1; mx += 1; }
    const pts = vals.map((v, i) => `${(2 + i * 66 / (vals.length - 1)).toFixed(1)},${(26 - (v - mn) / (mx - mn) * 22).toFixed(1)}`).join(' ');
    return `<svg class="spark" viewBox="0 0 70 30"><polyline points="${pts}" fill="none" stroke="#ff1e2d" stroke-width="2" style="filter:drop-shadow(0 0 3px rgba(255,30,45,.8))"/></svg>`;
  }

  /* ================= Views ================= */
  let view = 'day';
  let curDay = pickDay();
  const nextDay = () => S.lastDay ? (S.lastDay % 3) + 1 : 1;

  function render() {
    const v = $('#view');
    if (view === 'day') v.innerHTML = renderDay();
    else if (view === 'progress') v.innerHTML = renderProgress();
    else v.innerHTML = renderSettings();
    v.classList.remove('fade'); void v.offsetWidth; v.classList.add('fade');
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === view));
    const d = new Date();
    $('#topDate').textContent = d.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' });
  }

  function renderDay() {
    const prog = PROG[curDay - 1];
    const nd = nextDay();
    let doneEx = 0, totalSets = 0;
    const cards = prog.items.map((it, idx) => {
      const ex = EX[it.ex];
      totalSets += it.sets;
      const tl = todayLog(it.ex);
      const shown = tl || lastLog(it.ex);
      const doneSets = tl ? tl.sets.length : 0;
      if (doneSets >= it.sets) doneEx++;
      const all = logsOf(it.ex);
      let trend = '';
      if (all.length >= 2) {
        const a = maxW(all[all.length - 1]), b = maxW(all[all.length - 2]);
        const diff = Math.round((a - b) * 100) / 100;
        if (diff > 0) trend = `<span class="trend up">▲ ${fmtW(diff)}</span>`;
        else if (diff < 0) trend = `<span class="trend down">▼ ${fmtW(-diff)}</span>`;
      }
      const last = shown
        ? `<b>${fmtW(maxW(shown))} кг</b><span>× ${shown.sets.map(s => s.r).join(' · ')}</span>${trend}`
        : `<span class="new">Ещё нет записей</span>`;
      let status = ICON.chev;
      if (doneSets >= it.sets) status = `<span class="chk">${ICON.check}</span>`;
      else if (doneSets > 0) status = `<span class="part">${doneSets}/${it.sets}</span>`;
      return `<li class="ex-card ${doneSets >= it.sets ? 'done' : ''}" data-open="${it.ex}" data-sets="${it.sets}">
        <span class="ex-num">${idx + 1}</span>
        <div class="thumb">${img(ex.img, ex.name)}</div>
        <div class="info">
          <div class="ex-name">${esc(ex.short)}</div>
          <div class="ex-sub">${it.sets} × ${ex.reps}${ex.variant ? ` · <span class="acc">${esc(ex.variant)}</span>` : ''}</div>
          <div class="ex-last">${last}</div>
        </div>
        <div class="status">${status}</div>
      </li>`;
    }).join('');
    const pct = doneEx / prog.items.length;
    const C = 2 * Math.PI * 22;
    return `
      <div class="seg">${[1, 2, 3].map(d => `<button data-day="${d}" class="${d === curDay ? 'on' : ''}">ДЕНЬ ${d}${d === nd && S.lastDay ? '<span class="next">СЛЕДУЮЩИЙ</span>' : ''}</button>`).join('')}</div>
      <div class="day-head">
        <div>
          <h1>День <em>${curDay}</em></h1>
          <p>${prog.items.length} упражнений · ${totalSets} рабочих подходов</p>
        </div>
        <div class="ring">
          <svg viewBox="0 0 54 54"><circle class="bg" cx="27" cy="27" r="22"/><circle class="fg" cx="27" cy="27" r="22" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}"/></svg>
          <b>${doneEx}/${prog.items.length}</b>
        </div>
      </div>
      <ul class="ex-list">${cards}</ul>
      <p class="note">Нажми на упражнение, чтобы записать веса и посмотреть технику. Отмеченные подходы сохраняются автоматически.</p>`;
  }

  function uniqueExercises() {
    const seen = new Set(), out = [];
    PROG.forEach(p => p.items.forEach(it => { if (!seen.has(it.ex)) { seen.add(it.ex); out.push({ ...it, day: p.day }); } }));
    return out;
  }

  function renderProgress() {
    const dates = allDates();
    const t = new Date();
    const weekAgo = dstr(new Date(t.getFullYear(), t.getMonth(), t.getDate() - 6));
    const week = dates.filter(d => d >= weekAgo).length;
    let ton = 0;
    for (const id in S.logs) S.logs[id].forEach(l => { if (l.date >= weekAgo) l.sets.forEach(s => ton += (+s.w || 0) * (+s.r || 0)); });

    // календарь последних 28 дней
    const dset = new Set(dates);
    let cal = '';
    for (let i = 27; i >= 0; i--) {
      const d = dstr(new Date(t.getFullYear(), t.getMonth(), t.getDate() - i));
      cal += `<i class="${dset.has(d) ? 'on' : ''} ${i === 0 ? 'today' : ''}"></i>`;
    }

    const items = uniqueExercises().map(it => {
      const ex = EX[it.ex], logs = logsOf(it.ex), last = latestLog(it.ex);
      return `<div class="p-item" data-open="${it.ex}" data-sets="${it.sets}" data-day="${it.day}">
        <div class="thumb">${img(ex.img, ex.name)}</div>
        <div class="info">
          <div class="ex-name">${esc(ex.short)}</div>
          <div class="ex-sub">${last ? `Рекорд <b>${fmtW(bestW(it.ex))} кг</b> · ${fmtDate(last.date)}` : 'Нет записей'}</div>
        </div>
        ${spark(logs.slice(-12).map(maxW))}
      </div>`;
    }).join('');

    return `
      <h1 class="page-title">Про<em>гресс</em></h1>
      <div class="strip">
        <div class="stat red"><small>Тренировок</small><b>${dates.length}</b></div>
        <div class="stat"><small>За 7 дней</small><b>${week}</b></div>
        <div class="stat"><small>Тоннаж 7д</small><b>${ton >= 1000 ? fmtW(Math.round(ton / 100) / 10) + '<i>т</i>' : Math.round(ton) + '<i>кг</i>'}</b></div>
      </div>
      <div class="section-label">Последние 4 недели</div>
      <div class="cal">${cal}</div>
      <div class="section-label">Упражнения</div>
      <div class="p-list">${items}</div>`;
  }

  function renderSettings() {
    const st = S.settings;
    const chips = (key, vals, fmt) => `<div class="chips">${vals.map(v => `<button data-set="${key}" data-val="${v}" class="${st[key] === v ? 'on' : ''}">${fmt(v)}</button>`).join('')}</div>`;
    const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    return `
      <h1 class="page-title">Наст<em>ройки</em></h1>
      <div class="set-group">
        <div class="set-line"><div>Таймер отдыха<small>Запускается после отметки подхода</small></div></div>
        <div class="set-line" style="justify-content:flex-end">${chips('rest', [0, 60, 90, 120, 180], v => v ? (v >= 60 ? (v / 60) + ' мин' : v + ' с').replace('1.5', '1,5') : 'Выкл')}</div>
        <div class="set-line"><div>Шаг веса<small>Кнопки − / + и рекомендация прогрессии</small></div>${chips('step', [1, 2.5, 5], v => fmtW(v) + ' кг')}</div>
      </div>
      <div class="set-group">
        <div class="set-line"><button class="set-btn" data-act="export">${ICON.down}<div>Экспорт данных<small>Сохранить резервную копию (JSON)</small></div></button></div>
        <div class="set-line"><button class="set-btn" data-act="import">${ICON.up}<div>Импорт данных<small>Восстановить из резервной копии</small></div></button></div>
        <div class="set-line"><button class="set-btn danger" data-act="reset">${ICON.reset}<div>Сбросить всё<small>Удалить всю историю тренировок</small></div></button></div>
      </div>
      ${standalone ? '' : `<div class="set-group"><div class="howto">${ICON.phone.replace('<svg', '<svg style="color:var(--red);vertical-align:-5px;margin-right:6px"')}<b>Установка на iPhone</b>
        <ol><li>Открой этот сайт в <b>Safari</b></li><li>Нажми кнопку <b>«Поделиться»</b> (квадрат со стрелкой)</li><li>Выбери <b>«На экран „Домой“»</b></li></ol>
        Приложение откроется на весь экран и будет работать без интернета.</div></div>`}
      <p class="note">Данные хранятся только на этом устройстве. Время от времени делай экспорт, чтобы не потерять историю.</p>
      <input type="file" id="importFile" accept="application/json,.json" hidden>`;
  }

  /* ================= Detail ================= */
  let D = null; // { id, day, n, tab }
  const detail = $('#detail');

  function openDetail(id, n, day) {
    D = { id, n: +n, day: +day, tab: 'log' };
    getDraft(id, D.n);
    renderDetail();
    detail.scrollTop = 0;
    detail.classList.add('open');
    detail.setAttribute('aria-hidden', 'false');
    document.body.classList.add('locked');
    history.pushState({ detail: true }, '');
  }
  function closeDetail(fromPop) {
    if (!D) return;
    if (document.activeElement) document.activeElement.blur();
    detail.classList.remove('open');
    detail.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('locked');
    D = null;
    render();
    if (!fromPop && history.state && history.state.detail) history.back();
  }
  window.addEventListener('popstate', () => { if (D) closeDetail(true); });

  function renderDetail() {
    const ex = EX[D.id];
    detail.innerHTML = `
      <div class="d-bar">
        <button class="d-back" data-act="back" aria-label="Назад">${ICON.back}</button>
        <div class="d-bar-title">${esc(ex.short)}</div>
        <span class="day-pill">ДЕНЬ ${D.day}</span>
      </div>
      <div class="hero">${img(ex.img, ex.name).replace(' loading="lazy"', '')}</div>
      <div class="d-head">
        ${ex.variant ? `<span class="variant">${esc(ex.variant)}</span>` : ''}
        <h2>${esc(ex.name)}</h2>
        <div class="tags">${ex.muscles.map((m, i) => `<span class="tag ${i === 0 ? 'main' : ''}">${esc(m)}</span>`).join('')}</div>
      </div>
      <div class="d-tabs">
        <button data-tab="log" class="${D.tab === 'log' ? 'on' : ''}">Запись</button>
        <button data-tab="tech" class="${D.tab === 'tech' ? 'on' : ''}">Техника</button>
        <button data-tab="hist" class="${D.tab === 'hist' ? 'on' : ''}">История</button>
      </div>
      <div class="d-body" id="dBody"></div>`;
    renderTab();
  }

  function renderTab() {
    const body = $('#dBody');
    if (!body) return;
    detail.querySelectorAll('.d-tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === D.tab));
    if (D.tab === 'log') body.innerHTML = tabLog();
    else if (D.tab === 'tech') body.innerHTML = tabTech();
    else body.innerHTML = tabHist();
  }

  function tabLog() {
    const id = D.id, ex = EX[id];
    const d = getDraft(id, D.n);
    const last = lastLog(id);
    const [lo, hi] = repRange(ex);
    const best = bestW(id);
    let banner = '';
    if (!d.bumped && readyToProgress(id, D.n) && !d.sets.some(s => s.done)) {
      const nw = maxW(last) + S.settings.step;
      banner = `<div class="banner">${ICON.fire}<div>В прошлый раз ты сделал <b>${hi}+</b> повторений во всех подходах. Пора добавить вес: <b>${fmtW(nw)} кг</b></div><button data-act="bump">+${fmtW(S.settings.step)}</button></div>`;
    }
    const rows = d.sets.map((s, i) => {
      const ls = last ? (last.sets[i] || null) : null;
      const ph = ls ? ls.r : lo;
      return `<div class="set-row ${s.done ? 'is-done' : ''}" data-i="${i}">
        <div class="set-n">${i + 1}</div>
        <div class="stepper">
          <button data-act="dec" aria-label="Меньше">−</button>
          <input class="w-in" inputmode="decimal" enterkeyhint="next" placeholder="0" value="${fmtW(s.w)}">
          <button data-act="inc" aria-label="Больше">+</button>
        </div>
        <input class="r-in" inputmode="numeric" pattern="[0-9]*" enterkeyhint="done" placeholder="${ph}" value="${s.r === '' ? '' : s.r}">
        <button class="done-btn" data-act="done" aria-label="Подход выполнен">${ICON.check}</button>
        ${ls ? `<div class="set-prev">Прошлый раз: ${fmtW(ls.w)} кг × ${ls.r}</div>` : ''}
      </div>`;
    }).join('');
    return `
      <div class="strip">
        <div class="stat red"><small>Рабочий</small><b>${last ? fmtW(maxW(last)) : '—'}<i>кг</i></b></div>
        <div class="stat"><small>Рекорд</small><b>${best ? fmtW(best) : '—'}<i>кг</i></b></div>
        <div class="stat"><small>Повторы</small><b>${ex.reps}</b></div>
      </div>
      ${banner}
      <div class="sets">
        <div class="set-row head"><span>#</span><span style="text-align:center">Вес, кг</span><span>Повт.</span><span></span></div>
        ${rows}
      </div>
      <div class="set-actions">
        <button class="btn" data-act="addset">${ICON.plus} Подход</button>
        <button class="btn" data-act="rmset" ${d.sets.length <= 1 ? 'disabled style="opacity:.4"' : ''}>${ICON.minus} Подход</button>
      </div>
      <div class="set-actions"><button class="btn red" data-act="back">${ICON.check} Готово</button></div>
      <p class="note">Отметь <b>✓</b> после каждого подхода — результат сохранится, и запустится таймер отдыха. Пустое поле повторений заполнится значением-подсказкой. Если во всех подходах сделал <b>${hi}</b> повторений — в следующий раз добавь вес.</p>`;
  }

  function tabTech() {
    const ex = EX[D.id];
    return `
      <div class="block"><h3>${ICON.list} Техника выполнения</h3>
        <ol class="steps">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      </div>
      <div class="block"><h3>${ICON.warn} Частые ошибки</h3>
        <ul class="mist">${ex.mistakes.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      </div>
      <div class="block tipbox"><h3>${ICON.bolt} Совет</h3><p>${esc(ex.tip)}</p></div>
      <div class="block"><h3>${ICON.muscle} Темп и дыхание</h3>
        <div class="breath">
          <div><b>Выдох</b>на усилии</div>
          <div><b>1 сек</b>пауза</div>
          <div><b>2–3 сек</b>негатив</div>
        </div>
      </div>`;
  }

  function tabHist() {
    const logs = logsOf(D.id);
    if (!logs.length) return '<div class="empty">Пока нет записей.<br>Сделай первый подход во вкладке «Запись».</div>';
    let runBest = 0;
    const prDates = new Set();
    logs.forEach(l => { const m = maxW(l); if (m > runBest) { runBest = m; prDates.add(l.date); } });
    const pts = logs.slice(-20).map(l => ({ d: l.date, v: maxW(l) }));
    const items = [...logs].reverse().map(l => {
      const d = toDate(l.date);
      const vol = l.sets.reduce((a, s) => a + s.w * s.r, 0);
      const e1 = Math.max(...l.sets.map(s => e1rm(s.w, s.r)));
      return `<div class="h-item">
        <div class="h-date"><b>${d.getDate()}</b><small>${MONTHS[d.getMonth()]}</small></div>
        <div class="h-main">
          <div class="h-sets">${l.sets.map(s => `<span>${fmtW(s.w)}<i>×</i>${s.r}</span>`).join('')}</div>
          <div class="h-meta">${prDates.has(l.date) ? '<span class="pr">РЕКОРД · </span>' : ''}День ${l.day || '—'} · объём ${Math.round(vol)} кг · 1ПМ≈${Math.round(e1)} кг</div>
        </div>
        <button class="h-del" data-act="del" data-date="${l.date}" aria-label="Удалить">${ICON.trash}</button>
      </div>`;
    }).join('');
    return `
      <div class="chart-wrap"><h3>Рабочий вес, кг <span>${fmtW(bestW(D.id))} макс</span></h3>${chart(pts)}</div>
      <div class="strip">
        <div class="stat"><small>Сессий</small><b>${logs.length}</b></div>
        <div class="stat red"><small>Рекорд</small><b>${fmtW(bestW(D.id))}<i>кг</i></b></div>
        <div class="stat"><small>1ПМ≈</small><b>${Math.round(bestE1(D.id))}<i>кг</i></b></div>
      </div>
      <div class="hist">${items}</div>`;
  }

  // ---- detail events ----
  detail.addEventListener('scroll', () => {
    const bar = $('.d-bar', detail); if (bar) bar.classList.toggle('scrolled', detail.scrollTop > 180);
  }, { passive: true });

  detail.addEventListener('input', e => {
    if (!D) return;
    const row = e.target.closest('.set-row'); if (!row) return;
    const d = S.drafts[D.id], s = d.sets[+row.dataset.i];
    if (e.target.classList.contains('w-in')) s.w = parseNum(e.target.value);
    else if (e.target.classList.contains('r-in')) s.r = e.target.value === '' ? '' : (parseInt(e.target.value, 10) || 0);
    save();
    if (s.done) commit(D.id, D.day);
  });

  detail.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
  });

  detail.addEventListener('click', e => {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn && D) { D.tab = tabBtn.dataset.tab; renderTab(); return; }
    const b = e.target.closest('[data-act]'); if (!b || !D) return;
    const act = b.dataset.act;
    const d = S.drafts[D.id];
    const row = b.closest('.set-row');
    const i = row ? +row.dataset.i : -1;
    const step = S.settings.step;

    if (act === 'back') return closeDetail();

    if (act === 'inc' || act === 'dec') {
      const inp = $('.w-in', row);
      let v = parseNum(inp.value) || 0;
      v = Math.max(0, Math.round((v + (act === 'inc' ? step : -step)) * 100) / 100);
      inp.value = fmtW(v); d.sets[i].w = v; save();
      if (d.sets[i].done) commit(D.id, D.day);
      if (navigator.vibrate) navigator.vibrate(8);
      return;
    }

    if (act === 'done') {
      if (document.activeElement) document.activeElement.blur();
      const s = d.sets[i];
      if (!s.done) {
        const rIn = $('.r-in', row), wIn = $('.w-in', row);
        if (s.r === '' || s.r === 0) s.r = parseInt(rIn.placeholder, 10) || 0;
        if (s.w === '') s.w = parseNum(wIn.value) || 0;
        const prevBest = bestW(D.id);
        s.done = true;
        // перенести вес на следующие пустые подходы
        for (let k = i + 1; k < d.sets.length; k++) if (!d.sets[k].done && (d.sets[k].w === '' || d.sets[k].w == null)) d.sets[k].w = s.w;
        save(); commit(D.id, D.day);
        const allDone = d.sets.every(x => x.done);
        const curMax = maxW(todayLog(D.id));
        if (allDone && prevBest > 0 && curMax > prevBest) toast(`Новый рекорд: ${fmtW(curMax)} кг 🔥`);
        else if (allDone) toast('Упражнение выполнено 🔥');
        if (S.settings.rest) startTimer(S.settings.rest);
        if (navigator.vibrate) navigator.vibrate(20);
      } else {
        s.done = false; save(); commit(D.id, D.day);
      }
      renderTab();
      const nb = detail.querySelector(`.set-row[data-i="${i}"] .done-btn`); if (nb) nb.classList.add('pop');
      return;
    }

    if (act === 'addset') {
      const lastS = d.sets[d.sets.length - 1];
      d.sets.push({ w: lastS ? lastS.w : '', r: '', done: false }); save(); renderTab(); return;
    }
    if (act === 'rmset') {
      if (d.sets.length > 1) { d.sets.pop(); save(); commit(D.id, D.day); renderTab(); }
      return;
    }
    if (act === 'bump') {
      d.sets.forEach(s => { if (!s.done) s.w = Math.round(((+s.w || 0) + step) * 100) / 100; });
      d.bumped = true;
      save(); renderTab(); toast(`Вес увеличен на ${fmtW(step)} кг`); return;
    }
    if (act === 'del') {
      const date = b.dataset.date;
      if (!confirm(`Удалить запись от ${fmtDate(date)}?`)) return;
      S.logs[D.id] = logsOf(D.id).filter(l => l.date !== date);
      if (!S.logs[D.id].length) delete S.logs[D.id];
      if (date === today()) delete S.drafts[D.id];
      save(); getDraft(D.id, D.n); renderTab(); return;
    }
  });

  /* ================= Main view events ================= */
  $('#view').addEventListener('click', e => {
    const dayBtn = e.target.closest('[data-day]:not([data-open])');
    if (dayBtn) { curDay = +dayBtn.dataset.day; render(); window.scrollTo(0, 0); return; }
    const card = e.target.closest('[data-open]');
    if (card) { openDetail(card.dataset.open, card.dataset.sets, card.dataset.day || curDay); return; }
    const setBtn = e.target.closest('[data-set]');
    if (setBtn) { S.settings[setBtn.dataset.set] = +setBtn.dataset.val; save(); render(); return; }
    const a = e.target.closest('[data-act]');
    if (!a) return;
    if (a.dataset.act === 'export') doExport();
    if (a.dataset.act === 'import') $('#importFile').click();
    if (a.dataset.act === 'reset') {
      if (confirm('Удалить ВСЮ историю тренировок? Это действие нельзя отменить.')) {
        S = defaults(); save(); curDay = 1; render(); toast('Данные удалены');
      }
    }
  });

  $('#view').addEventListener('change', e => {
    if (e.target.id !== 'importFile') return;
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        if (!data || !data.logs) throw new Error('bad');
        if (!confirm('Заменить текущие данные данными из файла?')) return;
        const d = defaults();
        S = { ...d, ...data, settings: { ...d.settings, ...(data.settings || {}) } };
        save(); curDay = pickDay(); render(); toast('Данные восстановлены');
      } catch (err) { toast('Неверный файл'); }
    };
    r.readAsText(f);
  });

  async function doExport() {
    const json = JSON.stringify(S, null, 1);
    const name = `fullbody-backup-${today()}.json`;
    try {
      const file = new File([json], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'FullBody — резервная копия' });
        return;
      }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  document.querySelector('.tabbar').addEventListener('click', e => {
    const t = e.target.closest('.tab'); if (!t) return;
    if (D) closeDetail();
    view = t.dataset.view; render(); window.scrollTo(0, 0);
  });

  /* ================= Rest timer ================= */
  const T = { end: 0, total: 0, int: null };
  const timerEl = $('#timer');
  let actx = null;
  function unlockAudio() {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
    } catch (e) { /* no audio */ }
  }
  document.addEventListener('touchend', unlockAudio, { passive: true });
  document.addEventListener('click', unlockAudio);

  function beep() {
    if (!actx) return;
    [0, .22, .44].forEach((t, k) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.value = k === 2 ? 1320 : 880;
      g.gain.setValueAtTime(.0001, actx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(.5, actx.currentTime + t + .02);
      g.gain.exponentialRampToValueAtTime(.0001, actx.currentTime + t + .18);
      o.connect(g).connect(actx.destination);
      o.start(actx.currentTime + t); o.stop(actx.currentTime + t + .2);
    });
  }
  function startTimer(sec) {
    T.total = sec; T.end = Date.now() + sec * 1000;
    timerEl.classList.add('show');
    clearInterval(T.int); T.int = setInterval(tick, 250); tick();
  }
  function tick() {
    const left = Math.max(0, Math.ceil((T.end - Date.now()) / 1000));
    $('#timerTime').textContent = `${Math.floor(left / 60)}:${pad(left % 60)}`;
    $('#timerFill').style.width = `${Math.min(100, left / T.total * 100)}%`;
    timerEl.classList.toggle('ending', left <= 10);
    if (left <= 0) stopTimer(true);
  }
  function stopTimer(finished) {
    clearInterval(T.int); T.int = null;
    timerEl.classList.remove('show', 'ending');
    if (finished) { beep(); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); toast('Отдых окончен — следующий подход!'); }
  }
  timerEl.addEventListener('click', e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    const v = b.dataset.t;
    if (v === 'x') return stopTimer(false);
    T.end += (+v) * 1000; T.total = Math.max(T.total, Math.ceil((T.end - Date.now()) / 1000));
    tick();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && T.int) tick(); });

  /* ================= Init ================= */
  render();
  // При смене дня (приложение открыто после полуночи) — обновить
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !D) { curDay = view === 'day' ? pickDay() : curDay; render(); } });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
