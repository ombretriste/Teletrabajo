// Cambia la versión al modificar archivos para que los móviles descarguen la nueva versión
const CACHE = 'teletrabajo-v54';
const ASSETS = [
  './',
  'index.html',
  'styles.css',
  'boot.js',
  'app.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

// Red primero (para recibir actualizaciones); caché si no hay conexión
self.addEventListener('fetch', (event) => {
  const path = new URL(event.request.url).pathname;
  if (event.request.method !== 'GET' || path.includes('/api/') || path.startsWith('/_vercel/')) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});

// ---------- Avisos ----------
// La app guarda en IndexedDB («teletrabajo» → «meta» → «reminders») la lista de avisos ya calculada:
// [{k, d: 'AAAA-MM-DD', t: título, b: texto}]. El push llega vacío; aquí se muestran los avisos de hoy
// (o de los últimos días, si alguno no llegó) que aún no se hayan enseñado.
const LATE_DAYS = 3;
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('teletrabajo', 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('meta')) req.result.createObjectStore('meta'); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function kv(mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('meta', mode);
    const req = fn(tx.objectStore('meta'));
    tx.oncomplete = () => resolve(req && req.result);
    tx.onerror = () => reject(tx.error);
  });
}
const kvGet = (k) => kv('readonly', (s) => s.get(k));
const kvSet = (k, v) => kv('readwrite', (s) => s.put(v, k));
const pad = (n) => String(n).padStart(2, '0');
const isoDay = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

// Siempre se muestra algo (Safari retira el permiso si un push no enseña ninguna notificación)
async function handlePush() {
  const list = (await kvGet('reminders').catch(() => null)) || [];
  const shown = new Set((await kvGet('shown').catch(() => null)) || []);
  const today = isoDay(Date.now());
  const oldest = isoDay(Date.now() - LATE_DAYS * 864e5);
  const due = list.filter((r) => r.d <= today && r.d >= oldest && !shown.has(r.k));
  const opts = { icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' };
  if (!due.length) {
    const next = list.find((r) => r.d > today);
    await self.registration.showNotification('Up to 40%', { ...opts, tag: 'u40-info', body: next ? `Próximo aviso: ${next.t}, el ${next.d.split('-').reverse().join('/')}.` : 'No tienes avisos pendientes.' });
    return;
  }
  if (due.length <= 3) {
    for (const r of due) await self.registration.showNotification(r.t, { ...opts, body: r.b, tag: r.k });
  } else {
    await self.registration.showNotification(`Up to 40% · ${due.length} avisos`, { ...opts, tag: `u40-${today}`, body: due.slice(0, 4).map((r) => r.t).join(' · ') });
  }
  due.forEach((r) => shown.add(r.k));
  const keys = new Set(list.map((r) => r.k));
  await kvSet('shown', [...shown].filter((k) => keys.has(k)));
}
self.addEventListener('push', (event) => event.waitUntil(handlePush()));

// Al tocar la notificación: abre la app (o la trae al frente)
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (wins.length) return wins[0].focus();
    return self.clients.openWindow('./');
  })());
});
