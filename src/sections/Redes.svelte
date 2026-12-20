<script>
import {products,supa,money,img,addCart} from '../data.js';
import {serviceImage,serviceFallback} from '../service-images.js';
import {onMount} from 'svelte';
let {onopen,onbuy}= $props();
/* Sección Redes — diseño D «Tipo marketplace» (elegido por Miguel el
   2026-12-20 en lugar del F; mockup en redes-disenos-2/propuesta-d):
   rejilla de tarjetas estilo marketplace con buscador. Cada tarjeta
   trae imagen G arriba, chip de plataforma, nombre del servicio y
   DENTRO una mini-tabla de cantidades con su precio (las variantes
   reales de products, con tachado cuando la variante trae old_price);
   la fila marcada define el precio de compra. En tarjetas fusionadas
   la mini-tabla se agrupa por tipo (Estándar / Refill / Económico).
   Sin barra lateral ni banner de plataforma.
   Botones con la regla final vigente: «Comprar» (directa) y
   «Agregar al carrito», actuando sobre la variante marcada (por
   defecto la más barata). La ficha/modal se abre tocando la imagen o
   el título. Los datos son los mismos de la tienda: products('redes')
   con su fusión real (46 tarjetas / 52 servicios); Streaming y
   Software siguen en Productos.svelte. */
let items=$state([]),err=$state(''),loaded=$state(false),cur=$state(0);
let q=$state(''),svcCounts=$state({});
let selMap=$state({}),addedId=$state('');let addedT;
onMount(()=>{const f=()=>cur++;addEventListener('currency',f);return()=>removeEventListener('currency',f)});
const PLAT_COLOR={Instagram:'#e1306c',TikTok:'#fe2c55',Facebook:'#1877f2',YouTube:'#ff0033',Spotify:'#1db954',X:'#f7f5ff',Twitch:'#a970ff',Telegram:'#229ed9',Kick:'#53fc18'};
const PLAT_ICON={
 Instagram:'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zm5 5.5A4.5 4.5 0 1 0 12 16.5 4.5 4.5 0 0 0 12 7.5zm5.2-.9a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2z',
 TikTok:'M16.6 3c.4 2.1 1.8 3.6 4 3.9v3c-1.6 0-3-.5-4-1.3v6.6a5.9 5.9 0 1 1-5.9-5.9c.3 0 .7 0 1 .1v3.1a2.8 2.8 0 1 0 1.9 2.7V3h3z',
 Facebook:'M14 8.5V6.8c0-.8.2-1.3 1.4-1.3H17V2.5h-2.9C11.2 2.5 10 4.2 10 6.5v2H7.5V12H10v9.5h4V12h2.7l.4-3.5H14z',
 YouTube:'M22 12s0-3.3-.4-4.8a2.5 2.5 0 0 0-1.8-1.8C18.3 5 12 5 12 5s-6.3 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.7 2 12 2 12s0 3.3.4 4.8a2.5 2.5 0 0 0 1.8 1.8c1.5.4 7.8.4 7.8.4s6.3 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.5.4-4.8.4-4.8zM10 15.5v-7l6 3.5-6 3.5z',
 Spotify:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.5 14.4a.9.9 0 0 1-1.2.3c-3.4-2.1-7.6-2.5-12.6-1.4a.9.9 0 1 1-.4-1.8c5.5-1.3 10.1-.8 13.9 1.5.4.2.5.8.3 1.2zm1.5-3.2a1.1 1.1 0 0 1-1.6.3c-3.9-2.4-9.8-3.1-14.4-1.7a1.1 1.1 0 0 1-.7-2.1c5.3-1.6 11.8-.8 16.3 2 .5.3.6 1 .4 1.5zm.1-3.3C13.5 7.1 5.9 6.9 3 8.7a1.3 1.3 0 1 1-1.3-2.2c3.4-2.1 11.7-2.2 16.9.9a1.3 1.3 0 0 1 1.5 2.5z',
 X:'M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.4 22H3.3l7.3-8.3L2.8 2h6.4l4.4 5.9L18.9 2zm-1.1 18.1h1.7L8.1 3.8H6.3l11.5 16.3z'};
/* Misma lectura de plataforma que data.js: «IG …» cuenta como
   Instagram y el resto manda por la primera palabra del título. */
const platformOf=t=>/^ig\b/i.test(String(t||''))?'Instagram':(String(t||'').trim().split(/\s+/)[0]||'Redes');
const typeOf=t=>{const s=String(t||'').toLowerCase();
 if(/seguidores|suscriptores|miembros|followers/.test(s))return 'Seguidores';
 if(/comentarios|comments/.test(s))return 'Comentarios';
 if(/likes|me gusta/.test(s))return 'Likes';
 if(/vistas|views|reproducciones|visualizaciones|espectadores/.test(s))return 'Vistas';
 return 'Guardados y más'};
$effect(()=>{loaded=false;items=[];err='';
 products('redes').then(d=>{
  items=d.map((p,i)=>{const opts=(p.options||[]).filter(o=>o.price>0);
   const minOpt=opts.reduce((a,o)=>!a||o.price<a.price?o:a,null);
   return{id:'redes-'+p.id,title:p.title,platform:platformOf(p.title),type:typeOf(p.title),
    image:serviceImage('redes',p.title),fallbackImage:serviceFallback('redes'),watermark:true,
    price:minOpt?.price||0,from:opts.length>1,tag:'Redes',categoryLabel:'Redes',options:opts,
    desc:p.description,refill:p.refill||'',delivery:'Entrega a tu usuario o enlace',region:'Global',
    badge:p.soldout?'Agotado':(p.badge||'Disponible'),soldout:p.soldout,order:i}});
  loaded=true}).catch(e=>{console.error(e);err='No se pudo cargar la sección. Revisa tu conexión e intenta de nuevo.';loaded=true})});
/* Conteo total de SERVICIOS (52), con el mismo criterio que aplica
   data.js para Redes: filas vigentes de products (activas, id>=224),
   antes de la fusión en 46 tarjetas. */
supa('products','select=id,title,active&category=eq.redes&limit=300').then(rows=>{
 const m={};for(const p of rows||[]){if(p.active===false||!(Number(p.id)>=224))continue;
  const pl=platformOf(p.title);m[pl]=(m[pl]||0)+1}
 svcCounts=m}).catch(()=>{});
let totalSvc=$derived(Object.values(svcCounts).reduce((a,b)=>a+b,0));
let view=$derived(!q?items:items.filter(x=>(x.title+' '+x.platform+' '+(x.desc||'')).toLowerCase().includes(q.toLowerCase())));
/* --- Mini-tabla: selección y grupos ------------------------------- */
/* Variante marcada por tarjeta: por defecto la del precio «desde»
   (la más barata), como en la Card de la tienda y en el modal. */
function defIdx(item){const i=(item.options||[]).findIndex(o=>o.price===item.price);return i<0?0:i}
function selIdx(item){const v=selMap[item.id];return v!=null&&item.options?.[v]?v:defIdx(item)}
function selOpt(item){return item.options?.[selIdx(item)]||null}
function pick(item,o){const i=item.options.indexOf(o);if(i>=0)selMap={...selMap,[item.id]:i}}
/* En tarjetas fusionadas las variantes se agrupan por tipo
   (Estándar / Refill 10 días / Económico…): se agrupa solo cuando la
   tarjeta trae más de un tipo distinto; si no, tabla plana. */
function groupsOf(item){const opts=item.options||[];
 const vars=[...new Set(opts.map(o=>o.variant||''))];
 if(vars.length<2)return[{name:'',opts}];
 const out=[];for(const o of opts){const g=out.find(x=>x.name===(o.variant||''));
  if(g)g.opts.push(o);else out.push({name:o.variant||'',opts:[o]})}
 return out}
/* Etiqueta de la fila: cantidad + unidad del servicio («5,000
   Guardados»). En fusionadas el nombre de la variante ya trae el
   tipo («Estándar · 500»): se quita el tipo (va en el encabezado del
   grupo) y queda la cantidad. Si el nombre no es una cantidad pura,
   se muestra tal cual. */
function unitOf(item){return item.title.startsWith(item.platform+' ')?item.title.slice(item.platform.length+1):item.title}
function rowLabel(item,o){let n=String(o.name||'');
 if(o.variant&&n.startsWith(o.variant+' · '))n=n.slice(o.variant.length+3);
 n=n.trim();
 return /^[\d][\d.,\s]*(k|mil)?$/i.test(n)?n+' '+unitOf(item):n}
/* Línea de refill bajo el título, como en el mockup: sale del refill
   de la tarjeta; en fusionadas, «Refill disponible» si alguna
   variante lo trae. */
function refillLine(item){const r=String(item.refill||'');
 if(r&&!/no indicado/i.test(r))return r;
 return (item.options||[]).some(o=>/^Refill/.test(String(o.refill||'')))?'Refill disponible':'Sin refill'}
/* Item resuelto SIN options, con el mismo armado que la ficha al
   comprar una variante (App.buyNow solo acepta artículos ya
   resueltos; con options el «Comprar» no tendría efecto). */
function resolved(item,o){return {...item,options:undefined,
 id:item.id+'-'+o.name,price:o.price,title:item.title+' — '+o.name,
 desc:String(o.description||item.desc||'').replace(/\s*·\s*/g,' · '),
 refill:o.refill||item.refill||''}}
function buySel(item){const o=selOpt(item);if(o&&!item.soldout)onbuy?.(resolved(item,o))}
function addSel(item){const o=selOpt(item);if(!o||item.soldout)return;
 addCart(resolved(item,o));addedId=item.id;clearTimeout(addedT);
 addedT=setTimeout(()=>addedId='',1800)}
</script>
<div class="rd-wrap">
 <div class="tools results-head">
  <span class="count">{#if loaded}<b>{items.length}</b> paquetes{#if totalSvc} · <b>{totalSvc}</b> servicios{/if}{#if q} · <b>{view.length}</b> con tu búsqueda{/if}{:else}Redes{/if}</span>
  <input placeholder="Buscar en Redes…" bind:value={q} aria-label="Buscar servicio en Redes">
 </div>
 {#if err}<p class="err">{err}</p>
 {:else if !loaded}<div class="rd-grid" aria-busy="true" aria-label="Cargando servicios">{#each Array(8) as _}<div class="rd-card rd-sk"><div class="rd-sk-img"></div><div class="rd-sk-line"></div><div class="rd-sk-line short"></div><div class="rd-sk-line"></div></div>{/each}</div>
 {:else if !view.length}<div class="empty"><p>No encontré servicios con esa búsqueda.</p><button class="cta" onclick={()=>q=''}>Limpiar búsqueda</button></div>
 {:else}
 <div class="rd-grid">
  {#each view as item (item.id)}
  {@const sel=selOpt(item)}
  <article class="rd-card" class:soldout={item.soldout}>
   <div class="rd-cover">
    <button class="rd-coverbtn" onclick={()=>onopen?.(item)} aria-label={item.title}>
     <img loading="lazy" decoding="async" width="1200" height="750" src={img(item.image,640)} alt={item.title} onerror={e=>{e.currentTarget.src=item.fallbackImage||'/logo-vessel.webp'}}>
    </button>
    <span class="rd-chip">{#if PLAT_ICON[item.platform]}<svg viewBox="0 0 24 24" width="15" height="15" fill={PLAT_COLOR[item.platform]||'#8b5cf6'} aria-hidden="true"><path d={PLAT_ICON[item.platform]}/></svg>{:else}<span class="rd-dot" style="background:{PLAT_COLOR[item.platform]||'#8b5cf6'}"></span>{/if}{item.platform}</span>
    {#if item.soldout}<span class="rd-agotado">AGOTADO</span>{/if}
   </div>
   <div class="rd-body">
    <h3><button class="rd-title" onclick={()=>onopen?.(item)}>{item.title}</button></h3>
    <div class="rd-refill">{refillLine(item)}</div>
    {#if item.options?.length}
    <div class="rd-tab" role="listbox" aria-label="Cantidades de {item.title}">
     {#each groupsOf(item) as g}
      {#if g.name}<div class="rd-ghead">{g.name}</div>{/if}
      {#each g.opts as o}
       <button type="button" class="rd-row" class:sel={sel===o} role="option" aria-selected={sel===o} disabled={item.soldout} onclick={()=>pick(item,o)}>
        <span class="rd-qty">{rowLabel(item,o)}</span>
        <span class="rd-price">{#key cur}{#if o.old_price&&o.old_price>o.price}<s>{money(o.old_price)}</s>{/if}<b>{money(o.price)}</b>{/key}</span>
       </button>
      {/each}
     {/each}
    </div>
    <button type="button" class="rd-buy" disabled={item.soldout} onclick={()=>buySel(item)}>
     {item.soldout?'Sin existencia':`Comprar · ${money(sel?.price||0)}`}
     {#if !item.soldout}<small>precio final · entrega digital</small>{/if}
    </button>
    <button type="button" class="rd-add" disabled={item.soldout} onclick={()=>addSel(item)}>{addedId===item.id?'✓ Agregado al carrito':'+ Agregar al carrito'}</button>
    {/if}
   </div>
  </article>
  {/each}
 </div>
 {/if}
</div>
<style>
/* Diseño D «Tipo marketplace»: rejilla de tarjetas con mini-tabla de
   cantidades dentro de cada tarjeta. Sin barra lateral ni banner. */
.rd-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(340px,100%),1fr));gap:20px;align-items:start}
.rd-card{background:#10121c;border:1px solid #262b40;border-radius:18px;overflow:hidden}
.rd-card.soldout{opacity:.75}
.rd-cover{position:relative;height:158px;overflow:hidden;background:#0b0d16}
.rd-coverbtn{display:block;width:100%;height:100%;padding:0;border:0;background:none;cursor:pointer}
.rd-coverbtn img{width:100%;height:100%;object-fit:cover;display:block}
.rd-chip{position:absolute;left:12px;bottom:12px;display:inline-flex;align-items:center;gap:7px;background:rgba(5,6,10,.78);border:1px solid #343a55;border-radius:999px;padding:5px 12px;font-size:13.5px;font-weight:700;color:#f7f5ff}
.rd-dot{width:9px;height:9px;border-radius:50%;flex:none;display:inline-block}
.rd-agotado{position:absolute;top:12px;right:12px;background:#e5484d;color:#fff;font-size:11.5px;font-weight:800;letter-spacing:1px;padding:5px 10px;border-radius:8px}
.rd-body{padding:16px 18px 18px}
.rd-body h3{margin:0;font-size:20px;font-weight:800;line-height:1.2}
.rd-title{background:none;border:0;padding:0;color:inherit;font:inherit;text-align:left;cursor:pointer}
.rd-title:hover{color:var(--mint)}
.rd-refill{color:var(--mint);font-size:12.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;margin-top:3px}
.rd-tab{margin-top:12px;border:1px solid #232840;border-radius:12px;overflow:hidden}
.rd-ghead{padding:7px 14px 5px;font-size:11.5px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:var(--mut);background:#12152a;border-bottom:1px solid #1a1e30}
.rd-row{display:flex;width:100%;justify-content:space-between;align-items:center;gap:10px;padding:8px 14px;font-size:14.5px;background:#0b0d16;border:0;border-bottom:1px solid #1a1e30;color:#f7f5ff;cursor:pointer;text-align:left;font-family:inherit}
.rd-row:last-child{border-bottom:none}
.rd-row:hover{background:#11142a}
.rd-row:disabled{cursor:default;opacity:.6}
.rd-row .rd-qty{color:#c6cdea}
.rd-row.sel{background:rgba(34,241,209,.08);box-shadow:inset 3px 0 0 var(--mint)}
.rd-row.sel .rd-qty{color:#f7f5ff}
.rd-price{display:inline-flex;align-items:baseline;gap:7px;flex:none}
.rd-price s{color:#77809e;font-size:12.5px;font-weight:400}
.rd-price b{font-weight:800}
.rd-row.sel .rd-price b{color:var(--mint)}
.rd-buy{margin-top:14px;width:100%;background:var(--mint);color:#04241e;font-weight:800;font-size:15.5px;padding:11px 12px;border:0;border-radius:12px;cursor:pointer}
.rd-buy small{display:block;font-weight:700;font-size:12px;opacity:.75;margin-top:1px}
.rd-buy:hover:not(:disabled){filter:brightness(1.08)}
.rd-buy:disabled{background:#2a2f47;color:#8b93b8;cursor:default}
.rd-add{margin-top:9px;width:100%;background:transparent;color:#f7f5ff;font-weight:700;font-size:14.5px;padding:10px 12px;border:1px solid #343a55;border-radius:12px;cursor:pointer}
.rd-add:hover:not(:disabled){border-color:var(--mint)}
.rd-add:disabled{opacity:.55;cursor:default}
.rd-sk{padding:0}
.rd-sk-img{height:158px;background:#171a2c}
.rd-sk-line{height:13px;border-radius:6px;background:#171a2c;margin:14px 18px 0}
.rd-sk-line.short{width:45%}
.rd-sk-line:last-child{margin-bottom:18px}
@media(max-width:760px){
 .rd-cover{height:150px}
 .rd-body{padding:14px 14px 16px}
 .rd-body h3{font-size:18.5px}
 .rd-row{font-size:14px;padding:8px 12px}
}
</style>
