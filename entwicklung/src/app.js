'use strict';
/* Stadtmeisterschaft – lokale Browser-App (Nachbau der Excel-Vorlage "Stadtmeisterschaft 2027") */

const STORE_KEY = 'stadtmeisterschaft.data.v1';
const THEME_KEY = 'stadtmeisterschaft.theme';
const DEFAULT_LOGO = '%%LOGO%%';

/* ---------- Helfer ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const isNum = v => typeof v === 'number' && isFinite(v);

function parseNum(v) {
  if (v == null) return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const s = String(v).trim().replace(/\s/g, '').replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return isFinite(n) ? n : NaN;
}
function fmtNum(v, maxDec = 2) {
  if (!isNum(v)) return '';
  return v.toLocaleString('de-DE', { maximumFractionDigits: maxDec, useGrouping: false });
}
function fmtEuro(v) { return (isNum(v) ? v : 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }); }
function fmtDate(iso) {
  if (!iso) return '';
  const m = /^(\d{4})(?:-(\d{2})-(\d{2}))?$/.exec(iso);
  if (!m) return iso;
  return m[2] ? `${m[3]}.${m[2]}.${m[1]}` : m[1];
}
function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function nowText() {
  const d = new Date();
  return d.toLocaleDateString('de-DE') + ' ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}
const collator = new Intl.Collator('de', { sensitivity: 'base', numeric: true });

function toast(msg, isErr) {
  const t = document.createElement('div');
  t.className = 'toast' + (isErr ? ' err' : '');
  t.textContent = msg;
  const box = $('#toasts');
  box.appendChild(t);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => t.remove(), isErr ? 6000 : 3200);
}

function download(filename, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function fileSafe(s) { return String(s).replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '_').slice(0, 80); }

/* ---------- Dialog ---------- */
const dlg = $('#dlg');
function openDialog({ title, body, buttons, narrow }) {
  return new Promise(resolve => {
    $('#dlgHead').textContent = title;
    const b = $('#dlgBody');
    b.innerHTML = '';
    if (typeof body === 'string') b.innerHTML = body; else if (body) b.appendChild(body);
    const f = $('#dlgFoot');
    f.innerHTML = '';
    dlg.classList.toggle('narrow', !!narrow);
    let done = false;
    const finish = v => { if (done) return; done = true; dlg.close(); resolve(v); };
    (buttons || [{ label: 'OK', value: true, primary: true }]).forEach(btn => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'btn' + (btn.primary ? ' primary' : '') + (btn.danger ? ' danger' : '');
      el.textContent = btn.label;
      el.onclick = async () => {
        if (btn.validate && !(await btn.validate())) return;
        finish(btn.value);
      };
      f.appendChild(el);
    });
    dlg.onclose = () => { if (!dlg.open) finish(undefined); }; // verspätete close-Events eines vorherigen Dialogs ignorieren
    dlg.showModal();
    const first = b.querySelector('input,select,textarea');
    if (first) first.focus(); else { const pb = f.querySelector('.primary'); if (pb) pb.focus(); }
  });
}
function confirmDlg(title, text, okLabel = 'OK', danger = false) {
  return openDialog({
    title, narrow: true, body: `<p style="margin:0">${text}</p>`,
    buttons: [{ label: 'Abbrechen', value: false }, { label: okLabel, value: true, primary: !danger, danger }]
  }).then(v => !!v);
}

/* ---------- Daten ---------- */
function defaultSettings() {
  return {
    titel: '49. Stadtmeisterschaft 2027',
    veranstalter: 'Eichenlaub Kalling',
    jahr: 2027,
    basis: 150,
    logo: DEFAULT_LOGO,
    disziplinen: [
      { code: 'LG', name: 'Luftgewehr', mannschaft: 10 },
      { code: 'LP', name: 'Luftpistole', mannschaft: 5 }
    ],
    // Altersgrenzen aus der Excel-Tabelle (Jahrgänge 1943–2015 für 2027) in Alter umgerechnet
    klassen: [
      { name: 'Schlr', von: 12, bis: 14, einlage: 6 },
      { name: 'Jug', von: 15, bis: 16, einlage: 6 },
      { name: 'Jun II', von: 17, bis: 18, einlage: 6 },
      { name: 'Jun I', von: 19, bis: 20, einlage: 6 },
      { name: 'Her./Dam.1', von: 21, bis: 40, einlage: 6 },
      { name: 'Her./Dam.2', von: 41, bis: 50, einlage: 6 },
      { name: 'Her./Dam.3', von: 51, bis: 60, einlage: 6 },
      { name: 'Her./Dam.4', von: 61, bis: 70, einlage: 6 },
      { name: 'Her./Dam.5', von: 71, bis: null, einlage: 6 },
      { name: 'HM', von: null, bis: null, einlage: 6 }
    ]
  };
}
function defaultData() {
  return { app: 'stadtmeisterschaft', version: 1, settings: defaultSettings(), members: [], entries: [], nextLfd: 1, lastBackup: null, changesSinceBackup: 0 };
}

let D = loadData();
function loadData() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      return normalizeData(d);
    }
  } catch (e) { console.error(e); setTimeout(() => toast('Gespeicherte Daten konnten nicht gelesen werden.', true), 300); }
  return defaultData();
}
function normalizeData(d) {
  const base = defaultData();
  const out = Object.assign(base, d);
  out.settings = Object.assign(defaultSettings(), d.settings || {});
  // Ältere Daten ohne Teilerfaktor: Voreinstellung je Klasse/Disziplin ergänzen
  (out.settings.klassen || []).forEach(k => {
    if (!k.faktor || typeof k.faktor !== 'object') k.faktor = {};
    (out.settings.disziplinen || []).forEach(dz => { const f = +k.faktor[dz.code]; if (!(f > 0)) k.faktor[dz.code] = defaultFaktor(k.name, dz.code); });
  });
  delete out.settings.vereine; // Vereine kommen nur aus der Mitgliederliste
  out.members = Array.isArray(d.members) ? d.members : [];
  out.entries = Array.isArray(d.entries) ? d.entries : [];
  if (!out.nextLfd) out.nextLfd = out.entries.reduce((m, e) => Math.max(m, e.lfd || 0), 0) + 1;
  return out;
}
let saveTimer = null;
function save(countAsChange = true) {
  if (countAsChange) D.changesSinceBackup = (D.changesSinceBackup || 0) + 1;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(D));
  } catch (e) {
    console.error(e);
    toast('Speichern im Browser fehlgeschlagen (Speicher voll?). Bitte eine Sicherung als Datei anlegen!', true);
  }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(updateBackupHint, 50);
}
const S = () => D.settings;

/* Mitglieder-Index */
let memberIdx = new Map();
function rebuildMemberIdx() { memberIdx = new Map(D.members.map(m => [String(m.nr), m])); }

/* Klassen */
function birthYear(geb) { const m = /^(\d{4})/.exec(geb || ''); return m ? +m[1] : null; }
function klasseFuer(geb) {
  const by = birthYear(geb);
  if (!by) return '?';
  const age = (+S().jahr || new Date().getFullYear()) - by;
  const k = S().klassen.find(k => isNum(k.von) && age >= k.von && age <= (isNum(k.bis) ? k.bis : 999));
  return k ? k.name : '?';
}
/* Teilerfaktor je Klasse und Disziplin (Punkte = Teiler / Faktor + Wert − Ringe) */
function defaultFaktor(klasse, code) {
  const hm = /^(hm|hilfsmittel)$/i.test(String(klasse || '').trim());
  if (code === 'LP') return hm ? 2.4 : 3.2;
  if (code === 'LG') return hm ? 0.8 : 1;
  return 1;
}
function teilerFaktor(klasse, code) {
  const k = S().klassen.find(k => k.name === klasse);
  const f = k && k.faktor ? +k.faktor[code] : NaN;
  return f > 0 ? f : defaultFaktor(klasse, code);
}
function einlageFuer(kl) { const k = S().klassen.find(k => k.name === kl); return k ? (+k.einlage || 0) : 0; }
function klassenNamen() { return S().klassen.map(k => k.name).filter(Boolean); }
function diszName(code) { const d = S().disziplinen.find(d => d.code === code); return d ? d.name : code; }
function alleVereine() {
  const set = new Set();
  D.members.forEach(m => m.verein && set.add(m.verein));
  D.entries.forEach(e => e.verein && set.add(e.verein));
  return Array.from(set).sort(collator.compare);
}

/* Ergebnis-Berechnung: Punkte = Teiler / Teilerfaktor + Wert (150) − Ringe */
function hasResult(e) { return isNum(e.ringe) && isNum(e.teiler); }
function punkte(e) { return hasResult(e) ? Math.round((e.teiler / teilerFaktor(e.klasse, e.disziplin) + (+S().basis || 0) - e.ringe)) : null; } // auf ganze Punkte gerundet
function punkteCalcHtml(e) {
  const fk = teilerFaktor(e.klasse, e.disziplin), basis = +S().basis || 0;
  const geteilt = e.teiler / fk, roh = geteilt + basis - e.ringe;
  const row = (op, label, val, cls = '') => `<div class="calc-row ${cls}"><span class="op">${op}</span><span class="lbl">${label}</span><span class="val">${val}</span></div>`;
  return `<div class="calc-head"><b>${esc(e.nachname)}, ${esc(e.vorname)}</b><span class="muted">${esc(diszName(e.disziplin))} · Klasse ${esc(e.klasse)}</span></div>
    ${row('', 'Teiler', fmtNum(e.teiler, 3))}
    ${row('÷', `Teilerfaktor <span class="muted">(${esc(e.klasse)}, ${esc(e.disziplin)})</span>`, fmtNum(fk, 3))}
    ${row('=', 'Teiler geteilt', fmtNum(geteilt, 2), 'sub')}
    ${row('+', 'Wert', fmtNum(basis))}
    ${row('−', 'Ringe', fmtNum(e.ringe, 3))}
    ${row('=', 'Ergebnis', fmtNum(roh, 2), 'sub')}
    <div class="calc-total"><span>Punkte (gerundet)</span><b>${fmtNum(punkte(e))}</b></div>`;
}
let calcPop = null;
function closeCalc() { if (calcPop) { calcPop.remove(); calcPop = null; } }
function openCalc(btn, e) {
  closeCalc();
  calcPop = document.createElement('div');
  calcPop.className = 'calc-pop';
  calcPop.setAttribute('role', 'dialog');
  calcPop.innerHTML = `<button type="button" class="calc-close" title="Schließen" aria-label="Schließen">×</button>` + punkteCalcHtml(e);
  document.body.appendChild(calcPop);
  const r = btn.getBoundingClientRect(), w = calcPop.offsetWidth, h = calcPop.offsetHeight;
  let left = Math.min(Math.max(8, r.right - w), window.innerWidth - w - 8);
  let top = r.bottom + 6; if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
  calcPop.style.left = left + 'px'; calcPop.style.top = top + 'px';
  calcPop.querySelector('.calc-close').onclick = closeCalc;
}
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && calcPop) { ev.stopPropagation(); closeCalc(); } }, true);
document.addEventListener('mousedown', ev => { if (calcPop && !calcPop.contains(ev.target) && !ev.target.closest('.pts-btn')) closeCalc(); });
window.addEventListener('resize', closeCalc);
document.addEventListener('scroll', ev => { if (calcPop && !calcPop.contains(ev.target)) closeCalc(); }, true);
function ringeBerechnet(e) {
  const c = e.counts || {};
  let sum = 0, n = 0, any = false;
  if (isNum(e.z10)) { sum += 10 * e.z10; n += e.z10; any = true; }
  if (isNum(e.z9)) { sum += 9 * e.z9; n += e.z9; any = true; }
  for (let r = 8; r >= 0; r--) if (isNum(c[r])) { sum += r * c[r]; n += c[r]; any = true; }
  return any ? { ringe: sum, schuss: n } : null;
}
const z = v => (isNum(v) ? v : 0);
const cmpRinge = (a, b) => (b.ringe - a.ringe) || (z(b.z10) - z(a.z10)) || (z(b.z9) - z(a.z9));
const cmpPunkte = (a, b) => (a.punkte - b.punkte) || (z(b.z10) - z(a.z10)) || (z(b.z9) - z(a.z9));
function ranked(list, cmp) {
  const s = list.slice().sort(cmp);
  let p = 0;
  return s.map((e, i) => { if (i === 0 || cmp(s[i - 1], e) !== 0) p = i + 1; return Object.assign({}, e, { platz: p }); });
}
function enriched(e) { return Object.assign({}, e, { punkte: punkte(e), name: e.nachname }); }

/* ---------- Theme ---------- */
const ICON_SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const ICON_MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
const ICON_LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const ICON_UNLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.8-1.2"/></svg>';
const ICON_EDIT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';
const ICON_DEL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>';

function applyThemeIcon() {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  $('#themeToggle').innerHTML = dark ? ICON_SUN : ICON_MOON;
  $('#themeToggle').title = dark ? 'Hellen Modus aktivieren' : 'Dunklen Modus aktivieren';
}
$('#themeToggle').onclick = () => {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* ignore */ }
  applyThemeIcon();
};

/* ---------- Navigation ---------- */
function showView(name) {
  $$('nav.tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === name));
  $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
  if (name === 'berichte') renderReport();
  if (name === 'mitglieder') renderMembers();
  if (name === 'einstellungen') { renderSettings(); renderAutoBox(); }
  if (name === 'erfassung') { renderEntries(); setTimeout(() => $('#fSearch').focus(), 0); }
}
$$('nav.tabs button').forEach(b => b.onclick = () => showView(b.dataset.view));

function renderBrand() {
  $('#brandTitle').textContent = S().titel || 'Stadtmeisterschaft';
  $('#brandSub').textContent = S().veranstalter || '';
  const img = $('#brandLogo');
  if (S().logo) { img.src = S().logo; img.classList.remove('hidden'); } else img.classList.add('hidden');
  document.title = S().titel || 'Stadtmeisterschaft';
}
function updateBackupHint() {
  const h = $('#backupHint');
  if (typeof autoState !== 'undefined' && autoState === 'paused') { h.textContent = 'Automatische Sicherung pausiert – hier klicken zum Fortsetzen'; h.className = 'backup-hint warn clickable'; return; }
  if (typeof autoState !== 'undefined' && autoState === 'on') { h.textContent = 'Automatische Sicherung aktiv' + (lastAutoSaved ? ' · zuletzt ' + new Date(lastAutoSaved).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr' : ''); h.className = 'backup-hint'; return; }
  const n = D.changesSinceBackup || 0;
  if (!D.lastBackup) {
    h.textContent = n ? 'Noch keine Sicherung gespeichert' : '';
    h.className = 'backup-hint' + (n ? ' warn' : '');
  } else {
    h.textContent = 'Letzte Sicherung: ' + new Date(D.lastBackup).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) + (n ? ` · ${n} Änderung${n === 1 ? '' : 'en'} seitdem` : '');
    h.className = 'backup-hint' + (n >= 20 ? ' warn' : '');
  }
}

function fillSelect(sel, options, { all, value } = {}) {
  const cur = value !== undefined ? value : sel.value;
  sel.innerHTML = (all ? `<option value="">${esc(all)}</option>` : '') +
    options.map(o => typeof o === 'string' ? `<option value="${esc(o)}">${esc(o)}</option>` : `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
  if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
}

/* =========================================================
   ERFASSUNG
   ========================================================= */
let form = { memberNr: null, member: null, editId: null };
const countKeys = [8, 7, 6, 5, 4, 3, 2, 1, 0];

function buildCountsGrid() {
  $('#countsGrid').innerHTML = countKeys.filter(k => k > 0).map(k => `<label class="f">${k}er<input data-count="${k}" inputmode="numeric"></label>`).join('') +
    '<label class="f">Ringe berechnet<input id="fRingeCalc" readonly tabindex="-1"></label><label class="f">Anzahl Schuss<input id="fSchuss" readonly tabindex="-1"></label>';
}

function refreshFormSelects() {
  fillSelect($('#fDisziplin'), S().disziplinen.map(d => ({ value: d.code, label: `${d.code} – ${d.name}` })));
  fillSelect($('#fKlasse'), ['?', ...klassenNamen()]);
  fillSelect($('#eDisz'), S().disziplinen.map(d => ({ value: d.code, label: d.code })), { all: 'Alle Disziplinen' });
}

function memberLabel(m) { return `${m.nachname}, ${m.vorname}`; }

function searchMembers(q) {
  q = q.trim().toLowerCase();
  if (!q) return [];
  const parts = q.split(/\s+/);
  const res = [];
  for (const m of D.members) {
    const hay = `${m.nr} ${m.vorname} ${m.nachname} ${m.verein}`.toLowerCase();
    if (parts.every(p => hay.includes(p))) {
      res.push(m);
      if (res.length >= 40) break;
    }
  }
  res.sort((a, b) => (String(a.nr).startsWith(q) ? -1 : 0) - (String(b.nr).startsWith(q) ? -1 : 0) || collator.compare(memberLabel(a), memberLabel(b)));
  return res;
}

let suggestSel = -1, suggestList = [];
function renderSuggest() {
  const box = $('#suggest');
  if (!suggestList.length) { box.classList.add('hidden'); return; }
  box.innerHTML = suggestList.map((m, i) => `<div data-i="${i}" class="${i === suggestSel ? 'sel' : ''}"><span class="n">${esc(m.nr)}</span><span>${esc(memberLabel(m))}</span><span class="muted">${esc(m.verein || '')}</span></div>`).join('');
  box.classList.remove('hidden');
  const sel = box.querySelector('.sel');
  if (sel) {
    if (sel.offsetTop < box.scrollTop) box.scrollTop = sel.offsetTop;
    else if (sel.offsetTop + sel.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = sel.offsetTop + sel.offsetHeight - box.clientHeight;
  }
}
$('#fSearch').addEventListener('input', () => {
  const q = $('#fSearch').value;
  if (form.member && q !== form.member.nr + ' – ' + memberLabel(form.member)) setMember(null, true);
  suggestList = searchMembers(q);
  suggestSel = suggestList.length ? 0 : -1;
  renderSuggest();
});
$('#fSearch').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' && suggestList.length) { e.preventDefault(); suggestSel = Math.min(suggestSel + 1, suggestList.length - 1); renderSuggest(); }
  else if (e.key === 'ArrowUp' && suggestList.length) { e.preventDefault(); suggestSel = Math.max(suggestSel - 1, 0); renderSuggest(); }
  else if (e.key === 'Enter') {
    e.preventDefault();
    if (!$('#suggest').classList.contains('hidden') && suggestList[suggestSel]) { pickMember(suggestList[suggestSel]); return; }
    const q = $('#fSearch').value.trim();
    const exact = memberIdx.get(q);
    if (exact) pickMember(exact);
    else if (form.member) $('#fDisziplin').focus();
    else if (q) toast('Kein Schütze gefunden. Neue Schützen bitte auf der Seite „Mitglieder“ anlegen.', true);
  } else if (e.key === 'Escape') { $('#suggest').classList.add('hidden'); }
});
$('#fSearch').addEventListener('blur', () => setTimeout(() => $('#suggest').classList.add('hidden'), 150));
$('#suggest').addEventListener('mousedown', e => {
  const d = e.target.closest('[data-i]');
  if (d) { e.preventDefault(); pickMember(suggestList[+d.dataset.i]); }
});

function pickMember(m) {
  setMember(m);
  $('#suggest').classList.add('hidden');
  suggestList = [];
  // Disziplin vorschlagen: die, in der der Schütze noch nicht startet
  if (!form.editId) {
    const taken = new Set(D.entries.filter(e => e.nr === m.nr).map(e => e.disziplin));
    const free = S().disziplinen.find(d => !taken.has(d.code));
    if (free) $('#fDisziplin').value = free.code;
  }
  $('#fDisziplin').focus();
}

function setMember(m, keepText) {
  form.member = m;
  form.memberNr = m ? m.nr : null;
  if (m && !keepText) $('#fSearch').value = m.nr + ' – ' + memberLabel(m);
  if (m && !form.editId) $('#fKlasse').value = klasseFuer(m.geb);
  renderMemberCard();
}
function renderMemberCard() {
  const m = form.member;
  markKlasse();
  const card = $('#memberCard');
  if (!m) { card.innerHTML = '<span class="muted">Noch kein Schütze gewählt.</span>'; return; }
  const starts = D.entries.filter(e => e.nr === m.nr && e.id !== form.editId);
  card.innerHTML = `
    <div><span class="k">Ausweisnr.</span><b>${esc(m.nr)}</b></div>
    <div><span class="k">Name</span><b>${esc(m.nachname)}, ${esc(m.vorname)}</b></div>
    <div><span class="k">Verein</span>${esc(m.verein || '–')}</div>
    <div><span class="k">M/W</span>${esc(m.geschlecht || '–')}</div>
    <div><span class="k">Geburtsdatum</span>${esc(fmtDate(m.geb) || '–')}</div>
    <div><span class="k">Klasse (berechnet)</span>${esc(klasseFuer(m.geb))}</div>
    <div><span class="k">Einlage</span>${fmtEuro(einlageFuer($('#fKlasse').value))}</div>
    ${starts.length ? `<div><span class="k">Bereits erfasst</span>${starts.map(s => `<span class="badge">${esc(s.disziplin)}${s.karte ? ' · Karte ' + esc(s.karte) : ''}</span>`).join(' ')}</div>` : ''}`;
}
$('#fKlasse').addEventListener('change', renderMemberCard);
function markKlasse() { $('#fKlasse').classList.toggle('warn', !!form.member && $('#fKlasse').value === '?'); }

function readCounts() {
  const c = {};
  $$('#countsGrid [data-count]').forEach(i => { const v = parseNum(i.value); if (isNum(v)) c[i.dataset.count] = v; });
  return c;
}
function formValues() {
  return {
    disziplin: $('#fDisziplin').value,
    klasse: $('#fKlasse').value,
    karte: $('#fKarte').value.trim(),
    ringe: parseNum($('#fRinge').value),
    teiler: parseNum($('#fTeiler').value),
    z10: parseNum($('#fZ10').value),
    z9: parseNum($('#fZ9').value),
    counts: readCounts(),
    datum: $('#fDatum').value || null
  };
}
function updatePreview() {
  const v = formValues();
  ['#fRinge', '#fTeiler', '#fZ10', '#fZ9'].forEach(id => { const x = parseNum($(id).value); $(id).classList.toggle('invalid', Number.isNaN(x) || (isNum(x) && x < 0)); });
  const rb = ringeBerechnet(v);
  if ($('#fRingeCalc')) {
    $('#fRingeCalc').value = rb ? fmtNum(rb.ringe) : '';
    $('#fSchuss').value = rb ? rb.schuss : '';
  }
  let txt = '';
  if (isNum(v.ringe) && isNum(v.teiler)) { const fk = teilerFaktor(v.klasse, v.disziplin); txt = `Punkte: <b>${fmtNum(punkte(v))}</b> <span class="small">(Teiler ${fmtNum(v.teiler, 3)}${fk !== 1 ? ' / ' + fmtNum(fk, 3) : ''} + ${fmtNum(+S().basis)} − Ringe ${fmtNum(v.ringe, 3)})</span>`; }
  else txt = 'Punkte werden berechnet, sobald Ringe und Teiler eingetragen sind. Ohne Ergebnis wird der Start als Anmeldung gespeichert.';
  const cnt = Object.keys(v.counts).length;
  if (rb && cnt && isNum(v.ringe) && Math.round(rb.ringe) !== Math.round(v.ringe)) txt += ` <span class="badge err">Ringe (${fmtNum(v.ringe)}) ≠ berechnet (${fmtNum(rb.ringe)})</span>`;
  $('#punktePreview').innerHTML = txt;
}
$('#entryForm').addEventListener('input', e => { if (e.target.id !== 'fSearch') updatePreview(); });

function resetForm(keepDate = true) {
  const datum = $('#fDatum').value;
  form = { memberNr: null, member: null, editId: null };
  $('#entryForm').reset();
  $('#fDatum').value = keepDate && datum ? datum : todayIso();
  $('#formTitle').textContent = 'Start erfassen';
  $('#editBanner').classList.add('hidden');
  $('#btnSave').textContent = 'Speichern';
  $$('#entryForm input, #entryForm select').forEach(i => { i.disabled = false; i.classList.remove('invalid'); });
  renderMemberCard();
  updatePreview();
  renderEntries();
  $('#fSearch').focus();
}
$('#btnReset').onclick = () => resetForm();
$('#entryForm').addEventListener('keydown', e => {
  if (e.key === 'Escape' && !dlg.open) { e.preventDefault(); resetForm(); }
  if (e.key === 'Enter' && e.target.id !== 'fSearch' && e.target.tagName !== 'BUTTON') { e.preventDefault(); saveEntry(); }
});
$('#entryForm').addEventListener('submit', e => { e.preventDefault(); saveEntry(); });

async function saveEntry() {
  const m = form.member;
  if (!m) { toast('Bitte zuerst einen Schützen wählen.', true); $('#fSearch').focus(); return; }
  const v = formValues();
  for (const k of ['ringe', 'teiler', 'z10', 'z9']) {
    if (Number.isNaN(v[k]) || (isNum(v[k]) && v[k] < 0)) { toast('Bitte gültige Zahlen eingeben (keine negativen Werte).', true); return; }
  }
  if (isNum(v.ringe) !== isNum(v.teiler)) {
    if (!(await confirmDlg('Ergebnis unvollständig', 'Es sind nur Ringe <i>oder</i> nur Teiler eingetragen. Ohne beide Werte werden keine Punkte berechnet und der Start erscheint nicht in den Ergebnislisten. Trotzdem speichern?', 'Speichern'))) return;
  }
  if (v.klasse === '?') {
    const by = birthYear(m.geb);
    const why = by ? `Für Jahrgang ${by} (Alter ${(+S().jahr) - by} im Jahr ${esc(S().jahr)}) ist keine Klasse festgelegt.` : 'Für diesen Schützen ist kein Geburtsdatum hinterlegt.';
    if (!(await confirmDlg('Keine Klasse', `${why} Bitte eine Klasse auswählen oder die Altersgrenzen in den Einstellungen anpassen.<br><br>Trotzdem mit Klasse „?“ (Einlage 0 €) speichern?`, 'Trotzdem speichern'))) { $('#fKlasse').focus(); return; }
  }
  const others = D.entries.filter(e => e.id !== form.editId);
  if (v.karte && others.some(e => e.karte === v.karte && e.disziplin === v.disziplin)) {
    if (!(await confirmDlg('Kartennummer doppelt', `Die Kartennummer <b>${esc(v.karte)}</b> ist in ${esc(v.disziplin)} bereits vergeben. Trotzdem speichern?`, 'Speichern'))) return;
  }
  if (!form.editId && others.some(e => e.nr === m.nr && e.disziplin === v.disziplin)) {
    if (!(await confirmDlg('Schütze bereits erfasst', `${esc(memberLabel(m))} hat bereits einen Start in <b>${esc(v.disziplin)}</b>. Einen weiteren Start anlegen?`, 'Weiteren Start anlegen'))) return;
  }
  const data = {
    nr: m.nr, vorname: m.vorname, nachname: m.nachname, verein: m.verein || '', geschlecht: m.geschlecht || '', geb: m.geb || '',
    klasse: v.klasse, einlage: einlageFuer(v.klasse), disziplin: v.disziplin, karte: v.karte,
    ringe: v.ringe, teiler: v.teiler, z10: v.z10, z9: v.z9, counts: v.counts, datum: v.datum
  };
  let saved;
  if (form.editId) {
    const e = D.entries.find(x => x.id === form.editId);
    Object.assign(e, data, { geaendert: new Date().toISOString() });
    saved = e;
    toast(`Start Nr. ${e.lfd} geändert.`);
  } else {
    saved = Object.assign({ id: uid(), lfd: D.nextLfd++, locked: false, erfasst: new Date().toISOString() }, data);
    D.entries.push(saved);
    toast(`Start Nr. ${saved.lfd} gespeichert: ${memberLabel(m)} (${v.disziplin}).`);
  }
  save();
  lastSavedId = saved.id;
  resetForm();
  renderStats();
}
let lastSavedId = null;

async function editEntry(id) {
  const e = D.entries.find(x => x.id === id);
  if (!e) return;
  if (e.locked) {
    if (!(await confirmDlg('Start ist gesperrt', `Start Nr. ${e.lfd} (${esc(e.nachname)}, ${esc(e.vorname)}) ist gegen Änderungen gesperrt. Sperre aufheben und bearbeiten?`, 'Entsperren und bearbeiten'))) return;
    e.locked = false; save();
  }
  resetForm();
  form.editId = id;
  const m = memberIdx.get(String(e.nr)) || { nr: e.nr, vorname: e.vorname, nachname: e.nachname, verein: e.verein, geschlecht: e.geschlecht, geb: e.geb };
  setMember(m);
  $('#fDisziplin').value = e.disziplin;
  $('#fKlasse').value = e.klasse;
  $('#fKarte').value = e.karte || '';
  $('#fRinge').value = fmtNum(e.ringe, 3);
  $('#fTeiler').value = fmtNum(e.teiler, 3);
  $('#fZ10').value = fmtNum(e.z10);
  $('#fZ9').value = fmtNum(e.z9);
  $('#fDatum').value = e.datum || '';
  $$('#countsGrid [data-count]').forEach(i => { i.value = fmtNum((e.counts || {})[i.dataset.count]); });
  if (Object.keys(e.counts || {}).length) $('#detailsMore').open = true;
  $('#formTitle').textContent = `Start Nr. ${e.lfd} bearbeiten`;
  $('#editBanner').textContent = 'Bearbeitungsmodus';
  $('#editBanner').classList.remove('hidden');
  $('#btnSave').textContent = 'Änderung speichern';
  renderMemberCard();
  updatePreview();
  renderEntries();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  $('#fRinge').focus();
}

async function deleteEntry(id) {
  const e = D.entries.find(x => x.id === id);
  if (!e) return;
  if (e.locked) { toast('Gesperrte Starts können nicht gelöscht werden. Bitte zuerst entsperren.', true); return; }
  if (!(await confirmDlg('Start löschen', `Start Nr. ${e.lfd} von <b>${esc(e.nachname)}, ${esc(e.vorname)}</b> (${esc(e.disziplin)}) wirklich löschen?`, 'Löschen', true))) return;
  D.entries = D.entries.filter(x => x.id !== id);
  if (form.editId === id) resetForm();
  save();
  renderEntries(); renderStats();
}
function toggleLock(id) {
  const e = D.entries.find(x => x.id === id);
  if (!e) return;
  e.locked = !e.locked;
  save();
  renderEntries();
}
$('#btnLockAll').onclick = async () => {
  const list = D.entries.filter(e => !e.locked && hasResult(e));
  if (!list.length) { toast('Keine ungesperrten Starts mit Ergebnis vorhanden.'); return; }
  if (!(await confirmDlg('Starts sperren', `${list.length} Start(s) mit Ergebnis gegen versehentliche Änderungen sperren?`, 'Sperren'))) return;
  list.forEach(e => e.locked = true);
  save(); renderEntries();
};

let entrySort = { key: 'lfd', dir: -1 };
const entryCols = [
  { key: 'lfd', label: 'Nr.', num: true },
  { key: 'nr', label: 'Ausweis' },
  { key: 'nachname', label: 'Name' },
  { key: 'vorname', label: 'Vorname' },
  { key: 'verein', label: 'Verein' },
  { key: 'geschlecht', label: 'M/W' },
  { key: 'klasse', label: 'Klasse' },
  { key: 'disziplin', label: 'Disz.' },
  { key: 'karte', label: 'Karte', num: true },
  { key: 'ringe', label: 'Ringe', num: true },
  { key: 'teiler', label: 'Teiler', num: true },
  { key: 'z10', label: '10er', num: true },
  { key: 'z9', label: '9er', num: true },
  { key: 'punkte', label: 'Punkte', num: true },
  { key: 'einlage', label: 'Einlage', num: true },
  { key: 'datum', label: 'Datum' }
];
function renderEntries() {
  const q = $('#eSearch').value.trim().toLowerCase();
  const dz = $('#eDisz').value, st = $('#eStatus').value;
  let list = D.entries.map(enriched).filter(e => {
    if (dz && e.disziplin !== dz) return false;
    if (st === 'open' && hasResult(e)) return false;
    if (st === 'done' && !hasResult(e)) return false;
    if (st === 'unlocked' && e.locked) return false;
    if (q) {
      const hay = `${e.lfd} ${e.nr} ${e.vorname} ${e.nachname} ${e.verein} ${e.karte} ${e.klasse}`.toLowerCase();
      if (!q.split(/\s+/).every(p => hay.includes(p))) return false;
    }
    return true;
  });
  const { key, dir } = entrySort;
  list.sort((a, b) => {
    const x = a[key], y = b[key];
    if (x == null || x === '') return 1;
    if (y == null || y === '') return -1;
    const c = (typeof x === 'number' && typeof y === 'number') ? x - y : collator.compare(String(x), String(y));
    return c * dir;
  });
  $('#entryCount').textContent = `${list.length} von ${D.entries.length}`;
  const wrap = $('#entryTableWrap');
  if (!D.entries.length) { wrap.innerHTML = '<div class="empty">Noch keine Starts erfasst. Wähle oben einen Schützen aus, um zu beginnen.</div>'; return; }
  wrap.innerHTML = `<table class="data"><thead><tr>${entryCols.map(c => `<th class="sortable ${c.num ? 'num' : ''}" data-key="${c.key}">${c.label}${entrySort.key === c.key ? (entrySort.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}<th>Status</th><th></th></tr></thead><tbody>${
    list.map(e => `<tr data-id="${e.id}" class="${e.locked ? 'locked' : ''} ${e.id === form.editId || e.id === lastSavedId ? 'current' : ''}">
      <td class="num">${e.lfd}</td><td>${esc(e.nr)}</td><td class="keep"><b>${esc(e.nachname)}</b></td><td class="keep">${esc(e.vorname)}</td><td>${esc(e.verein)}</td>
      <td>${esc(e.geschlecht)}</td><td>${esc(e.klasse)}</td><td>${esc(e.disziplin)}</td><td class="num">${esc(e.karte)}</td>
      <td class="num keep">${fmtNum(e.ringe, 3)}</td><td class="num">${fmtNum(e.teiler, 3)}</td><td class="num">${fmtNum(e.z10)}</td><td class="num">${fmtNum(e.z9)}</td>
      <td class="num keep">${hasResult(e) ? `<button type="button" class="pts-btn" data-act="calc" title="Berechnung anzeigen">${fmtNum(e.punkte)}</button>` : ''}</td><td class="num">${fmtEuro(e.einlage)}</td><td>${esc(fmtDate(e.datum))}</td>
      <td>${hasResult(e) ? '<span class="badge ok">Ergebnis</span>' : '<span class="badge open">Anmeldung</span>'}</td>
      <td class="actions">
        <button class="icon-btn ${e.locked ? 'on' : ''}" data-act="lock" title="${e.locked ? 'Gesperrt – klicken zum Entsperren' : 'Gegen Änderungen sperren (Kartenschutz)'}">${e.locked ? ICON_LOCK : ICON_UNLOCK}</button>
        <button class="icon-btn" data-act="edit" title="Bearbeiten">${ICON_EDIT}</button>
        <button class="icon-btn" data-act="del" title="Löschen">${ICON_DEL}</button>
      </td></tr>`).join('')}</tbody></table>`;
}
$('#entryTableWrap').addEventListener('click', e => {
  const th = e.target.closest('th[data-key]');
  if (th) {
    const k = th.dataset.key;
    entrySort = entrySort.key === k ? { key: k, dir: -entrySort.dir } : { key: k, dir: ['ringe', 'punkte', 'lfd', 'z10', 'z9'].includes(k) ? -1 : 1 };
    renderEntries();
    return;
  }
  const btn = e.target.closest('button[data-act]');
  const tr = e.target.closest('tr[data-id]');
  if (!tr) return;
  const id = tr.dataset.id;
  if (btn) {
    if (btn.dataset.act === 'calc') { const en = D.entries.find(x => x.id === id); if (en) { if (calcPop && calcPop.dataset.id === id) { closeCalc(); return; } openCalc(btn, enriched(en)); calcPop.dataset.id = id; } return; }
    if (btn.dataset.act === 'lock') toggleLock(id);
    if (btn.dataset.act === 'edit') editEntry(id);
    if (btn.dataset.act === 'del') deleteEntry(id);
  }
});
$('#entryTableWrap').addEventListener('dblclick', e => { const tr = e.target.closest('tr[data-id]'); if (tr && !e.target.closest('button')) editEntry(tr.dataset.id); });
['#eSearch', '#eDisz', '#eStatus'].forEach(id => $(id).addEventListener('input', renderEntries));

function renderStats() {
  const all = D.entries;
  const done = all.filter(hasResult);
  const sumE = all.reduce((s, e) => s + (+e.einlage || 0), 0);
  const persons = new Set(all.map(e => e.nr)).size;
  const cards = [
    { v: all.length, l: 'Starts gesamt' },
    { v: persons, l: 'Schützen' },
    ...S().disziplinen.map(d => ({ v: all.filter(e => e.disziplin === d.code).length, l: `Starts ${d.code}` })),
    { v: all.length - done.length, l: 'ohne Ergebnis' },
    { v: fmtEuro(sumE), l: 'Einlagen' }
  ];
  $('#stats').innerHTML = cards.map(c => `<div class="stat"><div class="v">${c.v}</div><div class="l">${esc(c.l)}</div></div>`).join('');
}

/* =========================================================
   MITGLIEDER
   ========================================================= */
const NEW_VEREIN = '__neu__';
function normText(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
/* Gleicher Vor- und Nachname (Groß-/Kleinschreibung und Leerzeichen egal) und gleiches Geburtsdatum */
function findeDoppelte(rec) {
  if (!rec.geb) return [];
  const k = s => normText(s).replace(/ /g, '');
  const vn = k(rec.vorname), nn = k(rec.nachname);
  return D.members.filter(x => k(x.vorname) === vn && k(x.nachname) === nn && String(x.geb || '') === rec.geb);
}
/* Nächste freie Gastnummer G001, G002, … für Schützen ohne Ausweisnummer */
function naechsteGastNr() {
  const belegt = new Set([...D.members.map(x => String(x.nr)), ...D.entries.map(e => String(e.nr))]);
  let i = 1;
  while (belegt.has('G' + String(i).padStart(3, '0'))) i++;
  return 'G' + String(i).padStart(3, '0');
}
function memberDialog(m, title) {
  const isNew = !m.nr || !memberIdx.has(String(m.nr));
  const orig = m.nr;
  const vereine = alleVereine();
  const body = document.createElement('div');
  body.innerHTML = `
    <div class="map-grid">
      <label class="f">Ausweis-/Schützennr.<input id="mdNr" value="${esc(m.nr || '')}" placeholder="leer = automatisch"></label>
      <label class="f">Vorname*<input id="mdVor" value="${esc(m.vorname || '')}"></label>
      <label class="f">Nachname*<input id="mdNach" value="${esc(m.nachname || '')}"></label>
      <label class="f">Geburtsdatum<input id="mdGeb" type="date" value="${esc(/^\d{4}-\d{2}-\d{2}$/.test(m.geb || '') ? m.geb : '')}"></label>
      <label class="f">Geschlecht<select id="mdG"><option value="M">M</option><option value="W">W</option></select></label>
      <label class="f">Verein*<select id="mdVereinSel"><option value="">Bitte wählen …</option>${vereine.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('')}<option value="${NEW_VEREIN}">＋ Neuer Verein …</option></select></label>
      <label class="f hidden" id="mdVereinNewWrap">Neuer Verein*<input id="mdVereinNew" placeholder="Name des neuen Vereins"></label>
    </div>
    <p class="muted small" style="margin:0">Ohne Ausweisnummer wird automatisch eine Gastnummer vergeben (G001, G002, …).</p>`;
  body.querySelector('#mdG').value = m.geschlecht === 'W' ? 'W' : 'M';
  const vSel = body.querySelector('#mdVereinSel'), vNew = body.querySelector('#mdVereinNew'), vWrap = body.querySelector('#mdVereinNewWrap');
  if (m.verein && !vereine.includes(m.verein)) { vSel.value = NEW_VEREIN; vNew.value = m.verein; } else vSel.value = m.verein || '';
  const syncVerein = () => { vWrap.classList.toggle('hidden', vSel.value !== NEW_VEREIN); };
  vSel.onchange = () => { syncVerein(); if (vSel.value === NEW_VEREIN) vNew.focus(); };
  syncVerein();
  const vereinWert = () => vSel.value === NEW_VEREIN ? vNew.value.trim().replace(/\s+/g, ' ') : vSel.value;
  return openDialog({
    title: title || (isNew ? 'Mitglied hinzufügen' : 'Mitglied bearbeiten'),
    body,
    buttons: [
      { label: 'Abbrechen', value: null },
      {
        label: 'Speichern', primary: true, value: 'ok',
        validate: () => {
          const nr = $('#mdNr').value.trim(), vn = $('#mdVor').value.trim(), nn = $('#mdNach').value.trim();
          if (!vn || !nn) { toast('Vorname und Nachname sind Pflichtfelder.', true); return false; }
          if (!vSel.value) { toast('Bitte einen Verein auswählen oder einen neuen anlegen.', true); vSel.focus(); return false; }
          if (nr && nr !== String(orig || '') && memberIdx.has(nr)) { toast('Diese Nummer ist bereits vergeben.', true); return false; }
          if (vSel.value === NEW_VEREIN && !vereinWert()) { toast('Bitte den Namen des neuen Vereins eingeben.', true); vNew.focus(); return false; }
          return true;
        }
      }
    ]
  }).then(async v => {
    if (v !== 'ok') return null;
    let verein = vereinWert();
    const gleich = vereine.find(x => normText(x) === normText(verein));
    if (gleich) verein = gleich; // vorhandene Schreibweise übernehmen
    const rec = {
      nr: $('#mdNr').value.trim(), vorname: $('#mdVor').value.trim(), nachname: $('#mdNach').value.trim(),
      geb: $('#mdGeb').value || (isNew ? '' : (m.geb || '')), geschlecht: $('#mdG').value, verein
    };
    if (isNew) {
      const dups = findeDoppelte(rec);
      if (dups.length) {
        const liste = dups.map(d => `<li><b>${esc(memberLabel(d))}</b> (Nr. ${esc(d.nr)}${d.verein ? ', ' + esc(d.verein) : ''})</li>`).join('');
        const ok = await confirmDlg('Schütze bereits vorhanden',
          `Es gibt bereits ${dups.length === 1 ? 'einen Schützen' : dups.length + ' Schützen'} mit gleichem Namen und Geburtsdatum (${esc(fmtDate(rec.geb))}):<ul style="margin:8px 0 8px 18px;padding:0">${liste}</ul>Soll der Schütze trotzdem angelegt werden?`,
          'Trotzdem anlegen');
        if (!ok) return memberDialog(rec, title); // zurück zum Formular, Eingaben bleiben erhalten
      }
    }
    if (!rec.nr) rec.nr = naechsteGastNr();
    if (!isNew) {
      const ex = memberIdx.get(String(orig));
      Object.assign(ex, rec);
      syncEntriesFromMember(ex, String(orig));
    } else D.members.push(rec);
    rebuildMemberIdx();
    save();
    toast(isNew ? 'Mitglied angelegt.' : 'Mitglied gespeichert.');
    return memberIdx.get(rec.nr);
  });
}
/* Stammdaten in nicht gesperrte Starts übernehmen (in Excel per SVERWEIS automatisch) */
function syncEntriesFromMember(m, oldNr) {
  let n = 0;
  D.entries.forEach(e => {
    if (String(e.nr) === String(oldNr || m.nr) && !e.locked) {
      Object.assign(e, { nr: m.nr, vorname: m.vorname, nachname: m.nachname, verein: m.verein, geschlecht: m.geschlecht, geb: m.geb });
      n++;
    }
  });
  return n;
}

let memberSort = { key: 'nachname', dir: 1 };
function renderMembers() {
  fillSelect($('#mVerein'), alleVereine(), { all: 'Alle Vereine' });
  const q = $('#mSearch').value.trim().toLowerCase();
  const vf = $('#mVerein').value;
  let list = D.members.filter(m => {
    if (vf && m.verein !== vf) return false;
    if (q) { const hay = `${m.nr} ${m.vorname} ${m.nachname} ${m.verein} ${fmtDate(m.geb)} ${m.geb || ''}`.toLowerCase(); if (!q.split(/\s+/).every(p => hay.includes(p))) return false; }
    return true;
  });
  const { key, dir } = memberSort;
  list.sort((a, b) => collator.compare(String(a[key] || ''), String(b[key] || '')) * dir || collator.compare(a.vorname || '', b.vorname || ''));
  $('#memberCount').textContent = `${D.members.length} Mitglieder`;
  const wrap = $('#memberTableWrap');
  if (!D.members.length) {
    wrap.innerHTML = '<div class="empty">Noch keine Mitglieder vorhanden.<br>Importiere eine CSV- oder Excel-Datei mit den Spalten Schützennummer, Vorname, Nachname, Geburtsdatum, Geschlecht, Verein.</div>';
    return;
  }
  const shown = list.slice(0, 1000);
  const cols = [['nr', 'Nummer'], ['nachname', 'Nachname'], ['vorname', 'Vorname'], ['geb', 'Geburtsdatum'], ['geschlecht', 'M/W'], ['verein', 'Verein']];
  const starts = new Map();
  D.entries.forEach(e => starts.set(String(e.nr), (starts.get(String(e.nr)) || 0) + 1));
  wrap.innerHTML = `<table class="data"><thead><tr>${cols.map(([k, l]) => `<th class="sortable" data-key="${k}">${l}${memberSort.key === k ? (memberSort.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}<th>Klasse ${esc(S().jahr)}</th><th class="num">Starts</th><th></th></tr></thead><tbody>${
    shown.map(m => `<tr data-nr="${esc(m.nr)}"><td>${esc(m.nr)}</td><td><b>${esc(m.nachname)}</b></td><td>${esc(m.vorname)}</td><td>${esc(fmtDate(m.geb))}</td><td>${esc(m.geschlecht)}</td><td>${esc(m.verein)}</td><td>${esc(klasseFuer(m.geb))}</td><td class="num">${starts.get(String(m.nr)) || ''}</td>
    <td class="actions"><button class="btn small" data-act="start" title="In der Erfassung auswählen">Start erfassen</button><button class="icon-btn" data-act="edit" title="Bearbeiten">${ICON_EDIT}</button><button class="icon-btn" data-act="del" title="Löschen">${ICON_DEL}</button></td></tr>`).join('')
  }</tbody></table>${list.length > shown.length ? `<div class="empty">${list.length - shown.length} weitere – bitte Suche verwenden.</div>` : ''}`;
}
$('#memberTableWrap').addEventListener('click', async e => {
  const th = e.target.closest('th[data-key]');
  if (th) { const k = th.dataset.key; memberSort = memberSort.key === k ? { key: k, dir: -memberSort.dir } : { key: k, dir: 1 }; renderMembers(); return; }
  const btn = e.target.closest('button[data-act]');
  const tr = e.target.closest('tr[data-nr]');
  if (!btn || !tr) return;
  const m = memberIdx.get(tr.dataset.nr);
  if (!m) return;
  if (btn.dataset.act === 'edit') { if (await memberDialog(Object.assign({}, m))) { renderMembers(); renderEntries(); } }
  if (btn.dataset.act === 'start') { showView('erfassung'); resetForm(); pickMember(m); }
  if (btn.dataset.act === 'del') {
    const n = D.entries.filter(x => String(x.nr) === String(m.nr)).length;
    if (!(await confirmDlg('Mitglied löschen', `<b>${esc(memberLabel(m))}</b> (${esc(m.nr)}) löschen?${n ? `<br><br>Die ${n} erfassten Start(s) bleiben erhalten.` : ''}`, 'Löschen', true))) return;
    D.members = D.members.filter(x => x !== m);
    rebuildMemberIdx(); save(); renderMembers();
  }
});
$('#mSearch').addEventListener('input', renderMembers);
$('#mVerein').addEventListener('change', renderMembers);
$('#btnAddMember').onclick = async () => { if (await memberDialog({})) renderMembers(); };
$('#btnClearMembers').onclick = async () => {
  if (!D.members.length) return;
  if (!(await confirmDlg('Alle Mitglieder löschen', `Alle ${D.members.length} Mitglieder löschen? Erfasste Starts bleiben erhalten.`, 'Alle löschen', true))) return;
  D.members = []; rebuildMemberIdx(); save(); renderMembers();
};
$('#btnExportMembers').onclick = () => {
  const rows = D.members.map(m => ({ Schützennummer: m.nr, Vorname: m.vorname, Nachname: m.nachname, Geburtsdatum: fmtDate(m.geb), Geschlecht: m.geschlecht, Verein: m.verein }));
  const ws = XLSX.utils.json_to_sheet(rows, { header: ['Schützennummer', 'Vorname', 'Nachname', 'Geburtsdatum', 'Geschlecht', 'Verein'] });
  ws['!cols'] = [{ wch: 15 }, { wch: 15 }, { wch: 18 }, { wch: 12 }, { wch: 10 }, { wch: 32 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Mitglieder');
  XLSX.writeFile(wb, 'Mitglieder.xlsx');
};

/* ---------- Import ---------- */
const FIELD_DEFS = [
  { key: 'nr', label: 'Schützennummer', req: true, syn: ['schuetzennummer', 'schutzennummer', 'schuetzennr', 'ausweisnr', 'ausweisnummer', 'auswnr', 'mitgliedsnummer', 'mitgliedsnr', 'mitgliednr', 'passnummer', 'passnr', 'nummer', 'nr', 'id'] },
  { key: 'vorname', label: 'Vorname', req: true, syn: ['vorname', 'firstname'] },
  { key: 'nachname', label: 'Nachname', req: true, syn: ['nachname', 'familienname', 'name', 'lastname'] },
  { key: 'geb', label: 'Geburtsdatum', syn: ['geburtsdatum', 'gebdatum', 'geboren', 'geburtstag', 'gebdat', 'jahrgang', 'birthday'] },
  { key: 'geschlecht', label: 'Geschlecht', syn: ['geschlecht', 'mw', 'sex', 'gender'] },
  { key: 'verein', label: 'Verein', syn: ['verein', 'vereinsname', 'club'] }
];
const normH = s => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]/g, '');

function decodeText(buf) {
  const bytes = new Uint8Array(buf);
  if (bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) return new TextDecoder('utf-8').decode(bytes.subarray(3));
  if (bytes[0] === 0xFF && bytes[1] === 0xFE) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch (e) { return new TextDecoder('windows-1252').decode(bytes); }
}
function parseCSV(text) {
  const firstLine = text.split(/\r?\n/).find(l => l.trim()) || '';
  const cand = [';', ',', '\t', '|'];
  const delim = cand.reduce((best, d) => (firstLine.split(d).length > firstLine.split(best).length ? d : best), ';');
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); rows.push(row); row = []; cur = '';
    } else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => String(x).trim() !== ''));
}
async function readTableFile(file) {
  const buf = await file.arrayBuffer();
  if (/\.(csv|txt)$/i.test(file.name)) return parseCSV(decodeText(buf));
  const wb = XLSX.read(buf, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }).filter(r => r.some(x => String(x).trim() !== ''));
}
function excelSerialToIso(n) {
  const ms = Math.round((n - 25569) * 86400000); // 25569 = 1970-01-01
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}
function parseDateValue(v) {
  if (v == null || v === '') return '';
  if (v instanceof Date) return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
  if (typeof v === 'number') {
    if (v >= 1880 && v <= 2100 && Number.isInteger(v)) return String(v);
    if (v > 0 && v < 80000) return excelSerialToIso(v);
    return '';
  }
  const s = String(v).trim();
  let m;
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  if ((m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/.exec(s))) {
    let y = +m[3];
    if (m[3].length === 2) y += (y > (new Date().getFullYear() % 100) ? 1900 : 2000);
    return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  if ((m = /^(\d{4})$/.exec(s))) return m[1];
  if (/^\d+([.,]\d+)?$/.test(s)) return parseDateValue(parseNum(s));
  return '';
}
function normGeschlecht(v) {
  const s = String(v || '').trim().toLowerCase();
  if (!s) return '';
  if (/^(m|männlich|maennlich|mann|herr|male|h)/.test(s)) return 'M';
  if (/^(w|weiblich|frau|dame|female|f)/.test(s)) return 'W';
  return s.charAt(0).toUpperCase();
}
function cellStr(v) {
  if (v == null) return '';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(v);
  return String(v).trim();
}

$('#btnImport').onclick = () => { $('#importFile').value = ''; $('#importFile').click(); };
$('#importFile').addEventListener('change', async () => {
  const file = $('#importFile').files[0];
  if (!file) return;
  let rows;
  try { rows = await readTableFile(file); }
  catch (e) { console.error(e); toast('Datei konnte nicht gelesen werden: ' + e.message, true); return; }
  if (!rows.length) { toast('Die Datei enthält keine Daten.', true); return; }
  importDialog(file.name, rows);
});

function detectHeader(rows) {
  let best = { row: -1, map: {}, score: 0 };
  for (let r = 0; r < Math.min(rows.length, 10); r++) {
    const map = {}; let score = 0;
    rows[r].forEach((h, ci) => {
      const n = normH(h);
      if (!n) return;
      for (const f of FIELD_DEFS) {
        if (map[f.key] != null) continue;
        if (f.syn.includes(n) || f.syn.some(s => s.length > 4 && n.startsWith(s))) { map[f.key] = ci; score++; break; }
      }
    });
    if (score > best.score) best = { row: r, map, score };
  }
  if (best.score < 2) {
    // Keine Überschrift erkannt: Reihenfolge wie Testdatei annehmen
    return { row: -1, map: { nr: 0, vorname: 1, nachname: 2, geb: 3, geschlecht: 4, verein: 5 } };
  }
  return best;
}

async function importDialog(fname, rows) {
  const det = detectHeader(rows);
  const ncols = Math.max(...rows.slice(0, 50).map(r => r.length));
  const headers = det.row >= 0 ? rows[det.row].map((h, i) => cellStr(h) || `Spalte ${i + 1}`) : Array.from({ length: ncols }, (_, i) => `Spalte ${i + 1}`);
  const dataRows = rows.slice(det.row + 1);
  const body = document.createElement('div');
  body.innerHTML = `
    <p style="margin-top:0"><b>${esc(fname)}</b>: ${dataRows.length} Datenzeilen gefunden. Bitte prüfe die Zuordnung der Spalten.</p>
    <div class="map-grid">${FIELD_DEFS.map(f => `<label class="f">${f.label}${f.req ? '*' : ''}<select data-field="${f.key}"><option value="">– nicht vorhanden –</option>${headers.map((h, i) => `<option value="${i}">${esc(h)}</option>`).join('')}</select></label>`).join('')}</div>
    <div class="radio-row">
      <label class="check"><input type="radio" name="impMode" value="merge" checked> Ergänzen und vorhandene aktualisieren (nach Nummer)</label>
      <label class="check"><input type="radio" name="impMode" value="replace"> Alle bisherigen Mitglieder ersetzen</label>
    </div>
    <div id="impSummary" class="muted small" style="margin-bottom:8px"></div>
    <div class="table-wrap" style="max-height:260px" id="impPreview"></div>`;
  FIELD_DEFS.forEach(f => { const s = body.querySelector(`[data-field="${f.key}"]`); if (det.map[f.key] != null) s.value = String(det.map[f.key]); });

  const mapped = () => {
    const map = {};
    body.querySelectorAll('[data-field]').forEach(s => { if (s.value !== '') map[s.dataset.field] = +s.value; });
    const out = [], skipped = [];
    dataRows.forEach((r, i) => {
      const g = k => (map[k] != null ? r[map[k]] : '');
      const rec = { nr: cellStr(g('nr')), vorname: cellStr(g('vorname')), nachname: cellStr(g('nachname')), geb: parseDateValue(g('geb')), geschlecht: normGeschlecht(g('geschlecht')), verein: cellStr(g('verein')) };
      if (!rec.nr || (!rec.nachname && !rec.vorname)) skipped.push(i); else out.push(rec);
    });
    return { map, out, skipped };
  };
  const refresh = () => {
    const { map, out, skipped } = mapped();
    const mode = body.querySelector('[name=impMode]:checked').value;
    const missing = FIELD_DEFS.filter(f => f.req && map[f.key] == null).map(f => f.label);
    const seen = new Set(); let dup = 0;
    out.forEach(m => { if (seen.has(m.nr)) dup++; seen.add(m.nr); });
    const upd = mode === 'merge' ? out.filter(m => memberIdx.has(m.nr)).length : 0;
    const noDate = out.filter(m => !m.geb).length;
    body.querySelector('#impSummary').innerHTML = missing.length
      ? `<span class="badge err">Bitte zuordnen: ${esc(missing.join(', '))}</span>`
      : `${out.length} gültige Datensätze${mode === 'merge' ? ` · ${out.length - upd} neu · ${upd} werden aktualisiert` : ` · ersetzt ${D.members.length} bisherige`}${skipped.length ? ` · ${skipped.length} Zeilen ohne Nummer/Name werden übersprungen` : ''}${dup ? ` · <span class="badge err">${dup} doppelte Nummern (letzte gilt)</span>` : ''}${noDate ? ` · <span class="badge open">${noDate} ohne gültiges Geburtsdatum</span>` : ''}`;
    body.querySelector('#impPreview').innerHTML = `<table class="data"><thead><tr><th>Nummer</th><th>Vorname</th><th>Nachname</th><th>Geburtsdatum</th><th>M/W</th><th>Verein</th><th>Klasse ${esc(S().jahr)}</th></tr></thead><tbody>${out.slice(0, 15).map(m => `<tr><td>${esc(m.nr)}</td><td>${esc(m.vorname)}</td><td>${esc(m.nachname)}</td><td>${esc(fmtDate(m.geb))}</td><td>${esc(m.geschlecht)}</td><td>${esc(m.verein)}</td><td>${esc(klasseFuer(m.geb))}</td></tr>`).join('')}</tbody></table>${out.length > 15 ? `<div class="muted small" style="padding:6px 9px">… und ${out.length - 15} weitere</div>` : ''}`;
    return missing.length === 0 && out.length > 0;
  };
  body.addEventListener('change', refresh);
  setTimeout(refresh, 0);

  const res = await openDialog({
    title: 'Mitglieder importieren', body,
    buttons: [{ label: 'Abbrechen', value: null }, { label: 'Importieren', primary: true, value: 'ok', validate: () => { const ok = refresh(); if (!ok) toast('Bitte Pflichtfelder zuordnen.', true); return ok; } }]
  });
  if (res !== 'ok') return;
  const { out } = mapped();
  const mode = body.querySelector('[name=impMode]:checked').value;
  let added = 0, updated = 0;
  if (mode === 'replace') {
    const m = new Map(); out.forEach(r => m.set(r.nr, r));
    D.members = Array.from(m.values()); added = D.members.length;
  } else {
    out.forEach(r => {
      const ex = memberIdx.get(r.nr);
      if (ex) { Object.assign(ex, Object.fromEntries(Object.entries(r).filter(([, v]) => v !== ''))); updated++; }
      else { D.members.push(r); memberIdx.set(r.nr, r); added++; }
    });
  }
  rebuildMemberIdx();
  let synced = 0;
  D.members.forEach(m => { synced += syncEntriesFromMember(m); });
  save();
  renderMembers(); renderEntries();
  toast(`Import abgeschlossen: ${added} neu, ${updated} aktualisiert${synced ? `, ${synced} Starts angepasst` : ''}.`);
}

/* =========================================================
   BERICHTE
   ========================================================= */
const REPORTS = [
  { id: 'ringe', name: 'Ergebnisliste Ringe', desc: 'Ringe absteigend, bei Gleichstand 10er, dann 9er' },
  { id: 'punkte', name: 'Ergebnisliste Punkte', desc: 'Punkte = Teiler / Teilerfaktor + Wert − Ringe, aufsteigend' },
  { id: 'teilnehmer', name: 'Teilnehmerübersicht', desc: 'Nach Disziplin und Ringergebnis sortiert' },
  { id: 'mannschaft', name: 'Mannschaftswertung', desc: 'Summe der besten Schützen je Verein' },
  { id: 'einlagen', name: 'Einlagen / Kasse', desc: 'Starts und Einlagen je Verein' },
  { id: 'sieger', name: 'Siegerliste / Ehrungen', desc: 'Stadtmeister, beste Schüler, Jugend, Junioren, Dame/Herr, Vereine, Jüngste/Älteste' }
];
let currentReport = 'ringe';
function renderReportList() {
  $('#reportList').innerHTML = REPORTS.map(r => `<button data-r="${r.id}" class="${r.id === currentReport ? 'active' : ''}"><b>${esc(r.name)}</b><span class="d">${esc(r.desc)}</span></button>`).join('');
}
$('#reportList').addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) { currentReport = b.dataset.r; renderReport(); } });
['#rDisz', '#rMW', '#rVerein', '#rGroup', '#rTeamBase', '#rTeamInc', '#rSiegerBase'].forEach(id => $(id).addEventListener('change', renderReport));

/* Klassen-Filter mit Mehrfachauswahl */
let reportKlassen = new Set();
function renderKlassenFilter() {
  const names = klassenNamen();
  reportKlassen = new Set(names.filter(n => reportKlassen.has(n))); // Reihenfolge wie in den Einstellungen
  const sel = [...reportKlassen];
  $('#rKlasse .msel-txt').textContent = !sel.length ? 'Alle' : sel.length <= 3 ? sel.join(', ') : `${sel.length} Klassen`;
  $('#rKlasse').title = sel.length ? sel.join(', ') : 'Alle Klassen';
  $('#rKlassePanel').innerHTML = `<label class="check msel-all"><input type="checkbox" data-all ${sel.length ? '' : 'checked'}> Alle</label>` +
    names.map(n => `<label class="check"><input type="checkbox" value="${esc(n)}" ${reportKlassen.has(n) ? 'checked' : ''}> ${esc(n)}</label>`).join('');
}
function toggleKlassenPanel(open) {
  const p = $('#rKlassePanel'), o = open !== undefined ? open : p.classList.contains('hidden');
  p.classList.toggle('hidden', !o); $('#rKlasse').setAttribute('aria-expanded', String(o));
}
$('#rKlasse').addEventListener('click', () => toggleKlassenPanel());
$('#rKlassePanel').addEventListener('change', e => {
  const cb = e.target; if (cb.type !== 'checkbox') return;
  if (cb.hasAttribute('data-all')) reportKlassen.clear();
  else if (cb.checked) reportKlassen.add(cb.value); else reportKlassen.delete(cb.value);
  renderReport();
});
document.addEventListener('mousedown', e => { if (!e.target.closest('#rKlasseWrap')) toggleKlassenPanel(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#rKlassePanel').classList.contains('hidden')) { toggleKlassenPanel(false); $('#rKlasse').focus(); } });

function reportFilters() {
  return { siegerBase: $('#rSiegerBase').value, disz: $('#rDisz').value, klassen: [...reportKlassen], mw: $('#rMW').value, verein: $('#rVerein').value, group: $('#rGroup').checked, teamBase: $('#rTeamBase').value, teamInc: $('#rTeamInc').checked };
}
function filterText(f, skip = []) {
  const p = [];
  if (f.disz && !skip.includes('disz')) p.push(diszName(f.disz));
  if (f.klassen.length && !skip.includes('klasse')) p.push((f.klassen.length > 1 ? 'Klassen ' : 'Klasse ') + f.klassen.join(', '));
  if (f.mw && !skip.includes('mw')) p.push(f.mw === 'M' ? 'männlich' : 'weiblich');
  if (f.verein && !skip.includes('verein')) p.push(f.verein);
  return p.join(' · ');
}
function applyFilter(list, f, skip = []) {
  return list.filter(e => (!f.disz || skip.includes('disz') || e.disziplin === f.disz) && (!f.klassen.length || skip.includes('klasse') || f.klassen.includes(e.klasse)) &&
    (!f.mw || skip.includes('mw') || e.geschlecht === f.mw) && (!f.verein || skip.includes('verein') || e.verein === f.verein));
}
function klassenOrder(k) { const i = klassenNamen().indexOf(k); return i < 0 ? 999 : i; }
function diszOrder(d) { const i = S().disziplinen.findIndex(x => x.code === d); return i < 0 ? 999 : i; }

const COLS = {
  platz: { label: 'Pl.', align: 'right', w: 10, get: e => e.platz ? e.platz + '.' : '' },
  lfd: { label: 'Nr.', align: 'right', w: 10, get: e => e.lfd },
  nr: { label: 'Ausweis', w: 20, get: e => e.nr },
  name: { label: 'Name', get: e => e.nachname, bold: true },
  vorname: { label: 'Vorname', get: e => e.vorname },
  verein: { label: 'Verein', get: e => e.verein },
  mw: { label: 'M/W', w: 10, get: e => e.geschlecht },
  klasse: { label: 'Klasse', w: 20, get: e => e.klasse },
  disz: { label: 'Disz.', w: 11, get: e => e.disziplin },
  karte: { label: 'Karte', align: 'right', w: 13, get: e => e.karte },
  ringe: { label: 'Ringe', align: 'right', w: 14, get: e => fmtNum(e.ringe, 3), bold: true },
  teiler: { label: 'Teiler', align: 'right', w: 14, get: e => fmtNum(e.teiler, 3) },
  z10: { label: '10er', align: 'right', w: 10, get: e => fmtNum(e.z10) },
  z9: { label: '9er', align: 'right', w: 10, get: e => fmtNum(e.z9) },
  punkte: { label: 'Punkte', align: 'right', w: 15, get: e => fmtNum(e.punkte) },
  einlage: { label: 'Einlage', align: 'right', w: 16, get: e => fmtEuro(e.einlage) }
};
function cols(keys, boldKey) { return keys.map(k => Object.assign({ key: k }, COLS[k], boldKey ? { bold: k === boldKey || k === 'name' } : {})); }

function groupBy(list, keyFn, sortFn) {
  const m = new Map();
  list.forEach(e => { const k = keyFn(e); if (!m.has(k)) m.set(k, []); m.get(k).push(e); });
  return Array.from(m.entries()).sort((a, b) => sortFn(a[0], b[0]));
}
const sortDK = (a, b) => { const [da, ka] = a.split('|'), [db, kb] = b.split('|'); return diszOrder(da) - diszOrder(db) || klassenOrder(ka) - klassenOrder(kb); };

function buildReport(id, f) {
  const all = D.entries.map(enriched);
  const rep = { title: REPORTS.find(r => r.id === id).name, filter: filterText(f), sections: [] };

  if (id === 'ringe' || id === 'punkte') {
    const cmp = id === 'ringe' ? cmpRinge : cmpPunkte;
    const list = applyFilter(all, f).filter(hasResult);
    const keys = id === 'ringe'
      ? ['platz', 'name', 'vorname', 'verein', 'klasse', 'disz', 'ringe', 'teiler', 'z10', 'z9', 'punkte']
      : ['platz', 'name', 'vorname', 'verein', 'klasse', 'disz', 'punkte', 'teiler', 'ringe', 'z10', 'z9'];
    const c = cols(keys, id === 'ringe' ? 'ringe' : 'punkte');
    if (f.group) {
      // Für Punkte nur nach Disziplin trennen (Excel: "Adler"-Wertung), für Ringe nach Disziplin und Klasse
      // Mehrere gewählte Klassen werden gemeinsam gewertet
      const joint = f.klassen.length > 1 ? f.klassen.join(' + ') : null;
      const keyFn = id === 'ringe' ? e => e.disziplin + '|' + (joint || e.klasse) : e => e.disziplin + '|';
      groupBy(list, keyFn, sortDK).forEach(([k, l]) => {
        const [d, kl] = k.split('|');
        rep.sections.push({ heading: diszName(d) + (kl ? (kl === joint ? ' – Klassen ' : ' – Klasse ') + kl : ''), columns: c, rows: ranked(l, cmp) });
      });
    } else rep.sections.push({ columns: c, rows: ranked(list, cmp) });
    if (!list.length) rep.empty = 'Keine Ergebnisse für diese Auswahl vorhanden.';
  }

  if (id === 'teilnehmer') {
    const list = applyFilter(all, f).sort((a, b) => diszOrder(a.disziplin) - diszOrder(b.disziplin) ||
      (hasResult(b) - hasResult(a)) || (hasResult(a) ? cmpRinge(a, b) : collator.compare(a.nachname, b.nachname)));
    rep.sections.push({ columns: cols(['lfd', 'nr', 'name', 'vorname', 'verein', 'mw', 'klasse', 'disz', 'karte', 'ringe', 'teiler', 'z10', 'z9', 'punkte'], 'ringe'), rows: list });
    rep.landscape = true;
    if (!list.length) rep.empty = 'Keine Starts für diese Auswahl vorhanden.';
  }

  if (id === 'mannschaft') {
    rep.filter = filterText(f, ['verein']);
    const base = f.teamBase;
    const cmp = base === 'ringe' ? cmpRinge : cmpPunkte;
    const list = applyFilter(all, f, ['verein']).filter(hasResult);
    const diszs = S().disziplinen.filter(d => !f.disz || d.code === f.disz);
    diszs.forEach(d => {
      const n = +d.mannschaft || 0;
      if (!n) return;
      const teams = groupBy(list.filter(e => e.disziplin === d.code && e.verein), e => e.verein, collator.compare).map(([verein, l]) => {
        const best = l.slice().sort(cmp).slice(0, n);
        const sum = best.reduce((s, e) => s + (base === 'ringe' ? e.ringe : e.punkte), 0);
        return { verein, best, sum: Math.round(sum), complete: best.length >= n, z10: best.reduce((s, e) => s + z(e.z10), 0), z9: best.reduce((s, e) => s + z(e.z9), 0) };
      }).filter(t => (f.teamInc || t.complete) && (!f.verein || t.verein === f.verein || !f.verein));
      const tc = (a, b) => (b.complete - a.complete) || (base === 'ringe' ? b.sum - a.sum : a.sum - b.sum) || (b.z10 - a.z10) || (b.z9 - a.z9);
      teams.sort(tc);
      let p = 0;
      teams.forEach((t, i) => { if (!t.complete) { t.platz = ''; return; } if (i === 0 || tc(teams[i - 1], t) !== 0) p = i + 1; t.platz = p; });
      const rows = [];
      teams.filter(t => !f.verein || t.verein === f.verein).forEach(t => {
        rows.push({ _cls: 'team-sum', c: [t.platz ? t.platz + '.' : '–', t.verein + (t.complete ? '' : ` (unvollständig, ${t.best.length} von ${n})`), '', fmtNum(t.sum), ''] });
        t.best.forEach(e => rows.push({ _cls: 'team-member', c: ['', `   ${e.nachname}, ${e.vorname}`, e.klasse, base === 'ringe' ? fmtNum(e.ringe, 3) : fmtNum(e.punkte), base === 'ringe' ? `${fmtNum(e.z10)} / ${fmtNum(e.z9)}` : `${fmtNum(e.ringe, 3)} R / ${fmtNum(e.teiler, 3)} T`] }));
      });
      rep.sections.push({
        heading: `${d.name} – beste ${n} je Verein, Wertung nach ${base === 'ringe' ? 'Ringen' : 'Punkten'}`,
        columns: [{ label: 'Pl.', align: 'right', w: 12 }, { label: 'Verein / Schütze' }, { label: 'Klasse', w: 24 }, { label: base === 'ringe' ? 'Ringe' : 'Punkte', align: 'right', w: 20 }, { label: base === 'ringe' ? '10er / 9er' : 'Ringe / Teiler', align: 'right', w: 38 }],
        raw: true, rows,
        empty: rows.length ? null : 'Keine Mannschaft für diese Disziplin.'
      });
    });
    if (!diszs.length) rep.empty = 'Keine Disziplin gewählt.';
  }

  if (id === 'einlagen') {
    const list = applyFilter(all, f);
    const rows = groupBy(list, e => e.verein || '(ohne Verein)', collator.compare).map(([v, l]) => {
      const by = S().disziplinen.map(d => l.filter(e => e.disziplin === d.code).length);
      return { c: [v, ...by.map(String), String(l.length), fmtEuro(l.reduce((s, e) => s + (+e.einlage || 0), 0))] };
    });
    const tot = S().disziplinen.map(d => list.filter(e => e.disziplin === d.code).length);
    rows.push({ _cls: 'team-sum', c: ['Summe', ...tot.map(String), String(list.length), fmtEuro(list.reduce((s, e) => s + (+e.einlage || 0), 0))] });
    rep.sections.push({
      columns: [{ label: 'Verein' }, ...S().disziplinen.map(d => ({ label: d.code, align: 'right', w: 16 })), { label: 'Starts', align: 'right', w: 18 }, { label: 'Einlagen', align: 'right', w: 28 }],
      raw: true, rows
    });
    const kl = groupBy(list, e => e.klasse, (a, b) => klassenOrder(a) - klassenOrder(b)).map(([k, l]) => ({ c: [k, ...S().disziplinen.map(d => String(l.filter(e => e.disziplin === d.code).length)), String(l.length), fmtEuro(l.reduce((s, e) => s + (+e.einlage || 0), 0))] }));
    rep.sections.push({
      heading: 'Nach Klassen',
      columns: [{ label: 'Klasse' }, ...S().disziplinen.map(d => ({ label: d.code, align: 'right', w: 16 })), { label: 'Starts', align: 'right', w: 18 }, { label: 'Einlagen', align: 'right', w: 28 }],
      raw: true, rows: kl
    });
    if (!list.length) rep.empty = 'Keine Starts für diese Auswahl vorhanden.';
  }
  if (id === 'sieger') buildSieger(all, f, rep);
  return rep;
}

/* Siegerliste: Klassengruppen werden über die Klassennamen erkannt */
const SIEGER_GRUPPEN = [
  { key: 'schueler', label: 'Schüler', re: /^(schlr|sch(ü|ue)l)/i },
  { key: 'jugend', label: 'Jugend', re: /^jug/i },
  { key: 'junioren', label: 'Junioren', re: /^jun/i },
  { key: 'hm', label: 'mit Hilfsmittel', re: /^(hm|hilfsmittel)$/i }
];
function klassenGruppe(kl) { const g = SIEGER_GRUPPEN.find(g => g.re.test(String(kl || '').trim())); return g ? g.key : 'erwachsene'; }
function buildSieger(all, f, rep) {
  rep.filter = '';
  const res = all.filter(hasResult);
  if (!res.length) { rep.empty = 'Noch keine Ergebnisse vorhanden.'; return; }
  const mode = f.siegerBase || 'vorlage';
  // Vorlage: Klassenwertungen nach Ringen, Stadtmeister nach Punkten (wie die beiden Ergebnislisten der Excel)
  const baseFor = isMeister => mode === 'ringe' ? 'ringe' : mode === 'punkte' ? 'punkte' : (isMeister ? 'punkte' : 'ringe');
  const colsFor = base => cols(base === 'ringe'
    ? ['platz', 'name', 'vorname', 'verein', 'klasse', 'ringe', 'z10', 'z9', 'punkte']
    : ['platz', 'name', 'vorname', 'verein', 'klasse', 'punkte', 'teiler', 'ringe', 'z10'], base);
  const top = (list, base, n) => ranked(list, base === 'ringe' ? cmpRinge : cmpPunkte).filter(e => e.platz <= n);
  const add = (heading, list, base, n, emptyTxt) => {
    const rows = top(list, base, n);
    rep.sections.push({ heading: `${heading} (nach ${base === 'ringe' ? 'Ringen' : 'Punkten'})`, columns: colsFor(base), rows, empty: rows.length ? null : (emptyTxt || 'Keine Ergebnisse.') });
  };
  const diszs = S().disziplinen;
  diszs.forEach(d => {
    const l = res.filter(e => e.disziplin === d.code);
    add(`Stadtmeister ${d.name}`, l.filter(e => klassenGruppe(e.klasse) !== 'hm'), baseFor(true), 1);
  });
  diszs.forEach(d => add(`Stadtmeister ${d.name} mit Hilfsmittel`, res.filter(e => e.disziplin === d.code && klassenGruppe(e.klasse) === 'hm'), baseFor(true), 1));
  [['schueler', 'Die 3 besten Schüler'], ['jugend', 'Die 3 besten Jugendschützen'], ['junioren', 'Die 3 besten Junioren']].forEach(([g, t]) =>
    diszs.forEach(d => add(`${t} – ${d.name}`, res.filter(e => e.disziplin === d.code && klassenGruppe(e.klasse) === g), baseFor(false), 3)));
  [['W', 'Beste Dame'], ['M', 'Bester Herr']].forEach(([mw, t]) =>
    diszs.forEach(d => add(`${t} – ${d.name}`, res.filter(e => e.disziplin === d.code && e.geschlecht === mw && klassenGruppe(e.klasse) === 'erwachsene'), baseFor(false), 1)));
  // Vereine nach Einlagen
  const vs = groupBy(all.filter(e => e.verein), e => e.verein, collator.compare).map(([v, l]) => ({
    verein: v, einlage: l.reduce((s, e) => s + (+e.einlage || 0), 0), starts: l.length, personen: new Set(l.map(e => String(e.nr))).size
  }));
  const vc = (a, b) => (b.einlage - a.einlage) || (b.starts - a.starts);
  vs.sort(vc);
  let p = 0; vs.forEach((v, i) => { if (i === 0 || vc(vs[i - 1], v) !== 0) p = i + 1; v.platz = p; });
  const vrows = vs.filter(v => v.platz <= 3).map(v => ({ c: [v.platz + '.', v.verein, String(v.personen), String(v.starts), fmtEuro(v.einlage)] }));
  rep.sections.push({ heading: 'Die 3 teilnehmerstärksten Vereine (nach Einlagen)', raw: true, rows: vrows, empty: vrows.length ? null : 'Keine Vereine.',
    columns: [{ label: 'Pl.', align: 'right', w: 12 }, { label: 'Verein' }, { label: 'Schützen', align: 'right', w: 22 }, { label: 'Starts', align: 'right', w: 18 }, { label: 'Einlagen', align: 'right', w: 28 }] });
  // Jüngste/älteste Teilnehmer (je Person einmal)
  const pers = new Map();
  res.forEach(e => { if (/^\d{4}-\d{2}-\d{2}/.test(e.geb || '') && !pers.has(String(e.nr))) pers.set(String(e.nr), e); });
  const pl = Array.from(pers.values());
  const prow = (t, e) => ({ c: [t, `${e.nachname}, ${e.vorname}`, e.verein || '', e.klasse || '', fmtDate(e.geb), String((+S().jahr) - birthYear(e.geb))] });
  const prows = [];
  if (pl.length) {
    const minG = pl.reduce((m, e) => e.geb > m ? e.geb : m, ''), maxG = pl.reduce((m, e) => e.geb < m ? e.geb : m, '9999');
    pl.filter(e => e.geb.slice(0, 10) === minG.slice(0, 10)).forEach(e => prows.push(prow('Jüngste/r', e)));
    pl.filter(e => e.geb.slice(0, 10) === maxG.slice(0, 10)).forEach(e => prows.push(prow('Älteste/r', e)));
  }
  rep.sections.push({ heading: 'Jüngste und älteste Teilnehmer', raw: true, rows: prows, empty: prows.length ? null : 'Keine Geburtsdaten vorhanden.',
    columns: [{ label: '', w: 22 }, { label: 'Name' }, { label: 'Verein' }, { label: 'Klasse', w: 22 }, { label: 'Geburtsdatum', w: 26 }, { label: `Alter ${S().jahr}`, align: 'right', w: 20 }] });
}
function cellValues(sec, row) { return sec.raw ? row.c : sec.columns.map(c => { const v = c.get(row); return v == null ? '' : String(v); }); }

function renderReport() {
  renderReportList();
  fillSelect($('#rDisz'), S().disziplinen.map(d => ({ value: d.code, label: `${d.code} – ${d.name}` })), { all: 'Alle' });
  renderKlassenFilter();
  fillSelect($('#rVerein'), alleVereine(), { all: 'Alle' });
  const isTeam = currentReport === 'mannschaft';
  $('#rGroupWrap').classList.toggle('hidden', !['ringe', 'punkte'].includes(currentReport));
  $('#rGroupWrap').lastChild.textContent = currentReport === 'punkte' ? ' Nach Disziplin trennen' : ' Nach Disziplin und Klasse trennen';
  $('#rTeamBaseWrap').classList.toggle('hidden', !isTeam);
  $('#rTeamIncWrap').classList.toggle('hidden', !isTeam);
  const isSieger = currentReport === 'sieger';
  $('#rSiegerBaseWrap').classList.toggle('hidden', !isSieger);
  ['#rDisz', '#rKlasse', '#rMW', '#rVerein'].forEach(id => $(id).closest('.f').classList.toggle('hidden', isSieger));
  const f = reportFilters();
  const rep = buildReport(currentReport, f);
  const logo = S().logo ? `<img src="${S().logo}" alt="">` : '';
  let html = `<div class="doc-head">${logo}<div><div class="t1">${esc(S().titel)}</div><div class="t2">${esc(rep.title)}${S().veranstalter ? ' · ' + esc(S().veranstalter) : ''}</div><div class="t3">${esc(rep.filter || 'Alle Teilnehmer')} · Stand ${esc(nowText())}</div></div></div>`;
  if (rep.empty) html += `<div class="empty">${esc(rep.empty)}</div>`;
  else rep.sections.forEach(sec => {
    if (sec.heading) html += `<h3>${esc(sec.heading)}</h3>`;
    if (sec.empty) { html += `<p class="muted small">${esc(sec.empty)}</p>`; return; }
    html += `<div class="table-wrap"><table class="data"><thead><tr>${sec.columns.map(c => `<th class="${c.align === 'right' ? 'num' : ''}">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${
      sec.rows.map(r => `<tr class="${r._cls || ''}">${cellValues(sec, r).map((v, i) => `<td class="${sec.columns[i].align === 'right' ? 'num' : ''}">${sec.columns[i].bold ? '<b>' + esc(v) + '</b>' : esc(v)}</td>`).join('')}</tr>`).join('')
    }</tbody></table></div>`;
  });
  $('#reportPreview').innerHTML = html;
}

/* ---------- PDF ---------- */
let logoDims = null;
function loadLogoDims() {
  logoDims = null;
  if (!S().logo) return;
  const img = new Image();
  img.onload = () => { logoDims = { w: img.naturalWidth, h: img.naturalHeight }; };
  img.src = S().logo;
}
function hexToRgb(h) { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(h); return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [47, 107, 79]; }
function pdfSafe(s) {
  // Standard-PDF-Schriften kennen nur WinAnsi: Sonderzeichen ersetzen
  return String(s).replace(/[−–—]/g, '-').replace(/[„“”]/g, '"').replace(/[‚‘’]/g, "'").replace(/…/g, '...').replace(/≠/g, '<>');
}
function makePdf(rep) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: rep.landscape ? 'landscape' : 'portrait' });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const M = 12, TOP = 31;
  const accent = [47, 107, 79];
  const runTable = opts => (typeof window.autoTable === 'function' ? window.autoTable(doc, opts) : doc.autoTable(opts));
  let y = TOP;
  if (rep.empty) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(11);
    doc.text(pdfSafe(rep.empty), M, y + 6);
  }
  (rep.empty ? [] : rep.sections).forEach(sec => {
    if (sec.heading) {
      if (y > H - 35) { doc.addPage(); y = TOP; }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.setTextColor(20);
      doc.text(pdfSafe(sec.heading), M, y + 5);
      y += 8;
    }
    if (sec.empty) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(pdfSafe(sec.empty), M, y + 4); y += 10; return; }
    const columnStyles = {};
    sec.columns.forEach((c, i) => { columnStyles[i] = { halign: c.align || 'left' }; if (c.w) columnStyles[i].cellWidth = c.w; if (c.bold) columnStyles[i].fontStyle = 'bold'; });
    runTable({
      startY: y,
      margin: { left: M, right: M, top: TOP, bottom: 16 },
      head: [sec.columns.map(c => pdfSafe(c.label))],
      body: sec.rows.map(r => cellValues(sec, r).map(pdfSafe)),
      theme: 'striped',
      styles: { font: 'helvetica', fontSize: 9, cellPadding: { top: 1.3, bottom: 1.3, left: 1.6, right: 1.6 }, textColor: 20, lineColor: [220, 225, 222], overflow: 'ellipsize' },
      headStyles: { fillColor: accent, textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [244, 247, 245] },
      columnStyles,
      didParseCell: data => {
        if (data.section === 'head') data.cell.styles.halign = (sec.columns[data.column.index].align || 'left');
        if (data.section === 'body') {
          const r = sec.rows[data.row.index];
          if (r && r._cls === 'team-sum') { data.cell.styles.fontStyle = 'bold'; data.cell.styles.fillColor = [227, 239, 232]; }
          if (r && r._cls === 'team-member') { data.cell.styles.fontSize = 8.3; data.cell.styles.textColor = 80; data.cell.styles.fillColor = [255, 255, 255]; }
        }
      }
    });
    y = doc.lastAutoTable.finalY + 7;
  });
  // Kopf- und Fußzeile auf jeder Seite
  const n = doc.getNumberOfPages();
  const stand = 'Stand: ' + nowText();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    let x = M;
    if (S().logo) {
      try {
        const fmt = /^data:image\/png/i.test(S().logo) ? 'PNG' : 'JPEG';
        const h = 17, w = logoDims ? h * logoDims.w / logoDims.h : h;
        doc.addImage(S().logo, fmt, M, 7, w, h, 'logo', 'FAST');
        x = M + w + 4;
      } catch (e) { console.warn('Logo', e); }
    }
    doc.setTextColor(20);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14);
    doc.text(pdfSafe(S().titel || ''), x, 13);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(11);
    doc.text(pdfSafe(rep.title + (S().veranstalter ? '  ·  ' + S().veranstalter : '')), x, 19);
    doc.setFontSize(8.5); doc.setTextColor(100);
    doc.text(pdfSafe(rep.filter || 'Alle Teilnehmer'), x, 24);
    doc.setDrawColor(...accent); doc.setLineWidth(0.5);
    doc.line(M, 27, W - M, 27);
    doc.setFontSize(8); doc.setTextColor(110);
    doc.text(stand, M, H - 8);
    doc.text(`Seite ${i} von ${n}`, W - M, H - 8, { align: 'right' });
  }
  return doc;
}
function reportFilename(rep) {
  return fileSafe(`${rep.title}${rep.filter ? ' ' + rep.filter : ''}`) + '.pdf';
}
$('#btnPdf').onclick = () => {
  try { const rep = buildReport(currentReport, reportFilters()); makePdf(rep).save(reportFilename(rep)); }
  catch (e) { console.error(e); toast('PDF konnte nicht erstellt werden: ' + e.message, true); }
};
$('#btnPdfView').onclick = () => {
  try {
    const rep = buildReport(currentReport, reportFilters());
    const blob = makePdf(rep).output('blob');
    const url = URL.createObjectURL(blob);
    const w = window.open(url, '_blank');
    if (!w) download(reportFilename(rep), blob);
    setTimeout(() => URL.revokeObjectURL(url), 120000);
  } catch (e) { console.error(e); toast('PDF konnte nicht erstellt werden: ' + e.message, true); }
};

/* =========================================================
   EINSTELLUNGEN
   ========================================================= */
function renderSettings() {
  $('#sTitel').value = S().titel || '';
  $('#sVeranstalter').value = S().veranstalter || '';
  $('#sJahr').value = S().jahr || '';
  $('#sBasis').value = S().basis;
  updateBasisLabel();
  $('#sLogoImg').src = S().logo || '';
  $('#sLogoImg').classList.toggle('hidden', !S().logo);
  renderDiszTable();
  renderKlassenTable();
}
function jahrgangText(k) {
  const j = +S().jahr;
  if (!isNum(k.von) || !j) return 'nur manuell';
  const to = j - k.von, from = isNum(k.bis) ? j - k.bis : null;
  return from ? `Jg. ${from}–${to}` : `Jg. ${to} und älter`;
}
function renderDiszTable() {
  $('#diszTable').innerHTML = `<thead><tr><th>Kürzel</th><th>Bezeichnung</th><th>Mannschaft (beste)</th><th></th></tr></thead><tbody>${
    S().disziplinen.map((d, i) => `<tr data-i="${i}"><td><input data-k="code" value="${esc(d.code)}" style="width:58px"></td><td><input data-k="name" value="${esc(d.name)}"></td><td><input data-k="mannschaft" type="number" min="0" value="${esc(d.mannschaft)}" style="width:80px"></td><td class="actions"><button class="icon-btn" data-del title="Entfernen">${ICON_DEL}</button></td></tr>`).join('')}</tbody>`;
}
function renderKlassenTable() {
  $('#klassenTable').innerHTML = `<thead><tr><th>Klasse</th><th>Alter von</th><th>Alter bis</th><th>Einlage €</th>${S().disziplinen.map(d => `<th title="Punkte = Teiler / Teilerfaktor + Wert − Ringe">Teilerfaktor ${esc(d.code)}</th>`).join('')}<th>Jahrgänge ${esc(S().jahr)}</th><th></th></tr></thead><tbody>${
    S().klassen.map((k, i) => `<tr data-i="${i}"><td><input data-k="name" value="${esc(k.name)}" style="width:100px"></td><td><input data-k="von" type="number" min="0" value="${esc(isNum(k.von) ? k.von : '')}" style="width:58px"></td><td><input data-k="bis" type="number" min="0" value="${esc(isNum(k.bis) ? k.bis : '')}" style="width:58px"></td><td><input data-k="einlage" inputmode="decimal" value="${esc(fmtNum(k.einlage))}" style="width:58px"></td>${S().disziplinen.map(d => `<td><input data-k="faktor" data-code="${esc(d.code)}" inputmode="decimal" value="${esc(fmtNum(teilerFaktor(k.name, d.code), 3))}" style="width:58px"></td>`).join('')}<td class="muted small">${esc(jahrgangText(k))}</td><td class="actions"><button class="icon-btn" data-del title="Entfernen">${ICON_DEL}</button></td></tr>`).join('')}</tbody>`;
}
function settingsChanged() { save(); renderBrand(); refreshFormSelects(); renderStats(); }
$('#sTitel').addEventListener('change', e => { S().titel = e.target.value.trim(); settingsChanged(); });
$('#sVeranstalter').addEventListener('change', e => { S().veranstalter = e.target.value.trim(); settingsChanged(); });
$('#sJahr').addEventListener('change', async e => {
  const j = parseInt(e.target.value, 10);
  if (!j) return;
  S().jahr = j; settingsChanged(); renderKlassenTable();
  const open = D.entries.filter(x => !x.locked && x.klasse !== klasseFuer(x.geb) && birthYear(x.geb));
  if (open.length && await confirmDlg('Klassen neu berechnen?', `Bei ${open.length} nicht gesperrten Start(s) ergibt sich mit dem Jahr ${j} eine andere Klasse. Jetzt neu berechnen?`, 'Neu berechnen')) {
    open.forEach(x => { x.klasse = klasseFuer(x.geb); x.einlage = einlageFuer(x.klasse); }); save(); renderEntries();
  }
});
function updateBasisLabel(v) { $('#sBasisLabel').textContent = `Adlerserie Punkteformel: Punkte = Teiler / Teilerfaktor + ${fmtNum(isNum(v) ? v : (+S().basis || 0))} − Ringe`; }
$('#sBasis').addEventListener('input', e => { const v = parseNum(e.target.value); updateBasisLabel(isNum(v) ? v : undefined); });
$('#sBasis').addEventListener('change', e => { const v = parseNum(e.target.value); if (isNum(v)) { S().basis = v; settingsChanged(); } updateBasisLabel(); });
$('#diszTable').addEventListener('change', e => {
  const tr = e.target.closest('tr[data-i]'); if (!tr) return;
  const d = S().disziplinen[+tr.dataset.i], k = e.target.dataset.k;
  if (k === 'code') {
    const nv = e.target.value.trim().toUpperCase();
    if (!nv) { e.target.value = d.code; return; }
    const old = d.code;
    D.entries.forEach(x => { if (x.disziplin === old) x.disziplin = nv; });
    S().klassen.forEach(kl => { if (kl.faktor && old in kl.faktor) { kl.faktor[nv] = kl.faktor[old]; delete kl.faktor[old]; } });
    d.code = nv;
  } else if (k === 'mannschaft') d.mannschaft = parseInt(e.target.value, 10) || 0;
  else d[k] = e.target.value.trim();
  settingsChanged(); renderDiszTable(); renderKlassenTable();
});
$('#diszTable').addEventListener('click', async e => {
  if (!e.target.closest('[data-del]')) return;
  const i = +e.target.closest('tr').dataset.i, d = S().disziplinen[i];
  const n = D.entries.filter(x => x.disziplin === d.code).length;
  if (n) { toast(`${d.code} wird von ${n} Start(s) verwendet und kann nicht entfernt werden.`, true); return; }
  S().disziplinen.splice(i, 1); settingsChanged(); renderDiszTable(); renderKlassenTable();
});
$('#btnAddDisz').onclick = () => { S().disziplinen.push({ code: 'NEU' + (S().disziplinen.length + 1), name: 'Neue Disziplin', mannschaft: 5 }); settingsChanged(); renderDiszTable(); renderKlassenTable(); };
$('#klassenTable').addEventListener('change', e => {
  const tr = e.target.closest('tr[data-i]'); if (!tr) return;
  const k = S().klassen[+tr.dataset.i], key = e.target.dataset.k;
  if (key === 'name') {
    const nv = e.target.value.trim(); if (!nv) { e.target.value = k.name; return; }
    D.entries.forEach(x => { if (x.klasse === k.name) x.klasse = nv; }); k.name = nv;
  } else if (key === 'einlage') { const v = parseNum(e.target.value); k.einlage = isNum(v) ? v : 0; }
  else if (key === 'faktor') {
    const v = parseNum(e.target.value), code = e.target.dataset.code;
    if (!isNum(v) || v <= 0) { toast('Teilerfaktor muss eine Zahl größer als 0 sein (z. B. 3,2).', true); e.target.value = fmtNum(teilerFaktor(k.name, code), 3); return; }
    if (!k.faktor || typeof k.faktor !== 'object') k.faktor = {};
    k.faktor[code] = v;
    settingsChanged(); renderKlassenTable(); renderEntries(); return;
  }
  else { const v = parseInt(e.target.value, 10); k[key] = isNaN(v) ? null : v; }
  settingsChanged(); renderKlassenTable();
});
$('#klassenTable').addEventListener('click', e => {
  if (!e.target.closest('[data-del]')) return;
  const i = +e.target.closest('tr').dataset.i, k = S().klassen[i];
  const n = D.entries.filter(x => x.klasse === k.name).length;
  if (n) { toast(`Klasse ${k.name} wird von ${n} Start(s) verwendet und kann nicht entfernt werden.`, true); return; }
  S().klassen.splice(i, 1); settingsChanged(); renderKlassenTable();
});
$('#btnAddKlasse').onclick = () => { S().klassen.push({ name: 'Neu', von: null, bis: null, einlage: 6, faktor: Object.fromEntries(S().disziplinen.map(d => [d.code, defaultFaktor('', d.code)])) }); settingsChanged(); renderKlassenTable(); };

$('#btnLogo').onclick = () => { $('#logoFile').value = ''; $('#logoFile').click(); };
$('#logoFile').addEventListener('change', () => {
  const f = $('#logoFile').files[0]; if (!f) return;
  const img = new Image();
  const url = URL.createObjectURL(f);
  img.onload = () => {
    // verkleinern, damit Speicher und PDFs klein bleiben
    const max = 400, sc = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
    const ctx = c.getContext('2d');
    const png = /png/i.test(f.type);
    if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.drawImage(img, 0, 0, c.width, c.height);
    S().logo = png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.88);
    URL.revokeObjectURL(url);
    loadLogoDims(); settingsChanged(); renderSettings();
  };
  img.onerror = () => toast('Bild konnte nicht geladen werden.', true);
  img.src = url;
});
$('#btnLogoDefault').onclick = () => { S().logo = DEFAULT_LOGO; loadLogoDims(); settingsChanged(); renderSettings(); };
$('#btnLogoRemove').onclick = () => { S().logo = ''; loadLogoDims(); settingsChanged(); renderSettings(); };

/* Sicherung */
$('#btnBackup').onclick = () => {
  D.lastBackup = new Date().toISOString();
  D.changesSinceBackup = 0;
  save(false);
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
  download(`Stadtmeisterschaft_Sicherung_${stamp}.json`, new Blob([JSON.stringify(D, null, 1)], { type: 'application/json' }));
  updateBackupHint();
  toast('Sicherung gespeichert (Download-Ordner).');
};
$('#btnRestore').onclick = () => { $('#restoreFile').value = ''; $('#restoreFile').click(); };
$('#restoreFile').addEventListener('change', async () => {
  const f = $('#restoreFile').files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!d || d.app !== 'stadtmeisterschaft' || !Array.isArray(d.entries)) throw new Error('Keine gültige Sicherungsdatei.');
    if (!(await confirmDlg('Sicherung laden', `Sicherung mit ${d.members.length} Mitgliedern und ${d.entries.length} Starts laden? <b>Die aktuellen Daten werden ersetzt.</b>`, 'Laden', true))) return;
    D = normalizeData(d);
    D.changesSinceBackup = 0;
    save(false);
    initAll();
    toast('Sicherung geladen.');
  } catch (e) { toast('Sicherung konnte nicht geladen werden: ' + e.message, true); }
});
$('#btnExportEntries').onclick = () => {
  const rows = D.entries.map(enriched).sort((a, b) => a.lfd - b.lfd).map(e => ({
    'Nr.': e.lfd, Ausweisnr: e.nr, Verein: e.verein, Name: e.nachname, Vorname: e.vorname, 'M/W': e.geschlecht, Geburtsdatum: fmtDate(e.geb),
    Klasse: e.klasse, Disziplin: e.disziplin, Einlage: e.einlage, Kartennr: e.karte, Ringe: e.ringe, Teiler: e.teiler, Teilerfaktor: teilerFaktor(e.klasse, e.disziplin), '10er': e.z10, '9er': e.z9,
    '8er': (e.counts || {})[8], '7er': (e.counts || {})[7], '6er': (e.counts || {})[6], '5er': (e.counts || {})[5], '4er': (e.counts || {})[4], '3er': (e.counts || {})[3], '2er': (e.counts || {})[2], '1er': (e.counts || {})[1],
    Punkte: e.punkte, Datum: fmtDate(e.datum), Gesperrt: e.locked ? 'ja' : ''
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Ergebnisse');
  XLSX.writeFile(wb, fileSafe(S().titel || 'Stadtmeisterschaft') + '_Ergebnisse.xlsx');
};
$('#btnNewSeason').onclick = async () => {
  if (!D.entries.length) { toast('Es sind keine Starts vorhanden.'); return; }
  if (!(await confirmDlg('Alle Starts löschen', `Alle ${D.entries.length} erfassten Starts werden gelöscht, Mitglieder und Einstellungen bleiben. Bitte vorher eine Sicherung speichern!<br><br>Fortfahren?`, 'Starts löschen', true))) return;
  D.entries = []; D.nextLfd = 1; save(); renderStats(); renderEntries(); toast('Alle Starts gelöscht.');
};
$('#btnResetAll').onclick = async () => {
  if (!(await confirmDlg('Alles zurücksetzen', 'Alle Mitglieder, Starts und Einstellungen werden gelöscht und die App auf den Auslieferungszustand gesetzt. Fortfahren?', 'Alles löschen', true))) return;
  D = defaultData(); save(false); initAll(); toast('App zurückgesetzt.');
};


/* =========================================================
   AUTOMATISCHE SICHERUNG (alle 15 Minuten)
   ========================================================= */
const AUTO_MS = 15 * 60 * 1000;
const SNAP_MAX = 12;
const canFile = typeof window.showSaveFilePicker === 'function';
let autoHandle = null, autoState = 'off', lastAutoSaved = 0, lastAutoChanges = -1;

function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('stadtmeisterschaft', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('snaps', { keyPath: 'ts' }); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbDo(store, mode, fn) {
  const db = await idb();
  return new Promise((res, rej) => {
    const tx = db.transaction(store, mode);
    const out = fn(tx.objectStore(store));
    tx.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
    tx.onerror = () => rej(tx.error);
  });
}
const kvGet = k => idbDo('kv', 'readonly', st => st.get(k));
const kvSet = (k, v) => idbDo('kv', 'readwrite', st => st.put(v, k));

async function writeSnapshot() {
  const ts = Date.now();
  await idbDo('snaps', 'readwrite', st => st.put({ ts, entries: D.entries.length, members: D.members.length, data: JSON.stringify(D) }));
  const keys = await idbDo('snaps', 'readonly', st => st.getAllKeys());
  if (keys.length > SNAP_MAX) await idbDo('snaps', 'readwrite', st => keys.slice(0, keys.length - SNAP_MAX).forEach(k => st.delete(k)));
}
async function writeAutoFile() {
  if (!autoHandle || autoState !== 'on') return;
  const w = await autoHandle.createWritable();
  await w.write(new Blob([JSON.stringify(D, null, 1)], { type: 'application/json' }));
  await w.close();
}
async function autoSaveNow(force) {
  const changes = D.changesSinceBackup || 0;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(D)); } catch (e) { /* Meldung kommt über save() */ }
  if (!force && changes === lastAutoChanges) return; // seit dem letzten Lauf nichts geändert
  try { await writeSnapshot(); } catch (e) { console.warn('Snapshot', e); }
  if (autoState === 'on') {
    try {
      await writeAutoFile();
      D.lastBackup = new Date().toISOString(); D.changesSinceBackup = 0; save(false);
    } catch (e) {
      console.warn('Auto-Datei', e); autoState = 'paused';
      toast('Automatische Sicherung in die Datei ist fehlgeschlagen. Bitte unter Einstellungen neu starten.', true);
    }
  }
  lastAutoChanges = D.changesSinceBackup || 0;
  lastAutoSaved = Date.now();
  updateBackupHint(); renderAutoBox();
}
setInterval(() => autoSaveNow(false), AUTO_MS);

async function initAutoFile() {
  if (!canFile) return;
  try {
    autoHandle = await kvGet('autoHandle');
    if (!autoHandle) return;
    const perm = await autoHandle.queryPermission({ mode: 'readwrite' });
    autoState = perm === 'granted' ? 'on' : 'paused';
  } catch (e) { autoHandle = null; autoState = 'off'; }
  renderAutoBox(); updateBackupHint();
}
async function chooseAutoFile() {
  try {
    const h = await window.showSaveFilePicker({ suggestedName: 'Stadtmeisterschaft_AutoSicherung.json', types: [{ description: 'Sicherung', accept: { 'application/json': ['.json'] } }] });
    autoHandle = h; autoState = 'on';
    await kvSet('autoHandle', h);
    await autoSaveNow(true);
    toast('Automatische Sicherung eingerichtet: ' + h.name);
  } catch (e) { if (e.name !== 'AbortError') toast('Datei konnte nicht gewählt werden: ' + e.message, true); }
}
async function resumeAutoFile() {
  if (!autoHandle) return chooseAutoFile();
  try {
    const perm = await autoHandle.requestPermission({ mode: 'readwrite' });
    if (perm === 'granted') { autoState = 'on'; await autoSaveNow(true); toast('Automatische Sicherung läuft wieder.'); }
  } catch (e) { toast('Fortsetzen nicht möglich: ' + e.message, true); }
  renderAutoBox(); updateBackupHint();
}
async function stopAutoFile() {
  autoHandle = null; autoState = 'off';
  try { await kvSet('autoHandle', null); } catch (e) { /* ignore */ }
  renderAutoBox(); updateBackupHint();
}
async function renderAutoBox() {
  const box = $('#autoBox'); if (!box) return;
  let snaps = [];
  try { snaps = (await idbDo('snaps', 'readonly', st => st.getAll())).reverse(); } catch (e) { /* ignore */ }
  const last = lastAutoSaved ? new Date(lastAutoSaved).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : null;
  let fileHtml;
  if (!canFile) fileHtml = '<p class="muted small">Dieser Browser kann nicht selbständig in eine Datei schreiben (nur Chrome und Edge können das). Die automatischen Wiederherstellungspunkte unten funktionieren trotzdem. Für eine Sicherung außerhalb des Browsers bitte „Sicherung speichern“ verwenden.</p>';
  else if (autoState === 'on') fileHtml = `<p class="small"><span class="badge ok">aktiv</span> Schreibt alle 15 Minuten bei Änderungen in <b>${esc(autoHandle.name)}</b>${last ? ` · zuletzt ${last} Uhr` : ''}</p><div class="btn-row"><button class="btn small" data-auto="choose">Andere Datei wählen</button><button class="btn small danger" data-auto="stop">Beenden</button></div>`;
  else if (autoState === 'paused') fileHtml = `<p class="small"><span class="badge open">pausiert</span> Nach dem Neustart des Browsers muss die automatische Sicherung in <b>${esc(autoHandle.name)}</b> einmal bestätigt werden.</p><div class="btn-row"><button class="btn small primary" data-auto="resume">Fortsetzen</button><button class="btn small danger" data-auto="stop">Beenden</button></div>`;
  else fileHtml = '<p class="muted small">Wähle einmal eine Datei (z. B. auf einem USB-Stick oder im Dokumente-Ordner). Danach schreibt die App alle 15 Minuten bei Änderungen automatisch hinein.</p><div class="btn-row"><button class="btn small primary" data-auto="choose">Sicherungsdatei wählen</button></div>';
  box.innerHTML = `<h3 style="margin:18px 0 6px">Automatische Sicherung in Datei</h3>${fileHtml}
    <h3 style="margin:18px 0 6px">Wiederherstellungspunkte</h3>
    <p class="muted small" style="margin-top:0">Alle 15 Minuten wird bei Änderungen ein Wiederherstellungspunkt im Browser angelegt (die letzten ${SNAP_MAX} bleiben erhalten).</p>
    ${snaps.length ? `<table class="data"><thead><tr><th>Zeitpunkt</th><th class="num">Mitglieder</th><th class="num">Starts</th><th></th></tr></thead><tbody>${snaps.map(sn => `<tr><td>${esc(new Date(sn.ts).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }))}</td><td class="num">${sn.members}</td><td class="num">${sn.entries}</td><td class="actions"><button class="btn small" data-snap="${sn.ts}">Wiederherstellen</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted small">Noch keine Wiederherstellungspunkte.</p>'}`;
}
document.addEventListener('click', async e => {
  const a = e.target.closest('[data-auto]');
  if (a) {
    if (a.dataset.auto === 'choose') chooseAutoFile();
    if (a.dataset.auto === 'resume') resumeAutoFile();
    if (a.dataset.auto === 'stop') stopAutoFile();
    return;
  }
  const sb = e.target.closest('[data-snap]');
  if (sb) {
    const sn = await idbDo('snaps', 'readonly', st => st.get(+sb.dataset.snap));
    if (!sn) return;
    if (!(await confirmDlg('Wiederherstellen', `Stand vom ${esc(new Date(sn.ts).toLocaleString('de-DE'))} (${sn.members} Mitglieder, ${sn.entries} Starts) wiederherstellen? <b>Die aktuellen Daten werden ersetzt.</b> Vorher wird ein Wiederherstellungspunkt vom jetzigen Stand angelegt.`, 'Wiederherstellen', true))) return;
    await writeSnapshot();
    D = normalizeData(JSON.parse(sn.data)); save(); initAll(); renderAutoBox();
    toast('Stand wiederhergestellt.');
  }
});
$('#backupHint').addEventListener('click', () => { if (autoState === 'paused') resumeAutoFile(); });

/* ---------- Start ---------- */
function initAll() {
  rebuildMemberIdx();
  loadLogoDims();
  renderBrand();
  refreshFormSelects();
  resetForm(false);
  renderStats();
  renderSettings();
  renderMembers();
  updateBackupHint();
}
buildCountsGrid();
applyThemeIcon();
initAll();
initAutoFile();
renderAutoBox();
window.addEventListener('beforeunload', () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(D)); } catch (e) { /* ignore */ } });
