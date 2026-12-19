import {mount} from 'svelte';
import {captureAuthCallback} from './auth.js';
import {reloadOnce,clearReloadMark} from './chunkreload.js';
import App from './App.svelte';
import './app.css';
/* Chunk viejo tras un despliegue: Vite avisa con vite:preloadError
   cuando un módulo precargado ya no existe. Se recarga una sola vez
   en vez de romper la navegación (ver chunkreload.js). */
addEventListener('vite:preloadError',e=>{e.preventDefault();reloadOnce()});
/* Antes de montar App/router: rescata code/tokens de confirmación,
   recuperación o Google y los convierte en #cuenta/#panel. */
captureAuthCallback();
mount(App,{target:document.getElementById('app')});
/* Arranque bueno: a los segundos se limpia la marca anti-ciclos para
   que el próximo despliegue también pueda auto-recuperarse. */
setTimeout(clearReloadMark,5000);
/* PWA: registra el service worker del shell solo en producción.
   El SW no intercepta Supabase ni APIs (ver public/sw.js), así que
   login y panel quedan intactos; si el registro falla, la tienda
   sigue igual sin SW. */
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
 addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}
