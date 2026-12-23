// Función serverless de Vercel: guarda y devuelve el calendario CIFRADO de cada cuenta.
// El cifrado y el descifrado ocurren en el dispositivo; aquí solo llega un bloque ilegible.
//
//   GET  /api/sync                                              -> { configured }  (comprobación)
//   POST /api/sync { action: 'register', user, auth }           -> cualquiera puede crear su cuenta
//   POST /api/sync { action: 'pull', user, auth }              -> { rev, blob, at }
//   POST /api/sync { action: 'push', user, auth, blob, baseRev } -> { rev } | 409 { rev }
//
// `user` = SHA-256 del nombre de usuario y `auth` = clave derivada de la contraseña (PBKDF2),
// ambos calculados en el dispositivo. El servidor solo guarda el SHA-256 de `auth`.
// Almacenamiento: Upstash Redis (integración de Vercel), vía su API REST. Las claves empiezan por
// «u40:», así que comparte base de datos con UnderCTRL («fin:»), PayCTRL («nom:») y TaskCTRL («tsk:») sin mezclarse.

const { configured, redis, sha256hex, checkAccount, AUTH_ERRORS, isHex64 } = require('./_guard.js');

const MAX_BLOB = 2 * 1024 * 1024;
const MAX_SIGNUPS_PER_IP = 5;
// Escritura condicionada a la revisión: evita pisar cambios de otro dispositivo.
const PUSH_SCRIPT = `
local rev = tonumber(redis.call('HGET', KEYS[1], 'rev') or '0')
if rev ~= tonumber(ARGV[1]) then return {0, rev} end
redis.call('HSET', KEYS[1], 'blob', ARGV[2], 'rev', rev + 1, 'at', ARGV[3])
return {1, rev + 1}`;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  // Comprobación (abrir /api/sync en el navegador): solo dice si hay base de datos.
  if (req.method === 'GET') return res.status(200).json({ configured });
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!configured) return res.status(503).json({ error: 'not-configured' });

  let body = req.body || {};
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const { action, user, auth } = body;
  if (!isHex64(user) || !isHex64(auth)) return res.status(400).json({ error: 'bad-request' });

  const key = `u40:acct:${user}`;

  try {
    if (action === 'register') {
      // Límite de cinco cuentas nuevas por IP cada 24 horas.
      const ip = String(req.headers?.['x-forwarded-for'] || req.headers?.['x-real-ip'] || 'desconocida').split(',')[0].trim();
      const ipKey = `u40:signup:${await sha256hex(ip)}`;
      const signups = Number(await redis('GET', ipKey)) || 0;
      if (await redis('HGET', key, 'verifier')) return res.status(409).json({ error: 'exists' });
      if (signups >= MAX_SIGNUPS_PER_IP) return res.status(429).json({ error: 'too-many' });
      const created = await redis('HSETNX', key, 'verifier', await sha256hex(auth));
      if (!created) return res.status(409).json({ error: 'exists' });
      if ((Number(await redis('INCR', ipKey)) || 0) === 1) await redis('EXPIRE', ipKey, 86400);
      await redis('HSET', key, 'rev', 0, 'created', Date.now());
      return res.status(200).json({ rev: 0 });
    }

    // Contraseña, con límite de intentos para frenar ataques de fuerza bruta (ver _guard.js).
    const denied = await checkAccount(req, user, auth);
    if (denied) return res.status(denied).json({ error: AUTH_ERRORS[denied] });

    if (action === 'pull') {
      const [rev, blob, at] = await redis('HMGET', key, 'rev', 'blob', 'at');
      return res.status(200).json({ rev: Number(rev) || 0, blob: blob || null, at: Number(at) || null });
    }

    if (action === 'push') {
      const { blob, baseRev } = body;
      if (typeof blob !== 'string' || !blob || blob.length > MAX_BLOB || !Number.isInteger(baseRev)) {
        return res.status(400).json({ error: 'bad-request' });
      }
      const [ok, rev] = await redis('EVAL', PUSH_SCRIPT, 1, key, baseRev, blob, Date.now());
      if (!ok) return res.status(409).json({ error: 'conflict', rev });
      return res.status(200).json({ rev });
    }

    return res.status(400).json({ error: 'bad-action' });
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: 'storage' });
  }
};
