<script>
import {signInGoogle,signInEmail,signUpEmail,resetPassword} from './auth.js';
let {onclose,ondone}=$props();
let tab=$state('login'),name=$state(''),email=$state(''),password=$state(''),phone=$state(''),busy=$state(false),err=$state(''),ok=$state('');
async function run(fn,success){busy=true;err='';ok='';try{const r=await fn();if(success)ok=typeof success==='function'?success(r):success;if(r?.needsConfirm){tab='login'}else if(success!==false&&!r?.needsConfirm)setTimeout(()=>ondone?.(),450)}catch(e){err=e.message||'No se pudo completar.'}busy=false}
</script>
<div class="overlay" role="dialog" aria-label="Entrar a Vessel Games"><div class="modal auth-modal">
<button class="x" onclick={onclose} aria-label="Cerrar">×</button>
<div class="auth-brand"><img src="/vesselito.webp" alt="Vesselito"><h2>VESSEL <b>GAMES</b></h2><p>TU PRÓXIMA PARTIDA EMPIEZA AQUÍ</p></div>
<div class="mbody">
 <div class="auth-tabs"><button class:on={tab==='login'} onclick={()=>tab='login'}>Entrar</button><button class:on={tab==='register'} onclick={()=>tab='register'}>Crear cuenta</button></div>
 <button class="google-btn" disabled={busy} onclick={()=>run(signInGoogle,false)}><span>G</span> Continuar con Google</button>
 <div class="auth-sep">o con tu correo</div>
 {#if tab==='register'}<label class="field">Nombre<input bind:value={name} autocomplete="name" placeholder="Tu nombre"></label>
 <label class="field">WhatsApp <small>(opcional)</small><input bind:value={phone} inputmode="tel" autocomplete="tel" placeholder="10 dígitos"></label>{/if}
 <label class="field">Correo<input bind:value={email} type="email" autocomplete="email" placeholder="tu@correo.com"></label>
 <label class="field">Contraseña<input bind:value={password} type="password" autocomplete={tab==='login'?'current-password':'new-password'} placeholder="Tu contraseña" onkeydown={e=>e.key==='Enter'&&document.getElementById('auth-submit')?.click()}></label>
 {#if err}<p class="note">{err}</p>{/if}{#if ok}<p class="ok-note">{ok}</p>{/if}
 {#if tab==='login'}<button id="auth-submit" class="add buy" disabled={busy||!email||!password} onclick={()=>run(()=>signInEmail(email,password),'¡Bienvenido de vuelta!')}>{busy?'Verificando...':'Entrar a mi cuenta'}</button>
 <button class="link-btn" disabled={busy||!email} onclick={()=>run(()=>resetPassword(email),'Te enviamos un correo para recuperar tu contraseña.')}>Olvidé mi contraseña</button>
 {:else}<button id="auth-submit" class="add buy" disabled={busy||!name||!email||password.length<6} onclick={()=>run(()=>signUpEmail({name,email,password,phone}),r=>r.needsConfirm?'Cuenta creada. Revisa tu correo para confirmar y luego inicia sesión.':'¡Cuenta creada! Bienvenido.')}>{busy?'Creando cuenta...':'Crear cuenta gratis'}</button>{/if}
 <p class="desc auth-legal">Tu carrito y favoritos se conservan al entrar.</p>
</div></div></div>
