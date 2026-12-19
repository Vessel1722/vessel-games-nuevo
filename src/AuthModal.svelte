<script>
import {signInGoogle,signInEmail,signUpEmail,resetPassword} from './auth.js';
let {onclose,ondone,next='cuenta'}=$props();
let tab=$state('login'),name=$state(''),email=$state(''),password=$state(''),phone=$state(''),showPass=$state(false),busy=$state(false),err=$state(''),ok=$state('');
/* Red de seguridad: al cliente nunca le llega texto técnico crudo
   (inglés de Supabase, errores de red o de módulos). Los mensajes ya
   traducidos en auth.js pasan tal cual; lo demás se generaliza. */
const TECH=/failed to fetch|dynamically|network|fetch|supabase|postgrest|auth session|http|error\s*\d{3}|jwt|token|uuid|violates|constraint/i;
const cleanErr=e=>{const m=e?.message||'';return m&&!TECH.test(m)?m:'Algo salió mal. Revisa tu conexión e intenta de nuevo.'};
async function run(fn,{success='',done=true}={}){
 busy=true;err='';ok='';
 try{
  const r=await fn();
  if(success)ok=typeof success==='function'?success(r):success;
  if(r?.needsConfirm)tab='login';
  else if(done&&!r?.needsConfirm)setTimeout(()=>ondone?.(),350);
 }catch(e){console.error(e);err=cleanErr(e)}
 busy=false;
}
const validEmail=()=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
function submit(){
 if(!validEmail()){err='Escribe un correo válido.';return}
 if(tab==='login')run(()=>signInEmail(email,password),{success:'¡Bienvenido de vuelta!'});
 else run(()=>signUpEmail({name,email,password,phone}),{success:r=>r.needsConfirm?'Cuenta creada. Revisa tu correo para confirmar y luego inicia sesión.':'¡Cuenta creada! Bienvenido.'});
}
function recover(){
 if(!validEmail()){err='Escribe tu correo y luego toca Olvidé mi contraseña.';return}
 run(()=>resetPassword(email),{success:'Te enviamos un correo para crear una contraseña nueva.',done:false});
}
</script>
<div class="overlay" role="dialog" aria-label="Entrar a Vessel Games"><div class="modal auth-modal">
<button class="x" onclick={onclose} aria-label="Cerrar">×</button>
<div class="auth-brand"><img src="/vesselito.webp" alt="Vesselito"><h2>VESSEL <b>GAMES</b></h2><p>TU PRÓXIMA PARTIDA EMPIEZA AQUÍ</p></div>
<div class="mbody">
 <div class="auth-tabs"><button class:on={tab==='login'} onclick={()=>{tab='login';err='';ok=''}}>Entrar</button><button class:on={tab==='register'} onclick={()=>{tab='register';err='';ok=''}}>Crear cuenta</button></div>
 <p class="desc" style="text-align:center">{tab==='login'?'Entra directo con tu correo y contraseña.':'Crea tu cuenta directo en Vessel Games.'}</p>
 {#if tab==='register'}<label class="field">Nombre<input bind:value={name} autocomplete="name" placeholder="Tu nombre"></label>
 <label class="field">WhatsApp <small>(opcional)</small><input bind:value={phone} inputmode="tel" autocomplete="tel" placeholder="10 dígitos"></label>{/if}
 <label class="field">Correo<input bind:value={email} type="email" autocomplete="email" placeholder="tu@correo.com"></label>
 <label class="field">Contraseña
  <span style="display:flex;gap:8px"><input style="flex:1" bind:value={password} type={showPass?'text':'password'} autocomplete={tab==='login'?'current-password':'new-password'} placeholder={tab==='login'?'Tu contraseña':'Mínimo 6 caracteres'} onkeydown={e=>e.key==='Enter'&&submit()}>
  <button type="button" class="viewbtn" onclick={()=>showPass=!showPass}>{showPass?'Ocultar':'Mostrar'}</button></span>
 </label>
 {#if err}<p class="note" role="alert">{err}</p>{/if}{#if ok}<p class="ok-note">{ok}</p>{/if}
 {#if tab==='login'}
  <button id="auth-submit" class="add buy" disabled={busy||!email||!password} onclick={submit}>{busy?'Verificando...':'Entrar a mi cuenta'}</button>
  <button class="link-btn" disabled={busy} onclick={recover}>Olvidé mi contraseña</button>
 {:else}
  <button id="auth-submit" class="add buy" disabled={busy||!name.trim()||!email||password.length<6} onclick={submit}>{busy?'Creando cuenta...':'Crear cuenta gratis'}</button>
 {/if}
 <div class="auth-sep">o, si prefieres</div>
 <button class="google-btn" disabled={busy} onclick={()=>run(()=>signInGoogle(next),{done:false})}><span>G</span> Continuar con Google</button>
 <p class="desc auth-legal">Tu sesión se queda guardada en este dispositivo. Tu carrito y favoritos se conservan al entrar.</p>
</div></div></div>
