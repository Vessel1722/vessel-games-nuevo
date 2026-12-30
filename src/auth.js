import {SUPA,ANON} from './config.js';
import {reconcileLocalWith} from './data.js';
let clientP=null,current=null,profile=null,admin=false,ready=false,authError='',recovery=false,initP=null,pendingCallback=null,authSeq=0;
const NEXT_KEY='vg_auth_next',PENDING_KEY='vg_auth_callback_pending';
const safeNext=v=>v==='panel'?'panel':'cuenta';
function storedNext(){try{return safeNext(sessionStorage.getItem(NEXT_KEY))}catch{return 'cuenta'}}
function rememberNext(v){try{sessionStorage.setItem(NEXT_KEY,safeNext(v))}catch{}}
export function parseAuthCallback(search='',hash=''){
 const q=new URLSearchParams(String(search).replace(/^\?/,''));
 const h=new URLSearchParams(String(hash).replace(/^#/,''));
 const get=k=>q.get(k)||h.get(k)||'';
 const cb={code:get('code'),access_token:get('access_token'),refresh_token:get('refresh_token'),
  error:get('error'),error_description:get('error_description'),type:get('type')};
 cb.isCallback=Boolean(cb.code||cb.access_token||cb.refresh_token||cb.error);
 return cb;
}
/* Debe correr antes de montar el router: captura code/tokens OAuth,
   los saca de la URL y deja el hash en la ruta destino (#cuenta/#panel).
   Así load('inicio') ya no puede pisar el callback de Supabase. */
export function captureAuthCallback(){
 if(pendingCallback)return true;
 const cb=parseAuthCallback(location.search,location.hash);
 if(!cb.isCallback)return false;
 pendingCallback={...cb,next:storedNext()};if(cb.type==='recovery')recovery=true;
 const q=new URLSearchParams(location.search);
 ['code','state','error','error_code','error_description','access_token','refresh_token','expires_in','expires_at','token_type','type'].forEach(k=>q.delete(k));
 const qs=q.toString();
 history.replaceState(null,'',location.pathname+(qs?'?'+qs:'')+'#'+pendingCallback.next);
 try{sessionStorage.setItem(PENDING_KEY,'1')}catch{}
 return true;
}
export const hasAuthCallback=()=>Boolean(pendingCallback)||(()=>{try{return sessionStorage.getItem(PENDING_KEY)==='1'}catch{return false}})();
const listeners=new Set();
export const authState=()=>({user:current,profile,admin,ready,error:authError,recovery});
function emit(){const s=authState();listeners.forEach(f=>f(s));dispatchEvent(new CustomEvent('auth',{detail:s}))}
export function onAuth(f){listeners.add(f);f(authState());return()=>listeners.delete(f)}
export async function sb(){
 if(!clientP)clientP=import('@supabase/supabase-js').then(({createClient})=>createClient(SUPA.startsWith('/')?location.origin+SUPA:SUPA,ANON,{auth:{storageKey:'vg_sb_auth',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,flowType:'pkce'}}));
 return clientP;
}
const cleanPhone=v=>String(v||'').replace(/\D/g,'').slice(-10);
let profileJob=null,profileJobFor='';
async function loadProfile(user){
 /* Una sola carga de perfil en vuelo por usuario: antes el callback de
    auth, initAuth y signInEmail la lanzaban en paralelo. */
 const key=user?.id||'';
 if(profileJob&&profileJobFor===key)return profileJob;
 profileJobFor=key;
 profileJob=loadProfileNow(user).finally(()=>{if(profileJobFor===key)profileJob=null});
 return profileJob;
}
async function loadProfileNow(user){
 profile=null;admin=false;if(!user){try{localStorage.removeItem('vg_nuevo_user')}catch{}return}
 const c=await sb();
 try{const {data}=await c.from('vg_users').select('id,name,phone,email,referral_code,total_purchases,rol,bloqueado').eq('id',user.id).maybeSingle();profile=data||null}catch{}
 if(!profile){
  const meta=user.user_metadata||{};
  profile={id:user.id,name:meta.name||meta.full_name||user.email?.split('@')[0]||'Cliente',phone:meta.phone||'',email:user.email||'',referral_code:'',total_purchases:0};
  try{await c.from('vg_users').upsert({id:user.id,name:profile.name,phone:profile.phone||null,email:profile.email},{onConflict:'id'})}catch{}
 }
 if(profile?.bloqueado){
  /* Cuenta bloqueada desde el panel (vg_users.bloqueado; la base además
     rechaza sus pedidos con el trigger trg_orders_bloqueado): se cierra
     la sesión y se avisa. El throw lo muestra el acceso por correo como
     error; en la carga inicial el mensaje queda en authError. */
  const msg='Tu cuenta está bloqueada. Si crees que es un error, escríbenos por WhatsApp.';
  authError=msg;profile=null;admin=false;current=null;
  try{localStorage.removeItem('vg_nuevo_user')}catch{}
  try{await c.auth.signOut()}catch{}
  throw new Error(msg);
 }
 try{const {data}=await c.rpc('is_admin');admin=data===true}catch{admin=false}
 localStorage.setItem('vg_nuevo_user',JSON.stringify({id:user.id,name:profile.name,email:user.email,admin}));
}
export async function initAuth(){
 if(initP)return initP;
 initP=(async()=>{
  captureAuthCallback();
  const c=await sb();
  /* NUNCA esperar consultas Supabase dentro de onAuthStateChange:
     gotrue retiene el candado de la sesión mientras notifica y las
     consultas (from/rpc) piden ese mismo candado para adjuntar el
     token: Entrar se quedaba en «Verificando…» para siempre
     (deadlock documentado de supabase-js). Se agenda fuera. */
  c.auth.onAuthStateChange((event,session)=>{
   const seq=++authSeq;
   if(event==='PASSWORD_RECOVERY')recovery=true;
   current=session?.user||null;
   const snapshot=current;
   setTimeout(async()=>{
    if(seq!==authSeq)return;
    try{await loadProfile(snapshot)}catch{}
    if(seq!==authSeq)return;
    ready=true;emit();
   },0);
  });
  try{
   if(pendingCallback){
    const cb=pendingCallback;
    if(cb.error)authError=cb.error_description||cb.error;
    else if(cb.code){const {error}=await c.auth.exchangeCodeForSession(cb.code);if(error)authError=error.message}
    else if(cb.access_token&&cb.refresh_token){
     const {error}=await c.auth.setSession({access_token:cb.access_token,refresh_token:cb.refresh_token});
     if(error)authError=error.message;
    }
   }
   const {data,error}=await c.auth.getSession();
   if(error){
    /* Token guardado revocado o vencido (p. ej. sesión renovada en
       otro navegador): se limpia y se sigue SIN sesión. Antes esto
       lanzaba y cada intento de Entrar volvía a fallar igual, y la
       cuenta «optimista» de localStorage abría con sesión muerta. */
    try{localStorage.removeItem('vg_sb_auth');localStorage.removeItem('vg_nuevo_user')}catch{}
    current=null;profile=null;admin=false;
   }else{
    const seq=++authSeq;current=data.session?.user||null;
    try{await loadProfile(current)}catch{}
    if(seq!==authSeq)return authState();
   }
   ready=true;emit();
  }catch(e){
   /* initAuth nunca debe tumbar los botones: se reporta y la app
      sigue sin sesión, con el acceso disponible para reintentar. */
   authError=e?.message||'No se pudo completar el acceso.';
   current=null;profile=null;admin=false;ready=true;emit();
  }finally{
   pendingCallback=null;
   try{sessionStorage.removeItem(PENDING_KEY);sessionStorage.removeItem(NEXT_KEY)}catch{}
  }
  return authState();
 })();
 return initP;
}
export async function signInGoogle(next='cuenta'){
 rememberNext(next);
 const c=await sb();const {error}=await c.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname,queryParams:{prompt:'select_account'}}});
 if(error)throw error;
}
export async function signInEmail(email,password){
 const c=await sb();const {data,error}=await c.auth.signInWithPassword({email:email.trim().toLowerCase(),password});
 if(error)throw new Error(/Email not confirmed/i.test(error.message)?'Confirma tu correo antes de entrar.':/Invalid login/i.test(error.message)?'Correo o contraseña incorrectos.':/failed to fetch|network|fetch/i.test(error.message)?'No se pudo conectar. Revisa tu internet e intenta de nuevo.':'No se pudo entrar. Intenta de nuevo.');
 current=data.user;authError='';await loadProfile(current);ready=true;emit();return authState();
}
export async function signUpEmail({name,email,password,phone}){rememberNext('cuenta');
 const c=await sb();phone=cleanPhone(phone);
 if(phone){try{const {data}=await c.from('vg_users').select('id').eq('phone',phone).maybeSingle();if(data)throw new Error('Ese WhatsApp ya tiene una cuenta. Inicia sesión.')}catch(e){if(/ya tiene/.test(e.message))throw e}}
 const ref=new URLSearchParams(location.search).get('ref')||localStorage.getItem('vg_ref')||'';
 const {data,error}=await c.auth.signUp({email:email.trim().toLowerCase(),password,options:{emailRedirectTo:location.origin+location.pathname,data:{name:name.trim(),phone,referral_code:ref||undefined}}});
 if(error)throw new Error(/already registered|already exists/i.test(error.message)?'Ese correo ya tiene cuenta. Inicia sesión.':/password/i.test(error.message)?'La contraseña no cumple los requisitos: usa al menos 6 caracteres.':'No se pudo crear la cuenta. Intenta de nuevo.');
 if(data.session){current=data.user;authError='';await loadProfile(current);ready=true;emit()}
 return {needsConfirm:!data.session};
}
export async function resetPassword(email){rememberNext('cuenta');
 const c=await sb();const {error}=await c.auth.resetPasswordForEmail(email.trim().toLowerCase(),{redirectTo:location.origin+location.pathname});
 if(error)throw new Error('No se pudo enviar el correo de recuperación. Intenta de nuevo.');
}
export async function updatePassword(password){
 if(!current)throw new Error('Inicia sesión primero.');
 if(String(password||'').length<6)throw new Error('La contraseña debe tener al menos 6 caracteres.');
 const c=await sb();const {error}=await c.auth.updateUser({password});
 if(error)throw error;recovery=false;emit();
}
export async function signOut(){const c=await sb();await c.auth.signOut();current=null;profile=null;admin=false;recovery=false;localStorage.removeItem('vg_nuevo_user');emit()}
export async function saveProfile({name,phone}){
 if(!current)throw new Error('Inicia sesión primero.');phone=cleanPhone(phone);
 const c=await sb();const payload={name:name.trim(),phone:phone||null,email:current.email};
 const {error}=await c.from('vg_users').upsert({id:current.id,...payload},{onConflict:'id'});if(error)throw error;
 await c.auth.updateUser({data:{name:payload.name,phone}});
 profile={...profile,...payload};localStorage.setItem('vg_nuevo_user',JSON.stringify({id:current.id,name:profile.name,email:current.email,admin}));emit();return profile;
}
/* Copia sincronizada v25: {ts, items, gone}. items trae el sello
   por artículo (_a) y gone las lápidas de las bajas (ver data.js).
   Formatos viejos: v24 {ts, items} y el arreglo pelón original se
   aceptan y se marcan legacy (sin _a propio: vale el ts de la copia;
   el arreglo pelón = ts 0). */
export function parseSynced(v){
 if(Array.isArray(v))return{ts:0,items:v.map(x=>({...x,_a:0})),gone:{},legacy:true};
 if(v&&Array.isArray(v.items)){const ts=+v.ts||0;return{ts,items:v.items.map(x=>({...x,_a:x&&x._a!=null?(+x._a||0):ts})),gone:(v.gone&&typeof v.gone==='object'&&!Array.isArray(v.gone))?v.gone:{},legacy:!('gone' in v)}}
 return{ts:0,items:[],gone:{},legacy:true};
}
let syncT,syncPayload=null,lastSentKey='';
export function syncUserData(cart,favs,cartTs=0,favsTs=0,cartGone={},favsGone={}){
 if(!current)return;
 syncPayload={vg_cart:{ts:+cartTs||0,items:cart.slice(0,30),gone:cartGone||{}},vg_favorites:{ts:+favsTs||0,items:favs.slice(0,60),gone:favsGone||{}}};
 clearTimeout(syncT);syncT=setTimeout(flushSync,700);
}
async function flushSync(){
 const p=syncPayload;if(!p)return;syncPayload=null;
 let finalP=p;
 try{
  const c=await sb();
  /* Relectura ANTES de escribir (reintento v24): se trae la copia
     ACTUAL del servidor con getUser y se reconcilia contra la local.
     Sin esto, un dispositivo con la copia vieja pisaba el servidor
     con la suya —incluso al alternar un favorito, sin tocar el
     carrito— y lo quitado en otro dispositivo volvía primero al
     servidor y luego, re-sellado, a todas las sesiones. */
  try{
   const {data}=await c.auth.getUser();
   const meta=data?.user?.user_metadata||{};
   finalP=reconcileLocalWith(parseSynced(meta.vg_cart),parseSynced(meta.vg_favorites));
  }catch{}
  const key=JSON.stringify(finalP);
  if(key===lastSentKey)return;
  const {error}=await c.auth.updateUser({data:finalP});
  if(error)throw error;
  /* La marca de «ya enviado» se pone SOLO tras el éxito: en v24 se
     ponía antes de enviar y el error se tragaba, así que una subida
     fallida (red, candado de auth) no se reintentaba nunca en la
     sesión y el servidor se quedaba con la copia vieja. */
  lastSentKey=key;
 }catch{
  /* Sin marcar como enviado: se re-encola una vez a los segundos
     por si no llega otro evento que lo reintente. */
  if(!syncPayload){syncPayload=finalP;clearTimeout(syncT);syncT=setTimeout(flushSync,4000)}
 }
}
/* Si la pestaña se cierra u oculta con una baja recién hecha y el
   debounce aún no salía, el envío pendiente se intenta con keepalive:
   que quitar un artículo no dependa de que la pestaña siga abierta. */
if(typeof window!=='undefined'&&!window.__vgSyncPagehide){
 window.__vgSyncPagehide=1;
 addEventListener('pagehide',()=>{
  const p=syncPayload;if(!p)return;syncPayload=null;
  const key=JSON.stringify(p);if(key===lastSentKey)return;lastSentKey=key;
  sb().then(async c=>{
   const {data}=await c.auth.getSession();const t=data?.session?.access_token;if(!t)return;
   const base=SUPA.startsWith('/')?location.origin+SUPA:SUPA;
   fetch(base+'/auth/v1/user',{method:'PUT',keepalive:true,headers:{apikey:ANON,Authorization:'Bearer '+t,'Content-Type':'application/json'},body:JSON.stringify({data:p})}).catch(()=>{});
  }).catch(()=>{});
 });
}
export async function rpc(name,args={}){const c=await sb();const {data,error}=await c.rpc(name,args);if(error)throw error;return data}
export async function table(name){const c=await sb();return c.from(name)}
export {cleanPhone};
