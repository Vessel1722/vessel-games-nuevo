<script>
import {cart,removeCart,mxn,img,addCart,supa} from './data.js';
const secs=[['inicio','Todos','#7c3aed'],['coins','COINS','#facc15'],['fortnite','Fortnite','#38bdf8'],['xbox','Xbox','#22c55e'],['cuentas','Xbox Cuentas','#a855f7'],['streaming','Streaming','#ef4444'],['software','Software','#60a5fa'],['actas','Actas','#f59e0b'],['redes','Redes','#ec4899']];
const valid=new Set(secs.map(x=>x[0]));let sec=$state(valid.has(location.hash.slice(1))?location.hash.slice(1):'inicio'),Comp=$state(null),showCart=$state(false),detail=$state(null),items=$state([...cart]),selOpt=$state(null),loginNote=$state(false);
async function load(s){if(!valid.has(s))s='inicio';sec=s;if(location.hash!=='#'+s)location.hash=s;detail=null;window.scrollTo({top:0});
 if(s==='inicio')Comp=(await import('./sections/Inicio.svelte')).default;
 else if(s==='xbox')Comp=(await import('./sections/Xbox.svelte')).default;
 else if(s==='cuentas')Comp=(await import('./sections/Cuentas.svelte')).default;
 else if(s==='actas')Comp=(await import('./sections/Actas.svelte')).default;
 else if(s==='fortnite')Comp=(await import('./sections/Fortnite.svelte')).default;
 else Comp=(await import('./sections/Productos.svelte')).default;}
load(sec);addEventListener('hashchange',()=>{const s=location.hash.slice(1);if(s!==sec)load(s)});addEventListener('cart',()=>items=[...cart]);
const props={coins:{cat:'gaming',title:'COINS',sub:'Diamantes, CODPoints, Pavos, Robux y más para tus juegos.',line:'Free Fire · Warzone · Fortnite · Halo · Mobile Legends',benefits:['Recarga por ID','Entrega inmediata'],color:'#facc15',img:'/pose-coins.webp'},
streaming:{cat:'streaming',title:'STREAMING',sub:'Netflix, MAX, Disney+, Prime Video, Spotify, Crunchyroll y más.',line:'Cuenta o perfil · 1 mes o más',benefits:['Entrega inmediata','Garantía del servicio'],color:'#ef4444',img:'/pose-streaming.webp'},
software:{cat:'software',title:'SOFTWARE',sub:'Office, Windows, antivirus, IA y licencias para tu PC.',line:'Office 365 · ChatGPT · Canva · Adobe',benefits:['Entrega inmediata','Activación guiada'],color:'#60a5fa',img:'/pose-software.webp'},
redes:{cat:'redes',title:'REDES',sub:'Seguidores, likes, vistas y comentarios para hacer crecer tus cuentas.',line:'Instagram · TikTok · Facebook · YouTube · X · Spotify',benefits:['Entrega automática','Refill 10 días'],color:'#ec4899',img:'/pose-redes.webp'}};
let cuentaTotal=$derived(items.filter(x=>x.cuenta).reduce((a,x)=>a+x.price,0));
let total=$derived(items.reduce((a,x)=>a+x.price,0));
function open(x){detail=x;selOpt=x.options?.[0]||null}
/* Búsqueda global: código, cuenta nueva y productos, precios reales */
let q=$state(''),res=$state(null),t;
function buscar(){clearTimeout(t);if(q.trim().length<2){res=null;return}
 t=setTimeout(async()=>{const s=encodeURIComponent(q.trim());
  const [cod,cta,prod]=await Promise.allSettled([
   supa('vg_xbox_games',`select=slug,title,price,image,platform&status=eq.active&title=ilike.*${s}*&order=price.asc&limit=6`),
   supa('vg_xbox_tr',`select=slug,title,venta_mxn,image,platform&status=eq.active&title=ilike.*${s}*&order=venta_mxn.asc&limit=6`),
   supa('products',`select=id,title,category,image,options&active=eq.true&title=ilike.*${s}*&limit=6`)]);
  res={cod:cod.status==='fulfilled'?cod.value:[],cta:cta.status==='fulfilled'?cta.value:[],prod:prod.status==='fulfilled'?prod.value:[]}},300)}
</script>
<header>
 <button class="logo" onclick={()=>load('inicio')}><img src="/vesselito.webp" alt="Vesselito"><span><span class="name">VESSEL <b>GAMES</b></span><small>TU PRÓXIMA PARTIDA EMPIEZA AQUÍ</small></span></button>
 <div class="search"><input placeholder="Buscar juegos, diamantes, streaming…" bind:value={q} oninput={buscar} onfocus={buscar}>
  {#if res}<div class="results">
   {#if res.cod.length}<h4>XBOX — CÓDIGO</h4>{#each res.cod as x}<button onclick={()=>{res=null;open({id:'cod-'+x.slug,title:x.title,price:x.price,image:x.image,tag:x.platform+' · SE ENTREGA EN CÓDIGO'})}}><span>{x.title}</span><b>{mxn(x.price)}</b></button>{/each}{/if}
   {#if res.cta.length}<h4>XBOX CUENTAS — CUENTA NUEVA</h4>{#each res.cta as x}<button onclick={()=>{res=null;open({id:'cta-'+x.slug,title:x.title,price:x.venta_mxn,image:x.image,tag:'SE ENTREGA EN CUENTA NUEVA',cuenta:true})}}><span>{x.title}</span><b>Desde {mxn(x.venta_mxn)}</b></button>{/each}{/if}
   {#if res.prod.length}<h4>PRODUCTOS</h4>{#each res.prod as x}<button onclick={()=>{res=null;load(x.category==='gaming'?'coins':x.category)}}><span>{x.title}</span><b>Ver</b></button>{/each}{/if}
   {#if !res.cod.length&&!res.cta.length&&!res.prod.length}<button>Sin resultados para “{q}”</button>{/if}
  </div>{/if}
 </div>
 <div class="head-actions"><button class="entrar" onclick={()=>loginNote=true}>Entrar</button>
 <button class="cartbtn" onclick={()=>showCart=true}>🛒 Carrito{#if items.length}<em>{items.length}</em>{/if}</button></div>
</header>
<nav class="chips">{#each secs as [id,label,c]}<button style="--c:{c}" class:on={sec===id} onclick={()=>load(id)}>{label}</button>{/each}</nav>
<main>{#if Comp}{#key sec}<Comp {...(props[sec]||{})} onopen={open} go={load}/>{/key}{:else}<p>Cargando…</p>{/if}</main>
<footer><div class="fname">VESSEL <b>GAMES</b></div><div class="social"><span>Facebook</span><span>Instagram</span><span>TikTok</span></div>
<p>TU PRÓXIMA PARTIDA EMPIEZA AQUÍ · Precios en MXN · Entrega inmediata</p></footer>
<nav class="bottomnav">
 <button class:on={sec==='inicio'} onclick={()=>load('inicio')}><span>⌂</span>Inicio</button>
 <button class:on={sec==='xbox'} onclick={()=>load('xbox')}><span>🎮</span>Xbox</button>
 <button class:on={sec==='cuentas'} onclick={()=>load('cuentas')}><span>👤</span>Cuentas</button>
 <button onclick={()=>showCart=true}><span>🛒</span>Carrito</button>
 <button onclick={()=>loginNote=true}><span>◉</span>Entrar</button>
</nav>
{#if loginNote}<div class="overlay"><div class="modal" style="grid-template-columns:1fr"><button class="x" onclick={()=>loginNote=false}>×</button><div class="mbody"><h2>Entrar</h2><p class="desc">El login se conecta en la siguiente etapa del proyecto nuevo. Tu carrito se guarda en este dispositivo.</p><button class="add" onclick={()=>loginNote=false}>Entendido</button></div></div></div>{/if}
{#if detail}<div class="overlay" role="dialog"><div class="modal"><button class="x" onclick={()=>detail=null}>×</button>
{#if detail.image}<img class="mimg" class:contain={detail.fit==='contain'} src={img(detail.image,640)} alt={detail.title}>{:else}<div class="mimg noimg">VESSEL<br>GAMES</div>{/if}
<div class="mbody"><small>{detail.tag||''}</small><h2>{detail.title}</h2>
{#if detail.desc}<p class="desc">{detail.desc}</p>{/if}
{#if detail.options}{#each detail.options as o}<button class="opt" class:on={selOpt===o} onclick={()=>selOpt=o}>{o.name} · <b>{mxn(o.price)}</b></button>{/each}
<button class="add" onclick={()=>addCart({...detail,id:detail.id+'-'+selOpt.name,price:selOpt.price,title:detail.title+' — '+selOpt.name})}>+ Agregar al carrito</button>
{:else}<p class="price"><span class="amt">{mxn(detail.price)}</span>{#if detail.list&&detail.list>detail.price}<s>{mxn(detail.list)}</s>{/if}</p>
<button class="add" onclick={()=>addCart(detail)}>+ Agregar al carrito</button>{/if}
{#if detail.cuenta}<p class="note">Compra mínima $200 MXN en juegos en cuenta nueva. Se entrega en cuenta nueva, solo para ti.</p>{/if}
</div></div></div>{/if}
{#if showCart}<div class="overlay" style="place-items:stretch"><aside class="drawer"><button class="x" onclick={()=>showCart=false}>×</button><h2>Tu carrito</h2>
{#each items as x}<div class="row"><span>{x.title}<br><b>{mxn(x.price)}</b></span><button onclick={()=>removeCart(x.id)}>Quitar</button></div>{:else}<p>Tu carrito está vacío.</p>{/each}
{#if cuentaTotal>0&&cuentaTotal<200}<p class="note">Compra mínima $200 MXN solo en cuenta nueva: llevas {mxn(cuentaTotal)}, te faltan {mxn(200-cuentaTotal)}.</p>{/if}
<p style="font-size:19px">Total <b>{mxn(total)}</b></p><button class="add" disabled={!items.length||(cuentaTotal>0&&cuentaTotal<200)}>Ir a pagar</button></aside></div>{/if}
