/* ===== Avisos con sonido + notificación del navegador =====
   Pedido de Miguel (2026-12-21): cuando a un cliente le llega un
   mensaje (del admin, en chat de pedido o directo) debe sonar un
   tono leve pero audible y salir una notificación; y al admin le
   debe sonar también cuando entra un PEDIDO nuevo (y cuando un
   cliente le escribe, sin duplicar avisos).

   Cómo funciona y sus límites honestos:
   - El tono se genera con WebAudio (sin archivos): dos notas suaves
     para mensaje y tres para pedido, a volumen bajo.
   - Los navegadores solo dejan sonar audio DESPUÉS de la primera
     interacción del usuario con la página; antes de eso no se
     fuerza nada. La primera interacción también «arma» el audio y,
     si el permiso de notificaciones está en «default», lo pide en
     ese momento (nunca al cargar la página).
   - La notificación del sistema (Notification API) solo sale si el
     permiso está concedido Y la pestaña no está enfocada; si no hay
     permiso, queda el aviso visual interno: contador en el título
     de la pestaña mientras está en segundo plano.
   - Sin push real: con la pestaña cerrada no hay aviso posible.
   - notifyOnce(clave, …) deduplica por clave (id de mensaje o de
     pedido) entre componentes: el Chat y el panel admin pueden
     detectar el mismo mensaje nuevo y solo suena UNA vez. */

let ctx=null,unlocked=false,listening=false;
const notified=new Set();
let baseTitle=null,pendingTitle=0;

const MUTE_KEY='vg_sonido_off';
export const isMuted=()=>{try{return localStorage.getItem(MUTE_KEY)==='1'}catch{return false}};
export function setMuted(v){try{localStorage.setItem(MUTE_KEY,v?'1':'0')}catch{}}

function ensureCtx(){
 if(ctx)return ctx;
 try{const AC=window.AudioContext||window.webkitAudioContext;if(AC)ctx=new AC()}catch{}
 return ctx;
}
function arm(){
 unlocked=true;
 const c=ensureCtx();
 if(c&&c.state==='suspended')c.resume().catch(()=>{});
 /* Pedir permiso solo con interacción del usuario encima y solo
    si el navegador aún no ha preguntado (default). */
 try{if('Notification'in window&&Notification.permission==='default')Notification.requestPermission().catch(()=>{})}catch{}
}
/* Se llama al montar el chat o el panel: registra (una sola vez)
   los gestos que arman el audio/permiso y, si el montaje ya viene
   de un clic del usuario (abrir Mi cuenta / el panel), intenta
   armar de una vez. */
export function initNotify(){
 if(!listening){
  listening=true;
  addEventListener('pointerdown',arm,{passive:true});
  addEventListener('keydown',arm);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)clearTitle()});
 }
 arm();
}
function clearTitle(){pendingTitle=0;if(baseTitle!=null)document.title=baseTitle}
function bumpTitle(){
 if(baseTitle==null)baseTitle=document.title;
 pendingTitle++;
 document.title='('+pendingTitle+') '+baseTitle;
}
function tone(freq,t0,dur,peak=0.11){
 const c=ctx;if(!c)return;
 const o=c.createOscillator(),g=c.createGain();
 o.type='sine';o.frequency.value=freq;
 g.gain.setValueAtTime(0.0001,t0);
 g.gain.exponentialRampToValueAtTime(peak,t0+0.02);
 g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
 o.connect(g);g.connect(c.destination);
 o.start(t0);o.stop(t0+dur+0.05);
}
/* kind: 'msg' = ding suave de dos notas; 'order' = tres notas, un
   poco más presente porque es un pedido nuevo para el admin. */
export function playTone(kind='msg'){
 if(isMuted()||!unlocked)return;
 const c=ensureCtx();if(!c)return;
 if(c.state==='suspended'){c.resume().catch(()=>{});if(c.state==='suspended')return}
 const t=c.currentTime+0.02;
 if(kind==='order'){tone(659.25,t,0.16);tone(880,t+0.14,0.16);tone(1174.66,t+0.28,0.24)}
 else{tone(880,t,0.14);tone(1174.66,t+0.12,0.22)}
}
/* Avisa una sola vez por clave en toda la sesión: tono siempre;
   notificación del sistema y contador en el título solo si la
   pestaña está en segundo plano. Devuelve true si avisó. */
export function notifyOnce(key,{title='Vessel Games',body='',kind='msg'}={}){
 if(!key||notified.has(key))return false;
 notified.add(key);
 playTone(kind);
 if(document.hidden){
  bumpTitle();
  try{
   if('Notification'in window&&Notification.permission==='granted'){
    new Notification(title,{body,icon:'/vesselito.webp',tag:String(key)});
   }
  }catch{}
 }
 return true;
}
