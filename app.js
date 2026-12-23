'use strict';

// Versión de la app (se ve en la pantalla de inicio). Arreglos y ajustes: 1.0.x; novedades: 1.x.0.
const APP_VERSION = '2.5.1';
// Página de donaciones (Ko-fi). Mientras esté vacía, el botón «Invítame a un café» no se muestra.
const DONATE_URL = 'https://ko-fi.com/omtapps';
const STORAGE_KEY = 'teletrabajo:v1';
const DISPLAY_KEY = 'teletrabajo:display';
const SYNC_KEY = 'teletrabajo:sync';
const PLANT_KEY = 'teletrabajo:plant';
const RATIO = 0.4;
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

// tele: suma 1 al teletrabajo · half: suma 0,5 · other (baja, médico…): laborable sin teletrabajo
// off, vacation, vacprev, hours y holiday no cuentan como laborables (reducen los días permitidos)
// halfoff: medio día libre (cuenta medio laborable) · mix: medio teletrabajo + medio libre
// El orden es el de los botones; los de un mismo `group` comparten botón (menú emergente) y
// `combo` no tiene botón. Quedan 6 botones en 2 filas de 3.
const STATES = {
  tele: { label: 'Teletrabajo', name: 'teletrabajo', group: 'tele' },
  half: { label: 'Medio día teletrabajo', name: 'medio día de teletrabajo', group: 'tele' },
  off: { label: 'Libre disposición', name: 'libre disposición', group: 'off' },
  halfoff: { label: 'Medio día libre', name: 'medio día de libre disposición', group: 'off' },
  vacation: { label: 'Vacaciones', name: 'vacaciones', group: 'vacation' },
  vacprev: { label: 'Vacaciones año anterior', name: 'vacaciones del año anterior', group: 'vacation' },
  hours: { label: 'Días con horas', name: 'día con horas' },
  holiday: { label: 'Festivo', name: 'festivo' },
  // Grupo del botón «Otros» (se elige en un menú emergente)
  nonexp: { label: 'Días que no caducan', name: 'día que no caduca', group: 'other' },
  medical: { label: 'Médico', name: 'médico', group: 'other' },
  sick: { label: 'Bajas', name: 'baja', group: 'other' },
  other: { label: 'Otros', name: 'otros', group: 'other' },
  // Nómina: no es un tipo de día, es una marca que se suma al que tenga (se guarda aparte, en data.pays)
  payday: { label: 'Nómina', name: 'nómina', group: 'other', marker: true },
  mix: { label: 'Medio día teletrabajo y medio día libre', name: 'medio día de teletrabajo y medio día libre', combo: true },
};
const NON_WORKING = ['off', 'vacation', 'vacprev', 'hours', 'nonexp', 'holiday'];
// Médico, Bajas y Otros: cuentan como laborables, sin teletrabajo
const WORKING_OTHER = ['medical', 'sick', 'other'];
const GROUPS = {};
for (const [k, s] of Object.entries(STATES)) if (s.group) (GROUPS[s.group] ??= []).push(k);

const ICONS = {
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r=".9" fill="currentColor" stroke="none"/>',
  // Tipos de día
  tele: '<path d="M4 11l8-7 8 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>',
  half: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none"/>',
  off: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M9 15.5h6"/>',
  halfoff: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none"/>',
  mix: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 0 0 16z" style="fill:var(--tele)" stroke="none"/><path d="M12 4a8 8 0 0 1 0 16z" style="fill:var(--off)" stroke="none"/>',
  vacation: '<circle cx="12" cy="12" r="3.8"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
  vacprev: '<path d="M3.5 18h17"/><path d="M7 18a5 5 0 0 1 10 0"/><path d="M12 7.5v2.5M5.8 10.3l1.6 1.6M18.2 10.3l-1.6 1.6M3.5 14.5h2.2M18.3 14.5h2.2"/><path d="M9.5 21h5"/>',
  hours: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
  nonexp: '<path d="M8.2 8.5a3.5 3.5 0 1 0 0 7c2.2 0 3.4-1.8 3.8-3.5.4-1.7 1.6-3.5 3.8-3.5a3.5 3.5 0 1 1 0 7c-2.2 0-3.4-1.8-3.8-3.5-.4-1.7-1.6-3.5-3.8-3.5z"/>',
  medical: '<path d="M6.5 3.5v4.5a3.5 3.5 0 0 0 7 0V3.5"/><path d="M10 11.5v2.5a4 4 0 0 0 8 0v-1.5"/><circle cx="18" cy="10.5" r="2"/><path d="M5.5 3.5h2M12.5 3.5h2"/>',
  sick: '<path d="M10 4.5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z"/><path d="M12 9v6.5"/><circle cx="12" cy="17" r="1.2" fill="currentColor"/>',
  chevron: '<path d="M7 10l5 5 5-5"/>',
  holiday: '<path d="M5.5 21V3.5"/><path d="M5.5 4.5h12l-2.5 4 2.5 4h-12"/>',
  other: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>',
  // Menú
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.9 1.2-1.8-.5-1-.1-2.2 1.1-2.2H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>',
  today: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.6"/>',
  download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M4 17v1.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V17"/>',
  upload: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5"/><path d="M4 17v1.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V17"/>',
  allow: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8.5 15h2M13.5 15h2"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.9.7c0 1.7-2.5 2.2-2.5 3.8"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
  next: '<path d="M10 7l5 5-5 5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-2.8 1.17V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-2.9-1.08l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 3.09 14H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.28-2.9l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 2.8 1.18l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 20.91 10H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  payday: '<rect x="2.5" y="6.5" width="19" height="11" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
  counter: '<circle cx="12" cy="12" r="8"/><path d="M12 4v8l5.5 3"/><path d="M8 20.5h8"/>',
  cloud: '<path d="M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 9.5a4 4 0 0 1-.5 8.5z"/><path d="M12 11v5M9.5 13.5L12 11l2.5 2.5"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  logout: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16l-4-4 4-4M6 12h10"/>',
};
const icon = (name, size = 22) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

// Logo de Up to 40%: el icono de la app, una casa con un signo de porcentaje en blanco sobre un cuadrado
// redondeado con degradado azul (como los iconos nuevos de UnderCTRL y PayCTRL). En la entrada el cuadrado
// aparece, la casa se dibuja y sale el porcentaje (clases logo-tile, logo-arc y logo-dot, animadas en .splash).
let logoCount = 0;
function logoSVG(size) {
  const id = `u40-g${logoCount++}`;
  return `
    <svg class="logo-mark" viewBox="0 0 120 120" width="${size}" height="${size}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <defs>
        <linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#5ac8fa"/><stop offset=".55" stop-color="#0a84ff"/><stop offset="1" stop-color="#5e5ce6"/>
        </linearGradient>
        <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <g class="logo-tile">
        <rect width="120" height="120" rx="26.9" fill="url(#${id})"/>
        <rect width="120" height="120" rx="26.9" fill="url(#${id}s)"/>
      </g>
      <path class="logo-arc" pathLength="1" d="M27 60 L60 31 L93 60 M37 52 V90 H83 V52" stroke="#fff" stroke-width="7.5"/>
      <g class="logo-dot" stroke="#fff">
        <path d="M51 81 L69 61" stroke-width="5.5"/>
        <circle cx="52.5" cy="63.5" r="4.5" stroke-width="5"/>
        <circle cx="67.5" cy="78.5" r="4.5" stroke-width="5"/>
      </g>
    </svg>`;
}
document.querySelectorAll('[data-logo]').forEach((el) => { el.innerHTML = logoSVG(Number(el.dataset.logo)); });
document.getElementById('app-version').textContent = `Versión ${APP_VERSION}`;

// ---------- Fechas ----------

const pad = (n) => String(n).padStart(2, '0');
const dateKey = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const isWeekend = (date) => date.getDay() === 0 || date.getDay() === 6;
const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','));

function todayKey() {
  const t = new Date();
  return dateKey(t.getFullYear(), t.getMonth(), t.getDate());
}

// Domingo de Pascua (algoritmo gregoriano anónimo)
function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month, day);
}

// Festivos nacionales comunes a toda España
const holidayCache = {};
function nationalHolidays(year) {
  if (holidayCache[year]) return holidayCache[year];
  const goodFriday = easterSunday(year);
  goodFriday.setDate(goodFriday.getDate() - 2);
  const list = {
    [dateKey(year, 0, 1)]: 'Año Nuevo',
    [dateKey(year, 0, 6)]: 'Epifanía del Señor (Reyes)',
    [dateKey(year, goodFriday.getMonth(), goodFriday.getDate())]: 'Viernes Santo',
    [dateKey(year, 4, 1)]: 'Fiesta del Trabajo',
    [dateKey(year, 7, 15)]: 'Asunción de la Virgen',
    [dateKey(year, 9, 12)]: 'Fiesta Nacional de España',
    [dateKey(year, 10, 1)]: 'Todos los Santos',
    [dateKey(year, 11, 6)]: 'Día de la Constitución',
    [dateKey(year, 11, 8)]: 'Inmaculada Concepción',
    [dateKey(year, 11, 25)]: 'Navidad',
  };
  holidayCache[year] = list;
  return list;
}

// Calendarios de planta (menú ⋯ › Mis días › Cambiar calendario): festivos locales y días libres de cada planta,
// que se suman a los nacionales y cuentan como festivos (no laborables). Se elige en cada dispositivo.
// Getafe 2027: calendario «Jornada general y partida» de Airbus Getafe (CCOO). Sevilla 2027: calendario de San Pablo.
const PLANT_FREE = 'Día libre de planta';
const PLANTS = {
  getafe: { name: 'Getafe', days: {
    '2027-03-19': 'San José',
    '2027-03-25': 'Jueves Santo',
    '2027-05-17': 'Festivo local',
    '2027-08-16': 'Asunción de la Virgen (se pasa al lunes)',
    '2027-01-04': PLANT_FREE, '2027-01-05': PLANT_FREE,
    '2027-03-22': PLANT_FREE, '2027-03-23': PLANT_FREE, '2027-03-24': PLANT_FREE, '2027-03-29': PLANT_FREE,
    '2027-10-11': PLANT_FREE,
    '2027-12-07': PLANT_FREE, '2027-12-27': PLANT_FREE, '2027-12-28': PLANT_FREE, '2027-12-29': PLANT_FREE,
    '2027-12-23': PLANT_FREE, '2027-12-24': PLANT_FREE,
    '2027-12-30': PLANT_FREE, '2027-12-31': PLANT_FREE,
  }, pays: {
    // Días de cobro (normal o paga extra). Dic. 2026: los indica el usuario; 2027: los del calendario
    '2026-12-18': 'extra', '2026-12-23': 'normal',
    '2027-01-28': 'normal', '2027-02-26': 'normal', '2027-03-25': 'normal', '2027-04-28': 'normal',
    '2027-05-28': 'normal', '2027-06-25': 'normal', '2027-07-16': 'extra', '2027-07-28': 'normal',
    '2027-08-27': 'normal', '2027-09-28': 'normal', '2027-10-28': 'normal', '2027-11-26': 'normal',
    '2027-12-17': 'extra', '2027-12-23': 'normal',
  } },
  // Sevilla 2027: «Calendario laboral 2027 San Pablo» (provisional). Sin días de cobro marcados.
  sevilla: { name: 'Sevilla', days: {
    '2027-03-01': 'Día de Andalucía (se pasa al lunes)',
    '2027-03-25': 'Jueves Santo',
    '2027-04-14': 'Festivo local',
    '2027-05-27': 'Corpus Christi',
    '2027-08-16': 'Asunción de la Virgen (se pasa al lunes)',
    '2027-01-04': PLANT_FREE, '2027-01-05': PLANT_FREE,
    '2027-03-24': PLANT_FREE,
    '2027-04-15': PLANT_FREE, '2027-04-16': PLANT_FREE,
    '2027-05-28': PLANT_FREE,
    '2027-10-11': PLANT_FREE,
    '2027-12-07': PLANT_FREE, '2027-12-24': PLANT_FREE,
    '2027-12-27': PLANT_FREE, '2027-12-28': PLANT_FREE, '2027-12-29': PLANT_FREE,
    '2027-12-30': PLANT_FREE, '2027-12-31': PLANT_FREE,
  }, pays: {} },
};
let plant = 'getafe';
try { const p = localStorage.getItem(PLANT_KEY); if (PLANTS[p]) plant = p; } catch (_) { /* sin almacenamiento */ }
// Festivos que se marcan solos: los nacionales y los de la planta elegida
function holidaysFor(year) {
  const out = { ...nationalHolidays(year) };
  for (const [k, name] of Object.entries(PLANTS[plant].days)) if (k.startsWith(`${year}-`)) out[k] = name;
  return out;
}

// ---------- Datos ----------

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (_) {
    return false;
  }
}

// Descarta estados que ya no existen (p. ej. el antiguo «oficina»)
function cleanDays(days) {
  const out = {};
  for (const [key, state] of Object.entries(days || {})) {
    if (STATES[state] && !STATES[state].marker) out[key] = state;
  }
  return out;
}

// Días de vacaciones y de libre disposición: por defecto 21 y 4 al año; se pueden cambiar en años concretos.
const ALLOW_DEFAULTS = { vacation: 21, off: 4 };
function cleanAllowances(a) {
  const num = (v, d) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : d);
  const years = {};
  for (const [y, v] of Object.entries(a?.years || {})) {
    if (/^\d{4}$/.test(y)) years[y] = { vacation: num(v?.vacation, ALLOW_DEFAULTS.vacation), off: num(v?.off, ALLOW_DEFAULTS.off) };
  }
  return { vacation: num(a?.vacation, ALLOW_DEFAULTS.vacation), off: num(a?.off, ALLOW_DEFAULTS.off), years };
}
const stored = load(STORAGE_KEY, {});
// nonexp: días que no caducan ganados (se suman con el + del menú; se gastan al marcarlos)
const cleanNonexp = (n) => (Number.isFinite(Number(n)) && Number(n) > 0 ? Number(n) : 0);
// pays: nóminas marcadas a mano ('normal' | 'extra'), o 'off' para quitar una del calendario de planta
function cleanPays(p) {
  const out = {};
  for (const [k, v] of Object.entries(p || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && ['normal', 'extra', 'off'].includes(v)) out[k] = v;
  return out;
}
let data = { days: cleanDays(stored.days), allowances: cleanAllowances(stored.allowances), nonexp: cleanNonexp(stored.nonexp), pays: cleanPays(stored.pays) };
// Nómina de un día: la marcada a mano o, si no, la del calendario de planta. null si no hay.
function payOf(key) {
  const v = data.pays[key] ?? PLANTS[plant].pays[key];
  return v === 'normal' || v === 'extra' ? v : null;
}
const PAY_NAME = { normal: 'Nómina', extra: 'Paga extra' };
const allowance = (year, kind) => data.allowances.years[year]?.[kind] ?? data.allowances[kind];
let brush = 'tele';
const now = new Date();
let view = { year: now.getFullYear(), quarter: Math.floor(now.getMonth() / 3) };

// Para sincronizar: cuándo cambió cada día (también los desmarcados), los días por año y los que no caducan
function cleanStamps(s) {
  const at = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0);
  const days = {};
  for (const [k, v] of Object.entries(s?.days || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && at(v)) days[k] = at(v);
  const pays = {};
  for (const [k, v] of Object.entries(s?.pays || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && at(v)) pays[k] = at(v);
  return { days, pays, allowances: at(s?.allowances), nonexp: at(s?.nonexp) };
}
let stamps = cleanStamps(stored.stamps);
let snap = structuredClone(data);
const resetSnap = () => { snap = structuredClone(data); };

// Marca con la hora lo que ha cambiado desde la última vez que se guardó
function stampChanges() {
  const now = Date.now();
  for (const k of new Set([...Object.keys(data.days), ...Object.keys(snap.days)])) {
    if (data.days[k] !== snap.days[k]) stamps.days[k] = now;
  }
  for (const k of new Set([...Object.keys(data.pays), ...Object.keys(snap.pays)])) {
    if (data.pays[k] !== snap.pays[k]) stamps.pays[k] = now;
  }
  if (JSON.stringify(data.allowances) !== JSON.stringify(snap.allowances)) stamps.allowances = now;
  if (data.nonexp !== snap.nonexp) stamps.nonexp = now;
  resetSnap();
}

// Guarda en el dispositivo sin marcar cambios (p. ej. lo que llega de la nube)
function store() {
  if (!save(STORAGE_KEY, { ...data, stamps })) toast('No se han podido guardar los datos en este dispositivo.');
}
// Tras un cambio hecho aquí: marca lo cambiado, guarda y lo sube a la nube
function persist() {
  stampChanges();
  store();
  queueSync();
  queueReminders();
}

function effectiveState(key) {
  if (data.days[key]) return data.days[key];
  const year = Number(key.slice(0, 4));
  return holidaysFor(year)[key] ? 'holiday' : null;
}

// ---------- Cálculo ----------

// upTo (fecha): cuenta solo hasta ese día incluido (para el % de teletrabajo hasta hoy)
function quarterStats(year, quarter, upTo = null) {
  const s = { working: 0, tele: 0, off: 0, vacation: 0, vacprev: 0, hours: 0, nonexp: 0, holiday: 0, other: 0 };
  const start = new Date(year, quarter * 3, 1);
  let end = new Date(year, quarter * 3 + 3, 1);
  if (upTo) {
    const next = new Date(upTo.getFullYear(), upTo.getMonth(), upTo.getDate() + 1);
    if (next < end) end = next;
  }
  for (const d = new Date(start); d < end; d.setDate(d.getDate() + 1)) {
    if (isWeekend(d)) continue;
    const state = effectiveState(dateKey(d.getFullYear(), d.getMonth(), d.getDate()));
    if (NON_WORKING.includes(state)) { s[state]++; continue; }
    // Medio día libre: la otra mitad es laborable (y en «mix», esa mitad es de teletrabajo)
    if (state === 'halfoff' || state === 'mix') {
      s.working += 0.5;
      if (state === 'mix') s.tele += 0.5;
      continue;
    }
    s.working++;
    if (state === 'tele') s.tele += 1;
    else if (state === 'half') s.tele += 0.5;
    else if (WORKING_OTHER.includes(state)) s.other++;
  }
  s.allowedExact = s.working * RATIO;
  s.working = Math.round(s.working * 2) / 2;
  // Con medios días, el máximo se redondea al medio día más cercano (21,3 → 21,5; 21,2 → 21; 21,25 → 21,5)
  s.allowed = Math.round(s.allowedExact * 2 + 1e-9) / 2;
  s.remaining = s.allowed - s.tele;
  s.pct = s.working ? (s.tele / s.working) * 100 : 0;
  return s;
}

// ---------- Render ----------

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function render() {
  const { year, quarter } = view;
  $('quarter-label').textContent = `Q${quarter + 1} ${year}`;
  $('quarter-range').textContent = `${MONTHS[quarter * 3]} – ${MONTHS[quarter * 3 + 2]}`;
  renderSummary(quarterStats(year, quarter));
  renderMonths(year, quarter);
  renderHolidayList(year, quarter);
}

// Resumen en modo tarjeta: disponibles del trimestre, anillo con el cupo gastado, % a hoy y los
// pendientes del año. Al pulsarla se abre el resumen grande (openSummaryPop).
const ring = (pct) => {
  const r = 32;
  const c = 2 * Math.PI * r;
  return `<svg viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="${r}" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="8"/>${pct > 0 ? `<circle cx="38" cy="38" r="${r}" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-dasharray="${c * Math.min(pct, 1)} ${c}"/>` : ''}</svg>`;
};
// % de teletrabajo hasta hoy (trimestre actual), del trimestre entero (pasados) o null (futuros)
function toDate(s) {
  const now = new Date();
  const qStart = new Date(view.year, view.quarter * 3, 1);
  const qEnd = new Date(view.year, view.quarter * 3 + 3, 1);
  const current = now >= qStart && now < qEnd;
  const u = current ? quarterStats(view.year, view.quarter, now) : now >= qEnd ? s : null;
  return { current, u, pct: u && u.working ? Math.round((u.tele / u.working) * 100) : null };
}
function renderSummary(s) {
  const { year, quarter } = view;
  const over = s.remaining < 0;
  const used = s.allowed ? s.tele / s.allowed : (s.tele ? 1 : 0);
  const t = toDate(s);
  const b = balances(year);
  const n = Math.abs(s.remaining);
  const card = $('sum-card');
  card.classList.toggle('over', over);
  card.innerHTML = `
    <span class="sc-shine"></span>
    <span class="sc-top"><span class="sc-pill">${icon('tele', 14)} Q${quarter + 1} ${year}</span><span class="sc-pct">${t.pct == null ? 'Sin empezar' : `${t.pct} % ${t.current ? 'a hoy' : 'del trimestre'}`}</span></span>
    <span class="sc-body"><span class="sc-ring">${ring(used)}<b>${Math.round(used * 100)}%</b></span>
      <span class="sc-text"><span class="sc-big">${fmt(n)}</span><span class="sc-label">${over ? `día${n === 1 ? '' : 's'} por encima del 40 %` : `día${n === 1 ? '' : 's'} de teletrabajo disponible${n === 1 ? '' : 's'}`}</span><span class="sc-sub">${fmt(s.tele)} de ${fmt(s.allowed)} usados · ${fmt(s.working)} laborables</span></span></span>
    <span class="sc-chips">
      <span class="sc-chip${b.vacation < 0 ? ' neg' : ''}"><b>${fmt(b.vacation)}</b><small>Vacaciones</small></span>
      <span class="sc-chip${b.prev < 0 ? ' neg' : ''}"><b>${quarter >= 2 ? '—' : fmt(b.prev)}</b><small>Año ant.</small></span>
      <span class="sc-chip${b.off < 0 ? ' neg' : ''}"><b>${fmt(b.off)}</b><small>Libre disp.</small></span>
      <span class="sc-chip${b.nonexp < 0 ? ' neg' : ''}"><b>${fmt(b.nonexp)}</b><small>No caducan</small></span>
    </span>
    <span class="sc-foot"><span>Pendientes ${year}</span><span class="sc-tap">Ver resumen ${icon('next', 14)}</span></span>`;
}
$('sum-card').addEventListener('click', () => { track('/resumen'); openSummaryPop(); });

// Resumen grande del trimestre (emergente)
function openSummaryPop() {
  const { year, quarter } = view;
  const s = quarterStats(year, quarter);
  const t = toDate(s);
  const used = s.allowed ? s.tele / s.allowed : (s.tele ? 1 : 0);
  const b = balances(year);
  // Reparto de los días marcados del trimestre
  const c = { tele: 0, vacation: 0, off: 0, medical: 0, other: 0 };
  for (const [k, st] of Object.entries(data.days)) {
    if (Number(k.slice(0, 4)) !== year || Math.floor((Number(k.slice(5, 7)) - 1) / 3) !== quarter) continue;
    if (isWeekend(new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10))))) continue;
    if (st === 'tele') c.tele++;
    else if (st === 'half') c.tele += 0.5;
    else if (st === 'mix') { c.tele += 0.5; c.off += 0.5; }
    else if (st === 'vacation' || st === 'vacprev') c.vacation++;
    else if (st === 'off') c.off++;
    else if (st === 'halfoff') c.off += 0.5;
    else if (st === 'medical' || st === 'sick') c.medical++;
    else if (st !== 'holiday') c.other++;
  }
  const parts = [['tele', 'Teletrabajo', 'tele'], ['vacation', 'Vacaciones', 'vacation'], ['off', 'Libre disp.', 'off'], ['medical', 'Médico y bajas', 'other'], ['other', 'Otros', 'hours']]
    .filter(([k]) => c[k]);
  const total = Math.max(1, s.working + c.vacation + c.off);
  const row = (ic, color, label, sub, val) => `<div class="sp2-row"><span class="sp2-ic" style="background:${color}">${icon(ic, 18)}</span><span>${label}<small>${sub}</small></span><b>${val}</b></div>`;
  closeSheet();
  const back = document.createElement('div');
  back.className = 'sheet-backdrop blur center';
  back.innerHTML = `<div class="sheet sum-pop" role="dialog" aria-modal="true" aria-label="Resumen del trimestre">
    <div class="sp2-hero${s.remaining < 0 ? ' over' : ''}"><span class="sc-ring">${ring(used)}<b>${Math.round(used * 100)}%</b></span>
      <span class="sc-text"><h2>Q${quarter + 1} ${year} · ${PLANTS[plant].name}</h2><span class="sc-big">${fmt(Math.abs(s.remaining))}</span><span class="sc-label">${s.remaining < 0 ? 'días por encima del 40 %' : 'días disponibles'}</span><span class="sc-sub">${t.pct == null ? 'El trimestre aún no ha empezado' : t.current ? `Vas al ${t.pct} % de teletrabajo a hoy` : `${t.pct} % de teletrabajo en el trimestre`}</span></span></div>
    <div class="sp2-sec"><p>Este trimestre</p>
      ${parts.length ? `<div class="sp2-bar">${parts.map(([k, , v]) => `<i style="width:${(c[k] / total) * 100}%;background:var(--${v})"></i>`).join('')}</div>
      <div class="sp2-legend">${parts.map(([k, l, v]) => `<span style="--dot:var(--${v})">${l} ${fmt(c[k])}</span>`).join('')}</div>` : '<p class="muted small">Aún no hay días marcados en este trimestre.</p>'}
      <div class="sp2-list">
        ${row('today', 'var(--accent)', 'Laborables', t.current ? `${fmt(t.u.working)} hasta hoy` : 'del trimestre', fmt(s.working))}
        ${row('allow', '#34c759', 'Permitidos (40 %)', `exacto ${s.allowedExact.toFixed(1).replace('.', ',')}`, fmt(s.allowed))}
        ${row('tele', 'var(--tele)', 'Teletrabajo marcado', t.current ? `${fmt(t.u.tele)} hasta hoy` : `${Math.round(s.pct)} % de los laborables`, fmt(s.tele))}
      </div></div>
    <div class="sp2-sec"><p>Días pendientes ${year}</p>
      <div class="sp2-list">
        ${row('vacation', 'var(--vacation)', 'Vacaciones', `${allowance(String(year), 'vacation')} al año`, fmt(b.vacation))}
        ${row('vacprev', 'var(--vacprev)', 'Vacaciones año anterior', quarter >= 2 ? 'caducaron el 30 de junio' : 'hasta el 30 de junio', quarter >= 2 ? '—' : fmt(b.prev))}
        ${row('off', 'var(--off)', 'Libre disposición', 'caducan el 31 de diciembre', fmt(b.off))}
        ${row('nonexp', 'var(--nonexp)', 'No caducan', `${fmt(data.nonexp)} ganados · ${fmt(b.nonexpUsed)} usados`, fmt(b.nonexp))}
      </div></div>
    <button class="done-btn" type="button">Cerrar</button>
  </div>`;
  document.body.append(back);
  back.addEventListener('click', (e) => { if (e.target === back || e.target.closest('.done-btn')) closeSheet(); });
}

// Días pendientes de consumir en el año del trimestre que se ve:
// · Vacaciones del año: allowance − vacaciones del año − «año anterior» usadas el año siguiente.
// · Vacaciones año anterior: lo que quedó del año pasado; se pueden gastar hasta el 30 de junio.
// · Libre disposición: allowance − libres (los medios días cuentan la mitad); caducan el 31 de diciembre.
function balances(year) {
  const used = { vacation: {}, vacprev: {}, off: {} };
  let nonexpUsed = 0;
  const add = (k, y, n) => { used[k][y] = (used[k][y] || 0) + n; };
  for (const [key, st] of Object.entries(data.days)) {
    const y = key.slice(0, 4);
    if (st === 'vacation') add('vacation', y, 1);
    else if (st === 'vacprev') add('vacprev', y, 1);
    else if (st === 'off') add('off', y, 1);
    else if (st === 'halfoff' || st === 'mix') add('off', y, 0.5);
    else if (st === 'nonexp') nonexpUsed++;
  }
  const vacLeft = (y) => allowance(y, 'vacation') - (used.vacation[y] || 0) - (used.vacprev[String(Number(y) + 1)] || 0);
  const y = String(year);
  return {
    vacation: vacLeft(y),
    prev: vacLeft(String(year - 1)),
    off: allowance(y, 'off') - (used.off[y] || 0),
    nonexp: data.nonexp - nonexpUsed, // no caducan: cuentan todos los años
    nonexpUsed,
  };
}


function renderMonths(year, quarter) {
  const container = $('months');
  container.innerHTML = '';
  const today = todayKey();
  const holidays = holidaysFor(year);

  for (let m = quarter * 3; m < quarter * 3 + 3; m++) {
    const card = document.createElement('div');
    card.className = 'card month';
    const title = document.createElement('h2');
    title.textContent = `${MONTHS[m]} ${year}`;
    card.appendChild(title);

    const grid = document.createElement('div');
    grid.className = 'grid';
    WEEKDAYS.forEach((w) => {
      const h = document.createElement('span');
      h.className = 'wd';
      h.textContent = w;
      grid.appendChild(h);
    });

    const first = new Date(year, m, 1);
    const offset = (first.getDay() + 6) % 7; // lunes = 0
    for (let i = 0; i < offset; i++) grid.appendChild(document.createElement('span'));

    const daysInMonth = new Date(year, m + 1, 0).getDate();
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, m, d);
      const key = dateKey(year, m, d);
      const cell = document.createElement('button');
      cell.className = 'day';
      cell.dataset.key = key;
      if (key === today) cell.classList.add('today');
      if (holidays[key]) {
        cell.classList.add('national');
        cell.title = holidays[key];
      }

      const num = document.createElement('span');
      num.className = 'num';
      num.textContent = d;
      cell.appendChild(num);

      if (isWeekend(date)) {
        cell.classList.add('weekend');
        cell.disabled = true;
      } else {
        const state = effectiveState(key);
        if (state) {
          cell.classList.add(state);
          cell.insertAdjacentHTML('beforeend', `<span class="icon">${icon(state, 13)}</span>`);
        }
        const pay = payOf(key);
        if (pay) {
          cell.classList.add('payday', `pay-${pay}`);
          cell.insertAdjacentHTML('beforeend', `<span class="pay-badge">${icon('payday', 11)}</span>`);
        }
        cell.setAttribute('aria-label', `${d} de ${MONTHS[m]}${state ? ': ' + STATES[state].name : ''}${holidays[key] ? ' (' + holidays[key] + ')' : ''}${pay ? ` · ${PAY_NAME[pay].toLowerCase()}` : ''}`);
      }
      grid.appendChild(cell);
    }
    card.appendChild(grid);
    container.appendChild(card);
  }
}

function renderHolidayList(year, quarter) {
  const ul = $('holiday-list');
  ul.innerHTML = '';
  const entries = Object.entries(holidaysFor(year))
    .filter(([key]) => Math.floor((Number(key.slice(5, 7)) - 1) / 3) === quarter)
    .sort(([a], [b]) => a.localeCompare(b));

  if (!entries.length) {
    ul.innerHTML = '<li>No hay festivos en este trimestre.</li>';
    return;
  }
  for (const [key, name] of entries) {
    const [y, mo, d] = key.split('-').map(Number);
    const weekday = new Date(y, mo - 1, d).toLocaleDateString('es-ES', { weekday: 'long' });
    const li = document.createElement('li');
    li.innerHTML = `<strong>${d} de ${MONTHS[mo - 1]}</strong> · ${name} <span class="muted">(${weekday})</span>`;
    ul.appendChild(li);
  }
}

function toast(text) {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = text;
  document.body.append(el);
  setTimeout(() => el.remove(), 2600);
}

// ---------- Calendario y tipos de día ----------

$('months').addEventListener('click', (e) => {
  const cell = e.target.closest('button.day');
  if (!cell || cell.disabled) return;
  const key = cell.dataset.key;
  // Nómina: cada toque pasa de nada a nómina, a paga extra y otra vez a nada (sin cambiar el tipo de día)
  if (brush === 'payday') {
    const cur = payOf(key);
    const next = !cur ? 'normal' : cur === 'normal' ? 'extra' : null;
    if (next) data.pays[key] = next;
    else if (PLANTS[plant].pays[key]) data.pays[key] = 'off';
    else delete data.pays[key];
    persist();
    render();
    if (next) toast(`${PAY_NAME[next]} el ${Number(key.slice(8))} de ${MONTHS[Number(key.slice(5, 7)) - 1]}`);
    return;
  }
  const cur = effectiveState(key);
  let next;
  if ((brush === 'half' && cur === 'halfoff') || (brush === 'halfoff' && cur === 'half')) next = 'mix';
  else if (cur === 'mix' && (brush === 'half' || brush === 'halfoff')) next = brush === 'half' ? 'halfoff' : 'half'; // quita esa mitad
  else next = cur === brush ? null : brush; // tocar un día con el mismo tipo lo desmarca
  if (next) data.days[key] = next;
  else delete data.days[key];
  persist();
  render();
});

// Cada grupo muestra en su botón la opción elegida (por defecto, la que da nombre al grupo)
const groupChoice = Object.fromEntries(Object.entries(GROUPS).map(([g, ks]) => [g, ks.includes(g) ? g : ks[0]]));
const brushInner = (key) => `<span class="brush-icon">${icon(key, 18)}</span><span class="brush-label">${STATES[key].label}</span>`;
const groupBtnInner = (key) => `${brushInner(key)}<span class="brush-more">${icon('chevron', 14)}</span>`;
const seenGroups = new Set();
$('brushes').innerHTML = Object.entries(STATES).filter(([, s]) => !s.combo).map(([key, s]) => {
  if (!s.group) return `<button class="brush ${key}" type="button" data-brush="${key}">${brushInner(key)}</button>`;
  if (seenGroups.has(s.group)) return '';
  seenGroups.add(s.group);
  const show = groupChoice[s.group];
  return `<button class="brush group-btn ${show}" type="button" data-group="${s.group}" aria-haspopup="menu">${groupBtnInner(show)}</button>`;
}).join('');

function setBrush(key) {
  brush = key;
  const g = STATES[key].group;
  if (g) {
    groupChoice[g] = key;
    const btn = document.querySelector(`.group-btn[data-group="${g}"]`);
    btn.className = `brush group-btn ${key}`;
    btn.innerHTML = groupBtnInner(key);
  }
  document.querySelectorAll('.brush').forEach((b) => b.classList.toggle('active', b.dataset.brush === key || (!!g && b.dataset.group === g)));
}

function openGroupMenu(btn) {
  closeGroupMenu();
  const pop = document.createElement('div');
  pop.className = 'menu group-menu';
  pop.setAttribute('role', 'menu');
  pop.innerHTML = GROUPS[btn.dataset.group].map((k) => `
    <button class="menu-item ${k} ${brush === k ? 'on' : ''}" role="menuitem" data-k="${k}">${icon(k, 20)}<span>${STATES[k].label}</span></button>`).join('');
  document.body.append(pop);
  // Bajo el botón y siempre dentro de la pantalla (los botones de la izquierda lo empujarían fuera)
  const r = btn.getBoundingClientRect();
  const w = pop.offsetWidth;
  const h = pop.offsetHeight;
  const left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
  const below = r.bottom + 6 + h <= window.innerHeight - 8;
  pop.style.left = `${Math.max(8, left)}px`;
  pop.style.right = 'auto';
  pop.style.top = `${below ? r.bottom + 6 : Math.max(8, r.top - h - 6)}px`;
  pop.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => {
    setBrush(b.dataset.k);
    track(`/tipo/${b.dataset.k}`);
    closeGroupMenu();
  }));
}
const closeGroupMenu = () => document.querySelector('.group-menu')?.remove();

$('brushes').addEventListener('click', (e) => {
  const btn = e.target.closest('button.brush');
  if (!btn) return;
  if (btn.dataset.group) {
    e.stopPropagation();
    return document.querySelector('.group-menu') ? closeGroupMenu() : openGroupMenu(btn);
  }
  setBrush(btn.dataset.brush);
  track(`/tipo/${btn.dataset.brush}`);
});
document.addEventListener('click', (e) => { if (!e.target.closest('.group-menu')) closeGroupMenu(); });
window.addEventListener('scroll', closeGroupMenu, { passive: true });
setBrush(brush);

// ---------- Trimestres (barra inferior) ----------

function shiftQuarter(delta) {
  let q = view.quarter + delta;
  let y = view.year;
  if (q < 0) { q = 3; y--; }
  if (q > 3) { q = 0; y++; }
  view = { year: y, quarter: q };
  render();
}

function goToday() {
  const t = new Date();
  view = { year: t.getFullYear(), quarter: Math.floor(t.getMonth() / 3) };
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

$('prev').addEventListener('click', () => shiftQuarter(-1));
$('next').addEventListener('click', () => shiftQuarter(1));
$('quarter-current').addEventListener('click', goToday);

// ---------- Menú ⋯ ----------

// Uso de la app en Vercel Analytics: es una sola página, así que cada función se cuenta como una
// página virtual. Solo se envía el nombre de la función, nunca los datos del calendario.
const track = (path) => { try { window.va?.('pageview', { path }); } catch (_) { /* sin analítica */ } };

// Por bloques desplegables, como en UnderCTRL: al abrir uno se cierra el otro
const MENU = [
  { label: 'Ir al trimestre actual', path: '/trimestre-actual', icon: 'today', run: () => goToday() },
  { label: 'Mis días', icon: 'allow', items: [
    { label: 'Días de vacaciones y libre', path: '/dias-por-ano', run: () => openAllowanceSheet() },
    { label: 'Días que no caducan', path: '/dias-no-caducan', run: () => openNonexpSheet() },
    { label: 'Cambiar calendario', path: '/calendario-planta', run: () => openPlantSheet() },
  ] },
  { label: 'Ajustes', icon: 'gear', items: [
    { label: 'Avisos', path: '/avisos', run: () => openNotifySheet() },
    { label: 'Opciones de visualización', path: '/visualizacion', run: () => openDisplaySheet() },
  ] },
  { label: 'Nube y copias', icon: 'cloud', items: [
    { label: 'Sincronización en la nube', path: '/sincronizacion', run: () => openSyncSheet() },
    { label: 'Exportar calendario', path: '/exportar', run: () => exportCalendar() },
    { label: 'Importar calendario', path: '/importar', run: () => $('import-input').click() },
  ] },
  { label: 'Ayuda', icon: 'help', items: [
    { label: 'Instrucciones de uso', path: '/instrucciones', run: () => openHelpSheet() },
    { label: 'Información', path: '/informacion', run: () => openInfoSheet() },
  ] },
];

function openMenu() {
  const menu = $('menu');
  menu.innerHTML = MENU.map((m, i) => (m.items ? `
    <button class="menu-item menu-group" role="menuitem" aria-expanded="false">${icon(m.icon, 20)}<span>${m.label}</span><i class="menu-chev">${icon('next', 16)}</i></button>
    <div class="menu-sub" role="group" aria-label="${m.label}" inert><div>
      ${m.items.map((x, j) => `<button class="menu-item" role="menuitem" data-i="${i}" data-j="${j}"><span>${x.label}</span></button>`).join('')}
    </div></div>`
    : `<button class="menu-item" role="menuitem" data-i="${i}">${icon(m.icon, 20)}<span>${m.label}</span></button>`)).join('');
  const groups = [...menu.querySelectorAll('.menu-group')];
  groups.forEach((g) => g.addEventListener('click', () => {
    const open = g.getAttribute('aria-expanded') !== 'true';
    groups.forEach((x) => {
      const on = x === g && open;
      x.setAttribute('aria-expanded', String(on));
      x.nextElementSibling.inert = !on;
    });
  }));
  menu.querySelectorAll('.menu-item[data-i]').forEach((b) => b.addEventListener('click', () => {
    const m = MENU[b.dataset.i];
    const it = b.dataset.j === undefined ? m : m.items[b.dataset.j];
    closeMenu();
    track(it.path);
    it.run();
  }));
  const r = $('menu-btn').getBoundingClientRect();
  menu.style.top = `${r.bottom + 6}px`;
  menu.style.right = `${Math.max(8, window.innerWidth - r.right)}px`;
  menu.style.maxHeight = `${Math.max(160, window.innerHeight - r.bottom - 18)}px`;
  menu.hidden = false;
  menu.scrollTop = 0;
  $('menu-btn').setAttribute('aria-expanded', 'true');
}

function closeMenu() {
  $('menu').hidden = true;
  $('menu-btn').setAttribute('aria-expanded', 'false');
}

$('menu-btn').addEventListener('click', (e) => {
  e.stopPropagation();
  if ($('menu').hidden) openMenu();
  else closeMenu();
});
document.addEventListener('click', (e) => {
  if (!$('menu').hidden && !e.target.closest('#menu')) closeMenu();
});
window.addEventListener('resize', closeMenu);

// ---------- Exportar / importar calendario (texto plano) ----------
// Una línea por día marcado: «AAAA-MM-DD<tab>Tipo». Las líneas con # son comentarios.

function calendarText() {
  const keys = Object.keys(data.days).sort();
  const lines = [
    '# Up to 40% · calendario de teletrabajo',
    `# Exportado el ${new Date().toLocaleDateString('es-ES')}`,
    '# Formato: fecha (AAAA-MM-DD) y tipo, separados por un tabulador.',
    `# Tipos: ${Object.values(STATES).filter((s) => !s.marker).map((s) => s.label).join(', ')}.`,
    '# Los festivos nacionales se marcan solos y no hace falta incluirlos.',
    '',
    '# Días de vacaciones y libre disposición al año (por defecto y años concretos)',
    `DIAS\tdefecto\tvacaciones=${data.allowances.vacation}\tlibre=${data.allowances.off}`,
    ...Object.entries(data.allowances.years).sort().map(([y, v]) => `DIAS\t${y}\tvacaciones=${v.vacation}\tlibre=${v.off}`),
    '# Días que no caducan ganados',
    `NOCADUCAN\t${data.nonexp}`,
    '# Nóminas marcadas a mano (normal, extra u off para quitar una del calendario de planta)',
    ...Object.entries(data.pays).sort().map(([k, v]) => `NOMINA\t${k}\t${v}`),
  ];
  let section = '';
  for (const key of keys) {
    const q = `Q${Math.floor((Number(key.slice(5, 7)) - 1) / 3) + 1} ${key.slice(0, 4)}`;
    if (q !== section) {
      section = q;
      lines.push('', `# ${q}`);
    }
    lines.push(`${key}\t${STATES[data.days[key]].label}`);
  }
  return lines.join('\n') + '\n';
}

async function exportCalendar() {
  const name = `up-to-40-calendario-${todayKey()}.txt`;
  const file = new File([calendarText()], name, { type: 'text/plain' });
  // En el móvil, el menú Compartir permite «Guardar en Archivos» o enviarlo
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Calendario Up to 40%' });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Acepta la etiqueta («Medio día teletrabajo») o la clave interna («half»), sin distinguir mayúsculas ni tildes
const normalize = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
const STATE_BY_NAME = {
  ...Object.fromEntries(Object.entries(STATES).filter(([, s]) => !s.marker).flatMap(([k, s]) => [[normalize(s.label), k], [k, k]])),
  libre: 'off', // copias anteriores a «Libre disposición»
};

function parseCalendar(text) {
  // Copias antiguas en JSON
  if (text.trim().startsWith('{')) {
    const obj = JSON.parse(text);
    return { days: cleanDays(obj.days), allowances: obj.allowances ? cleanAllowances(obj.allowances) : null, nonexp: obj.nonexp != null ? cleanNonexp(obj.nonexp) : null };
  }
  const days = {};
  const pays = {};
  let allowances = null;
  let nonexp = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const pm = line.match(/^NOMINA\s+(\d{4}-\d{2}-\d{2})\s+(normal|extra|off)/i);
    if (pm) { pays[pm[1]] = pm[2].toLowerCase(); continue; }
    const n = line.match(/^NOCADUCAN\s+([\d.,]+)/i);
    if (n) { nonexp = cleanNonexp(n[1].replace(',', '.')); continue; }
    const a = line.match(/^DIAS\s+(defecto|\d{4})\s+vacaciones=([\d.,]+)\s+libre=([\d.,]+)/i);
    if (a) {
      allowances ??= { years: {} };
      const v = { vacation: Number(a[2].replace(',', '.')), off: Number(a[3].replace(',', '.')) };
      if (a[1].toLowerCase() === 'defecto') Object.assign(allowances, v);
      else allowances.years[a[1]] = v;
      continue;
    }
    const m = line.match(/^(\d{4}-\d{2}-\d{2})[\s\t;,|·-]+(.+)$/);
    const state = m && STATE_BY_NAME[normalize(m[2])];
    if (state) days[m[1]] = state;
  }
  return { days, pays, allowances: allowances ? cleanAllowances(allowances) : null, nonexp };
}

$('import-input').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const { days, pays, allowances, nonexp } = parseCalendar(await file.text());
    const count = Object.keys(days).length;
    if (!count) throw new Error('vacío');
    if (!confirm(`Se importarán ${count} días y se sustituirá el calendario actual de este dispositivo. ¿Continuar?`)) return;
    data = { days, pays: pays ?? data.pays, allowances: allowances ?? data.allowances, nonexp: nonexp ?? data.nonexp };
    persist();
    render();
    toast(`Calendario importado (${count} días)`);
  } catch (_) {
    alert('El archivo no contiene un calendario válido.');
  } finally {
    e.target.value = '';
  }
});

function openInfoSheet() {
  closeSheet();
  const back = document.createElement('div');
  back.className = 'sheet-backdrop center';
  back.innerHTML = `
    <div class="sheet info-sheet" role="dialog" aria-modal="true" aria-label="Información">
      <span class="install-logo">${logoSVG(56)}</span>
      <h2 class="sheet-title">Up to 40%</h2>
      <p class="small muted">Versión ${APP_VERSION} · by OmT Finance</p>
      <p class="small">Calendario por trimestres para no pasarte del 40 % de teletrabajo, con los festivos nacionales y la cuenta de vacaciones, libre disposición y días que no caducan.</p>
      <p class="small muted">Tus datos se guardan en este dispositivo. Con la sincronización en la nube activada, se cifran en tu dispositivo antes de subirse.</p>
      <div class="info-actions"><button type="button" class="done-btn" data-close>Cerrar</button></div>
    </div>`;
  document.body.append(back);
  back.addEventListener('click', (e) => { if (e.target === back) closeSheet(); });
  back.querySelector('[data-close]').addEventListener('click', closeSheet);
}

// ---------- Calendario de planta (menú ⋯) ----------
function renderPlant() {
  $('plant-name').textContent = PLANTS[plant].name;
  $('holiday-title').textContent = `Festivos del trimestre · ${PLANTS[plant].name}`;
}
function openPlantSheet() {
  closeSheet();
  const back = document.createElement('div');
  back.className = 'sheet-backdrop';
  document.body.append(back);
  back.addEventListener('click', (e) => { if (e.target === back) closeSheet(); });
  const draw = () => {
    const n = Object.keys(PLANTS[plant].days).length;
    back.innerHTML = `
      <div class="sheet" role="dialog" aria-modal="true" aria-label="Cambiar calendario">
        <h2 class="sheet-title">Cambiar calendario</h2>
        <p class="muted small">Los festivos locales y los días libres de la planta se marcan solos como festivos, además de los nacionales.</p>
        <div class="seg" role="group" aria-label="Calendario">
          ${Object.entries(PLANTS).map(([k, p]) =>
            `<button type="button" data-plant="${k}" class="${plant === k ? 'on' : ''}" aria-pressed="${plant === k}">${p.name}</button>`).join('')}
        </div>
        <p class="muted small">${n ? `${PLANTS[plant].name}: ${n} días de 2027 (festivos locales y días libres).` : `${PLANTS[plant].name}: aún sin días propios; solo los festivos nacionales.`}</p>
        <div class="body-actions"><button class="done-btn" type="button">Listo</button></div>
      </div>`;
    back.querySelectorAll('[data-plant]').forEach((b) => b.addEventListener('click', () => {
      plant = b.dataset.plant;
      try { localStorage.setItem(PLANT_KEY, plant); } catch (_) { /* sin almacenamiento */ }
      renderPlant();
      render();
      queueReminders();
      draw();
    }));
    back.querySelector('.done-btn').addEventListener('click', closeSheet);
  };
  draw();
}

// ---------- Instrucciones de uso (menú ⋯) ----------
// Textos fijos. Cada apartado se abre y se cierra tocándolo; los abiertos se recuerdan mientras la app esté abierta.
const HELP = [
  { icon: 'today', title: 'Primeros pasos', items: [
    '<b>Instálala en el móvil</b> para abrirla como una app más: en el iPhone o iPad, desde Safari, botón Compartir › <b>Añadir a pantalla de inicio</b>; en Android, desde Chrome, menú de los tres puntos › <b>Instalar aplicación</b>. En el ordenador funciona en el navegador.',
    'Se ve un <b>trimestre</b> cada vez (Q1: enero–marzo, Q2: abril–junio…). Las flechas de abajo cambian de trimestre y al tocar el nombre del trimestre se vuelve al actual.',
    'Los datos se guardan <b>en el dispositivo</b>. Para tenerlos en varios (móvil, tablet, ordenador), activa la sincronización en la nube (más abajo).',
  ] },
  { icon: 'counter', title: 'El resumen de arriba', items: [
    'La <b>tarjeta</b> de arriba muestra los días de teletrabajo que aún puedes coger en el trimestre sin pasar del 40 %. Si te pasas, se vuelve roja y dice cuántos días estás por encima.',
    'El <b>anillo</b> es la parte del cupo que ya has gastado, y arriba a la derecha sale el % de teletrabajo sobre los laborables transcurridos, hoy incluido (cambia cada día).',
    'Abajo, los <b>días pendientes</b> del año: vacaciones, vacaciones del año anterior (hasta el 30 de junio), libre disposición (caducan el 31 de diciembre) y días que no caducan.',
    'Al <b>tocar la tarjeta</b> se abre el resumen completo: reparto de los días del trimestre, laborables, permitidos (el 40 % redondeado al medio día más cercano: 21,3 → 21,5; 21,2 → 21), y los pendientes del año.',
  ] },
  { icon: 'tele', title: 'Marcar días', items: [
    'Elige un <b>tipo de día</b> en los botones y toca los días del calendario. Para desmarcar un día, vuelve a tocarlo con el mismo tipo.',
    '<b>Teletrabajo</b>, <b>Libre disposición</b>, <b>Vacaciones</b> y <b>Otros</b> tienen una flecha: al tocarlos se abre un menú con sus variantes (medio día, año anterior…). El botón muestra la que tengas elegida.',
    'Un <b>medio día de teletrabajo</b> y un <b>medio día libre</b> se pueden combinar en el mismo día: marca uno y luego el otro.',
    'Los <b>festivos nacionales</b> ya vienen marcados (incluido Viernes Santo), y también los festivos locales y días libres de tu planta: elígela en <b>⋯ › Mis días › Cambiar calendario</b> (Getafe o Sevilla; su nombre sale arriba). Otros festivos márcalos con <b>Festivo</b>.',
  ] },
  { icon: 'other', title: 'Qué cuenta cada tipo', items: [
    '<b>Teletrabajo</b> suma 1 día y <b>medio día de teletrabajo</b>, 0,5.',
    '<b>Libre disposición</b>, <b>vacaciones</b> (también las del año anterior), <b>días con horas</b>, <b>días que no caducan</b> y <b>festivos</b> no cuentan como laborables: bajan los días permitidos.',
    '<b>Medio día libre</b> cuenta medio día laborable y gasta medio día de libre disposición.',
    '<b>Médico</b>, <b>Bajas</b> y <b>Otros</b> cuentan como laborables, pero sin teletrabajo.',
  ] },
  { icon: 'payday', title: 'Nóminas', items: [
    'Los días de cobro de tu planta ya vienen marcados con un billete. Para marcar otro, elige <b>Otros › Nómina</b> y toca el día: un toque, nómina; otro, paga extra; otro, nada. No cambia el tipo de día (puedes cobrar un día de teletrabajo).',
    'El día que cobras, al abrir la app sale un aviso con la fecha de la siguiente.',
  ] },
  { icon: 'bell', title: 'Avisos', items: [
    'En <b>⋯ › Ajustes › Avisos</b> se activan las notificaciones de este dispositivo (en iPhone, con la app añadida a la pantalla de inicio). Llegan aunque la app esté cerrada, por la mañana.',
    'Avisa del <b>cobro de la nómina</b>, si en algún trimestre estás <b>por encima del 40 %</b>, dos semanas y cinco días antes del <b>final del trimestre</b> si vas por encima del 40 %, de los <b>días que caducan</b> sin gastar y la víspera de los <b>festivos</b>. Cada aviso se puede quitar.',
  ] },
  { icon: 'allow', title: 'Vacaciones, libre y días que no caducan', items: [
    'En <b>⋯ › Mis días › Días de vacaciones y libre</b> se cambian los días de cada año (por defecto 21 de vacaciones y 4 de libre disposición), también solo para años concretos.',
    'En <b>⋯ › Mis días › Días que no caducan</b> se suman con el <b>+</b> cada vez que te den uno. Se gastan al marcarlos con <b>Otros › Días que no caducan</b> y no caducan nunca.',
  ] },
  { icon: 'cloud', title: 'Nube y copias', items: [
    '<b>⋯ › Nube y copias › Sincronización en la nube</b>: con un usuario y una contraseña, tu calendario se mantiene igual en todos tus dispositivos. Crear la cuenta es libre y gratis: solo usuario y contraseña. Si cambias días en dos sitios a la vez, de cada día se queda el último cambio.',
    'El calendario se <b>cifra en tu dispositivo</b> antes de subirse: nadie más puede leerlo. Si olvidas la contraseña, los datos de la nube no se pueden recuperar.',
    '<b>⋯ › Nube y copias › Exportar calendario</b> guarda un archivo de texto con tus días y tus días por año; <b>Importar calendario</b> lo carga en otro dispositivo (sustituye el calendario que haya).',
    '<b>⋯ › Ajustes › Opciones de visualización</b>: modo oscuro, claro o automático y el estilo: <b>Apple</b> (por defecto, fondo liso y colores del sistema) u <b>OmT</b> (el de siempre, con fondos de color a elegir).',
  ] },
];
const helpOpen = new Set();
function openHelpSheet() {
  closeSheet();
  const back = document.createElement('div');
  back.className = 'sheet-backdrop';
  back.innerHTML = `
    <div class="sheet help-sheet" role="dialog" aria-modal="true" aria-label="Instrucciones de uso">
      <h2 class="sheet-title">Instrucciones de uso</h2>
      <p class="muted small">Toca cada apartado para ver cómo funciona.</p>
      <div class="help-list">${HELP.map((h, i) => `
        <details class="help-sec" data-h="${i}" ${helpOpen.has(i) ? 'open' : ''}>
          <summary><span class="help-icon">${icon(h.icon, 20)}</span><b>${h.title}</b><span class="help-chev">${icon('chevron', 18)}</span></summary>
          <ul>${h.items.map((t) => `<li>${t}</li>`).join('')}</ul>
        </details>`).join('')}
      </div>
      <div class="body-actions"><button class="done-btn" type="button">Listo</button></div>
    </div>`;
  document.body.append(back);
  back.addEventListener('click', (e) => { if (e.target === back) closeSheet(); });
  back.querySelector('.done-btn').addEventListener('click', closeSheet);
  back.querySelectorAll('.help-sec').forEach((d) => d.addEventListener('toggle', () => {
    const i = Number(d.dataset.h);
    if (d.open) helpOpen.add(i); else helpOpen.delete(i);
  }));
}

// ---------- Opciones de visualización (modo y fondo) ----------

const WALLS = {
  glaciar: { name: 'Glaciar', c: ['96 165 250', '186 230 253', '56 189 248', '37 99 235'] },
  coral: { name: 'Coral', c: ['248 113 113', '253 164 175', '251 146 60', '244 63 94'] },
  menta: { name: 'Menta', c: ['52 211 153', '134 239 172', '45 212 191', '22 163 74'] },
  ambar: { name: 'Ámbar', c: ['251 191 36', '253 224 71', '251 146 60', '217 119 6'] },
};
const lightQuery = matchMedia('(prefers-color-scheme: light)');
// Estilo: 'apple' (por defecto, como las apps de Apple) u 'omt' (el de siempre, con los fondos de color)
let display = { theme: 'auto', wall: 'glaciar', ui: 'apple', ...load(DISPLAY_KEY, {}) };
if (!WALLS[display.wall]) display.wall = 'glaciar'; // fondos que ya no existen

function applyDisplay() {
  const light = display.theme === 'light' || (display.theme === 'auto' && lightQuery.matches);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  document.documentElement.dataset.wall = WALLS[display.wall] ? display.wall : 'glaciar';
  const apple = display.ui !== 'omt';
  document.documentElement.dataset.ui = apple ? 'apple' : 'omt';
  document.querySelector('meta[name="theme-color"]').setAttribute('content', apple ? (light ? '#f2f2f7' : '#000000') : light ? '#eef4fc' : '#07101f');
}
lightQuery.addEventListener('change', () => { if (display.theme === 'auto') applyDisplay(); });

// Miniatura de un fondo con los mismos degradados que el real
function wallPreview(key) {
  const [c1, c2, c3, c4] = WALLS[key].c;
  const light = document.documentElement.dataset.theme === 'light';
  const a = light ? 0.4 : 0.5;
  const base = light ? '#eef4fc' : '#07101f';
  return `radial-gradient(70% 60% at 15% 10%, rgb(${c1} / ${a}), transparent 70%), radial-gradient(60% 55% at 90% 25%, rgb(${c2} / ${a * 0.8}), transparent 72%),
    radial-gradient(70% 60% at 75% 95%, rgb(${c3} / ${a * 0.85}), transparent 70%), radial-gradient(60% 55% at 5% 85%, rgb(${c4} / ${a * 0.8}), transparent 72%), ${base}`;
}

function closeSheet() {
  document.querySelector('.sheet-backdrop')?.remove();
}

function openDisplaySheet() {
  closeSheet();
  const back = document.createElement('div');
  back.className = 'sheet-backdrop';
  document.body.append(back);
  back.addEventListener('click', (e) => { if (e.target === back) closeSheet(); });

  const draw = () => {
    back.innerHTML = `
      <div class="sheet" role="dialog" aria-modal="true" aria-label="Opciones de visualización">
        <h2 class="sheet-title">Opciones de visualización</h2>
        <p class="opt-label">Modo</p>
        <div class="seg" role="group" aria-label="Modo">
          ${[['dark', 'Oscuro'], ['light', 'Claro'], ['auto', 'Automático']].map(([v, l]) =>
            `<button type="button" data-theme-opt="${v}" class="${display.theme === v ? 'on' : ''}" aria-pressed="${display.theme === v}">${l}</button>`).join('')}
        </div>
        <p class="muted small">${display.theme === 'auto' ? 'Sigue el modo claro u oscuro del sistema.' : '&nbsp;'}</p>
        <p class="opt-label">Estilo</p>
        <div class="seg" role="group" aria-label="Estilo">
          ${[['apple', 'Apple'], ['omt', 'OmT']].map(([v, l]) =>
            `<button type="button" data-ui-opt="${v}" class="${(display.ui === 'omt' ? 'omt' : 'apple') === v ? 'on' : ''}" aria-pressed="${(display.ui === 'omt' ? 'omt' : 'apple') === v}">${l}</button>`).join('')}
        </div>
        <p class="muted small">${display.ui === 'omt' ? 'El estilo de siempre, con fondos de color.' : 'Como las apps de Apple: fondo liso, tarjetas sin borde y colores del sistema.'}</p>
        ${display.ui === 'omt' ? `<p class="opt-label">Fondo</p>
        <div class="walls">
          ${Object.entries(WALLS).map(([k, w]) =>
            `<button type="button" class="wall ${display.wall === k ? 'on' : ''}" data-wall-opt="${k}" style="background:${wallPreview(k)}" aria-pressed="${display.wall === k}">${w.name}</button>`).join('')}
        </div>` : ''}
        <div class="body-actions"><button class="done-btn" type="button">Listo</button></div>
      </div>`;
    back.querySelectorAll('[data-theme-opt]').forEach((b) => b.addEventListener('click', () => {
      display.theme = b.dataset.themeOpt;
      save(DISPLAY_KEY, display);
      applyDisplay();
      draw();
    }));
    back.querySelectorAll('[data-ui-opt]').forEach((b) => b.addEventListener('click', () => {
      display.ui = b.dataset.uiOpt;
      save(DISPLAY_KEY, display);
      applyDisplay();
      draw();
    }));
    back.querySelectorAll('[data-wall-opt]').forEach((b) => b.addEventListener('click', () => {
      display.wall = b.dataset.wallOpt;
      save(DISPLAY_KEY, display);
      applyDisplay();
      draw();
    }));
    back.querySelector('.done-btn').addEventListener('click', closeSheet);
  };
  draw();
}

// ---------- Días de vacaciones y libre disposición por año (menú ⋯) ----------

function openAllowanceSheet() {
  closeSheet();
  const back = document.createElement('div');
  back.className = 'sheet-backdrop';
  document.body.append(back);
  back.addEventListener('click', (e) => { if (e.target === back) closeSheet(); });
  const changed = () => { persist(); render(); };

  const draw = () => {
    const a = data.allowances;
    const years = Object.keys(a.years).sort();
    back.innerHTML = `
      <div class="sheet alw-sheet" role="dialog" aria-modal="true" aria-label="Días de vacaciones y libre">
        <h2 class="sheet-title">Días de vacaciones y libre</h2>
        <p class="muted small">Las vacaciones se gastan hasta el 30 de junio del año siguiente; los días de libre disposición caducan el 31 de diciembre.</p>
        <p class="opt-label">Cada año</p>
        <div class="alw-grid">
          <label class="alw-field"><span>Vacaciones</span><input class="a-vac" type="text" inputmode="decimal" value="${fmt(a.vacation)}"></label>
          <label class="alw-field"><span>Libre disposición</span><input class="a-off" type="text" inputmode="decimal" value="${fmt(a.off)}"></label>
        </div>
        <p class="opt-label">Años con otros días</p>
        ${years.length ? `<div class="alw-years">${years.map((y) => `
          <div class="alw-year" data-y="${y}">
            <span class="alw-y">${y}</span>
            <label class="alw-field"><span>Vacaciones</span><input class="y-vac" type="text" inputmode="decimal" value="${fmt(a.years[y].vacation)}"></label>
            <label class="alw-field"><span>Libre</span><input class="y-off" type="text" inputmode="decimal" value="${fmt(a.years[y].off)}"></label>
            <button class="alw-del" type="button" aria-label="Quitar ${y}">${icon('other', 18).replace('M12 8v8M8 12h8', 'M8 12h8')}</button>
          </div>`).join('')}</div>` : '<p class="muted small">Ninguno: todos los años usan los días de arriba.</p>'}
        <div class="alw-add">
          <input class="a-year" type="text" inputmode="numeric" maxlength="4" placeholder="Año" value="${String(view.year)}" aria-label="Año">
          <button class="text-btn a-add" type="button">${icon('allow', 16)} Añadir año</button>
        </div>
        <div class="body-actions"><button class="done-btn" type="button">Listo</button></div>
      </div>`;
    const num = (v) => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null; };
    back.querySelector('.a-vac').addEventListener('input', (e) => { const n = num(e.target.value); if (n != null) { a.vacation = n; changed(); } });
    back.querySelector('.a-off').addEventListener('input', (e) => { const n = num(e.target.value); if (n != null) { a.off = n; changed(); } });
    back.querySelectorAll('.alw-year').forEach((row) => {
      const y = row.dataset.y;
      row.querySelector('.y-vac').addEventListener('input', (e) => { const n = num(e.target.value); if (n != null) { a.years[y].vacation = n; changed(); } });
      row.querySelector('.y-off').addEventListener('input', (e) => { const n = num(e.target.value); if (n != null) { a.years[y].off = n; changed(); } });
      row.querySelector('.alw-del').addEventListener('click', () => { delete a.years[y]; changed(); draw(); });
    });
    back.querySelector('.a-add').addEventListener('click', () => {
      const y = back.querySelector('.a-year').value.trim();
      if (!/^\d{4}$/.test(y)) return toast('Escribe un año de cuatro cifras.');
      if (!a.years[y]) a.years[y] = { vacation: a.vacation, off: a.off };
      changed();
      draw();
      back.querySelector(`.alw-year[data-y="${y}"] .y-vac`)?.focus();
    });
    back.querySelectorAll('input').forEach((i) => i.addEventListener('focus', () => i.select()));
    back.querySelector('.done-btn').addEventListener('click', closeSheet);
  };
  draw();
}

// ---------- Días que no caducan (menú ⋯) ----------
// Se ganan de forma puntual: aquí se suman con +; se gastan al marcarlos en el calendario.
function openNonexpSheet() {
  closeSheet();
  const back = document.createElement('div');
  back.className = 'sheet-backdrop';
  document.body.append(back);
  back.addEventListener('click', (e) => { if (e.target === back) closeSheet(); });
  const draw = () => {
    const b = balances(view.year);
    back.innerHTML = `
      <div class="sheet nx-sheet" role="dialog" aria-modal="true" aria-label="Días que no caducan">
        <h2 class="sheet-title">Días que no caducan</h2>
        <p class="muted small">Súmalos cada vez que te den uno. Se gastan al marcarlos en el calendario con «Otros» → «Días que no caducan», y no caducan nunca.</p>
        <div class="nx-counter">
          <button class="nx-btn nx-minus" type="button" aria-label="Quitar uno" ${data.nonexp <= 0 ? 'disabled' : ''}>−</button>
          <div class="nx-value"><span class="nx-num">${fmt(data.nonexp)}</span><span class="nx-cap">días ganados</span></div>
          <button class="nx-btn nx-plus" type="button" aria-label="Añadir uno">+</button>
        </div>
        <dl class="nx-stats">
          <div><dt>Usados</dt><dd>${fmt(b.nonexpUsed)}</dd></div>
          <div><dt>Disponibles</dt><dd class="${b.nonexp < 0 ? 'neg' : ''}">${fmt(b.nonexp)}</dd></div>
        </dl>
        <div class="body-actions"><button class="done-btn" type="button">Listo</button></div>
      </div>`;
    const change = (d) => { data.nonexp = Math.max(0, data.nonexp + d); persist(); render(); draw(); };
    back.querySelector('.nx-plus').addEventListener('click', () => change(1));
    back.querySelector('.nx-minus').addEventListener('click', () => change(-1));
    back.querySelector('.done-btn').addEventListener('click', closeSheet);
  };
  draw();
}

// ---------- Invítame a un café ----------
function openDonateSheet() {
  closeSheet();
  track('/cafe');
  // En el iPhone con la app instalada, iOS abre los enlaces en un navegador interno donde el
  // pago de Ko-fi falla: se intenta abrir Safari y, si no se puede, se explica cómo pasar a él.
  const iosApp = isIOS && isStandalone();
  const back = document.createElement('div');
  back.className = 'sheet-backdrop blur center';
  back.innerHTML = `
    <div class="sheet donate-sheet" role="dialog" aria-modal="true" aria-label="Invítame a un café">
      <span class="donate-hero">${document.querySelector('.donate-icon').innerHTML.replace('width="20" height="20"', 'width="34" height="34"')}</span>
      <h2 class="sheet-title">¿Te ahorra tiempo?</h2>
      <p class="muted small">Up to 40% es gratis y sin anuncios. Si te resulta útil y quieres apoyar que siga mejorando, puedes invitarme a un café. Cualquier cantidad ayuda.</p>
      <a class="done-btn donate-go" href="${DONATE_URL}" target="_blank" rel="noopener">${iosApp ? 'Abrir en Safari' : 'Invitar a un café'}</a>
      ${iosApp ? `<p class="muted small donate-tip">Si se abre dentro de la app, pulsa el icono de Safari (abajo a la derecha) para hacer el pago allí.</p>
      <button class="text-btn donate-copy" type="button">Copiar enlace</button>` : ''}
      <button class="text-btn donate-later" type="button">Ahora no</button>
    </div>`;
  back.addEventListener('click', (e) => { if (e.target === back) closeSheet(); });
  back.querySelector('.donate-later').addEventListener('click', closeSheet);
  back.querySelector('.donate-go').addEventListener('click', (e) => {
    if (!iosApp) return void setTimeout(closeSheet, 300);
    e.preventDefault();
    // Atajo de iOS para abrir directamente en Safari; si no responde, enlace normal
    let left = false;
    const onHide = () => { left = true; };
    document.addEventListener('visibilitychange', onHide, { once: true });
    location.href = DONATE_URL.replace(/^https:\/\//, 'x-safari-https://');
    setTimeout(() => {
      document.removeEventListener('visibilitychange', onHide);
      if (!left && document.visibilityState === 'visible') window.open(DONATE_URL, '_blank', 'noopener');
    }, 1200);
  });
  back.querySelector('.donate-copy')?.addEventListener('click', async (e) => {
    try {
      await navigator.clipboard.writeText(DONATE_URL);
      e.target.textContent = 'Enlace copiado: pégalo en Safari';
    } catch {
      e.target.textContent = DONATE_URL.replace('https://', '');
    }
  });
  document.body.append(back);
}
if (DONATE_URL) {
  $('donate-btn').hidden = false;
  $('donate-btn').addEventListener('click', openDonateSheet);
}

// ---------- Sincronización en la nube (menú ⋯) ----------
// Cuenta con usuario y contraseña (como en las otras apps: crearla pide la clave de
// registro) y cifrado de extremo a extremo: el calendario se cifra aquí (PBKDF2 + AES-256-GCM)
// antes de subirse; el servidor solo guarda un bloque ilegible. Las claves derivan con sal propia
// («upto40-…»): mismo usuario que en las otras apps, cuenta distinta.
// Se fusiona día a día: de cada día gana el cambio más reciente (también al desmarcarlo); los días
// por año y los que no caducan, igual. El aspecto (modo y fondo) es de cada dispositivo.
const SYNC_API = 'api/sync';
const SYNC_EVERY_MS = 3 * 60 * 1000; // sincronización periódica mientras la app está abierta
const PBKDF2_ITERATIONS = 310000;
const TOMBSTONE_MS = 365 * 24 * 3600 * 1000; // los días desmarcados se recuerdan un año
const utf8 = new TextEncoder();

let sync = load(SYNC_KEY, null); // { username, user, auth, key, at }
const saveSync = () => { if (sync) save(SYNC_KEY, sync); else { try { localStorage.removeItem(SYNC_KEY); } catch (_) {} } };
let pushTimer = null;
let syncBusy = false;
let syncAgain = false;
let syncError = '';

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256hex = async (text) => hex(await crypto.subtle.digest('SHA-256', utf8.encode(text)));
const toB64 = (buf) => {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = (str) => Uint8Array.from(atob(str), (ch) => ch.charCodeAt(0));

async function deriveAccount(username, password) {
  const u = username.trim().toLowerCase();
  const base = await crypto.subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = (salt) => crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: utf8.encode(salt), iterations: PBKDF2_ITERATIONS }, base, 256);
  // Dos claves independientes: una para identificarse y otra (que nunca sale de aquí) para cifrar.
  const [auth, key] = await Promise.all([bits(`upto40-auth:${u}`), bits(`upto40-enc:${u}`)]);
  return { username: u, user: await sha256hex(`upto40-user:${u}`), auth: hex(auth), key: toB64(key) };
}

const aesKey = (account) => crypto.subtle.importKey('raw', fromB64(account.key), 'AES-GCM', false, ['encrypt', 'decrypt']);
async function encryptData(obj, account = sync) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(account), utf8.encode(JSON.stringify(obj)));
  return `${toB64(iv)}.${toB64(ct)}`;
}
async function decryptData(blob, account = sync) {
  const [iv, ct] = blob.split('.');
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(iv) }, await aesKey(account), fromB64(ct));
  return JSON.parse(new TextDecoder().decode(plain));
}

async function syncCall(action, extra = {}, account = sync) {
  const body = JSON.stringify({ action, user: account.user, auth: account.auth, ...extra });
  const res = await fetch(SYNC_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    // Al salir de la app, que la subida termine aunque se cierre (Safari lo limita a 64 KB).
    keepalive: document.hidden && body.length < 60000,
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(out.error || `http ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return out;
}

const syncErrorText = (err) => ({
  auth: 'Usuario o contraseña incorrectos.',
  exists: 'Ese nombre de usuario ya existe. Elige otro o entra con tu cuenta.',
  'too-many': 'Demasiados intentos. Espera un rato y vuelve a probar.',
  'not-configured': 'Falta conectar la base de datos en Vercel (Storage → Upstash Redis).',
  OperationError: 'No se han podido descifrar los datos de la nube.',
}[err.message || err.name] || 'No se pudo conectar con la nube. Se reintentará.');

// Lo que se sube: el calendario y las horas de cada cambio
const cloudPayload = () => ({ days: data.days, pays: data.pays, allowances: data.allowances, nonexp: data.nonexp, stamps });
const cleanCloud = (c) => ({ days: cleanDays(c?.days), pays: cleanPays(c?.pays), allowances: cleanAllowances(c?.allowances), nonexp: cleanNonexp(c?.nonexp), stamps: cleanStamps(c?.stamps) });

// Fusión: de cada día, la versión con la hora más reciente (un día sin marcar también cuenta).
// Empate (p. ej. datos de antes de la sincronización): manda la nube, salvo que allí no esté ese día.
function mergeMap(a, b, f) {
  const out = {};
  const at = {};
  const keys = new Set([...Object.keys(a[f]), ...Object.keys(a.stamps[f]), ...Object.keys(b[f]), ...Object.keys(b.stamps[f])]);
  const old = Date.now() - TOMBSTONE_MS;
  for (const k of keys) {
    const ta = a.stamps[f][k] || 0;
    const tb = b.stamps[f][k] || 0;
    const src = ta > tb || (ta === tb && !(k in b[f])) ? a : b;
    const t = Math.max(ta, tb);
    if (src[f][k]) out[k] = src[f][k];
    if (t && (src[f][k] || t > old)) at[k] = t;
  }
  return [out, at];
}
function mergeCalendars(a, b) {
  const [days, daysAt] = mergeMap(a, b, 'days');
  const [pays, paysAt] = mergeMap(a, b, 'pays'); // nóminas marcadas a mano, igual que los días
  const pick = (f) => (a.stamps[f] > b.stamps[f] ? a : b);
  return {
    days,
    pays,
    allowances: pick('allowances').allowances,
    nonexp: pick('nonexp').nonexp,
    stamps: { days: daysAt, pays: paysAt, allowances: Math.max(a.stamps.allowances, b.stamps.allowances), nonexp: Math.max(a.stamps.nonexp, b.stamps.nonexp) },
  };
}
// Forma comparable (sin orden) de lo que se sincroniza
const sorted = (o) => Object.entries(o).sort(([p], [q]) => (p < q ? -1 : 1));
const syncSig = (x) => JSON.stringify([
  sorted(x.days), sorted(x.stamps.days), sorted(x.pays), sorted(x.stamps.pays), x.allowances.vacation, x.allowances.off, sorted(x.allowances.years),
  x.nonexp, x.stamps.allowances, x.stamps.nonexp,
]);

// Hay cambios locales: se suben en unos segundos (se agrupan)
function queueSync() {
  if (!sync) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => syncNow(), 1500);
}

async function syncNow({ interactive = false } = {}) {
  if (!sync) return false;
  if (syncBusy) { syncAgain = true; return false; }
  syncBusy = true;
  clearTimeout(pushTimer);
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const remote = await syncCall('pull');
      const cloud = remote.blob ? cleanCloud(await decryptData(remote.blob)) : null;
      const mine = cloudPayload();
      const merged = cloud ? mergeCalendars(mine, cloud) : mine;
      // Lo nuevo de la nube se aplica aquí (sin marcarlo como cambio local)
      if (syncSig(merged) !== syncSig(mine)) {
        data = { days: merged.days, pays: merged.pays, allowances: merged.allowances, nonexp: merged.nonexp };
        stamps = merged.stamps;
        resetSnap();
        store();
        render();
        queueReminders();
      }
      // Y lo nuevo de aquí se sube
      if (cloud && syncSig(merged) === syncSig(cloud)) break;
      try {
        await syncCall('push', { blob: await encryptData(cloudPayload()), baseRev: remote.rev });
        break;
      } catch (err) {
        if (err.status !== 409) throw err; // otro dispositivo subió justo antes: se vuelve a fusionar
      }
    }
    sync.at = Date.now();
    syncError = '';
    saveSync();
    return true;
  } catch (err) {
    console.warn(err);
    syncError = syncErrorText(err);
    if (interactive) toast(syncError);
    return false;
  } finally {
    syncBusy = false;
    if (syncAgain) { syncAgain = false; queueSync(); }
  }
}

function syncStatusText() {
  if (!sync) return 'Desactivada';
  if (syncError) return syncError;
  if (!sync.at) return 'Pendiente';
  const mins = Math.round((Date.now() - sync.at) / 60000);
  return `Al día · ${mins < 1 ? 'hace un momento' : mins < 60 ? `hace ${mins} min` : new Date(sync.at).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}`;
}

function openSyncSheet(startMode = 'login') {
  closeSheet();
  const back = document.createElement('div');
  back.className = 'sheet-backdrop';
  document.body.append(back);
  back.addEventListener('click', (e) => { if (e.target === back) closeSheet(); });
  const sheet = document.createElement('div');
  sheet.className = 'sheet sync-sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', 'Sincronización en la nube');
  back.append(sheet);
  const title = '<h2 class="sheet-title">Sincronización en la nube</h2>';

  const renderConnected = () => {
    sheet.innerHTML = `${title}
      <div class="sync-status ${syncError ? 'bad' : 'ok'}">${icon('cloud', 22)}<span><b>Conectado como ${esc(sync.username)}</b><small class="s-status">${esc(syncStatusText())}</small></span></div>
      <p class="muted small">Tu calendario se cifra en este dispositivo antes de subirse. Entra con el mismo usuario y contraseña en tu otro móvil, tablet u ordenador para tenerlo también allí. Si cambias días en dos sitios a la vez, se juntan los cambios: de cada día se queda el último.</p>
      <p class="muted small">El modo y el fondo (Opciones de visualización) son de cada dispositivo.</p>
      <div class="row-btns">
        <button type="button" class="done-btn" data-now>${icon('refresh', 17)} Sincronizar ahora</button>
        <button type="button" class="ghost-btn danger" data-logout>${icon('logout', 17)} Desconectar</button>
      </div>
      <div class="body-actions"><button class="text-btn sync-done" type="button" data-close>Listo</button></div>`;
  };

  const renderForm = (mode = 'login') => {
    sheet.innerHTML = `${title}
      <p class="muted small">Para tener tu calendario en varios dispositivos. Se cifra aquí con tu contraseña antes de subirse: nadie más puede leerlo, ni siquiera el servidor. <b>Si olvidas la contraseña no se puede recuperar.</b></p>
      <div class="seg" role="group" aria-label="Cuenta">
        <button type="button" data-mode="login" class="${mode === 'login' ? 'on' : ''}">Ya tengo cuenta</button>
        <button type="button" data-mode="create" class="${mode === 'create' ? 'on' : ''}">Crear cuenta</button>
      </div>
      <label class="fld"><span>Usuario</span><input id="s-user" type="text" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40" /></label>
      <label class="fld"><span>Contraseña</span><input id="s-pass" type="password" autocomplete="${mode === 'create' ? 'new-password' : 'current-password'}" maxlength="128" /></label>
      ${mode === 'create' ? `
      <label class="fld"><span>Repite la contraseña</span><input id="s-pass2" type="password" autocomplete="new-password" maxlength="128" /></label>
      <p class="muted small">Gratis y para todos: solo usuario y contraseña.</p>` : ''}
      <p class="form-error" id="s-error" role="alert"></p>
      <div class="body-actions sync-actions">
        <button type="button" class="text-btn sync-done" data-close>Ahora no</button>
        <button type="button" class="done-btn" id="s-go">${mode === 'create' ? 'Crear cuenta' : 'Entrar'}</button>
      </div>`;
    const q = (sel) => sheet.querySelector(sel);
    q('#s-go').addEventListener('click', async () => {
      const err = q('#s-error');
      const username = q('#s-user').value.trim();
      const password = q('#s-pass').value;
      if (username.length < 3) return void (err.textContent = 'El usuario debe tener al menos 3 caracteres.');
      if (password.length < 8) return void (err.textContent = 'La contraseña debe tener al menos 8 caracteres.');
      if (mode === 'create' && password !== q('#s-pass2').value) return void (err.textContent = 'Las contraseñas no coinciden.');
      const btn = q('#s-go');
      btn.disabled = true;
      btn.textContent = 'Un momento…';
      err.textContent = '';
      try {
        const account = await deriveAccount(username, password);
        if (mode === 'create') await syncCall('register', {}, account);
        else await syncCall('pull', {}, account); // comprueba usuario y contraseña
        sync = { ...account, at: null };
        saveSync();
        const ok = await syncNow({ interactive: true });
        if (ok) toast(mode === 'create' ? 'Cuenta creada. Tu calendario ya está en la nube' : 'Conectado. Calendario sincronizado');
        renderConnected();
      } catch (e) {
        console.warn(e);
        err.textContent = syncErrorText(e);
        btn.disabled = false;
        btn.textContent = mode === 'create' ? 'Crear cuenta' : 'Entrar';
      }
    });
  };

  sheet.addEventListener('click', async (e) => {
    if (e.target.closest('[data-close]')) return closeSheet();
    const m = e.target.closest('[data-mode]');
    if (m) return renderForm(m.dataset.mode);
    if (e.target.closest('[data-now]')) {
      sheet.querySelector('.s-status').textContent = 'Sincronizando…';
      await syncNow({ interactive: true });
      renderConnected();
    }
    if (e.target.closest('[data-logout]')) {
      if (!confirm('¿Desconectar este dispositivo? El calendario se queda en él, pero dejará de sincronizarse.')) return;
      sync = null;
      saveSync();
      renderForm();
      toast('Sincronización desactivada en este dispositivo');
    }
  });
  if (sync) renderConnected();
  else renderForm(startMode);
}

// Mientras la app está abierta, trae cada poco lo cambiado en otros dispositivos; y al volver a ella
setInterval(() => { if (!document.hidden) syncNow(); }, SYNC_EVERY_MS);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
// Cambio de día con la app abierta o al volver a ella: se repinta (el % «a hoy» y el día marcado como hoy)
let shownDay = todayKey();
const checkDay = () => { if (todayKey() !== shownDay) { shownDay = todayKey(); render(); } };
setInterval(checkDay, 60 * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkDay(); });

// ---------- Nómina: aviso emergente al abrir la app ----------
// El día de cobro (o hasta 3 días después, si no se abrió la app) sale una vez por nómina y dispositivo.
const PAY_SEEN_KEY = 'teletrabajo:paySeen';
const addDays = (key, n) => {
  const d = new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)) + n);
  return dateKey(d.getFullYear(), d.getMonth(), d.getDate());
};
const longDate = (key) => `${Number(key.slice(8, 10))} de ${MONTHS[Number(key.slice(5, 7)) - 1]}`;
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
// Todas las nóminas conocidas (planta + marcadas a mano), ordenadas
function payKeys() {
  return [...new Set([...Object.keys(PLANTS[plant].pays), ...Object.keys(data.pays)])].filter((k) => payOf(k)).sort();
}
function maybeShowPayPopup(next = () => {}) {
  const today = todayKey();
  const recent = payKeys().filter((k) => k <= today && k >= addDays(today, -3)).pop();
  if (!recent || load(PAY_SEEN_KEY, null) === recent) return next();
  save(PAY_SEEN_KEY, recent);
  track('/nomina-cobrada');
  const pay = payOf(recent);
  const upcoming = payKeys().find((k) => k > today);
  const isToday = recent === today;
  const back = document.createElement('div');
  back.className = 'sheet-backdrop blur center';
  back.innerHTML = `
    <div class="sheet pay-pop" role="dialog" aria-modal="true" aria-label="${PAY_NAME[pay]} cobrada">
      <div class="pp-hero"><span class="pp-emoji">💸</span><span class="pp-tag">${pay === 'extra' ? 'Paga extra' : 'Nómina'}</span></div>
      <h2>${isToday ? `¡Hoy cobras ${pay === 'extra' ? 'la paga extra' : 'la nómina'}!` : `Ya has cobrado ${pay === 'extra' ? 'la paga extra' : 'la nómina'}`}</h2>
      <div class="pp-facts">
        <p>${icon('payday', 18)}<span>${isToday ? 'Ya debería estar en tu cuenta.' : `Se cobró el ${longDate(recent)}.`}</span></p>
        ${upcoming ? `<p>${icon('today', 18)}<span>Próxima: ${PAY_NAME[payOf(upcoming)].toLowerCase()} el ${longDate(upcoming)} (en ${daysBetween(today, upcoming)} días).</span></p>` : ''}
      </div>
      <button class="done-btn" type="button">¡Genial!</button>
    </div>`;
  document.body.append(back);
  const close = () => { closeSheet(); next(); };
  back.addEventListener('click', (e) => { if (e.target === back) close(); });
  back.querySelector('.done-btn').addEventListener('click', close);
}

// ---------- Avisos (notificaciones, menú ⋯) ----------
// Como en DocCTRL: la app calcula la lista de avisos y la guarda en IndexedDB («teletrabajo» → «meta»);
// al servidor (api/push) solo le sube los días en que toca avisar. Ese día, a las 7:00 UTC (8 o 9 en
// España), el cron de Vercel manda un push vacío y el service worker enseña los avisos de la lista.
// Se activan en cada dispositivo (no se sincronizan); en iPhone hace falta la app en la pantalla de inicio.
const NOTIFY_KEY = 'teletrabajo:notify';
const PUSH_HOUR_UTC = 7;
const NOTIFY_TYPES = {
  pay: ['Cobro de la nómina', 'El día que se cobra la nómina o la paga extra.'],
  over: ['Por encima del 40 %', 'Si en algún trimestre marcas más teletrabajo del permitido.'],
  risk: ['Final del trimestre', 'Dos semanas y cinco días antes de que acabe, si vas por encima del 40 %.'],
  expire: ['Días que caducan', 'Vacaciones del año anterior (30 de junio) y libre disposición (31 de diciembre) sin gastar.'],
  tomorrow: ['Festivos de mañana', 'La víspera de un festivo o de un día libre de la planta.'],
};
let notify = { on: false, types: Object.fromEntries(Object.keys(NOTIFY_TYPES).map((k) => [k, true])), ...load(NOTIFY_KEY, {}) };
const saveNotify = () => save(NOTIFY_KEY, notify);

function reminderList() {
  const out = [];
  const today = todayKey();
  const until = addDays(today, 400);
  const add = (k, d, t, b) => { if (d >= today && d <= until) out.push({ k, d, t, b }); };
  const on = (t) => notify.types[t] !== false;
  const keys = payKeys();
  if (on('pay')) {
    keys.forEach((k, i) => {
      const pay = payOf(k);
      const nxt = keys[i + 1];
      add(`pay:${k}:${pay}`, k, pay === 'extra' ? '💸 Hoy cobras la paga extra' : '💸 Hoy cobras la nómina',
        `Ya debería estar en tu cuenta.${nxt ? ` La siguiente: ${PAY_NAME[payOf(nxt)].toLowerCase()} el ${longDate(nxt)}.` : ''}`);
    });
  }
  // Trimestres: el actual y los tres siguientes
  const now = new Date();
  for (let i = 0; i < 4; i++) {
    const qi = Math.floor(now.getMonth() / 3) + i;
    const y = now.getFullYear() + Math.floor(qi / 4);
    const q = qi % 4;
    const s = quarterStats(y, q);
    const name = `Q${q + 1} ${y}`;
    if (on('over') && s.remaining < 0) {
      add(`over:${y}-${q}:${s.tele}:${s.allowed}`, today, '⚠️ Por encima del 40 %',
        `En ${name} tienes ${fmt(s.tele)} días de teletrabajo y el máximo es ${fmt(s.allowed)}: te sobran ${fmt(-s.remaining)}.`);
    }
    if (on('risk') && i === 0 && s.remaining >= 0) {
      const upTo = quarterStats(y, q, now);
      const pct = upTo.working ? (upTo.tele / upTo.working) * 100 : 0;
      if (pct > RATIO * 100) {
        const end = dateKey(y, q * 3 + 2, new Date(y, q * 3 + 3, 0).getDate());
        for (const n of [14, 5]) {
          add(`risk:${y}-${q}:${n}`, addDays(end, -n), '🕒 Se acaba el trimestre',
            `Quedan ${n} días de ${name} y vas al ${Math.round(pct)} % de teletrabajo (máximo 40 %). Te quedan ${fmt(s.remaining)} días disponibles: cuida no pasarte.`);
        }
      }
    }
  }
  // Días que caducan
  if (on('expire')) {
    const y = now.getFullYear();
    const b = balances(y);
    if (b.prev > 0) {
      for (const d of [`${y}-06-01`, `${y}-06-20`]) {
        add(`exp:prev:${d}:${b.prev}`, d, '🏖️ Vacaciones del año anterior', `Te quedan ${fmt(b.prev)} días de ${y - 1} y caducan el 30 de junio.`);
      }
    }
    if (b.off > 0) {
      for (const d of [`${y}-12-01`, `${y}-12-15`]) {
        add(`exp:off:${d}:${b.off}`, d, '📅 Días de libre disposición', `Te quedan ${fmt(b.off)} días de libre disposición y caducan el 31 de diciembre.`);
      }
    }
  }
  // La víspera (último laborable antes) de un festivo o día libre de planta entre semana
  if (on('tomorrow')) {
    for (let d = today; d <= addDays(today, 120); d = addDays(d, 1)) {
      const date = new Date(d);
      const name = holidaysFor(date.getFullYear())[d];
      if (!name || isWeekend(new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))))) continue;
      // Solo el primero de varios seguidos
      let prev = addDays(d, -1);
      const isFree = (k) => { const dt = new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10))); return isWeekend(dt) || !!holidaysFor(dt.getFullYear())[k]; };
      while (isWeekend(new Date(Number(prev.slice(0, 4)), Number(prev.slice(5, 7)) - 1, Number(prev.slice(8, 10))))) prev = addDays(prev, -1);
      if (holidaysFor(Number(prev.slice(0, 4)))[prev]) continue;
      let last = d;
      while (isFree(addDays(last, 1))) last = addDays(last, 1);
      const gap = daysBetween(prev, d);
      const free = daysBetween(d, last) + 1;
      add(`eve:${d}`, prev, gap === 1 ? '🎉 Mañana no se trabaja' : `🎉 El ${['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))).getDay()]} no se trabaja`,
        `${name}${free > 1 ? `: ${free} días seguidos sin trabajar, hasta el ${longDate(last)}` : ''}.`);
    }
  }
  return out.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)).slice(0, 600);
}

// IndexedDB compartida con el service worker
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('teletrabajo', 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('meta')) req.result.createObjectStore('meta'); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idb(mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('meta', mode);
    const req = fn(tx.objectStore('meta'));
    tx.oncomplete = () => resolve(req && req.result);
    tx.onerror = () => reject(tx.error);
  });
}
const kvGet = (k) => idb('readonly', (st) => st.get(k));
const kvSet = (k, v) => idb('readwrite', (st) => st.put(v, k));

let meta = {}; // { device, subscribed }
const canNotify = () => 'Notification' in window && 'serviceWorker' in navigator;
const canPush = () => canNotify() && 'PushManager' in window;
let serverOK = null;

async function pushApi(body) {
  const res = await fetch('api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(out.error || `http ${res.status}`), { status: res.status });
  return out;
}
async function checkServer() {
  try {
    const res = await fetch('api/push', { cache: 'no-store' });
    serverOK = res.ok && (await res.json()).configured === true;
  } catch (_) {
    serverOK = false;
  }
  return serverOK;
}
const randomHex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
async function saveMeta(patch) {
  meta = { ...meta, ...patch };
  await kvSet('meta', meta).catch(() => {});
}

// Guarda la lista para el service worker y sube los días de aviso al servidor
async function storeReminders() {
  const list = reminderList();
  await kvSet('reminders', list).catch(() => {});
  if (!meta.subscribed || !notify.on) return;
  const today = todayKey();
  const shown = new Set((await kvGet('shown').catch(() => null)) || []);
  const times = [...new Set(list.filter((r) => r.d > today || !shown.has(r.k)).map((r) => r.d))].map((d) => {
    const [y, m, dd] = d.split('-').map(Number);
    return Math.max(Date.UTC(y, m - 1, dd, PUSH_HOUR_UTC), Date.now() + 60e3); // los de hoy, en el próximo envío
  });
  try { await pushApi({ action: 'schedule', device: meta.device, times }); } catch (err) {
    if (err.status === 404) await saveMeta({ subscribed: false }); // el servidor olvidó el dispositivo
  }
}
let reminderTimer;
function queueReminders() {
  clearTimeout(reminderTimer);
  reminderTimer = setTimeout(() => storeReminders(), 1200);
}

async function subscribePush() {
  if (!canPush() || !(await checkServer())) { await saveMeta({ subscribed: false }); return false; }
  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const { publicKey } = await pushApi({ action: 'key' });
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(publicKey) });
    }
    const device = meta.device || randomHex(16);
    await pushApi({ action: 'subscribe', device, sub: sub.toJSON() });
    await saveMeta({ device, subscribed: true });
    await storeReminders();
    return true;
  } catch (err) {
    console.warn(err);
    await saveMeta({ subscribed: false });
    return false;
  }
}

async function enableNotifications() {
  if (!canNotify()) {
    alert(isIOS && !isStandalone()
      ? 'En el iPhone y el iPad los avisos solo funcionan con la app añadida a la pantalla de inicio. Añádela desde Safari (Compartir → Añadir a pantalla de inicio), ábrela desde su icono y actívalos ahí.'
      : 'Este navegador no permite notificaciones.');
    return false;
  }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') {
    alert('Sin permiso no se pueden mostrar avisos. Puedes darlo en los ajustes del móvil o del navegador (Notificaciones → Up to 40%).');
    return false;
  }
  notify.on = true;
  saveNotify();
  const pushed = await subscribePush();
  (await navigator.serviceWorker.ready).showNotification('Avisos activados ✅', {
    body: pushed ? 'Te avisaré del cobro de la nómina, si te pasas del 40 % y antes de que acabe el trimestre.' : 'El servidor de avisos no está disponible todavía.',
    icon: 'icons/icon-192.png',
    tag: 'u40-test',
  });
  return true;
}

async function disableNotifications() {
  notify.on = false;
  saveNotify();
  if (meta.device) pushApi({ action: 'unsubscribe', device: meta.device }).catch(() => {});
  await saveMeta({ subscribed: false });
}

async function sendTest() {
  if (meta.subscribed) {
    try {
      await pushApi({ action: 'test', device: meta.device });
      toast('Aviso enviado: llega en unos segundos');
      return;
    } catch (_) {
      toast('El servidor no ha podido enviarlo');
    }
  }
  (await navigator.serviceWorker.ready).showNotification('Up to 40%', { body: 'Así se verán los avisos.', icon: 'icons/icon-192.png', tag: 'u40-test' });
}

function openNotifySheet() {
  closeSheet();
  const back = document.createElement('div');
  back.className = 'sheet-backdrop';
  document.body.append(back);
  back.addEventListener('click', (e) => { if (e.target === back) closeSheet(); });
  const draw = () => {
    const perm = canNotify() ? Notification.permission : 'unsupported';
    const active = notify.on && perm === 'granted';
    let st;
    if (perm === 'unsupported') {
      st = ['bad', 'Este navegador no puede mostrar avisos', isIOS && !isStandalone()
        ? 'En iPhone/iPad: añade Up to 40% a la pantalla de inicio desde Safari y ábrela desde su icono.' : 'Prueba con Chrome o Safari actualizados.'];
    } else if (perm === 'denied') {
      st = ['bad', 'Avisos bloqueados', 'Permite las notificaciones de Up to 40% en los ajustes del móvil o del navegador.'];
    } else if (!active) {
      st = ['', 'Avisos desactivados', 'Actívalos y te avisaré aunque la app esté cerrada.'];
    } else if (meta.subscribed) {
      st = ['ok', 'Avisos activados', 'Llegan aunque la app esté cerrada, por la mañana del día que toca (hacia las 8 o las 9).'];
    } else {
      st = ['bad', 'Avisos sin servidor', serverOK === false ? 'El servidor de avisos no está disponible (falta conectar la base de datos en Vercel).' : 'Comprobando el servidor de avisos…'];
    }
    const next = reminderList().slice(0, 5);
    back.innerHTML = `
      <div class="sheet notify-sheet" role="dialog" aria-modal="true" aria-label="Avisos">
        <h2 class="sheet-title">Avisos</h2>
        <div class="sync-status ${st[0]}">${icon('bell', 22)}<span><b>${st[1]}</b><small>${st[2]}</small></span></div>
        <div class="row-btns">
          ${active
            ? `<button type="button" class="ghost-btn" data-test>${icon('bell', 17)} Probar aviso</button><button type="button" class="ghost-btn danger" data-off>Desactivar</button>`
            : perm === 'default' || perm === 'granted' ? `<button type="button" class="done-btn" data-on>${icon('bell', 18)} Activar avisos</button>` : ''}
        </div>
        <p class="opt-label">Qué avisar</p>
        <div class="notify-types">${Object.entries(NOTIFY_TYPES).map(([k, [t, d]]) => `
          <label class="notify-type"><span><b>${t}</b><small>${d}</small></span><input type="checkbox" data-type="${k}" ${notify.types[k] !== false ? 'checked' : ''}></label>`).join('')}
        </div>
        <p class="opt-label">Próximos avisos</p>
        ${next.length ? `<ul class="next-list">${next.map((r) => `<li><span>${Number(r.d.slice(8))}/${Number(r.d.slice(5, 7))}</span><span><b>${esc(r.t)}</b><small>${esc(r.b)}</small></span></li>`).join('')}</ul>`
          : '<p class="muted small">No hay avisos próximos.</p>'}
        <div class="body-actions"><button class="done-btn" type="button" data-close>Listo</button></div>
      </div>`;
  };
  draw();
  if (serverOK === null) checkServer().then(draw);
  back.addEventListener('click', async (e) => {
    if (e.target.closest('[data-close]')) return closeSheet();
    if (e.target.closest('[data-on]')) { await enableNotifications(); draw(); renderNotifyBanner(); }
    if (e.target.closest('[data-off]')) { await disableNotifications(); draw(); renderNotifyBanner(); }
    if (e.target.closest('[data-test]')) sendTest();
  });
  back.addEventListener('change', (e) => {
    const t = e.target.closest('[data-type]');
    if (!t) return;
    notify.types[t.dataset.type] = t.checked;
    saveNotify();
    queueReminders();
    draw();
  });
}

// Al abrir: lee el estado compartido con el service worker, renueva la suscripción y la lista de avisos
// Aviso arriba si las notificaciones no están activas en este dispositivo («Ahora no» lo oculta 7 días)
const NOTIFY_HIDE_KEY = 'teletrabajo:notifyBannerHidden';
const notifyActive = () => notify.on && canNotify() && Notification.permission === 'granted' && meta.subscribed;
function renderNotifyBanner() {
  const el = $('notify-banner');
  const hiddenUntil = Number(load(NOTIFY_HIDE_KEY, 0)) || 0;
  if (notifyActive() || Date.now() < hiddenUntil) { el.hidden = true; return; }
  const perm = canNotify() ? Notification.permission : 'unsupported';
  const text = perm === 'unsupported'
    ? (isIOS && !isStandalone()
      ? 'Para recibirlos en el iPhone, añade Up to 40% a la pantalla de inicio (Compartir › Añadir a pantalla de inicio) y ábrela desde su icono.'
      : 'Este navegador no puede mostrar notificaciones.')
    : perm === 'denied'
      ? 'Están bloqueadas: permite las notificaciones de Up to 40% en los ajustes del móvil o del navegador.'
      : 'Actívalos para saber cuándo cobras la nómina, si te pasas del 40 % y cuándo se acaba el trimestre.';
  el.innerHTML = `
    <span class="nb-icon">${icon('bell', 20)}</span>
    <span class="nb-text"><b>Avisos desactivados</b><small>${text}</small></span>
    <span class="nb-actions">
      ${perm === 'default' || perm === 'granted' ? '<button type="button" class="done-btn" data-nb-on>Activar</button>' : ''}
      <button type="button" class="text-btn" data-nb-later>Ahora no</button>
    </span>`;
  el.hidden = false;
}
$('notify-banner').addEventListener('click', async (e) => {
  if (e.target.closest('[data-nb-on]')) {
    track('/aviso-activar');
    await enableNotifications();
    renderNotifyBanner();
  }
  if (e.target.closest('[data-nb-later]')) {
    save(NOTIFY_HIDE_KEY, Date.now() + 7 * 864e5);
    renderNotifyBanner();
  }
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') renderNotifyBanner(); });

(async () => {
  try { meta = (await kvGet('meta')) || {}; } catch (_) { meta = {}; }
  if (notify.on && canPush() && Notification.permission === 'granted' && !meta.subscribed) await subscribePush();
  else storeReminders();
  renderNotifyBanner();
})();

// ---------- Gran novedad: la nube, para todos (aviso especial, una vez por dispositivo) ----------
// Más vistoso que el aviso de novedades normal: pantalla completa con degradado animado, nube que
// flota, confeti y un botón directo a «Crear cuenta». Sustituye al aviso de novedades de esta versión.
const CLOUD_LAUNCH_KEY = 'teletrabajo:cloudForAll';
function maybeShowCloudLaunch(next = () => {}) {
  if (load(CLOUD_LAUNCH_KEY, false)) return next();
  save(CLOUD_LAUNCH_KEY, true);
  save(SEEN_KEY, APP_VERSION); // ya no sale además el aviso de novedades normal
  track('/nube-para-todos');
  const connected = !!sync;
  const confetti = Array.from({ length: 26 }, (_, i) => {
    const colors = ['#ffd60a', '#ff375f', '#30d158', '#64d2ff', '#ffffff', '#bf5af2'];
    return `<i style="--x:${(i * 37) % 100}%;--d:${(i % 7) * 0.18}s;--r:${(i * 53) % 360}deg;--c:${colors[i % colors.length]}"></i>`;
  }).join('');
  const back = document.createElement('div');
  back.className = 'launch-backdrop';
  back.innerHTML = `
    <div class="launch" role="dialog" aria-modal="true" aria-labelledby="launch-title">
      <div class="launch-confetti" aria-hidden="true">${confetti}</div>
      <span class="launch-pill">✨ Gran novedad</span>
      <div class="launch-cloud" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="76" height="76" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 9.5a4 4 0 0 1-.5 8.5z"/><path d="M12 11v5M9.5 13.5L12 11l2.5 2.5"/></svg>
      </div>
      <h2 id="launch-title">La nube, para todos</h2>
      <p class="launch-lead">${connected
        ? 'Ya la usas. Desde hoy cualquiera puede tener su calendario en la nube, sin clave ni invitación: cuéntaselo a tus compañeros.'
        : 'Desde hoy cualquiera puede guardar su calendario en la nube y tenerlo en todos sus dispositivos. Sin clave ni invitación.'}</p>
      <ul class="launch-list">
        <li><span>🆓</span><span><b>Sin clave de registro</b><small>Crea tu cuenta en un minuto, solo con usuario y contraseña.</small></span></li>
        <li><span>📱</span><span><b>Móvil, tablet y ordenador</b><small>Marca un día en uno y aparece en los demás.</small></span></li>
        <li><span>🔒</span><span><b>Cifrado en tu dispositivo</b><small>Nadie más puede leer tu calendario, ni siquiera el servidor.</small></span></li>
      </ul>
      <div class="launch-actions">
        <button class="launch-go" type="button">${connected ? '¡Genial!' : 'Crear mi cuenta gratis'}</button>
        ${connected ? '' : '<button class="launch-later" type="button">Más tarde</button>'}
      </div>
    </div>`;
  document.body.append(back);
  const close = (then) => {
    back.classList.add('closing');
    setTimeout(() => { back.remove(); then(); }, 260);
  };
  back.querySelector('.launch-go').addEventListener('click', () => {
    if (connected) return close(next);
    track('/nube-para-todos/crear');
    close(() => openSyncSheet('create'));
  });
  back.querySelector('.launch-later')?.addEventListener('click', () => close(next));
}

// ---------- Aviso de novedades (al abrir la app tras una actualización) ----------
// Sale en cada apertura hasta que se marca «No volver a mostrar»; la siguiente versión vuelve a avisar.
const SEEN_KEY = 'teletrabajo:seenVersion';
const CHANGELOG = {
  '2.4.0': [
    ['cloud', 'La nube, para todos', 'Cualquiera puede crear su cuenta de sincronización en ⋯ › Nube y copias › Sincronización en la nube, sin clave de registro: solo usuario y contraseña.'],
  ],
  '2.3.0': [
    ['counter', 'Resumen en tarjeta', 'El resumen de arriba es ahora una tarjeta con los días disponibles, un anillo con el cupo gastado y los pendientes del año. Al tocarla se abre el resumen completo del trimestre.'],
  ],
  '2.2.0': [
    ['payday', 'Nóminas', 'Los días de cobro de Getafe vienen marcados con un billete (también la paga extra), y puedes marcar otros en Otros › Nómina. El día que cobras sale un aviso al abrir la app.'],
    ['bell', 'Avisos', 'En ⋯ › Ajustes › Avisos: cobro de la nómina, si te pasas del 40 %, final del trimestre en riesgo, días que caducan y víspera de festivos. Llegan aunque la app esté cerrada; si no los tienes activos, arriba sale un aviso para activarlos.'],
    ['holiday', 'Getafe 2027 revisado', 'Añadidos los días libres del 23 y 24 de diciembre.'],
  ],
  '2.1.0': [
    ['holiday', 'Calendario de planta', 'En ⋯ › Mis días › Cambiar calendario eliges Getafe o Sevilla. Los festivos locales y los días libres de la planta se marcan solos como festivos (Getafe 2027 ya está incluido). El nombre sale arriba, junto al título.'],
  ],
  '2.0.0': [
    ['palette', 'Nuevo estilo Apple', 'Fondo liso, tarjetas sin borde, iconos en cuadrados de color y los colores del sistema, como en UnderCTRL y PayCTRL. El estilo de siempre sigue en ⋯ › Ajustes › Opciones de visualización › OmT.'],
    ['tele', 'Teletrabajo a hoy', 'El tercer cuadro muestra el % de teletrabajo sobre los laborables transcurridos del trimestre y cambia cada día.'],
  ],
  '1.3.0': [
    ['cloud', 'Sincronización en la nube', 'En el menú ⋯ puedes entrar con tu usuario (la cuenta se crea con la misma clave de registro que en las otras apps) y tener el mismo calendario en el móvil, la tablet y el ordenador. Se cifra en tu dispositivo antes de subirse.'],
  ],
  '1.1.0': [
    ['halfoff', 'Medio día libre', 'Consume medio día de libre disposición y medio laborable. Se puede combinar con medio día de teletrabajo en el mismo día.'],
    ['vacprev', 'Vacaciones año anterior', 'Para gastar, hasta el 30 de junio, las vacaciones que te quedaron del año pasado.'],
    ['hours', 'Días con horas', 'No cuentan como laborables, igual que las vacaciones.'],
    ['nonexp', 'Días que no caducan', 'Los días que ganas se suman con el + del menú ⋯ y se gastan al marcarlos. No cuentan como laborables y nunca caducan.'],
    ['other', 'Botón «Otros» ampliado', 'Al pulsarlo eliges entre Días que no caducan, Médico, Bajas u Otros. Médico, Bajas y Otros cuentan como laborables.'],
    ['half', 'Seis botones agrupados', 'Teletrabajo, Libre disposición, Vacaciones y Otros abren un menú con sus variantes (medio día, año anterior…). El botón muestra la que tengas elegida.'],
    ['off', '«Libre» pasa a «Libre disposición»', 'Es el mismo día libre de antes, con un nombre más preciso.'],
    ['counter', 'Días pendientes', 'El resumen muestra los días que te quedan de vacaciones, del año anterior, de libre disposición y los que no caducan.'],
    ['allow', 'Días por año', 'En el menú ⋯ puedes cambiar los días de vacaciones (21) y de libre disposición (4), también para años concretos.'],
  ],
};

function maybeShowUpdates(next = () => {}) {
  const notes = CHANGELOG[APP_VERSION];
  const seen = load(SEEN_KEY, null);
  if (!notes || seen === APP_VERSION) return next();
  // Instalación nueva (sin nada apuntado): no hay novedades que contar
  if (seen == null && !Object.keys(data.days).length) {
    save(SEEN_KEY, APP_VERSION);
    return next();
  }
  const back = document.createElement('div');
  back.className = 'whatsnew-backdrop';
  back.innerHTML = `
    <div class="whatsnew" role="dialog" aria-modal="true" aria-labelledby="wn-title">
      <div class="wn-hero">
        <span class="wn-spark">${icon('sparkle', 40)}</span>
        <h2 id="wn-title">¡Nueva versión!</h2>
        <span class="wn-pill">Versión ${APP_VERSION}</span>
      </div>
      <ul class="wn-list">${notes.map(([ic, title, text]) => `
        <li class="${ic}"><span class="wn-icon">${icon(ic, 20)}</span><span><b>${title}</b><span>${text}</span></span></li>`).join('')}
      </ul>
      <div class="wn-footer">
        <label class="no-more"><input type="checkbox" id="wn-no-more"> No volver a mostrar</label>
        <button class="done-btn" type="button" id="wn-ok">Aceptar</button>
      </div>
    </div>`;
  document.body.append(back);
  back.querySelector('#wn-ok').addEventListener('click', () => {
    if (back.querySelector('#wn-no-more').checked) save(SEEN_KEY, APP_VERSION);
    back.classList.add('closing');
    setTimeout(() => { back.remove(); next(); }, 220);
  });
}

// ---------- Pantalla de inicio ----------

// Sin botón Entrar: el logo aparece (el arco se dibuja), se ve un instante y se pasa sola a la app
// con la transición de cristal, como en ChatCTRL.
const SPLASH_HOLD_MS = 1700;
const SPLASH_OUT_MS = 700; // lo que dura splash-glass
function enterApp() {
  const body = document.body;
  if (!$('splash') || body.classList.contains('entering')) return;
  body.classList.add('entering');
  setTimeout(() => {
    $('splash').remove();
    body.classList.remove('booting', 'entering');
    maybeShowCloudLaunch(() => maybeShowUpdates(() => maybeShowPayPopup(maybeShowInstallHint)));
  }, SPLASH_OUT_MS);
}
setTimeout(enterApp, SPLASH_HOLD_MS);

// ---------- Aviso: añadir a la pantalla de inicio (solo móvil y tablet) ----------

const INSTALL_HINT_KEY = 'teletrabajo:installHint';
const ua = navigator.userAgent;
// El iPad con iPadOS se identifica como Mac, pero tiene pantalla táctil
const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const isAndroid = /Android/.test(ua);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

const HINT_ICONS = {
  share: '<path d="M12 3.5v11M8 7.5l4-4 4 4"/><path d="M7 10.5H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-1"/>',
  more: '<circle cx="12" cy="5.5" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="18.5" r="1.5" fill="currentColor"/>',
  add: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M12 8.5v7M8.5 12h7"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};
const hintIcon = (name) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${HINT_ICONS[name]}</svg>`;

function maybeShowInstallHint() {
  // Escritorio, app ya abierta desde la pantalla de inicio o «No mostrar más» marcado: no se muestra
  if (!(isIOS || isAndroid) || isStandalone()) return;
  if (load(INSTALL_HINT_KEY, null) === 'off') return;

  const steps = isIOS
    ? [
        ['share', 'Pulsa el botón <b>Compartir</b> de Safari (abajo en el iPhone, arriba en el iPad).'],
        ['add', 'Desliza hacia abajo y elige <b>Añadir a pantalla de inicio</b>.'],
        ['check', 'Pulsa <b>Añadir</b>. El icono de Up to 40% aparecerá junto a tus apps.'],
      ]
    : [
        ['more', 'Pulsa el menú <b>⋮</b> de Chrome, arriba a la derecha.'],
        ['add', 'Elige <b>Añadir a pantalla de inicio</b> o <b>Instalar aplicación</b>.'],
        ['check', 'Confirma con <b>Instalar</b>. El icono de Up to 40% aparecerá junto a tus apps.'],
      ];

  closeSheet();
  const back = document.createElement('div');
  back.className = 'sheet-backdrop center';
  back.innerHTML = `
    <div class="sheet install-sheet" role="dialog" aria-modal="true" aria-labelledby="install-title">
      <span class="install-logo">${logoSVG(56)}</span>
      <h2 class="sheet-title" id="install-title">Añade Up to 40% a tu pantalla de inicio</h2>
      <p class="muted small">Así la abrirás como una app más, a pantalla completa y con un solo toque.</p>
      <ol class="install-steps">
        ${steps.map(([ic, text]) => `<li><span class="step-icon">${hintIcon(ic)}</span><span>${text}</span></li>`).join('')}
      </ol>
      <div class="install-footer">
        <label class="no-more"><input type="checkbox" id="install-no-more" /> No mostrar más</label>
        <button class="done-btn" type="button" id="install-ok">Aceptar</button>
      </div>
    </div>`;
  document.body.append(back);
  back.querySelector('#install-ok').addEventListener('click', () => {
    if (back.querySelector('#install-no-more').checked) save(INSTALL_HINT_KEY, 'off');
    closeSheet();
  });
}

// ---------- Siempre en vertical ----------
// Android (app instalada) respeta la orientación del manifiesto y este bloqueo;
// iOS no permite bloquearla, así que en horizontal se muestra un aviso para girar el móvil.
try { screen.orientation?.lock?.('portrait').catch(() => {}); } catch (_) { /* no compatible */ }

// ---------- Sin zoom (Safari en iOS ignora user-scalable=no) ----------

document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

// ---------- Difuminado del contenido sobre la barra del trimestre (como en UnderCTRL) ----------
function updateFade() {
  // Hasta un poco por encima de las flechas y del trimestre (en el iPhone van más abajo que la barra)
  const barTop = $('prev').getBoundingClientRect().top - 10;
  for (const el of document.querySelectorAll('main > :not(.brushes)')) {
    el.style.setProperty('--fade-b', `${Math.round(barTop - el.getBoundingClientRect().top)}px`);
  }
}
window.addEventListener('scroll', updateFade, { passive: true });
window.addEventListener('resize', updateFade);
new ResizeObserver(updateFade).observe(document.querySelector('main'));

applyDisplay();
renderPlant();
render();
syncNow();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
