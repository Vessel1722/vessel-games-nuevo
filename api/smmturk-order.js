// api/smmturk-order.js — Envío automático de pedidos Redes a SMMTurk. v3 2026-12-22.
//
// AUTORIZACIÓN DE MIGUEL (regla del flujo): el pedido nace «pendiente»
// cuando el cliente sube su comprobante. El envío a SMMTurk SOLO ocurre
// cuando Miguel verifica el pago y pasa el pedido a «proceso» en el
// panel; el panel llama a este endpoint tras ese clic y aquí se vuelve
// a verificar contra Supabase que el pedido esté en «proceso». Sin ese
// paso, este endpoint responde 409 y no envía nada.
//
// - action=add {order_id}: verifica estado proceso, parsea los bloques
//   «SMMTURK: service N · qty N» del delivery_data (uno por servicio),
//   salta los que ya traen smmturk_order_id (idempotente), envía y anota
//   smmturk_order_id + smmturk_status=sent en cada bloque.
// - action=sweep: barrido opcional para cron (pedidos proceso con
//   bloques pending, máx 20), idempotente.
// - action=balance/status/refill/cancel: pasarela de diagnóstico.
// Auth obligatoria: header x-cron-secret == CRON_SECRET, o Bearer con
// JWT de Supabase verificado como admin (rpc is_admin).
// Envs (ya puestas en el proyecto): SMMTURK_API_KEY, SUPABASE_URL,
// SUPABASE_SERVICE_KEY, SUPABASE_ANON_KEY, CRON_SECRET.

function parseComments(text) {
  // Formato nuevo del checkout: «Comentarios personalizados — <título>:\n1. a\n2. b»
  // Formato viejo: marcador «Comentarios (uno por línea):» y líneas libres.
  const t = String(text || '');
  const bloques = [];
  const re = /Comentarios personalizados — ([^\n:]+):\s*\n([\s\S]*?)(?=\nComentarios personalizados — |\nSMMTURK:|\nMétodo:|$)/g;
  let m;
  while ((m = re.exec(t))) {
    const lines = m[2].split(/\r?\n/).map((x) => x.replace(/^\d+\.\s*/, '').trim())
      .filter((x) => x && !x.startsWith('smmturk_'));
    if (lines.length) bloques.push({ titulo: m[1].trim(), lines });
  }
  if (!bloques.length) {
    const marker = 'Comentarios (uno por línea):';
    const ci = t.indexOf(marker);
    if (ci !== -1) {
      const lines = t.slice(ci + marker.length).split(/\r?\n/)
        .map((x) => x.trim()).filter((x) => x && !x.startsWith('smmturk_'));
      if (lines.length) bloques.push({ titulo: '', lines });
    }
  }
  return bloques;
}

function parseDelivery(text) {
  // Bloques «SMMTURK: service N · qty N» (+ su «Link:» y su estado).
  const t = String(text || '');
  const re = /SMMTURK:\s*service\s+(\d+)\s*·\s*qty\s+(\d+)/g;
  const blocks = [];
  let m;
  while ((m = re.exec(t))) {
    const start = m.index;
    const next = t.indexOf('SMMTURK:', start + 1);
    const end = next === -1 ? t.length : next;
    const region = t.slice(start, end);
    const linkM = /Link:\s*(.+)/.exec(region);
    const sentM = /smmturk_order_id=(\d+)/.exec(region);
    blocks.push({
      service: Number(m[1]), quantity: Number(m[2]),
      link: linkM ? linkM[1].trim() : '',
      alreadySent: sentM ? Number(sentM[1]) : null,
      start, end,
    });
  }
  return { blocks, comments: parseComments(t) };
}

function commentsFor(block, comments, totalBlocks) {
  if (!comments.length) return [];
  if (totalBlocks === 1 && comments.length === 1) return comments[0].lines;
  const byQty = comments.filter((c) => c.lines.length === block.quantity);
  return byQty.length === 1 ? byQty[0].lines : [];
}

async function supa(path, opts = {}) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) throw new Error('Faltan SUPABASE_URL / SUPABASE_SERVICE_KEY en Vercel');
  const r = await fetch(url.replace(/\/$/, '') + '/rest/v1/' + path, {
    ...opts,
    headers: {
      apikey: key, Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json', ...(opts.headers || {}),
    },
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error('Supabase HTTP ' + r.status + ' ' + JSON.stringify(data).slice(0, 200));
  return data;
}

async function autorizado(req) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers['x-cron-secret'] === secret) return true;
  const auth = String(req.headers.authorization || '');
  if (!auth.startsWith('Bearer ')) return false;
  const url = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_ANON_KEY;
  if (!url || !anon) return false;
  try {
    const r = await fetch(url.replace(/\/$/, '') + '/rest/v1/rpc/is_admin', {
      method: 'POST',
      headers: { apikey: anon, Authorization: auth, 'Content-Type': 'application/json' },
      body: '{}',
    });
    const data = await r.json().catch(() => null);
    return r.ok && data === true;
  } catch (e) { return false; }
}

async function smmturk(payload) {
  const key = process.env.SMMTURK_API_KEY;
  if (!key) { const e = new Error('SMMTURK_API_KEY no configurada'); e.status = 503; throw e; }
  const r = await fetch('https://smmturk.org/api/v2', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, ...payload }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || (data && data.error)) {
    const e = new Error('SMMTurk: ' + ((data && data.error) || ('HTTP ' + r.status)));
    e.status = 502; e.data = data; throw e;
  }
  return data;
}

async function enviarPedido(order) {
  // LA PUERTA: sin «proceso» (pago verificado por Miguel) no se envía.
  if (String(order.status || '').toLowerCase() !== 'proceso') {
    return { order_id: order.id, ok: false, pending: true, error: 'pedido no está en proceso (pago sin autorizar): ' + order.status };
  }
  const { blocks, comments } = parseDelivery(order.delivery_data);
  if (!blocks.length) return { order_id: order.id, ok: false, error: 'sin bloques SMMTURK en delivery_data' };
  let texto = String(order.delivery_data || '');
  const resultados = [];
  let cambios = false;
  // De atrás hacia adelante para no mover los índices al anotar.
  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i];
    if (b.alreadySent) { resultados.unshift({ service: b.service, ok: true, duplicate: true, smmturk_order_id: b.alreadySent }); continue; }
    if (!b.link) { resultados.unshift({ service: b.service, ok: false, pending: true, error: 'falta link' }); continue; }
    try {
      const payload = { action: 'add', service: b.service, link: b.link, quantity: b.quantity };
      const cs = commentsFor(b, comments, blocks.length);
      if (cs.length) payload.comments = cs.join('\n');
      const data = await smmturk(payload); // saldo insuficiente → lanza, queda pending
      const oid = data && data.order;
      if (!oid) { resultados.unshift({ service: b.service, ok: false, pending: true, error: 'SMMTurk no devolvió order' }); continue; }
      const region = texto.slice(b.start, b.end);
      const nueva = region.replace('smmturk_status=pending',
        'smmturk_status=sent\nsmmturk_order_id=' + oid + ' · enviado ' + new Date().toISOString());
      texto = texto.slice(0, b.start) + nueva + texto.slice(b.end);
      cambios = true;
      resultados.unshift({ service: b.service, ok: true, smmturk_order_id: oid });
    } catch (e) {
      resultados.unshift({ service: b.service, ok: false, pending: true, error: e.message });
    }
  }
  if (cambios) {
    await supa('orders?id=eq.' + encodeURIComponent(order.id), {
      method: 'PATCH', headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ delivery_data: texto }),
    });
  }
  const ok = resultados.some((r) => r.ok);
  return { order_id: order.id, ok, resultados };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST only' });
  if (!(await autorizado(req))) return res.status(401).json({ ok: false, error: 'No autorizado' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { return res.status(400).json({ ok: false, error: 'JSON inválido' }); } }
  body = body || {};
  const action = body.action || 'add';
  try {
    if (action === 'add') {
      if (!body.order_id) return res.status(400).json({ ok: false, error: 'Falta order_id (el envío se verifica contra el pedido en Supabase)' });
      const rows = await supa('orders?select=id,status,delivery_data&id=eq.' + encodeURIComponent(body.order_id));
      if (!rows || !rows.length) return res.status(404).json({ ok: false, error: 'Pedido no encontrado' });
      const out = await enviarPedido(rows[0]);
      return res.status(out.ok ? 200 : 409).json(out);
    }
    if (action === 'sweep') {
      const rows = await supa('orders?select=id,status,delivery_data&status=eq.proceso' +
        '&delivery_data=like.*SMMTURK*&order=created_at.asc&limit=20');
      const resultados = [];
      for (const o of rows || []) {
        try { resultados.push(await enviarPedido(o)); }
        catch (e) { resultados.push({ order_id: o.id, ok: false, pending: true, error: e.message }); }
      }
      return res.status(200).json({ ok: true, revisados: resultados.length, resultados });
    }
    if (action === 'balance' || action === 'status' || action === 'refill' || action === 'cancel') {
      const payload = { action };
      if (body.order) payload.order = body.order;
      if (body.orders) payload.orders = body.orders;
      const data = await smmturk(payload);
      return res.status(200).json({ ok: true, data });
    }
    return res.status(400).json({ ok: false, error: 'action no soportada: ' + action });
  } catch (e) {
    return res.status(e.status || 502).json({ ok: false, pending: true, error: e.message || String(e) });
  }
};
module.exports.parseDelivery = parseDelivery;
module.exports.enviarPedido = enviarPedido;
