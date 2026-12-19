import {mount} from 'svelte';
import {captureAuthCallback} from './auth.js';
import App from './App.svelte';
import './app.css';
/* Antes de montar App/router: rescata code/tokens de confirmación,
   recuperación o Google y los convierte en #cuenta/#panel. */
captureAuthCallback();
mount(App,{target:document.getElementById('app')});
/* PWA: registra el service worker del shell solo en producción.
   El SW no intercepta Supabase ni APIs (ver public/sw.js), así que
   login y panel quedan intactos; si el registro falla, la tienda
   sigue igual sin SW. */
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
 addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}
