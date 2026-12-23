/* Red contra chunks viejos tras un despliegue (auditoría v8).
   Síntoma que reportó Miguel: al entrar a su cuenta salía «No se pudo
   abrir tu cuenta… Failed to fetch dynamically imported module:
   …/assets/Account-….js». La pestaña abierta (o el shell cacheado)
   pedía un chunk con el hash anterior y Vercel ya lo había borrado.
   Solución: si un import dinámico falla por chunk, se recarga la
   página UNA sola vez (la recarga trae el index y los chunks nuevos)
   en vez de enseñar el error técnico. La marca vive en sessionStorage
   y se limpia segundos después de un arranque bueno, para que un
   despliegue futuro vuelva a tener su oportunidad sin ciclos. */
const KEY = 'vg_chunk_reload_v1';
export const isChunkError = e => /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|failed to load module script|dynamically imported module|unable to preload css/i.test(e?.message || String(e || ''));
export function reloadOnce() {
  try {
    if (sessionStorage.getItem(KEY)) return false;
    sessionStorage.setItem(KEY, '1');
  } catch {}
  location.reload();
  return true;
}
export function clearReloadMark() {
  try { sessionStorage.removeItem(KEY); } catch {}
}
/* Envuelve un import() dinámico: si falla por chunk viejo, recarga y
   deja la promesa pendiente (la página se está recargando); si es otro
   error, lo deja pasar al catch del llamador. */
export function dyn(promise) {
  return promise.catch(e => {
    if (isChunkError(e) && reloadOnce()) return new Promise(() => {});
    throw e;
  });
}
