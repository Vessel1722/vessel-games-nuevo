/* Imágenes propias uniformes de servicios, con Vesselito chibi con
   control como marca de agua en la esquina. Las imágenes que Miguel
   subió manualmente a la base ya no se usan en Streaming, Software ni
   demás servicios. Las portadas de juegos Xbox/Fortnite no pasan aquí. */
const norm = s => String(s || '').toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

const STREAMING = [
  [/netflix/, 'netflix'], [/prime video/, 'prime-video'], [/^max\b/, 'max'],
  [/disney/, 'disney-plus'], [/crunchyroll/, 'crunchyroll'],
  [/viki/, 'viki-rakuten'], [/paramount/, 'paramount'], [/vix/, 'vix-plus'],
  [/gaia/, 'gaia'], [/apple tv 12 meses/, 'apple-tv-plus'],
  [/apple tv/, 'apple-tv-mls'],
  [/iptv zona/, 'iptv-zona'], [/flujo/, 'flujo-tv'], [/oleada/, 'oleada-tv'],
  [/sneo/, 'sneo-plus'], [/plex/, 'plex-tv'],
  [/telelatino/, 'telelatino'], [/fox/, 'fox-one'],
  [/deezer familia/, 'deezer-familia'], [/deezer/, 'deezer-premium'],
  [/spotify/, 'spotify'], [/youtube/, 'youtube-premium'],
];
const SOFTWARE = [
  [/google ia|google ai|gemini/, 'google-ia-plus'], [/office/, 'office-365'],
  [/chatgpt/, 'chatgpt-plus'], [/canva/, 'canva-pro'],
  [/sms/, 'servicio-sms'], [/capcut/, 'capcut-pro'],
  [/adobe/, 'adobe-creative-cloud'], [/duolingo/, 'duolingo-plus'],
  [/express vpn/, 'express-vpn'], [/nord vpn/, 'nord-vpn'],
  [/elevenlabs/, 'elevenlabs-creator'], [/kaspersky/, 'kaspersky'],
  [/ccleaner/, 'ccleaner-plus'], [/solidworks/, 'solidworks'],
  [/surfshark/, 'surfshark'], [/tripo|meshy/, 'tripo-meshy'],
];
const COINS = [
  [/free fire|diamantes free/, 'coins-free-fire'],
  [/codpoints|cod points|warzone/, 'coins-warzone'],
  [/halo/, 'coins-halo'], [/robux|roblox/, 'coins-roblox'],
  [/mobile legends|mlbb/, 'coins-mlbb'], [/fc points|fc 27/, 'coins-fc'],
  [/pavos|fortnite/, 'coins-fortnite'],
];
const REDES = [
  [/instagram|^ig\b/, 'redes-instagram'], [/tiktok/, 'redes-tiktok'],
  [/facebook/, 'redes-facebook'], [/youtube/, 'redes-youtube'],
  [/^x\b|twitter/, 'redes-x'], [/telegram/, 'redes-telegram'],
  [/twitch/, 'redes-twitch'], [/kick/, 'redes-kick'],
  [/spotify/, 'redes-spotify'],
];

export function serviceImage(cat, title) {
  const t = norm(title);
  const pick = rules => rules.find(([re]) => re.test(t))?.[1];
  if (cat === 'streaming') return '/servicios/streaming-' + (pick(STREAMING) || 'netflix') + '.webp';
  if (cat === 'software') return '/servicios/software-' + (pick(SOFTWARE) || 'office-365') + '.webp';
  if (cat === 'redes') return '/servicios/' + (pick(REDES) || 'redes-instagram') + '.webp';
  if (cat === 'gaming' || cat === 'coins') return '/servicios/' + (pick(COINS) || 'coins-free-fire') + '.webp';
  if (/game pass/.test(t)) return '/gamepass.webp';
  return '/servicios/streaming.webp';
}
export const serviceFallback = cat =>
  cat === 'software' ? '/servicios/software.webp' : '/servicios/streaming.webp';

/* Precedencia de la foto de un producto de la tabla products
   (2026-12-24): si la fila trae foto propia en products.image
   (la que Miguel sube o edita en el panel), se usa ESA; si viene
   vacía, se mantiene el comportamiento de siempre: patrón por
   título con respaldo por categoría (serviceImage). */
export function productImage(cat, title, own) {
  const s = String(own || '').trim();
  return s || serviceImage(cat, title);
}
