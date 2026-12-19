import {mount} from 'svelte';
import {captureAuthCallback} from './auth.js';
import App from './App.svelte';
import './app.css';
/* Antes de montar App/router: rescata code/tokens de confirmación,
   recuperación o Google y los convierte en #cuenta/#panel. */
captureAuthCallback();
mount(App,{target:document.getElementById('app')});
