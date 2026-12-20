<script>
import {products,supa,money,img} from '../data.js';
import {serviceImage,serviceFallback} from '../service-images.js';
import Card from '../Card.svelte';
import {onMount} from 'svelte';
let {onopen,onbuy}= $props();
/* Sección Redes — diseño F «Vitrina premium» (elegido por Miguel el
   2026-12-20 en lugar del G; mockup en redes-disenos-2/propuesta-f):
   arriba un banner grande de la plataforma destacada con su imagen
   G, su «desde» real y accesos rápidos a las demás plataformas;
   debajo, buscador y rejilla de tarjetas medianas uniformes (la Card
   de la tienda) SOLO de la plataforma elegida. Al cambiar de
   plataforma cambian el banner y la rejilla. Sin barra lateral.
   Los datos son los mismos de la tienda: products('redes') con su
   fusión real (46 tarjetas / 52 servicios); Streaming y Software
   siguen en Productos.svelte con la tarjeta unificada de v13.
   Botones con la regla final: la Card trae «Comprar» (directa) y
   «Agregar al carrito» actuando sobre la variante del precio
   «desde»; la ficha se abre tocando la tarjeta para elegir otras
   variantes. */
let items=$state([]),err=$state(''),loaded=$state(false),cur=$state(0);
let q=$state(''),plat=$state('Instagram'),svcCounts=$state({});
let toolsEl;
onMount(()=>{const f=()=>cur++;addEventListener('currency',f);return()=>removeEventListener('currency',f)});
const PLAT_ORDER=['Instagram','TikTok','Facebook','YouTube','Spotify','X','Twitch','Telegram','Kick'];
const PLAT_COLOR={Instagram:'#e1306c',TikTok:'#fe2c55',Facebook:'#1877f2',YouTube:'#ff0033',Spotify:'#1db954',X:'#f7f5ff',Twitch:'#a970ff',Telegram:'#229ed9',Kick:'#53fc18'};
/* Glyphs de marca tal como salen en el mockup F aprobado; las
   plataformas sin glyph en el mockup (Twitch, Telegram, Kick) llevan
   el punto de su color, como en el resto de la tienda. */
const PLAT_ICON={
 Instagram:'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zm5 5.5A4.5 4.5 0 1 0 12 16.5 4.5 4.5 0 0 0 12 7.5zm5.2-.9a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2z',
 TikTok:'M16.6 3c.4 2.1 1.8 3.6 4 3.9v3c-1.6 0-3-.5-4-1.3v6.6a5.9 5.9 0 1 1-5.9-5.9c.3 0 .7 0 1 .1v3.1a2.8 2.8 0 1 0 1.9 2.7V3h3z',
 Facebook:'M14 8.5V6.8c0-.8.2-1.3 1.4-1.3H17V2.5h-2.9C11.2 2.5 10 4.2 10 6.5v2H7.5V12H10v9.5h4V12h2.7l.4-3.5H14z',
 YouTube:'M22 12s0-3.3-.4-4.8a2.5 2.5 0 0 0-1.8-1.8C18.3 5 12 5 12 5s-6.3 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.7 2 12 2 12s0 3.3.4 4.8a2.5 2.5 0 0 0 1.8 1.8c1.5.4 7.8.4 7.8.4s6.3 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.5.4-4.8.4-4.8zM10 15.5v-7l6 3.5-6 3.5z',
 Spotify:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.5 14.4a.9.9 0 0 1-1.2.3c-3.4-2.1-7.6-2.5-12.6-1.4a.9.9 0 1 1-.4-1.8c5.5-1.3 10.1-.8 13.9 1.5.4.2.5.8.3 1.2zm1.5-3.2a1.1 1.1 0 0 1-1.6.3c-3.9-2.4-9.8-3.1-14.4-1.7a1.1 1.1 0 0 1-.7-2.1c5.3-1.6 11.8-.8 16.3 2 .5.3.6 1 .4 1.5zm.1-3.3C13.5 7.1 5.9 6.9 3 8.7a1.3 1.3 0 1 1-1.3-2.2c3.4-2.1 11.7-2.2 16.9.9a1.3 1.3 0 0 1-1.5 2.5z',
 X:'M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.4 22H3.3l7.3-8.3L2.8 2h6.4l4.4 5.9L18.9 2zm-1.1 18.1h1.7L8.1 3.8H6.3l11.5 16.3z'};
const TIPOS=['Seguidores','Likes','Vistas','Comentarios','Guardados y más'];
/* Misma lectura de plataforma que data.js: «IG …» cuenta como
   Instagram y el resto manda por la primera palabra del título. */
const platformOf=t=>/^ig\b/i.test(String(t||''))?'Instagram':(String(t||'').trim().split(/\s+/)[0]||'Redes');
const typeOf=t=>{const s=String(t||'').toLowerCase();
 if(/seguidores|suscriptores|miembros|followers/.test(s))return 'Seguidores';
 if(/comentarios|comments/.test(s))return 'Comentarios';
 if(/likes|me gusta/.test(s))return 'Likes';
 if(/vistas|views|reproducciones|visualizaciones|espectadores/.test(s))return 'Vistas';
 return 'Guardados y más'};
const realRefill=r=>/refill \d+ días|refill de por vida/i.test(String(r||''));
const hasRefill=c=>(c.options||[]).some(o=>realRefill(o.refill));
$effect(()=>{loaded=false;items=[];err='';
 products('redes').then(d=>{
  items=d.map((p,i)=>{const opts=(p.options||[]).filter(o=>o.price>0);
   const minOpt=opts.reduce((a,o)=>!a||o.price<a.price?o:a,null);
   return{id:'redes-'+p.id,title:p.title,platform:platformOf(p.title),type:typeOf(p.title),
    image:serviceImage('redes',p.title),fallbackImage:serviceFallback('redes'),watermark:true,
    price:minOpt?.price||0,from:opts.length>1,tag:'Redes',categoryLabel:'Redes',options:opts,
    desc:p.description,refill:p.refill||'',delivery:'Entrega a tu usuario o enlace',region:'Global',
    badge:p.soldout?'Agotado':(p.badge||'Disponible'),soldout:p.soldout,order:i}});
  if(items.length&&!items.some(x=>x.platform===plat))plat=items[0].platform;
  loaded=true}).catch(e=>{console.error(e);err='No se pudo cargar la sección. Revisa tu conexión e intenta de nuevo.';loaded=true})});
/* Conteos de SERVICIOS por plataforma (suman 52). Salen de las filas
   vigentes de products con el MISMO criterio que aplica data.js
   para Redes (activas e id >= 224), antes de la fusión en tarjetas. */
supa('products','select=id,title,active&category=eq.redes&limit=300').then(rows=>{
 const m={};for(const p of rows||[]){if(p.active===false||!(Number(p.id)>=224))continue;
  const pl=platformOf(p.title);m[pl]=(m[pl]||0)+1}
 svcCounts=m}).catch(()=>{});
let plats=$derived.by(()=>{const names=new Set([...Object.keys(svcCounts),...items.map(x=>x.platform)]);
 const arr=[...names].filter(n=>items.some(x=>x.platform===n))
  .map(n=>({name:n,count:svcCounts[n]??null,color:PLAT_COLOR[n]||'#8b5cf6'}));
 return arr.sort((a,b)=>{const ia=PLAT_ORDER.indexOf(a.name),ib=PLAT_ORDER.indexOf(b.name);
  return (ia<0?99:ia)-(ib<0?99:ib)||(b.count||0)-(a.count||0)})});
let platCards=$derived(items.filter(x=>x.platform===plat));
let platFrom=$derived(platCards.reduce((a,c)=>!a||c.price<a?c.price:a,0));
let others=$derived(plats.filter(p=>p.name!==plat));
/* El buscador mira título y descripción (la plataforma ya está
   fijada por el banner; buscar también por tipo metía ruido: media
   sección cae en el tipo «Guardados y más»). */
let view=$derived(!q?platCards:platCards.filter(x=>(x.title+' '+(x.desc||'')).toLowerCase().includes(q.toLowerCase())));
/* Texto del banner, armado con datos reales de la plataforma: los
   tipos de servicio que sí tiene, cuántos servicios son y si hay
   refill disponible (mismo patrón del mockup F). */
let platDesc=$derived.by(()=>{const types=TIPOS.filter(t=>platCards.some(c=>c.type))
  .map(t=>t==='Guardados y más'?'guardados y más':t.toLowerCase());
 const list=types.length>1?types.slice(0,-1).join(', ')+' y '+types.at(-1):(types[0]||'servicios');
 const cap=list.charAt(0).toUpperCase()+list.slice(1);
 const n=svcCounts[plat];
 return `${cap} para tu cuenta.${n?` ${n} servicios${platCards.some(hasRefill)?' con refill disponible':''}.`:''}`});
function selectPlat(n){plat=n;q=''}
function goGrid(){toolsEl?.scrollIntoView({behavior:'smooth',block:'start'})}
/* La Card ya resolvió la variante «desde» (id/título/precio de esa
   opción), pero conserva el arreglo options del producto y el
   buyNow de App lo rechaza así (solo acepta artículos ya resueltos,
   como los que arma la ficha). Aquí se entrega sin options, igual
   que hace la ficha al comprar una variante. */
function buyCard(it){onbuy?.({...it,options:undefined})}
</script>
<div class="rf-wrap">
 {#if loaded&&!err&&platCards.length}
 <section class="rf-hero" aria-label="Plataforma destacada: {plat}">
  {#key plat}<img class="rf-bg" src={img(platCards[0].image,1200)} alt="" onerror={e=>{e.currentTarget.src=platCards[0].fallbackImage||'/logo-vessel.webp'}}>{/key}
  <div class="rf-veil"></div>
  <div class="rf-in">
   <div class="rf-txt">
    <span class="rf-kick">{#if PLAT_ICON[plat]}<svg viewBox="0 0 24 24" width="15" height="15" fill={PLAT_COLOR[plat]} aria-hidden="true"><path d={PLAT_ICON[plat]}/></svg>{:else}<span class="rf-dot" style="background:{PLAT_COLOR[plat]}"></span>{/if} Plataforma destacada</span>
    <h2>{plat}</h2>
    <p>{platDesc}</p>
    <div class="rf-desde">desde {#key cur}<b>{money(platFrom)}</b>{/key}</div>
    <button class="rf-cta" onclick={goGrid}>Ver servicios de {plat}</button>
   </div>
   {#if others.length}
   <div class="rf-plats" role="group" aria-label="Otras plataformas">
    {#each others as p (p.name)}
     <button class="rf-chip" onclick={()=>selectPlat(p.name)} aria-label="Ver {p.name}">
      {#if PLAT_ICON[p.name]}<svg viewBox="0 0 24 24" width="15" height="15" fill={p.color} aria-hidden="true"><path d={PLAT_ICON[p.name]}/></svg>{:else}<span class="rf-dot" style="background:{p.color}"></span>{/if}
      <span class="rf-chip-name">{p.name}</span>{#if p.count!=null}<em>{p.count}</em>{/if}
     </button>
    {/each}
   </div>
   {/if}
  </div>
 </section>
 {/if}
 <div class="tools results-head" bind:this={toolsEl}>
  <span class="count">{#if loaded}<b>{plat}</b> · {#if q}<b>{view.length}</b> de {/if}<b>{platCards.length}</b> paquetes{#if svcCounts[plat]} · <b>{svcCounts[plat]}</b> servicios{/if}{:else}Redes{/if}</span>
  <input placeholder="Buscar en {plat}…" bind:value={q} aria-label="Buscar servicio en {plat}">
 </div>
 {#if err}<p class="err">{err}</p>
 {:else if !loaded}<div class="grid g4" aria-busy="true" aria-label="Cargando servicios">{#each Array(8) as _}<div class="card skeleton"><div class="cover"></div><div class="body"><span class="sk-line"></span><span class="sk-line short"></span><span class="sk-line"></span></div></div>{/each}</div>
 {:else if !view.length}<div class="empty"><p>No encontré servicios de {plat} con esa búsqueda.</p><button class="cta" onclick={()=>q=''}>Limpiar búsqueda</button></div>
 {:else}<div class="grid g4">{#each view as item (item.id)}<Card {item} {onopen} onbuy={buyCard}/>{/each}</div>{/if}
</div>
<style>
/* Diseño F «Vitrina premium»: banner de plataforma destacada +
   rejilla de tarjetas uniformes. Sin barra lateral. */
.rf-hero{position:relative;border-radius:22px;overflow:hidden;border:1px solid #343a55;background:#10121c;margin-bottom:20px}
.rf-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.rf-veil{position:absolute;inset:0;background:linear-gradient(90deg,rgba(5,6,10,.9) 30%,rgba(5,6,10,.32) 72%)}
.rf-in{position:relative;display:flex;flex-direction:column;min-height:330px;padding:30px 34px 24px;gap:16px}
.rf-txt{margin:auto 0;max-width:640px}
.rf-kick{display:inline-flex;align-items:center;gap:8px;background:rgba(139,92,246,.92);color:#fff;font-weight:800;font-size:13px;letter-spacing:1.5px;padding:6px 14px;border-radius:999px;text-transform:uppercase}
.rf-dot{width:9px;height:9px;border-radius:50%;flex:none;display:inline-block}
.rf-txt h2{font-size:46px;font-weight:800;line-height:1.05;margin:14px 0 6px;color:#f7f5ff}
.rf-txt p{color:#d5dbf2;font-size:17px;line-height:1.45;margin:0;max-width:560px}
.rf-desde{font-size:16px;color:var(--mut);margin-top:14px}
.rf-desde b{font-size:30px;color:var(--mint);font-weight:800;margin-left:4px}
.rf-cta{margin-top:16px;background:var(--mint);color:#04241e;font-weight:800;font-size:16px;padding:13px 26px;border:0;border-radius:12px;cursor:pointer}
.rf-cta:hover{filter:brightness(1.08)}
.rf-plats{display:flex;flex-wrap:wrap;gap:9px;justify-content:flex-end;max-width:640px;align-self:flex-end}
.rf-chip{display:inline-flex;align-items:center;gap:7px;background:rgba(5,6,10,.74);border:1px solid #343a55;border-radius:12px;padding:9px 13px;font-size:13.5px;font-weight:700;color:#f7f5ff;cursor:pointer}
.rf-chip:hover{border-color:var(--mint)}
.rf-chip em{font-style:normal;color:var(--mut);font-size:12px;font-weight:850;background:#ffffff0d;border-radius:99px;padding:2px 8px}
@media(max-width:760px){
 .rf-in{min-height:0;padding:22px 18px 18px}
 .rf-veil{background:linear-gradient(180deg,rgba(5,6,10,.86),rgba(5,6,10,.66))}
 .rf-txt h2{font-size:33px}
 .rf-txt p{font-size:15px}
 .rf-desde b{font-size:25px}
 .rf-plats{justify-content:flex-start;align-self:stretch;max-width:none}
}
</style>
