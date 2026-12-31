<script>
import {money,img,favs,toggleFav,addCart,countOnly,supaCount} from './data.js';
import {sb,rpc,saveProfile,signOut,updatePassword} from './auth.js';
import Chat from './Chat.svelte';
import {onMount} from 'svelte';
let {user,profile,admin,onclose,onopen,onadmin,onlogin,recovery=false}=$props();
// ===== Ayuda directa (v23) =====
// WhatsApp: el número que ya usa la tienda. Telegram: el de Miguel
// (@VESSEL1722). Si TELEGRAM_URL quedara vacía, el botón NO se pinta.
const WHATSAPP_URL='https://wa.me/526611078412';
const TELEGRAM_URL='https://t.me/VESSEL1722';
let tab=$state(recovery?'datos':'cuenta'),orders=$state([]),wallet=$state(null),rewards=$state(null),busy=$state(true),err=$state(''),ok=$state(''),selected=$state(null),chatFull=$state(false),verDetalle=$state(false),favList=$state([...favs]);
let name=$state(profile?.name||''),phone=$state(profile?.phone||''),newPass=$state(''),newPass2=$state('');
let supportTitle=$state(''),supportDetail=$state('');
let cntCod=$state(0),cntCta=$state(0);
/* Reseñas (reconstruido 2026-12-30): el cliente reseña un pedido
   entregado desde su detalle; la RPC vg_dejar_resena la deja en
   revisión, suma los tokens y Miguel la publica desde el panel. */
let resHechas=$state({}),resForm=$state(false),resStars=$state(5),resTexto=$state(''),resNombre=$state(''),resBusy=$state(false),resErr=$state(''),resOk=$state('');
$effect(()=>{selected;resForm=false;resTexto='';resErr='';resOk='';resStars=5});
async function dejarResena(){
 if(!selected||resBusy)return;
 const texto=resTexto.trim();
 if(texto.length<10){resErr='Escribe un poco más: con menos de 10 letras no se entiende.';return}
 resBusy=true;resErr='';
 try{
  const data=await rpc('vg_dejar_resena',{p_order:selected.id,p_estrellas:resStars,p_texto:texto,p_nombre:resNombre.trim()||null});
  const tok=Number(data?.tokens||0);
  resHechas={...resHechas,[String(selected.id)]:true};
  resForm=false;resTexto='';
  resOk=tok>0?('¡Gracias! Tu reseña quedó en revisión y ganaste '+tok+' tokens. Al publicarse saldrá en la portada.'):('¡Gracias! Tu reseña quedó en revisión. Al publicarse saldrá en la portada.');
  try{const w=await rpc('vg_mi_wallet');if(w)wallet=first(w)}catch{}
 }catch(e){resErr=e.message||'No se pudo enviar tu reseña.'}
 resBusy=false;
}
let masOpen=$state(false);
const irA=t=>{tab=t;masOpen=false;selected=null;chatFull=false};
/* Pedido de Miguel (2026-12-29): en móvil el chat del pedido entra directo
   a pantalla completa, sin tener que tocar el botón de expandir. */
$effect(()=>{selected;verDetalle=false;if(selected&&window.matchMedia('(max-width: 900px)').matches)chatFull=true});
onMount(()=>{const f=()=>favList=[...favs];addEventListener('favs',f);return()=>removeEventListener('favs',f)});
const first=v=>Array.isArray(v)?v[0]:v;
async function load(){
 busy=true;err='';
 try{
  const c=await sb();
  const [o,w,r,rv]=await Promise.allSettled([
   c.from('orders').select('id,created_at,status,total,currency,items,product_title,product_option,delivery_data,unread_client,source').order('created_at',{ascending:false}).limit(60),
   rpc('vg_mi_wallet'),rpc('vg_mis_recompensas'),rpc('vg_mis_resenas')]);
  if(o.status==='fulfilled'&&!o.value.error)orders=(o.value.data||[]).filter(x=>x.source!=='recommendation');
  if(rv.status==='fulfilled'&&Array.isArray(rv.value)){const m={};for(const id of rv.value)m[String(id)]=true;resHechas=m}
  if(w.status==='fulfilled')wallet=first(w.value);
  if(r.status==='fulfilled')rewards=first(r.value);
  try{const [cc,ct]=await Promise.allSettled([countOnly('vg_xbox_games','status=eq.active'),supaCount('vg_xbox_tr','select=slug&status=eq.active&limit=1')]);
   if(cc.status==='fulfilled')cntCod=cc.value||0;
   if(ct.status==='fulfilled')cntCta=ct.value?.total||0;}catch{}
 }catch(e){console.error(e);err='No se pudo cargar tu cuenta completa. Revisa tu conexión e intenta de nuevo.'}
 busy=false;
}
load();
const balance=()=>Math.max(0,Number(wallet?.balance??wallet?.saldo??rewards?.balance??rewards?.saldo??0));
const gifts=()=>rewards?.regalos||rewards?.recompensas||rewards?.catalogo||rewards?.gifts||[];
const history=()=>wallet?.movimientos||wallet?.transactions||rewards?.historial||[];
const statusLabel=s=>({pendiente:'Pedido recibido',validado:'Pago verificado',proceso:'En proceso',entregado:'Entregado',cancelado:'Cancelado'}[s]||s||'Pendiente');
const when=v=>v?new Date(v).toLocaleString('es-MX',{dateStyle:'medium',timeStyle:'short'}):'';
async function redeem(g){
 if(balance()<Number(g.costo||g.cost||g.tokens||0))return;busy=true;err='';ok='';
 try{await rpc('vg_canjear_recompensa',{p_recompensa_id:g.id});ok='Canje solicitado. Miguel lo prepara y te avisa en tus mensajes.';await load()}
 catch(e){try{await rpc('vg_canjear_recompensa',{p_id:g.id});ok='Canje solicitado.';await load()}catch{err=e.message||'No se pudo canjear.'}}
 busy=false;
}
async function saveData(){busy=true;err='';ok='';try{await saveProfile({name,phone});ok='Datos guardados.'}catch(e){err=e.message}busy=false}
async function savePass(){
 if(newPass.length<6){err='La contraseña debe tener al menos 6 caracteres.';return}
 if(newPass!==newPass2){err='Las contraseñas no coinciden.';return}
 busy=true;err='';ok='';
 try{await updatePassword(newPass);newPass='';newPass2='';ok='Contraseña actualizada. Ya puedes entrar directo con tu correo.'}
 catch(e){err=e.message||'No se pudo cambiar la contraseña.'}
 busy=false;
}
async function support(){
 if(supportTitle.trim().length<3)return;busy=true;err='';ok='';
 try{const d=await rpc('vg_create_order_v17',{p_items:[{title:'Soporte / cotización: '+supportTitle.trim(),option:'',price:0}],p_total:0,p_product_title:'Soporte / cotización: '+supportTitle.trim(),p_product_option:'',p_delivery_data:supportDetail.trim(),p_source:'soporte-nuevo'});
  const o=first(d);ok='Mensaje enviado. Te respondemos en el chat de este pedido.';supportTitle='';supportDetail='';await load();selected=orders.find(x=>String(x.id)===String(o?.id))||selected;tab='pedidos';
 }catch(e){err=e.message||'No se pudo enviar.'}
 busy=false;
}
const goSection=s=>{try{location.hash=s}catch{};onclose()};
const refLink=()=>profile?.referral_code?location.origin+location.pathname+'?ref='+encodeURIComponent(profile.referral_code):'';
let copied=$state(false);
function copyRef(){const url=refLink();if(!url)return;
 const done=()=>{copied=true;setTimeout(()=>copied=false,1800)};
 (navigator.clipboard?.writeText(url)||Promise.reject()).then(done).catch(()=>{try{const ta=document.createElement('textarea');ta.value=url;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();done()}catch{}})}
</script>
<div class="overlay account-overlay" role="dialog" aria-label="Mi cuenta"><div class="account">
<button class="x" onclick={onclose} aria-label="Cerrar">×</button>
<aside class="account-side"><div class="acc-avatar" aria-hidden="true">{(profile?.name||user?.email||'V').trim().charAt(0).toUpperCase()}</div><h2>{profile?.name||'Mi cuenta'}</h2><p class="side-email" title={user?.email}>{user?.email}</p>
<nav>
 <button class:on={tab==='cuenta'} onclick={()=>tab='cuenta'}>Mi cuenta</button>
 <button class:on={tab==='pedidos'} onclick={()=>tab='pedidos'}>Mis pedidos {#if orders.length}<em>{orders.length}</em>{/if}</button>
 <button class:on={tab==='tokens'} onclick={()=>tab='tokens'}>Tokens y regalos</button>
 <button class:on={tab==='favoritos'} onclick={()=>tab='favoritos'}>Favoritos {#if favList.length}<em>{favList.length}</em>{/if}</button>
 <button class:on={tab==='canjear'} onclick={()=>tab='canjear'}>Cómo canjear tu código</button>
 <button class:on={tab==='mensajes'} onclick={()=>tab='mensajes'}>Mensajes</button>
 <button class:on={tab==='datos'} onclick={()=>tab='datos'}>Mis datos</button>
 {#if admin}<button class="admin-entry" onclick={onadmin}>Panel admin</button>{/if}
 <button class="side-logout" onclick={async()=>{await signOut();onclose()}}>Cerrar sesión</button>
</nav>
</aside>
<section class="account-main">
{#if busy&&!orders.length}<p class="desc">Cargando tu cuenta...</p>{/if}
{#if err}<p class="note">{err}</p>{/if}{#if ok}<p class="ok-note">{ok}</p>{/if}
{#if tab==='cuenta'}
 {@const curso=orders.find(o=>['pendiente','validado','proceso'].includes(o.status))}
 <h3>Hola, {profile?.name||'cliente'}</h3>
 {#if curso}
 <div class="curso-card">
  <div class="curso-top"><span class="curso-tag">Tu pedido en curso</span><span class="st st-{curso.status}">{statusLabel(curso.status)}</span></div>
  <b class="curso-title">{curso.product_title||curso.items?.[0]?.title||'Pedido'} · #{curso.id}</b>
  <div class="osteps">
   <div class="ostep on" class:now={curso.status==='pendiente'}><i>✓</i><span>Recibido</span></div><div class="oline on"></div>
   <div class="ostep" class:on={['validado','proceso','entregado'].includes(curso.status)} class:now={curso.status==='validado'}><i>{['validado','proceso','entregado'].includes(curso.status)?'✓':'2'}</i><span>Pago verificado</span></div><div class="oline" class:on={['proceso','entregado'].includes(curso.status)}></div>
   <div class="ostep" class:on={['proceso','entregado'].includes(curso.status)} class:now={curso.status==='proceso'}><i>{['proceso','entregado'].includes(curso.status)?'✓':'3'}</i><span>En proceso</span></div><div class="oline" class:on={curso.status==='entregado'}></div>
   <div class="ostep" class:on={curso.status==='entregado'} class:now={curso.status==='entregado'}><i>{curso.status==='entregado'?'✓':'4'}</i><span>Entregado</span></div>
  </div>
  <p class="curso-note">{curso.status==='pendiente'?'Recibimos tu pedido. En cuanto verifiquemos tu pago, avanza al siguiente paso.':curso.status==='validado'?'Tu pago ya está verificado. Estamos preparando tu entrega.':'Estamos preparando tu entrega. Llega aquí mismo, en el chat de tu pedido.'}</p>
  <button class="add buy curso-btn" onclick={()=>{selected=curso;tab='pedidos'}}>Abrir mi pedido</button>
 </div>
 {/if}
 <div class="tok-card"><div><small>Tu saldo en tokens</small><b>{balance().toLocaleString('es-MX')} tokens</b><span>Son regalos de Vessel Games: cámbialos por juegos y descuentos.</span></div><button class="tok-btn" onclick={()=>irA('tokens')}>Ver regalos</button></div>
 <div class="kpis"><article><small>Compras</small><b>{Number(profile?.total_purchases||orders.filter(o=>o.status==='entregado').length).toLocaleString('es-MX')}</b><span>entregadas</span></article>
 <article><small>Pedidos</small><b>{orders.length}</b><span>en tu historial</span></article>
 <article><small>Favoritos</small><b>{favList.length}</b><span>guardados</span></article></div>
 {#if refLink()}<h4>Tu link de referido</h4><div class="copy-row"><input readonly value={refLink()}><button class="viewbtn" onclick={copyRef}>{copied?'¡Copiado!':'Copiar'}</button></div>{/if}
 {#if orders.length}
 <h4>Tus últimos pedidos</h4>
 {#each orders.slice(0,3) as o}<button class="order-card" onclick={()=>{selected=o;tab='pedidos'}}><span><b>#{o.id} · {o.product_title||o.items?.[0]?.title||'Pedido'}</b><small>{when(o.created_at)}</small></span><span class="oc-r"><b>{money(o.total)}</b><span class="st st-{o.status}">{statusLabel(o.status)}</span></span></button>{/each}
 {:else}
 <div class="welcome-card"><b>Bienvenido a Vessel Games</b><p>Tu primera compra en 3 pasos:</p><ol>
 <li>Elige un juego o servicio y dale Comprar.</li>
 <li>Paga por OXXO, transferencia o Binance.</li>
 <li>Recibe tu código o cuenta aquí mismo, en Mis pedidos.</li></ol></div>
 {/if}
 <h4>{orders.length?'Sigue comprando':'Empieza por aquí'}</h4>
 <div class="quick-grid">
  <button class="quick-tile" onclick={()=>goSection('xbox')}><b>Xbox Códigos</b><small>{cntCod?cntCod.toLocaleString('es-MX')+' juegos':'Juegos en código'}</small></button>
  <button class="quick-tile" onclick={()=>goSection('cuentas')}><b>Xbox Cuentas</b><small>{cntCta?cntCta.toLocaleString('es-MX')+' juegos':'Juegos en cuenta nueva'}</small></button>
  <button class="quick-tile" onclick={()=>goSection('coins')}><b>COINS</b><small>7 monedas</small></button>
  <button class="quick-tile" onclick={()=>goSection('streaming')}><b>Streaming</b><small>Netflix, MAX y más</small></button>
 </div>
 <div class="help-card"><div><b>{orders.length?'¿Dudas con un pedido?':'¿Dudas para empezar?'}</b><small>Te ayudamos por mensajes, sin salir de tu cuenta.</small></div><button class="add" onclick={()=>tab='mensajes'}>Escribir</button></div>
{:else if tab==='pedidos'}
 <h3>Mis pedidos</h3>
 {#if selected}<button class="link-btn" onclick={()=>{selected=null;chatFull=false}}>← Todos mis pedidos</button>
  <div class="order-detail"><h4>Pedido #{selected.id}</h4><p class="desc">{when(selected.created_at)} · <b>{statusLabel(selected.status)}</b> · {money(selected.total)}</p>
  <div class="osteps">
   <div class="ostep on" class:now={selected.status==='pendiente'}><i>✓</i><span>Recibido</span></div><div class="oline on"></div>
   <div class="ostep" class:on={['validado','proceso','entregado'].includes(selected.status)} class:now={selected.status==='validado'}><i>{['validado','proceso','entregado'].includes(selected.status)?'✓':'2'}</i><span>Pago verificado</span></div><div class="oline" class:on={['proceso','entregado'].includes(selected.status)}></div>
   <div class="ostep" class:on={['proceso','entregado'].includes(selected.status)} class:now={selected.status==='proceso'}><i>{['proceso','entregado'].includes(selected.status)?'✓':'3'}</i><span>En proceso</span></div><div class="oline" class:on={selected.status==='entregado'}></div>
   <div class="ostep" class:on={selected.status==='entregado'} class:now={selected.status==='entregado'}><i>{selected.status==='entregado'?'✓':'4'}</i><span>Entregado</span></div>
  </div>
  {#each selected.items||[] as x}<div class="row"><span>{x.title}<br><small>{x.option||''}</small></span><b>{money(x.price)}</b></div>{/each}
  {#if selected.status==='entregado'}<p class="canjear-link">¿Ya tienes tu código y no sabes canjearlo? <button class="link-btn" onclick={()=>tab='canjear'}>Ver el tutorial paso a paso →</button></p>{/if}
  {#if selected.status==='entregado'}
   {#if resOk}<p class="res-ok">{resOk}</p>
   {:else if resHechas[String(selected.id)]}<p class="canjear-link">Ya dejaste la reseña de este pedido. ¡Gracias!</p>
   {:else if !resForm}<p class="canjear-link">¿Cómo te fue con tu compra? <button class="link-btn" onclick={()=>{resForm=true;resErr=''}}>Dejar reseña y ganar tokens →</button></p>
   {:else}<div class="res-form">
    <div class="res-stars">{#each [1,2,3,4,5] as n}<button type="button" class:on={resStars>=n} onclick={()=>resStars=n} aria-label={n+' estrellas'}>★</button>{/each}</div>
    <label class="field">Tu nombre (opcional)<input bind:value={resNombre} placeholder="Como quieres que salga en la reseña"></label>
    <label class="field">Tu reseña<textarea rows="3" bind:value={resTexto} placeholder="Cuéntanos cómo te fue con tu compra"></textarea></label>
    {#if resErr}<p class="note">{resErr}</p>{/if}
    <div class="res-btns"><button class="add" disabled={resBusy} onclick={dejarResena}>{resBusy?'Enviando…':'Enviar reseña'}</button><button class="viewbtn" disabled={resBusy} onclick={()=>resForm=false}>Cancelar</button></div>
    <p class="desc">Tu reseña queda en revisión y se publica en la portada cuando la aprobemos. Dejarla suma tokens a tu saldo.</p>
   </div>{/if}
  {/if}
  <div class="acc-chatwrap" class:full={chatFull}>{#if chatFull}<div class="acc-chatsum">
   <div class="acs-r"><b>Pedido #{selected.id}</b><span class="st st-{selected.status}">{statusLabel(selected.status)}</span><b>{money(selected.total)}</b></div>
   <button class="acs-toggle" onclick={()=>verDetalle=!verDetalle}>{verDetalle?'Ocultar el detalle ▴':'Ver el detalle del pedido ▾'}</button>
   {#if verDetalle}
  <div class="osteps">
   <div class="ostep on" class:now={selected.status==='pendiente'}><i>✓</i><span>Recibido</span></div><div class="oline on"></div>
   <div class="ostep" class:on={['validado','proceso','entregado'].includes(selected.status)} class:now={selected.status==='validado'}><i>{['validado','proceso','entregado'].includes(selected.status)?'✓':'2'}</i><span>Pago verificado</span></div><div class="oline" class:on={['proceso','entregado'].includes(selected.status)}></div>
   <div class="ostep" class:on={['proceso','entregado'].includes(selected.status)} class:now={selected.status==='proceso'}><i>{['proceso','entregado'].includes(selected.status)?'✓':'3'}</i><span>En proceso</span></div><div class="oline" class:on={selected.status==='entregado'}></div>
   <div class="ostep" class:on={selected.status==='entregado'} class:now={selected.status==='entregado'}><i>{selected.status==='entregado'?'✓':'4'}</i><span>Entregado</span></div>
  </div>
   {#each selected.items||[] as x}<div class="row"><span>{x.title}<br><small>{x.option||''}</small></span><b>{money(x.price)}</b></div>{/each}
   {#if selected.status==='entregado'}<p class="canjear-link">¿Ya tienes tu código y no sabes canjearlo? <button class="link-btn" onclick={()=>{chatFull=false;tab='canjear'}}>Ver el tutorial paso a paso →</button></p>{/if}
   {/if}
  </div>{/if}<Chat type="order" refId={selected.id} {user} {profile} onexpand={chatFull?null:()=>chatFull=true} onclose={chatFull?()=>{chatFull=false;if(window.matchMedia('(max-width: 900px)').matches)selected=null}:null}/></div></div>
 {:else}{#each orders as o}<button class="order-card" onclick={()=>selected=o}><span><b>#{o.id} · {o.product_title||o.items?.[0]?.title||'Pedido'}</b><small>{when(o.created_at)}{#if o.unread_client} · <span class="oc-new">mensaje nuevo</span>{/if}</small></span><span class="oc-r"><b>{money(o.total)}</b><span class="st st-{o.status}">{statusLabel(o.status)}</span></span></button>
 {:else}<p class="desc">Todavía no tienes pedidos.</p>{/each}{/if}
{:else if tab==='tokens'}
 <h3>Tokens y regalos</h3><div class="token-balance"><small>Tu saldo</small><b>{balance().toLocaleString('es-MX')} tokens</b></div>
 <h4>Cómo ganar tokens</h4>
 <div class="earn-list">
  <div class="earn-row"><span class="earn-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.4 11.2A2 2 0 0 0 9.4 17h7.9a2 2 0 0 0 2-1.6L20.5 8H6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="20.4" r="1.6" fill="currentColor"/><circle cx="17.5" cy="20.4" r="1.6" fill="currentColor"/></svg></span><span><b>Con tus compras</b><small>Cada compra en la tienda suma tokens a tu saldo.</small></span></div>
  <div class="earn-row"><span class="earn-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 19.5c.9-3 3-4.5 5.5-4.5s4.6 1.5 5.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M16 5.5a3.4 3.4 0 0 1 0 6.3M17.5 15.3c1.6.7 2.6 2 3.1 4.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span><span><b>Invita y gana</b><small>Comparte tu link de referido (está en Mi cuenta) y gana tokens cuando tus amigos compren.</small></span></div>
  <div class="earn-row"><span class="earn-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 4 2.3 4.9 5.2.7-3.8 3.6 1 5.2-4.7-2.6-4.7 2.6 1-5.2L4.5 9.6l5.2-.7Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></span><span><b>Deja reseñas</b><small>Tus reseñas de compras también suman tokens.</small></span></div>
 </div>
 <p class="earn-note">Cambia tus tokens por los regalos de abajo. Vessel Games los activa en tu cuenta.</p>
 <div class="gift-grid">{#each gifts() as g}<article class="gift">{#if g.imagen||g.image}<img src={img(g.imagen||g.image,320)} alt={g.nombre||g.name}>{/if}
  <h4>{g.nombre||g.name||g.title}</h4><p>{g.descripcion||g.description||''}</p><b>{Number(g.costo||g.cost||g.tokens||0).toLocaleString('es-MX')} tokens</b>
  <button class="add" disabled={busy||balance()<Number(g.costo||g.cost||g.tokens||0)} onclick={()=>redeem(g)}>{balance()>=Number(g.costo||g.cost||g.tokens||0)?'Canjear regalo':'Te faltan '+(Number(g.costo||g.cost||g.tokens||0)-balance()).toLocaleString('es-MX')}</button></article>
 {:else}<p class="desc">No hay regalos activos para mostrar todavía.</p>{/each}</div>
 {#if history().length}<h4>Movimientos</h4>{#each history().slice(0,20) as h}<div class="row"><span>{h.descripcion||h.concepto||h.tipo||'Movimiento'}<br><small>{when(h.created_at||h.fecha)}</small></span><b>{h.cantidad||h.tokens||h.monto||''}</b></div>{/each}{/if}
{:else if tab==='favoritos'}
 <h3>Favoritos</h3><div class="fav-grid">{#each favList as f}<article class="fav-card">{#if f.image}<img src={img(f.image,320)} alt={f.title}>{/if}<h4>{f.title}</h4>{#if f.price}<b>{money(f.price)}</b>{/if}
 <div><button class="viewbtn" onclick={()=>onopen(f)}>Ver</button>{#if f.price}<button class="viewbtn" onclick={()=>addCart(f)}>Agregar</button>{/if}<button class="viewbtn danger" onclick={()=>toggleFav(f)}>Quitar</button></div></article>
 {:else}<p class="desc">Toca el corazón de una tarjeta para guardarla aquí. Se conserva en tu cuenta.</p>{/each}</div>
{:else if tab==='canjear'}
 <h3>Cómo canjear tu código</h3>
 <p class="desc">Mira el video y canjea tu juego en minutos. Es el mismo proceso para todos los códigos de Xbox One / Series.</p>
 <p class="canjear-warn">⚠ El país de la VPN puede cambiar: usa siempre el que te indiquemos cuando te mandemos tu código.</p>
 <div class="canjear-wrap">
  <div class="canjear-video">
   <video controls preload="metadata" poster="/tutorial-canjear-poster.jpg" src="/tutorial-canjear.mp4"></video>
   <a class="canjear-dl" href="/tutorial-canjear.mp4" download>⬇ Descargar el video<small>MP4 · guárdalo en tu teléfono</small></a>
  </div>
  <ol class="canjear-steps">
   <li>Entra a la <b>página de canje de Microsoft</b> e inicia sesión con la cuenta donde quieres tu juego.</li>
   <li>Llega a la pantalla de canjear y <b>todavía no pegues el código</b>. Deja Chrome abierto.</li>
   <li>Abre <b>VPN.lat</b>, elige el <b>país que te indicamos</b> con tu código y conecta un servidor.</li>
   <li>Regresa a Chrome, <b>pega tu código</b> de 25 caracteres y toca Siguiente.</li>
   <li>Verifica que sea tu juego y toca <b>Confirmar</b>.</li>
   <li>Desconecta la VPN e <b>instala el juego</b> desde tu biblioteca de Xbox.</li>
  </ol>
 </div>
 <p class="desc"><b>¿Error de región?</b> Revisa que la VPN esté en el país indicado y que no hayas cerrado Chrome. Si sigue fallando, mándanos captura por Mensajes y te ayudamos.</p>
{:else if tab==='mensajes'}
 <h3>Mensajes</h3>
<div class="help-direct">
  <b>¿Necesitas ayuda?</b>
  <p>Escríbenos directo y te atendemos más rápido.</p>
  <div class="help-direct-btns">
   <a class="hd-btn hd-wa" href={WHATSAPP_URL} target="_blank" rel="noopener" aria-label="Escribir por WhatsApp a Vessel Games"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/></svg>WhatsApp</a>
   {#if TELEGRAM_URL}<a class="hd-btn hd-tg" href={TELEGRAM_URL} target="_blank" rel="noopener" aria-label="Escribir por Telegram a Vessel Games"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>Telegram</a>{/if}
  </div>
 </div>

 {#if profile?.phone||user?.user_metadata?.phone}<div class="acc-chatwrap tall" class:full={chatFull}><Chat type="direct" {user} {profile} title="Mensajes con Vessel Games" onexpand={chatFull?null:()=>chatFull=true} onclose={chatFull?()=>chatFull=false:null}/></div>
 {:else}<p class="desc">Agrega tu WhatsApp en Mis datos para ver los mensajes directos que te inicie Vessel Games.</p>{/if}
 <h4>Soporte / cotización</h4><label class="field">¿Qué necesitas?<input bind:value={supportTitle} placeholder="Juego, servicio o falla"></label>
 <label class="field">Detalle<textarea rows="3" bind:value={supportDetail}></textarea></label>
 <button class="add buy" disabled={busy||supportTitle.trim().length<3} onclick={support}>Enviar a Vessel Games</button>
{:else if tab==='datos'}
 <h3>Mis datos</h3><label class="field">Nombre<input bind:value={name}></label>
 <label class="field">WhatsApp <small>(opcional)</small><input bind:value={phone} inputmode="tel" placeholder="10 dígitos"></label>
 <label class="field">Correo<input value={user?.email} disabled></label>
 <button class="add buy" disabled={busy||!name.trim()} onclick={saveData}>Guardar datos</button>
 <h4>{recovery?'Crea tu contraseña nueva':'Cambiar contraseña'}</h4>
 {#if recovery}<p class="note">Entraste desde el correo de recuperación. Escribe tu contraseña nueva para seguir entrando directo en la página.</p>{/if}
 <label class="field">Contraseña nueva<input bind:value={newPass} type="password" autocomplete="new-password" placeholder="Mínimo 6 caracteres"></label>
 <label class="field">Repite la contraseña<input bind:value={newPass2} type="password" autocomplete="new-password" placeholder="La misma contraseña"></label>
 <button class="add buy" disabled={busy||newPass.length<6||!newPass2} onclick={savePass}>Guardar contraseña</button>
{/if}
</section>
{#if masOpen}<div class="acc-mas">
 <button onclick={()=>irA('favoritos')}>Favoritos {#if favList.length}<em>{favList.length}</em>{/if}</button>
 <button onclick={()=>irA('canjear')}>Cómo canjear tu código</button>
 <button onclick={()=>irA('datos')}>Mis datos</button>
 {#if admin}<button class="admin-entry" onclick={onadmin}>Panel admin</button>{/if}
 <button class="side-logout" onclick={async()=>{await signOut();onclose()}}>Cerrar sesión</button>
</div>{/if}
<nav class="acc-tabbar">
 <button class:on={tab==='cuenta'} onclick={()=>irA('cuenta')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M6 10v9h12v-9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span>Cuenta</span></button>
 <button class:on={tab==='pedidos'} onclick={()=>irA('pedidos')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span>Pedidos</span>{#if orders.some(o=>o.unread_client)}<i class="tb-dot"></i>{/if}</button>
 <button class:on={tab==='tokens'} onclick={()=>irA('tokens')}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m12 8.2 1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.2-2.4 1.2.5-2.6-1.9-1.8 2.6-.4Z" fill="currentColor"/></svg><span>Tokens</span></button>
 <button class:on={tab==='mensajes'} onclick={()=>irA('mensajes')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H12l-4.6 3.6c-.6.5-1.4.1-1.4-.7V6.5Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg><span>Mensajes</span></button>
 <button class:on={masOpen||['favoritos','canjear','datos'].includes(tab)} onclick={()=>masOpen=!masOpen}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="19" cy="12" r="1.8" fill="currentColor"/></svg><span>Más</span></button>
</nav>
</div></div>
