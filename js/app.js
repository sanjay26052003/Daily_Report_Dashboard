(() => {
  'use strict';

  /* ================= Config ================= */
  const LS_REPORTS = 'drd.reports.v1';
  const LS_SETTINGS = 'drd.settings.v2';

  // Status colours a status can use (see .tone-* in styles.css).
  const TONES = { ok: 'Green', info: 'Blue', warn: 'Amber', hold: 'Red', grey: 'Grey' };
  const DEFAULT_STATUSES = {
    completed: [
      { name: 'Completed', tone: 'ok' }, { name: 'In Progress', tone: 'info' },
      { name: 'Revision', tone: 'info' }, { name: 'On Hold', tone: 'hold' },
    ],
    pending: [
      { name: 'Pending', tone: 'warn' }, { name: 'Awaiting Input', tone: 'warn' },
      { name: 'In Progress', tone: 'info' }, { name: 'On Hold', tone: 'hold' },
    ],
  };

  // One column layout shared by both tables. Names and which table shows
  // each column are editable in Settings. `on` = default visibility.
  // `suggest` = offer values already used in earlier reports.
  const COLUMNS = [
    { key: 'task',     label: 'Project Name',      on: { completed: true,  pending: true },  cls: 'w-project', placeholder: 'Project / client name', locked: true },
    { key: 'work',     label: 'Task',              on: { completed: true,  pending: true },  placeholder: 'What was done / to do' },
    { key: 'isplar',   label: 'ISPLAR / DPR No.',  on: { completed: true,  pending: true },  cls: 'w-no2 center', placeholder: '—' },
    { key: 'assigned', label: 'Assigned Person',   on: { completed: true,  pending: true },  cls: 'w-person secondary', placeholder: 'Person', suggest: true },
    { key: 'team',     label: 'Department / Team', on: { completed: true,  pending: true },  cls: 'w-team secondary', placeholder: 'Design / Production', suggest: true },
    { key: 'shapes',   label: 'Shapes',            on: { completed: false, pending: false }, cls: 'w-shapes center', placeholder: '0' },
    { key: 'status',   label: 'Status',            on: { completed: true,  pending: true },  cls: 'w-status', type: 'select' },
    { key: 'remarks',  label: 'Remarks',           on: { completed: true,  pending: true },  cls: 'w-remarks secondary' },
  ];
  const SECTIONS = ['completed', 'pending'];

  const DEFAULT_SETTINGS = {
    company: 'ICEIL',
    subtitle: 'SYSTEMS PVT. LTD.',
    title: 'Daily Report',
    tagline: 'DESIGN • MANUFACTURE • DELIVER',
    footer: 'TOGETHER TOWARDS EXCELLENCE',
    preparedBy: '',
    designation: '',
    completedTitle: 'Completed Tasks',
    pendingTitle: 'Pending',
    remarksTitle: 'Remarks',
    logo: '',
    departments: ['Design', 'Production', 'R&D', 'Coordination'],
  };

  /* ================= Helpers ================= */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const slug = (s) => String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
  const pad = (n) => String(n).padStart(2, '0');
  const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const dotted = (s) => { const [y, m, d] = s.split('-'); return `${d}.${m}.${y}`; };
  const fmt = (s, o) => fromISO(s).toLocaleDateString('en-GB', o);
  const shiftDate = (s, days) => { const d = fromISO(s); d.setDate(d.getDate() + days); return isoOf(d); };
  const load = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };
  // "SYSTEMS PVT. LTD." -> "Systems Pvt. Ltd." (leaves mixed-case text alone)
  const niceCase = (t) => (t && t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s.•\-/(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : t || '');
  const icon = (id) => `<svg class="ic"><use href="#i-${id}"/></svg>`;

  function mergeSettings(saved = {}) {
    const out = { ...DEFAULT_SETTINGS, ...saved, cols: {}, labels: {}, statuses: {} };
    const fresh = !saved.labels; // settings from before columns were renamed
    out.departments = Array.isArray(saved.departments) ? [...saved.departments] : [...DEFAULT_SETTINGS.departments];
    for (const c of COLUMNS) out.labels[c.key] = (!fresh && saved.labels?.[c.key]) || c.label;
    for (const sec of SECTIONS) {
      out.cols[sec] = {};
      for (const c of COLUMNS) {
        const was = fresh ? undefined : saved.cols?.[sec]?.[c.key];
        out.cols[sec][c.key] = c.locked ? true : (was ?? c.on[sec]);
      }
      const st = saved.statuses?.[sec];
      out.statuses[sec] = Array.isArray(st) && st.length
        ? st.map((o) => ({ name: String(o.name || ''), tone: o.tone in TONES ? o.tone : 'grey' }))
        : DEFAULT_STATUSES[sec].map((o) => ({ ...o }));
    }
    return out;
  }

  const blankReport = () => ({ completed: [], pending: [], remarks: '' });
  const rowIsBlank = (row) => Object.entries(row).every(([k, v]) => k === 'status' || !String(v ?? '').trim());
  const filled = (rows) => rows.filter((x) => !rowIsBlank(x));
  const reportIsBlank = (r) => !r || (!filled(r.completed).length && !filled(r.pending).length && !String(r.remarks || '').trim());

  /* ================= State ================= */
  let reports = load(LS_REPORTS, {});
  // Carry over settings from the first version if present.
  let settings = mergeSettings(load(LS_SETTINGS, null) || { ...load('drd.settings.v1', {}), cols: undefined });
  let currentDate = isoOf(new Date());
  let calMonth = currentDate.slice(0, 7); // YYYY-MM shown in the sidebar calendar

  const report = () => (reports[currentDate] ||= blankReport());
  const visibleCols = (sec) => COLUMNS.filter((c) => settings.cols[sec][c.key]);
  const colLabel = (key) => settings.labels[key] || COLUMNS.find((c) => c.key === key)?.label || key;
  const statusNames = (sec) => settings.statuses[sec].map((o) => o.name).filter(Boolean);
  const toneOf = (sec, name) => settings.statuses[sec].find((o) => o.name === name)?.tone
    || Object.values(settings.statuses).flat().find((o) => o.name === name)?.tone || 'grey';

  /* ================= Persistence ================= */
  let saveTimer;
  let dirty = false; // only write when something actually changed
  function setSaveState(text, cls = '') {
    const el = $('#save-state');
    el.textContent = text;
    el.className = `save-state ${cls}`;
  }
  function persist(force = false) {
    clearTimeout(saveTimer);
    if (!dirty && !force) { renderStats(); renderSidebar(); return; }
    dirty = false;
    const stored = Object.fromEntries(Object.entries(reports).filter(([, r]) => !reportIsBlank(r)));
    try {
      localStorage.setItem(LS_REPORTS, JSON.stringify(stored));
      setSaveState('All changes saved');
    } catch {
      setSaveState('Not saved – storage full', 'error');
    }
    renderStats();
    renderSidebar();
  }
  function persistSoon() {
    dirty = true;
    setSaveState('Saving…', 'saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 350);
  }
  const persistSettings = () => localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));

  /* ================= Rendering ================= */
  function renderAll() {
    $('#report-date').value = currentDate;
    $('#report-date-display').textContent = dotted(currentDate);
    $('#date-big').textContent = fmt(currentDate, { day: 'numeric', month: 'long', year: 'numeric' });
    const today = isoOf(new Date());
    const rel = currentDate === today ? 'Today' : currentDate === shiftDate(today, -1) ? 'Yesterday' : fmt(currentDate, { weekday: 'long' });
    $('#date-weekday').textContent = `${rel}${rel === fmt(currentDate, { weekday: 'long' }) ? '' : ` · ${fmt(currentDate, { weekday: 'long' })}`}`;
    document.title = `${settings.title} ${dotted(currentDate)}`;
    renderBranding();
    renderTable('completed');
    renderTable('pending');
    $('#remarks').textContent = report().remarks || '';
    renderStats();
    renderSidebar();
    setSaveState('All changes saved');
  }

  function renderBranding() {
    $('#brand-name').textContent = settings.company;
    $('#brand-sub').textContent = settings.subtitle;
    $('#report-title').textContent = settings.title;
    $('#tagline').textContent = settings.tagline;
    $('#footer-motto').textContent = settings.footer;
    $('#title-completed').textContent = settings.completedTitle;
    $('#title-pending').textContent = settings.pendingTitle;
    $('#title-remarks').textContent = settings.remarksTitle;
    // Name + designation block, printed on the PDF / photo.
    const pb = $('#prepared-by');
    pb.hidden = !settings.preparedBy && !settings.designation;
    pb.innerHTML = `<span class="pb-label">Prepared by</span><b class="pb-name">${esc(settings.preparedBy)}</b>${settings.designation ? `<span class="pb-role">${esc(settings.designation)}</span>` : ''}`;
    $('#side-name').textContent = settings.company;
    $('#side-sub').textContent = niceCase(settings.subtitle);
    $('#side-tagline').textContent = niceCase(settings.tagline);
    $('#user-name').textContent = settings.preparedBy || 'Add your name';
    $('#user-role').textContent = settings.designation;
    $('#user-role').hidden = !settings.designation;
    // settings.logo: '' = built-in ICEIL logo, 'none' = text only, otherwise an uploaded image.
    const builtIn = window.ICEIL_LOGO || {};
    const custom = settings.logo && settings.logo !== 'none' ? settings.logo : '';
    const onWhite = settings.logo === 'none' ? '' : custom || builtIn.light || '';
    const onNavy = settings.logo === 'none' ? '' : custom || builtIn.dark || '';
    const img = $('#brand-logo');
    img.hidden = !onWhite;
    if (onWhite) img.src = onWhite; else img.removeAttribute('src');
    $('.brand-text').hidden = !!onWhite;
    // Logo replaces the arc + company name in the sidebar.
    $('#side-logo').innerHTML = onNavy
      ? `<img src="${onNavy}" alt="${esc(settings.company)}">`
      : '<svg viewBox="0 0 120 30" aria-hidden="true"><path d="M14 27C30 7 90 7 106 27" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/></svg>';
    $('#side-logo').classList.toggle('custom', !!custom);
    $('#side-name').hidden = !!onNavy;
    $('#side-sub').hidden = !!onNavy;
  }

  function cellHTML(col, row, sec) {
    const val = row[col.key] ?? '';
    const label = colLabel(col.key);
    if (col.type === 'select') {
      const names = statusNames(sec);
      const cur = val;
      const opts = names.includes(cur) || !cur ? names : [cur, ...names];
      // Empty status shows a "Select status" placeholder until one is picked.
      return `<td class="${col.cls || ''}"><select class="status ${cur ? `tone-${toneOf(sec, cur)}` : 'tone-none'}" data-field="${col.key}" aria-label="${esc(label)}"><option value=""${cur ? '' : ' selected'}>Select status</option>${
        opts.map((o) => `<option${o === cur ? ' selected' : ''}>${esc(o)}</option>`).join('')
      }</select></td>`;
    }
    return `<td class="${col.cls || ''}" contenteditable="true" data-field="${col.key}"${col.suggest ? ' data-suggest="1"' : ''} data-placeholder="${esc(col.placeholder || label)}">${esc(val)}</td>`;
  }

  function renderTable(sec) {
    const table = $(`#${sec}-table`);
    const cols = visibleCols(sec);
    const rows = report()[sec];
    const head = `<thead><tr><th class="col-no">No.</th>${cols.map((c) => `<th class="${c.cls || ''}">${esc(colLabel(c.key))}</th>`).join('')}<th class="col-actions no-print"></th></tr></thead>`;

    let body;
    if (!rows.length) {
      const msg = sec === 'pending' ? 'No pending items reported' : 'No tasks added yet';
      body = `<tr class="empty-row"><td class="col-no">—</td><td colspan="${cols.length}">${msg}</td><td class="col-actions no-print"></td></tr>`;
    } else {
      body = rows.map((row, i) => `<tr data-i="${i}">
        <td class="col-no">${i + 1}.</td>
        ${cols.map((c) => cellHTML(c, row, sec)).join('')}
        <td class="col-actions no-print"><div class="row-tools">
          <button class="row-act" data-act="up" title="Move up" aria-label="Move row ${i + 1} up">${icon('up')}</button>
          <button class="row-act" data-act="down" title="Move down" aria-label="Move row ${i + 1} down">${icon('down')}</button>
          <button class="row-act del" data-act="del" title="Delete row" aria-label="Delete row ${i + 1}">${icon('trash')}</button>
        </div></td></tr>`).join('');
    }
    table.innerHTML = head + `<tbody>${body}</tbody>`;
    updateCounts();
  }

  function updateCounts() {
    const r = report();
    const c = filled(r.completed).length, p = filled(r.pending).length;
    $('#count-completed').textContent = c ? `${c} task${c > 1 ? 's' : ''}` : '';
    $('#count-pending').textContent = p ? `${p} item${p > 1 ? 's' : ''}` : '';
  }

  function renderStats() {
    const r = reports[currentDate] || blankReport();
    const done = filled(r.completed);
    const pend = filled(r.pending);
    $('#stat-completed').textContent = done.length;
    $('#stat-pending').textContent = pend.length;
    $('#stat-shapes').textContent = done.reduce((s, x) => s + (parseFloat(x.shapes) || 0), 0);

    // Projects: distinct project names across both tables.
    const keys = done.concat(pend).map((x) => String(x.task || '').trim().toLowerCase()).filter(Boolean);
    $('#stat-clients').textContent = new Set(keys).size;

    updateCounts();
  }

  const savedDates = () => Object.keys(reports).filter((d) => !reportIsBlank(reports[d])).sort().reverse();

  function renderSidebar() {
    const saved = new Set(savedDates());
    // Calendar
    const [y, m] = calMonth.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    $('#cal-title').textContent = first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    const startOffset = (first.getDay() + 6) % 7; // Monday first
    const start = new Date(y, m - 1, 1 - startOffset);
    const today = isoOf(new Date());
    let html = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => `<div class="cal-dow">${d}</div>`).join('');
    for (let i = 0; i < 42; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const iso = isoOf(d);
      const cls = ['cal-day', d.getMonth() !== m - 1 && 'out', iso === today && 'today', iso === currentDate && 'sel', saved.has(iso) && 'has'].filter(Boolean).join(' ');
      html += `<button class="${cls}" data-date="${iso}" aria-label="${fmt(iso, { day: 'numeric', month: 'long', year: 'numeric' })}${saved.has(iso) ? ', report saved' : ''}">${d.getDate()}</button>`;
    }
    $('#cal-grid').innerHTML = html;

    if (currentView === 'reports') renderReportsView();
  }

  /* ================= Views (Dashboard / Reports) ================= */
  let currentView = 'dashboard';

  function showView(view) {
    currentView = view;
    $('#view-dashboard').hidden = view !== 'dashboard';
    $('#view-reports').hidden = view !== 'reports';
    $$('.nav-item[data-view]').forEach((b) => {
      const on = b.dataset.view === view;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    hideSuggest();
    if (view === 'reports') { renderReportsView(); $('#reports-search').focus(); }
    scrollTo(0, 0);
  }

  function renderReportsView() {
    const q = $('#reports-search').value.trim().toLowerCase();
    const all = savedDates();
    const rows = all.filter((d) => !q || JSON.stringify(reports[d]).toLowerCase().includes(q));
    const totDone = all.reduce((s, d) => s + filled(reports[d].completed).length, 0);
    $('#reports-summary').textContent = `${all.length} report${all.length === 1 ? '' : 's'} · ${totDone} tasks completed in total`;

    const head = `<thead><tr><th>Date</th><th class="num">Completed</th><th class="num">Pending</th><th>${esc(colLabel('assigned'))}</th><th>${esc(colLabel('task'))}</th><th>${esc(colLabel('work'))}</th><th></th></tr></thead>`;
    if (!rows.length) {
      $('#reports-table').innerHTML = head + `<tbody><tr><td colspan="7" class="list-empty">${all.length ? 'No reports match your search.' : 'No saved reports yet. Fill in today\'s report on the Dashboard.'}</td></tr></tbody>`;
      return;
    }
    const uniq = (arr) => [...new Set(arr.map((v) => String(v || '').trim()).filter(Boolean))];
    $('#reports-table').innerHTML = head + '<tbody>' + rows.map((d) => {
      const r = reports[d];
      const done = filled(r.completed), pend = filled(r.pending);
      const items = done.concat(pend);
      const tasks = items.map((x) => x.work).filter(Boolean);
      return `<tr data-date="${d}" tabindex="0">
        <td><div class="l-date">${fmt(d, { day: 'numeric', month: 'short', year: 'numeric' })}</div><div class="l-sub">${fmt(d, { weekday: 'long' })}</div></td>
        <td class="num"><span class="pill ok">${done.length}</span></td>
        <td class="num"><span class="pill ${pend.length ? 'warn' : 'muted'}">${pend.length}</span></td>
        <td>${esc(uniq(items.map((x) => x.assigned)).join(', ')) || '<span class="l-sub">—</span>'}</td>
        <td>${esc(uniq(items.map((x) => x.task)).join(', ')) || '<span class="l-sub">—</span>'}</td>
        <td class="l-tasks">${esc(tasks.slice(0, 2).join(' · '))}${tasks.length > 2 ? ` <span class="l-sub">+${tasks.length - 2} more</span>` : ''}</td>
        <td class="num"><button class="btn small-btn" data-open="${d}">${icon('open')} Open</button></td>
      </tr>`;
    }).join('') + '</tbody>';
  }

  /* ================= Name suggestions ================= */
  const suggestBox = $('#suggest');
  let suggestFor = null, suggestIdx = -1;

  const splitTeam = (v) => String(v || '').split('/').map((t) => t.trim()).filter(Boolean);

  function knownValues(field) {
    if (field === 'team') {
      // Departments from Settings first (in your order), then any others used before.
      const list = [...settings.departments];
      const have = new Set(list.map((d) => d.toLowerCase()));
      for (const r of Object.values(reports)) {
        for (const row of [...r.completed, ...r.pending]) {
          for (const t of splitTeam(row.team)) if (!have.has(t.toLowerCase())) { have.add(t.toLowerCase()); list.push(t); }
        }
      }
      return list;
    }
    const counts = {};
    for (const r of Object.values(reports)) {
      for (const row of [...r.completed, ...r.pending]) {
        const v = String(row[field] || '').trim();
        if (v) counts[v] = (counts[v] || 0) + 1;
      }
    }
    if (field === 'assigned' && settings.preparedBy) counts[settings.preparedBy] = (counts[settings.preparedBy] || 0) + 1;
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([v]) => v);
  }

  // For Department / Team, suggestions apply to the part after the last "/",
  // so "Design / Prod" offers "Production" and keeps "Design / ".
  function suggestQuery(el) {
    const text = el.innerText;
    if (el.dataset.field !== 'team') return { prefix: '', q: text.trim().toLowerCase() };
    const cut = text.lastIndexOf('/');
    return cut < 0
      ? { prefix: '', q: text.trim().toLowerCase() }
      : { prefix: `${text.slice(0, cut).trim()} / `, q: text.slice(cut + 1).trim().toLowerCase() };
  }

  function showSuggest(el) {
    const { q } = suggestQuery(el);
    const used = el.dataset.field === 'team' ? new Set(splitTeam(el.innerText).map((t) => t.toLowerCase())) : new Set();
    const items = knownValues(el.dataset.field)
      .filter((v) => v.toLowerCase().includes(q) && v.toLowerCase() !== q && !used.has(v.toLowerCase()))
      .slice(0, el.dataset.field === 'team' ? 20 : 8);
    if (!items.length) return hideSuggest();
    suggestFor = el; suggestIdx = -1;
    suggestBox.innerHTML = items.map((v) => `<li role="option">${esc(v)}</li>`).join('');
    const rc = el.getBoundingClientRect();
    suggestBox.style.left = `${rc.left + scrollX}px`;
    suggestBox.style.top = `${rc.bottom + scrollY + 2}px`;
    suggestBox.style.minWidth = `${Math.max(rc.width, 160)}px`;
    suggestBox.hidden = false;
  }
  function hideSuggest() { suggestBox.hidden = true; suggestFor = null; suggestIdx = -1; }
  function pickSuggest(value) {
    const el = suggestFor;
    if (!el) return;
    el.textContent = suggestQuery(el).prefix + value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    hideSuggest();
    placeCaretEnd(el);
  }
  suggestBox.addEventListener('mousedown', (e) => {
    const li = e.target.closest('li');
    if (!li) return;
    e.preventDefault();
    pickSuggest(li.textContent);
  });

  /* ================= Table editing ================= */
  function placeCaretEnd(el) {
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const s = getSelection(); s.removeAllRanges(); s.addRange(range);
  }

  function addRow(sec, focus = true) {
    const rows = report()[sec];
    // New rows start completely empty, status included.
    rows.push({ task: '', work: '', isplar: '', assigned: '', team: '', shapes: '', remarks: '', status: '' });
    renderTable(sec);
    persistSoon();
    if (focus) focusCell(sec, rows.length - 1, 'task');
  }

  function focusCell(sec, i, field) {
    const el = $(`#${sec}-table tr[data-i="${i}"] [data-field="${field}"]`);
    if (!el) return;
    if (el.isContentEditable) placeCaretEnd(el); else el.focus();
  }

  function wireTable(sec) {
    const table = $(`#${sec}-table`);
    const rowOf = (el) => Number(el.closest('tr')?.dataset.i);

    table.addEventListener('input', (e) => {
      const el = e.target.closest('[contenteditable][data-field]');
      if (!el) return;
      report()[sec][rowOf(el)][el.dataset.field] = el.innerText.replace(/\n+$/, '');
      persistSoon();
      if (el.dataset.suggest) showSuggest(el);
    });

    table.addEventListener('focusin', (e) => {
      const el = e.target.closest('[data-suggest]');
      if (el) showSuggest(el); else hideSuggest();
    });
    table.addEventListener('focusout', () => setTimeout(() => {
      if (!document.activeElement?.closest?.('[data-suggest]')) hideSuggest();
    }, 0));

    table.addEventListener('change', (e) => {
      const el = e.target.closest('select[data-field]');
      if (!el) return;
      report()[sec][rowOf(el)][el.dataset.field] = el.value;
      el.className = `status ${el.value ? `tone-${toneOf(sec, el.value)}` : 'tone-none'}`;
      persistSoon();
    });

    table.addEventListener('keydown', (e) => {
      const el = e.target.closest('[contenteditable][data-field]');
      if (!el) return;

      // Suggestion navigation
      if (!suggestBox.hidden && suggestFor === el) {
        const lis = $$('li', suggestBox);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          suggestIdx = (suggestIdx + (e.key === 'ArrowDown' ? 1 : -1) + lis.length) % lis.length;
          lis.forEach((li, k) => li.classList.toggle('active', k === suggestIdx));
          return;
        }
        if (e.key === 'Enter' && suggestIdx >= 0) { e.preventDefault(); pickSuggest(lis[suggestIdx].textContent); return; }
        if (e.key === 'Escape') { hideSuggest(); return; }
      }

      if (e.key !== 'Enter' || e.shiftKey) return;
      e.preventDefault();
      hideSuggest();
      const i = rowOf(el);
      const rows = report()[sec];
      if (i === rows.length - 1) {
        if (rowIsBlank(rows[i])) return;
        addRow(sec, false);
      }
      focusCell(sec, i + 1, el.dataset.field);
    });

    table.addEventListener('paste', (e) => {
      if (!e.target.closest('[contenteditable]')) return;
      e.preventDefault();
      document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
    });

    table.addEventListener('click', (e) => {
      const btn = e.target.closest('.row-act');
      if (!btn) return;
      const i = rowOf(btn);
      const rows = report()[sec];
      const act = btn.dataset.act;
      if (act === 'del') {
        if (!rowIsBlank(rows[i]) && !confirm('Delete this row?')) return;
        rows.splice(i, 1);
      } else {
        const j = act === 'up' ? i - 1 : i + 1;
        if (j < 0 || j >= rows.length) return;
        [rows[i], rows[j]] = [rows[j], rows[i]];
      }
      renderTable(sec);
      persistSoon();
    });
  }

  /* ================= Actions ================= */
  function goTo(date) {
    if (!date) return;
    persist();
    currentDate = date;
    calMonth = date.slice(0, 7);
    renderAll();
  }

  function carryForward() {
    const src = savedDates().filter((d) => d < currentDate).find((d) => filled(reports[d].pending).length);
    if (!src) { toast('No earlier report has pending items.'); return; }
    const dest = report().pending;
    const keyOf = (x) => `${String(x.task || '').trim()}|${String(x.work || '').trim()}`.toLowerCase();
    const existing = new Set(dest.map(keyOf));
    const fresh = filled(reports[src].pending).filter((x) => !existing.has(keyOf(x)));
    dest.push(...fresh.map((x) => ({ ...x })));
    renderTable('pending');
    persist(true);
    toast(fresh.length ? `Added ${fresh.length} pending item(s) from ${dotted(src)}.` : 'Those pending items are already here.');
  }

  function asText() {
    const r = report();
    const done = filled(r.completed), pend = filled(r.pending);
    const line = (x, i, sec) => {
      const bits = visibleCols(sec).filter((c) => x[c.key] && String(x[c.key]).trim()).map((c) => {
        const v = String(x[c.key]).trim();
        if (c.key === 'task' || c.key === 'work' || c.key === 'status' || c.key === 'remarks' || c.key === 'team') return v;
        return `${colLabel(c.key)}: ${v}`;
      });
      return `${i + 1}. ${bits.join(' – ')}`;
    };
    const out = [
      `*${settings.company} – ${settings.title} – ${dotted(currentDate)}*`, '',
      `*${settings.completedTitle}*`, ...(done.length ? done.map((x, i) => line(x, i, 'completed')) : ['—']), '',
      `*${settings.pendingTitle}*`, ...(pend.length ? pend.map((x, i) => line(x, i, 'pending')) : ['No pending items reported']),
    ];
    if (r.remarks.trim()) out.push('', `*${settings.remarksTitle}:* ${r.remarks.trim()}`);
    if (settings.preparedBy) out.push('', `– ${[settings.preparedBy, settings.designation].filter(Boolean).join(', ')}`);
    return out.join('\n');
  }

  async function copyText() {
    const text = asText();
    try { await navigator.clipboard.writeText(text); toast('Report copied as text.'); }
    catch { prompt('Copy the report text:', text); }
  }

  /* ---------- Downloads: PDF / JPG / PNG ---------- */
  async function renderCanvas() {
    if (typeof html2canvas !== 'function') throw new Error('offline');
    document.activeElement?.blur();
    hideSuggest();
    await document.fonts?.ready;
    return html2canvas($('#report'), {
      scale: 2,
      backgroundColor: '#ffffff',
      windowWidth: 1400,
      logging: false,
      onclone: (doc) => {
        doc.body.classList.add('capture');
        doc.querySelectorAll('[data-placeholder]').forEach((el) => el.removeAttribute('data-placeholder'));
        // html2canvas copies ::before text before this hook runs; drop the placeholder copies.
        doc.querySelectorAll('html2canvaspseudoelement').forEach((el) => { if (!el.closest('td, .remarks-text')?.textContent.replace(el.textContent, '').trim()) el.remove(); });
        const rep = doc.getElementById('report');
        rep.style.width = '1120px';
        // Swap each status drop-down for a static badge. html2canvas can't draw the SVG
        // background icon, so the icon is rebuilt from plain boxes (.si in styles.css).
        doc.querySelectorAll('select.status').forEach((sel) => {
          if (!sel.value) { sel.replaceWith(''); return; } // no status chosen: leave the cell blank
          const tone = [...sel.classList].find((k) => k.startsWith('tone-')) || 'tone-grey';
          const span = doc.createElement('span');
          span.className = `status-badge ${tone} with-img`;
          const ico = doc.createElement('i');
          ico.className = `si si-${tone.slice(5)}`;
          ico.innerHTML = tone === 'tone-hold' ? '<b></b><b></b>' : '<b></b>';
          span.append(ico);
          span.append(sel.value);
          sel.replaceWith(span);
        });
      },
    });
  }

  const canvasBlob = (canvas) => new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('blob'))), 'image/png'));

  async function prepareImage() {
    if (!settings.preparedBy) askNameAndRole();
    persist();
    document.body.classList.add('busy');
    try { return await canvasBlob(await renderCanvas()); }
    finally { document.body.classList.remove('busy'); }
  }

  // Copy the report as a picture, ready to paste (Ctrl+V) into a WhatsApp group.
  async function copyImage() {
    toast('Preparing image…');
    try {
      if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') throw new Error('noclip');
      // Pass the promise straight to ClipboardItem so the browser keeps the click permission.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': prepareImage() })]);
      toast('Report copied as image. Open the WhatsApp group and press Ctrl+V.');
    } catch (e) {
      console.error(e);
      toast(e.message === 'offline' ? 'The image tools did not load. Use Copy as text.' : 'This browser could not copy the image. Use Download → Photo instead.');
    }
  }

  async function shareImage() {
    try {
      const blob = await prepareImage();
      const file = new File([blob], `${fileBase()}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${settings.title} ${dotted(currentDate)}`, text: `${settings.title} – ${dotted(currentDate)}` });
      } else {
        triggerDownload(URL.createObjectURL(blob), file.name);
        toast('Sharing is not available here, so the image was downloaded instead.');
      }
    } catch (e) {
      if (e.name !== 'AbortError') { console.error(e); toast('Could not share. Use Copy as image or Download instead.'); }
    }
  }

  const fileBase = () => `${slug(settings.company) || 'daily'}-daily-report-${dotted(currentDate)}`;

  function triggerDownload(href, name) {
    const a = document.createElement('a');
    a.href = href; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }

  // Ask for name + designation (they're printed on downloads). Returns false if cancelled.
  function askNameAndRole() {
    const name = prompt('Your name (printed as “Prepared by” on the PDF / photo):', settings.preparedBy || '');
    if (name === null) return false;
    const role = prompt('Your designation (e.g. Design Engineer):', settings.designation || '');
    if (role === null) return false;
    settings.preparedBy = name.trim();
    settings.designation = role.trim();
    persistSettings();
    renderBranding();
    return true;
  }

  async function download(kind) {
    closeMenu();
    if (!settings.preparedBy) askNameAndRole(); // first download: ask once, carry on either way
    persist();
    document.body.classList.add('busy');
    toast(kind === 'pdf' ? 'Preparing PDF…' : 'Preparing photo…');
    try {
      const canvas = await renderCanvas();
      if (kind === 'png') {
        triggerDownload(canvas.toDataURL('image/png'), `${fileBase()}.png`);
      } else if (kind === 'jpg') {
        triggerDownload(canvas.toDataURL('image/jpeg', 0.95), `${fileBase()}.jpg`);
      } else {
        if (!window.jspdf?.jsPDF) throw new Error('offline');
        const pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
        const pageW = 297, pageH = 210, margin = 8;
        const maxW = pageW - margin * 2, maxH = pageH - margin * 2;
        const imgHAtFullW = (canvas.height * maxW) / canvas.width;

        if (imgHAtFullW <= maxH * 1.3) {
          // Fits on one page (shrinking slightly if needed).
          const scale = Math.min(1, maxH / imgHAtFullW);
          const w = maxW * scale, h = imgHAtFullW * scale;
          pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', (pageW - w) / 2, margin, w, h);
        } else {
          // Long report: slice across pages.
          const pxPerPage = Math.floor((maxH * canvas.width) / maxW);
          for (let y = 0, page = 0; y < canvas.height; y += pxPerPage, page++) {
            const slice = document.createElement('canvas');
            slice.width = canvas.width;
            slice.height = Math.min(pxPerPage, canvas.height - y);
            const ctx = slice.getContext('2d');
            ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, slice.width, slice.height);
            ctx.drawImage(canvas, 0, -y);
            if (page) pdf.addPage();
            pdf.addImage(slice.toDataURL('image/jpeg', 0.95), 'JPEG', margin, margin, maxW, (slice.height * maxW) / slice.width);
          }
        }
        pdf.save(`${fileBase()}.pdf`);
      }
      toast('Downloaded.');
    } catch (e) {
      toast(e.message === 'offline'
        ? 'The download tools did not load (vendor folder missing?). Use Print instead.'
        : 'Could not create the file. Try Print instead.');
      console.error(e);
    } finally {
      document.body.classList.remove('busy');
    }
  }

  /* ---------- Drop-down menus (Download, user, date) ---------- */
  function makePopup(btn, panel, onOpen) {
    const open = () => { closeAllPopups(); panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); onOpen?.(); };
    const close = () => { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', (e) => { e.stopPropagation(); panel.hidden ? open() : close(); });
    popups.push({ btn, panel, close });
    return { open, close };
  }
  const popups = [];
  function closeAllPopups() { popups.forEach((p) => p.close()); }
  document.addEventListener('click', (e) => { popups.forEach((p) => { if (!p.panel.contains(e.target) && !p.btn.contains(e.target)) p.close(); }); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const openOne = popups.find((p) => !p.panel.hidden);
    if (openOne) { openOne.close(); openOne.btn.focus(); }
  });

  const copyMenu = makePopup($('#copy-btn'), $('#copy-menu .menu-list'), () => $('#copy-menu .menu-list button').focus());
  $('#copy-menu .menu-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    copyMenu.close();
    if (b.dataset.copy === 'image') copyImage();
    if (b.dataset.copy === 'text') copyText();
    if (b.dataset.copy === 'share') shareImage();
  });

  const dlMenu = makePopup($('#dl-btn'), $('#dl-menu .menu-list'), () => $('#dl-menu .menu-list button').focus());
  const closeMenu = dlMenu.close;
  $('#dl-menu .menu-list').addEventListener('click', (e) => { const b = e.target.closest('[data-dl]'); if (b) download(b.dataset.dl); });

  const userMenu = makePopup($('#user-btn'), $('#user-menu .menu-list'), () => $('#user-menu .menu-list button').focus());
  $('#user-menu .menu-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-user]');
    if (!b) return;
    userMenu.close();
    if (b.dataset.user === 'settings') openSettings();
    if (b.dataset.user === 'backup') $('#export-json').click();
    if (b.dataset.user === 'name' && askNameAndRole()) toast(settings.preparedBy ? 'Name and designation saved.' : 'Name cleared.');
  });

  const datePanel = makePopup($('#date-btn'), $('#date-panel'), () => { calMonth = currentDate.slice(0, 7); renderSidebar(); });

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  }

  /* ================= Settings ================= */
  function openSettings() {
    const f = $('#settings-form');
    for (const k of Object.keys(DEFAULT_SETTINGS)) if (f.elements[k] && typeof settings[k] === 'string') f.elements[k].value = settings[k];
    renderColumnEditor();
    SECTIONS.forEach(renderStatusEditor);
    renderDepartments();
    $('#settings').showModal();
  }

  function renderColumnEditor() {
    $('#cols-editor').innerHTML = `<div class="col-row col-head"><span>Column name</span><span>Completed</span><span>Pending</span></div>` +
      COLUMNS.map((c) => `<div class="col-row">
        <input data-label="${c.key}" value="${esc(colLabel(c.key))}" placeholder="${esc(c.label)}" aria-label="Name of the ${esc(c.label)} column" />
        ${SECTIONS.map((sec) => `<input type="checkbox" data-sec="${sec}" data-col="${c.key}"${settings.cols[sec][c.key] ? ' checked' : ''}${c.locked ? ' disabled' : ''} aria-label="Show ${esc(colLabel(c.key))} in ${sec}" />`).join('')}
      </div>`).join('');
  }

  function renderStatusEditor(sec) {
    const toneOpts = (cur) => Object.entries(TONES).map(([k, v]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${v}</option>`).join('');
    $(`#status-${sec}`).innerHTML = settings.statuses[sec].map((o, i) => `<div class="opt-row">
        <span class="tone-dot tone-${o.tone}"></span>
        <input data-st-sec="${sec}" data-st-i="${i}" data-st="name" value="${esc(o.name)}" placeholder="Status name" aria-label="Status ${i + 1} name" />
        <select data-st-sec="${sec}" data-st-i="${i}" data-st="tone" aria-label="Status ${i + 1} colour">${toneOpts(o.tone)}</select>
        <button type="button" class="icon-btn ghost-dark" data-st-del="${sec}" data-st-i="${i}" aria-label="Remove ${esc(o.name)}"${settings.statuses[sec].length < 2 ? ' disabled' : ''}>✕</button>
      </div>`).join('');
  }

  function renderDepartments() {
    $('#dept-list').innerHTML = settings.departments.length
      ? settings.departments.map((d, i) =>
          `<span class="tag">${esc(d)}<button type="button" data-del-dept="${i}" aria-label="Remove ${esc(d)}">✕</button></span>`).join('')
      : '<span class="muted">No departments yet. Add one below.</span>';
  }

  function addDepartments() {
    const input = $('#dept-input');
    // Allow adding several at once: "Purchase, Accounts, Installation"
    const names = input.value.split(/[,\n]/).map((v) => v.trim()).filter(Boolean);
    if (!names.length) return;
    const have = new Set(settings.departments.map((d) => d.toLowerCase()));
    const fresh = names.filter((n) => !have.has(n.toLowerCase()) && have.add(n.toLowerCase()));
    if (!fresh.length) { toast('Already in the list.'); return; }
    settings.departments.push(...fresh);
    persistSettings();
    renderDepartments();
    input.value = '';
    input.focus();
  }

  function wireSettings() {
    const onSettingsEdit = (e) => {
      const el = e.target;
      if (el.type === 'checkbox' && el.dataset.sec) {
        settings.cols[el.dataset.sec][el.dataset.col] = el.checked;
        renderTable(el.dataset.sec);
      } else if (el.dataset.label) {
        settings.labels[el.dataset.label] = el.value.trim() || COLUMNS.find((c) => c.key === el.dataset.label).label;
        SECTIONS.forEach(renderTable);
        renderStats();
      } else if (el.dataset.st) {
        const sec = el.dataset.stSec, o = settings.statuses[sec][Number(el.dataset.stI)];
        if (el.dataset.st === 'name') {
          const old = o.name;
          o.name = el.value;
          // Rows that used the old status name follow the rename.
          if (old && el.value.trim()) for (const r of Object.values(reports)) for (const row of r[sec]) if (row.status === old) row.status = el.value;
          dirty = true;
        } else {
          o.tone = el.value;
          el.parentElement.querySelector('.tone-dot').className = `tone-dot tone-${o.tone}`;
        }
        renderTable(sec);
      } else if (el.name && el.name in DEFAULT_SETTINGS) {
        settings[el.name] = el.value;
        renderBranding();
        document.title = `${settings.title} ${dotted(currentDate)}`;
      } else return;
      persistSettings();
    };
    $('#settings-form').addEventListener('input', onSettingsEdit);
    $('#settings-form').addEventListener('change', (e) => { if (e.target.tagName === 'SELECT') onSettingsEdit(e); });

    $('#settings-form').addEventListener('click', (e) => {
      const del = e.target.closest('[data-st-del]');
      const add = e.target.closest('[data-st-add]');
      if (del) {
        const sec = del.dataset.stDel;
        settings.statuses[sec].splice(Number(del.dataset.stI), 1);
      } else if (add) {
        const sec = add.dataset.stAdd;
        settings.statuses[sec].push({ name: '', tone: 'grey' });
        renderStatusEditor(sec);
        $$(`#status-${sec} input`).pop().focus();
        persistSettings();
        return;
      } else return;
      persistSettings();
      renderStatusEditor(del.dataset.stDel);
      renderTable(del.dataset.stDel);
    });
    $('#settings').addEventListener('close', () => {
      // Drop status rows left empty, then save any renamed statuses.
      for (const sec of SECTIONS) {
        const kept = settings.statuses[sec].filter((o) => o.name.trim());
        settings.statuses[sec] = kept.length ? kept : DEFAULT_STATUSES[sec].map((o) => ({ ...o }));
      }
      persistSettings();
      persist();
      renderAll();
    });
    $('#reset-labels').addEventListener('click', () => {
      for (const c of COLUMNS) settings.labels[c.key] = c.label;
      persistSettings();
      renderColumnEditor();
      SECTIONS.forEach(renderTable);
    });

    $('#logo-input').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 1.5 * 1024 * 1024) { toast('Please use a logo under 1.5 MB.'); return; }
      const rd = new FileReader();
      rd.onload = () => { settings.logo = rd.result; persistSettings(); renderBranding(); };
      rd.readAsDataURL(file);
    });
    $('#dept-add').addEventListener('click', addDepartments);
    $('#dept-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addDepartments(); } });
    $('#dept-list').addEventListener('click', (e) => {
      const b = e.target.closest('[data-del-dept]');
      if (!b) return;
      settings.departments.splice(Number(b.dataset.delDept), 1);
      persistSettings();
      renderDepartments();
    });

    $('#logo-clear').addEventListener('click', () => {
      settings.logo = 'none'; $('#logo-input').value = ''; persistSettings(); renderBranding();
    });
    $('#logo-reset').addEventListener('click', () => {
      settings.logo = ''; $('#logo-input').value = ''; persistSettings(); renderBranding();
    });

    $('#export-json').addEventListener('click', () => {
      persist();
      const blob = new Blob([JSON.stringify({ version: 2, settings, reports: load(LS_REPORTS, {}) }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `daily-reports-backup-${currentDate}.json`);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    $('#import-json').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const rd = new FileReader();
      rd.onload = () => {
        try {
          const data = JSON.parse(rd.result);
          if (!data.reports || typeof data.reports !== 'object') throw new Error('bad file');
          if (!confirm(`Import ${Object.keys(data.reports).length} report(s)? Reports on the same dates will be replaced.`)) return;
          for (const [d, r] of Object.entries(data.reports)) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
            reports[d] = { completed: Array.isArray(r.completed) ? r.completed : [], pending: Array.isArray(r.pending) ? r.pending : [], remarks: String(r.remarks || '') };
          }
          if (data.settings) { settings = mergeSettings(data.settings); persistSettings(); }
          persist(true);
          renderAll();
          toast('Backup imported.');
        } catch {
          toast('That file is not a valid backup.');
        } finally {
          e.target.value = '';
        }
      };
      rd.readAsText(file);
    });

    $('#clear-day').addEventListener('click', () => {
      if (!confirm(`Clear everything on ${dotted(currentDate)}?`)) return;
      reports[currentDate] = blankReport();
      persist(true);
      renderAll();
    });
  }

  /* ================= Boot ================= */
  function init() {
    wireTable('completed');
    wireTable('pending');
    wireSettings();

    $$('[data-add]').forEach((b) => b.addEventListener('click', () => addRow(b.dataset.add)));

    const remarks = $('#remarks');
    remarks.addEventListener('input', () => { report().remarks = remarks.innerText.replace(/\n+$/, ''); persistSoon(); });
    remarks.addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });

    $('#report-date').addEventListener('change', (e) => { goTo(e.target.value); datePanel.close(); });
    $('#prev-day').addEventListener('click', () => goTo(shiftDate(currentDate, -1)));
    $('#next-day').addEventListener('click', () => goTo(shiftDate(currentDate, 1)));
    $('#today-btn').addEventListener('click', () => goTo(isoOf(new Date())));
    $('#cal-grid').addEventListener('click', (e) => { const b = e.target.closest('[data-date]'); if (b) { goTo(b.dataset.date); datePanel.close(); showView('dashboard'); } });
    $('#save-remark').addEventListener('click', () => { report().remarks = remarks.innerText.replace(/\n+$/, ''); persist(true); toast('Remarks saved.'); });
    $$('.nav-item[data-view]').forEach((b) => b.addEventListener('click', () => showView(b.dataset.view)));
    $('#help-btn').addEventListener('click', () => $('#help').showModal());
    $('#reports-search').addEventListener('input', renderReportsView);
    const openFromList = (e) => {
      const tr = e.target.closest('tr[data-date]');
      if (!tr) return;
      goTo(tr.dataset.date);
      showView('dashboard');
    };
    $('#reports-table').addEventListener('click', openFromList);
    $('#reports-table').addEventListener('keydown', (e) => { if (e.key === 'Enter') openFromList(e); });
    const moveMonth = (n) => { const [y, m] = calMonth.split('-').map(Number); calMonth = isoOf(new Date(y, m - 1 + n, 1)).slice(0, 7); renderSidebar(); };
    $('#cal-prev').addEventListener('click', () => moveMonth(-1));
    $('#cal-next').addEventListener('click', () => moveMonth(1));

    $('#carry-btn').addEventListener('click', carryForward);
    $('#print-btn').addEventListener('click', () => { persist(); window.print(); });
    $('#settings-btn').addEventListener('click', openSettings);

    window.addEventListener('resize', hideSuggest);
    window.addEventListener('beforeunload', () => persist());
    window.addEventListener('storage', (e) => {
      if (e.key === LS_REPORTS) { reports = load(LS_REPORTS, {}); renderAll(); }
      if (e.key === LS_SETTINGS) { settings = mergeSettings(load(LS_SETTINGS, {})); renderAll(); }
    });

    renderAll();
  }

  init();
})();
