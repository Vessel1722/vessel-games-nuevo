<script>
import {cart,removeCart,money,img,addCart,supa,currency,setCurrency,favs} from './data.js';
const secs=[['inicio','TODOS'],['coins','COINS'],['fortnite','FORTNITE'],['xbox','XBOX ONE/SERIES'],['cuentas','XBOX CUENTAS'],['streaming','STREAMING'],['software','SOFTWARE'],['actas','ACTAS GOB'],['redes','REDES']];
const valid=new Set(secs.map(x=>x[0]));
let sec=$state(valid.has(location.hash.slice(1))?location.hash.slice(1):'inicio'),Comp=$state(null),showCart=$state(false),showFavs=$state(false),detail=$state(null),items=$state([...cart]),selOpt=$state(null),loginNote=$state(false),cur=$state(currency()),favCount=$state(favs.length),searchEl;
async function load(s){if(!valid.has(s))s='inicio';sec=s;if(location.hash!=='#'+s)location.hash=s;detail=null;window.scrollTo({top:0});
 if(s==='inicio')Comp=(await import('./sections/Inicio.svelte')).default;
 else if(s==='coins')Comp=(await import('./sections/Coins.svelte')).default;
 else if(s==='xbox')Comp=(await import('./sections/Xbox.svelte')).default;
 else if(s==='cuentas')Comp=(await import('./sections/Cuentas.svelte')).default;
 else if(s==='actas')Comp=(await import('./sections/Actas.svelte')).default;
 else if(s==='fortnite')Comp=(await import('./sections/Fortnite.svelte')).default;
 else Comp=(await import('./sections/Productos.svelte')).default;}
load(sec);
addEventListener('hashchange',()=>{const s=location.hash.slice(1);if(valid.has(s)&&s!==sec)load(s)});
addEventListener('cart',()=>items=[...cart]);
addEventListener('favs',()=>favCount=favs.length);
addEventListener('currency',e=>cur=e.detail);
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();searchEl?.focus();searchEl?.select()}});
const props={
streaming:{cat:'streaming',sec:'streaming',title:'STREAMING',sub:'Perfiles y cuentas completas de entretenimiento, en la misma ficha y con entrega rápida.',line:'Netflix · MAX · Disney+ · Prime Video · Spotify · Crunchyroll · Apple TV · YouTube Premium',benefits:['Entrega inmediata','Garantía del servicio'],color:'#ef4444',img:'/pose-streaming.webp'},
software:{cat:'software',sec:'software',title:'SOFTWARE',sub:'Office, IA, VPN, edición y herramientas digitales.',line:'Office 365 · ChatGPT · Canva · Adobe · CCleaner',benefits:['Entrega inmediata','Activación guiada'],color:'#60a5fa',img:'/pose-software.webp'},
redes:{cat:'redes',sec:'redes',title:'REDES',sub:'Seguidores, likes, vistas y comentarios para hacer crecer tus cuentas.',line:'Instagram · TikTok · Facebook · YouTube · X · Spotify',benefits:['Entrega automática','Refill 10 días'],color:'#ec4899',img:'/pose-redes.webp'}};
let cuentaTotal=$derived(items.filter(x=>x.cuenta).reduce((a,x)=>a+x.price,0));
let total=$derived(items.reduce((a,x)=>a+x.price,0));
function open(x){detail=x;selOpt=(x.options||[]).find(o=>o.price===x.price)||x.options?.[0]||null}
let q=$state(''),res=$state(null),t;
function buscar(){clearTimeout(t);if(q.trim().length<2){res=null;return}
 t=setTimeout(async()=>{const s=encodeURIComponent(q.trim());
  const [cod,cta,prod]=await Promise.allSettled([
   supa('vg_xbox_games',`select=slug,title,price,precio_lista,image,platform&status=eq.active&title=ilike.*${s}*&order=price.asc&limit=6`),
   supa('vg_xbox_tr',`select=slug,title,venta_mxn,image,platform&status=eq.active&title=ilike.*${s}*&order=venta_mxn.asc&limit=6`),
   supa('products',`select=id,title,category,image,options&active=eq.true&title=ilike.*${s}*&limit=6`)]);
  res={cod:cod.status==='fulfilled'?cod.value:[],cta:cta.status==='fulfilled'?cta.value:[],prod:prod.status==='fulfilled'?prod.value:[]}},300)}
const year=new Date().getFullYear();
</script>
<header>
 <button class="logo" onclick={()=>load('inicio')} aria-label="Vessel Games inicio">
  <img src="/vesselito.webp" alt="Vesselito">
  <span class="logo-txt"><span class="name glitch" data-text="VESSEL GAMES">VESSEL <b>GAMES</b></span><small>TU PRÓXIMA PARTIDA EMPIEZA AQUÍ</small></span>
 </button>
 <div class="search"><span class="search-ico" aria-hidden="true">⌕</span>
  <input bind:this={searchEl} placeholder="Buscar juegos, cuentas, software, monedas..." bind:value={q} oninput={buscar} onfocus={buscar}>
  <kbd>Ctrl K</kbd>
  {#if res}<div class="results">
   {#if res.cod.length}<h4>XBOX ONE/SERIES — CÓDIGO</h4>{#each res.cod as x}<button onclick={()=>{res=null;open({id:'cod-'+x.slug,title:x.title,price:x.price,list:x.precio_lista,image:x.image,tag:x.platform+' · CÓDIGO'})}}><span>{x.title}</span><b>{money(x.price)}</b></button>{/each}{/if}
   {#if res.cta.length}<h4>XBOX CUENTAS — CUENTA NUEVA</h4>{#each res.cta as x}<button onclick={()=>{res=null;open({id:'cta-'+x.slug,title:x.title,price:x.venta_mxn,from:true,image:x.image,tag:'SE ENTREGA EN CUENTA NUEVA',cuenta:true})}}><span>{x.title}</span><b>DESDE {money(x.venta_mxn)}</b></button>{/each}{/if}
   {#if res.prod.length}<h4>PRODUCTOS</h4>{#each res.prod as x}<button onclick={()=>{res=null;load(x.category==='gaming'?'coins':x.category)}}><span>{x.title}</span><b>Ver</b></button>{/each}{/if}
   {#if !res.cod.length&&!res.cta.length&&!res.prod.length}<button>Sin resultados para “{q}”</button>{/if}
  </div>{/if}
 </div>
 <div class="head-actions">
  <nav class="social-circles" aria-label="Redes sociales">
   <a href="https://www.facebook.com/profile.php?id=61597737472247" target="_blank" rel="noopener" aria-label="Facebook">f</a>
   <a href="https://www.instagram.com/vesselgamesmx" target="_blank" rel="noopener" aria-label="Instagram">◎</a>
   <a href="https://www.tiktok.com/@vesselgamesmx" target="_blank" rel="noopener" aria-label="TikTok">♪</a>
  </nav>
  <div class="currency" role="group" aria-label="Cambiar moneda">
   <button class:on={cur==='MXN'} onclick={()=>setCurrency('MXN')}>MXN</button>
   <button class:on={cur==='USD'} onclick={()=>setCurrency('USD')}>USD</button>
  </div>
  <button class="head-link" onclick={()=>loginNote=true}>Entrar</button>
  <button class="head-link" onclick={()=>showFavs=true}>♡ Favoritos{#if favCount}<em>{favCount}</em>{/if}</button>
  <button class="cartbtn" onclick={()=>showCart=true}>🛒 Carrito{#if items.length}<em>{items.length}</em>{/if}</button>
 </div>
</header>
<nav class="chips">{#each secs as [id,label]}<button class:on={sec===id} onclick={()=>load(id)}>{label}</button>{/each}</nav>
<main>{#if Comp}{#key sec}<Comp {...(props[sec]||{})} onopen={open} go={load}/>{/key}{:else}<p>Cargando…</p>{/if}</main>
<section class="conditions" id="condiciones-servicio">
 <div class="conditions-head"><div><h2>Condiciones del servicio</h2>
 <p>Información clara para comprar sin confusiones. Revisa estos puntos antes de realizar tu pago.</p></div>
 <span class="conditions-badge">Compra informada</span></div>
 <div class="conditions-grid">
  <article><b>Precios y disponibilidad</b><p>Los precios y la disponibilidad pueden cambiar sin previo aviso, especialmente en servicios digitales o productos bajo stock limitado.</p></article>
  <article><b>Validación del pago</b><p>El pedido se procesa después de confirmar el comprobante. Envía la captura del comprobante al confirmar tu pedido y te avisamos por el chat de entrega.</p></article>
  <article><b>Tiempo estimado</b><p>La entrega estimada es de 20 minutos a 2 horas, dependiendo del flujo de pedidos y disponibilidad del servicio.</p></article>
  <article><b>Productos digitales</b><p>Una vez entregado el producto digital, no aplica devolución si el servicio fue usado, activado o modificado por el cliente.</p></article>
  <article><b>Cuentas y accesos</b><p>En productos de cuenta, revisa las instrucciones antes de cambiar contraseña, correo, número o datos de recuperación.</p></article>
  <article><b>Pedidos especiales</b><p>Si buscas algo que no aparece en el catálogo, pide tu cotización desde el chat de tu cuenta y te respondemos ahí mismo.</p></article>
 </div>
 <p class="conditions-note">Nota: Todo pedido se confirma en el chat de tu cuenta antes de procesarse para evitar errores en producto, opción, precio o método de pago.</p>
</section>
<footer>
 <div class="footer-main">
  <div class="footer-brand">
   <button class="logo" onclick={()=>load('inicio')}><img src="/vesselito.webp" alt="Vesselito"><span class="logo-txt"><span class="name">VESSEL <b>GAMES</b></span><small>TU PRÓXIMA PARTIDA EMPIEZA AQUÍ</small></span></button>
   <p>Catálogo digital premium · Atención por chat en el sitio · Entrega estimada de 20 minutos a 2 horas según flujo de pedidos.</p>
  </div>
  <div class="footer-pay"><b>Métodos de pago aceptados</b>
   <div><span>BBVA</span><span>Spin by OXXO</span><span>Binance Pay</span></div></div>
  <nav class="footer-links">
   <a href="#condiciones-servicio">Condiciones</a>
   <button onclick={()=>load('inicio')}>Catálogo</button>
   <button onclick={()=>window.scrollTo({top:0,behavior:'smooth'})}>↑ Volver arriba</button>
  </nav>
 </div>
 <div class="footer-bottom"><span>© {year} Vessel Games. Todos los derechos reservados.</span><span>·</span>
 <span>Productos digitales · Sin devoluciones una vez entregados y activados.</span></div>
</footer>
<a class="wa-float" href="https://wa.me/526611078412" target="_blank" rel="noopener" aria-label="WhatsApp">✆</a>
<nav class="bottomnav">
 <button class:on={sec==='inicio'} onclick={()=>load('inicio')}><span>⌂</span>Inicio</button>
 <button class:on={sec==='xbox'} onclick={()=>load('xbox')}><span>🎮</span>Xbox</button>
 <button class:on={sec==='cuentas'} onclick={()=>load('cuentas')}><span>👤</span>Cuentas</button>
 <button onclick={()=>showCart=true}><span>🛒</span>Carrito</button>
 <button onclick={()=>loginNote=true}><span>◉</span>Entrar</button>
</nav>
{#if loginNote}<div class="overlay"><div class="modal" style="grid-template-columns:1fr"><button class="x" onclick={()=>loginNote=false}>×</button><div class="mbody"><h2>Entrar</h2><p class="desc">El login se conecta en la siguiente etapa del proyecto nuevo. Tu carrito y favoritos se guardan en este dispositivo.</p><button class="add" onclick={()=>loginNote=false}>Entendido</button></div></div></div>{/if}
{#if showFavs}<div class="overlay" style="place-items:stretch"><aside class="drawer"><button class="x" onclick={()=>showFavs=false}>×</button><h2>Favoritos</h2>
{#if favCount}<p class="desc">Tienes {favCount} favorito{favCount===1?'':'s'} guardado{favCount===1?'':'s'} en este dispositivo. El corazón de cada tarjeta los agrega o quita.</p>
{:else}<p class="desc">Todavía no tienes favoritos. Toca el corazón de una tarjeta para guardarla aquí.</p>{/if}
<button class="add" onclick={()=>showFavs=false}>Seguir viendo</button></aside></div>{/if}
{#if detail}<div class="overlay" role="dialog"><div class="modal"><button class="x" onclick={()=>detail=null}>×</button>
{#if detail.image}<img class="mimg" class:contain={detail.fit==='contain'} src={img(detail.image,640)} alt={detail.title}>{:else}<div class="mimg noimg">VESSEL<br>GAMES</div>{/if}
<div class="mbody"><small>{detail.tag||''}</small><h2>{detail.title}</h2>
{#if detail.desc}<p class="desc">{detail.desc}</p>{/if}
{#if detail.soldout}<p class="note">AGOTADO por el momento.</p>{/if}
{#if detail.options?.length}{#each detail.options as o}<button class="opt" class:on={selOpt===o} onclick={()=>selOpt=o}>{o.name} · <b>{money(o.price)}</b></button>{/each}
<button class="add" disabled={detail.soldout||!selOpt} onclick={()=>addCart({...detail,id:detail.id+'-'+selOpt.name,price:selOpt.price,title:detail.title+' — '+selOpt.name})}>{detail.soldout?'Agotado':'+ Agregar al carrito'}</button>
{:else}<p class="price"><span class="amt">{money(detail.price)}</span>{#if detail.list&&detail.list>detail.price}<s>{money(detail.list)}</s>{/if}</p>
<button class="add" disabled={detail.soldout} onclick={()=>addCart(detail)}>{detail.soldout?'Agotado':'+ Agregar al carrito'}</button>{/if}
{#if detail.cuenta}<p class="note">Compra mínima $200 MXN en juegos en cuenta nueva. Se entrega en cuenta nueva, solo para ti.</p>{/if}
</div></div></div>{/if}
{#if showCart}<div class="overlay" style="place-items:stretch"><aside class="drawer"><button class="x" onclick={()=>showCart=false}>×</button><h2>Tu carrito</h2>
{#each items as x}<div class="row"><span>{x.title}<br><b>{money(x.price)}</b></span><button onclick={()=>removeCart(x.id)}>Quitar</button></div>{:else}<p>Tu carrito está vacío.</p>{/each}
{#if cuentaTotal>0&&cuentaTotal<200}<p class="note">Compra mínima $200 MXN solo en cuenta nueva: llevas {money(cuentaTotal)}, te faltan {money(200-cuentaTotal)}.</p>{/if}
<p style="font-size:19px">Total <b>{money(total)}</b></p><button class="add" disabled={!items.length||(cuentaTotal>0&&cuentaTotal<200)}>Ir a pagar</button></aside></div>{/if}
