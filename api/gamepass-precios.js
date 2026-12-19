// Misma fuente que edita el panel en producción; este proyecto solo la lee.
// (La tabla vg_gamepass_precios no es legible con la llave pública.)
export default async function handler(req, res) {
  try {
    const r = await fetch('https://www.vesselgames.xyz/api/gamepass-precios', { headers: { accept: 'application/json' } });
    const d = await r.json();
    res.setHeader('Cache-Control', 'no-store');
    res.status(r.ok ? 200 : 502).json(d);
  } catch {
    res.status(502).json({ productos: [] });
  }
}
