<script>
import {products,supa,money,img,addCart} from '../data.js';
import {serviceImage,serviceFallback} from '../service-images.js';
import {onMount} from 'svelte';
let {onopen,onbuy}= $props();
/* Sección Redes — diseño G «Panel con filtros» (aprobado por Miguel,
   2026-12-20; mockup en redes-disenos-2/propuesta-g): barra lateral
   FIJA de filtros (plataforma con conteos de servicios, tipo de
   servicio, orden por precio y toggle «Solo con refill»), buscador y
   resultados en filas anchas con imagen G, variantes en píldoras
   elegibles, precio final de la variante elegida y los dos botones
   de la regla final (Comprar + Agregar al carrito) siempre visibles.
   Los datos son los mismos de la tienda: products('redes') con su
   fusión real (46 tarjetas / 52 servicios); Streaming y Software
   siguen en Productos.svelte con la tarjeta unificada de v13. */
let items=$state([]),err=$state(''),loaded=$state(false),cur=$state(0);
let q=$state(''),tipo=$state(''),sort=$state('rec'),onlyRefill=$state(false);
let selPlats=$state(null),svcCounts=$state({}),pick=$state({}),addedId=$state('');
let fOpen=$state(false);
onMount(()=>{const f=()=>cur++;addEventListener('currency',f);return()=>removeEventListener('currency',f)});
const PLAT_ORDER=['Instagram','TikTok','Facebook','YouTube','Spotify','X','Twitch','Telegram','Kick'];
const PLAT_COLOR={Instagram:'#e1306c',TikTok:'#fe2c55',Facebook:'#1877f2',YouTube:'#ff0033',Spotify:'#1db954',X:'#f7f5ff',Twitch:'#a970ff',Telegram:'#229ed9',Kick:'#53fc18'};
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
$effect(()=>{loaded=false;items=[];err='';pick={};
 products('redes').then(d=>{
  items=d.map((p,i)=>{const opts=(p.options||[]).filter(o=>o.price>0);
   const minOpt=opts.reduce((a,o)=>!a||o.price<a.price?o:a,null);
   return{id:'redes-'+p.id,title:p.title,platform:platformOf(p.title),type:typeOf(p.title),
    image:serviceImage('redes',p.title),fallbackImage:serviceFallback('redes'),watermark:true,
    price:minOpt?.price||0,from:opts.length>1,tag:'Redes',categoryLabel:'Redes',options:opts,
    desc:p.description,refill:p.refill||'',delivery:'Entrega a tu usuario o enlace',region:'Global',
    badge:p.soldout?'Agotado':(p.badge||'Disponible'),soldout:p.soldout,order:i}});
  loaded=true}).catch(e=>{console.error(e);err='No se pudo cargar la sección. Revisa tu conexión e intenta de nuevo.';loaded=true})});
/* Conteos de SERVICIOS por plataforma (los de la barra: suman 52).
   Salen de las filas vigentes de products con el MISMO criterio que
   aplica data.js para Redes (activas e id >= 224), antes de la
   fusión en tarjetas. */
supa('products','select=id,title,active&category=eq.redes&limit=300').then(rows=>{
 const m={};for(const p of rows||[]){if(p.active===false||!(Number(p.id)>=224))continue;
  const pl=platformOf(p.title);m[pl]=(m[pl]||0)+1}
 svcCounts=m}).catch(()=>{});
let plats=$derived.by(()=>{const names=new Set([...Object.keys(svcCounts),...items.map(x=>x.platform)]);
 const arr=[...names].map(n=>({name:n,count:svcCounts[n]??null,color:PLAT_COLOR[n]||'#8b5cf6'}));
 return arr.sort((a,b)=>{const ia=PLAT_ORDER.indexOf(a.name),ib=PLAT_ORDER.indexOf(b.name);
  return (ia<0?99:ia)-(ib<0?99:ib)||(b.count||0)-(a.count||0)})});
let selSet=$derived(selPlats??new Set(plats.map(p=>p.name)));
let totalSvc=$derived(Object.values(svcCounts).reduce((a,b)=>a+b,0));
let servSel=$derived(plats.filter(p=>selSet.has(p.name)).reduce((a,p)=>a+(p.count||0),0));
let fAct=$derived((selSet.size<plats.length?1:0)+(tipo?1:0)+(onlyRefill?1:0)+(sort!=='rec'?1:0));
let view=$derived(items.filter(x=>selSet.has(x.platform)&&(!tipo||x.type===tipo)
  &&(!onlyRefill||hasRefill(x))
  &&(!q||(x.title+' '+x.platform+' '+x.type+' '+(x.desc||'')).toLowerCase().includes(q.toLowerCase())))
 .sort((a,b)=>sort==='menor'?a.price-b.price||a.order-b.order:sort==='mayor'?b.price-a.price||a.order-b.order:a.order-b.order));
function togglePlat(n){const s=new Set(selSet);s.has(n)?s.delete(n):s.add(n);selPlats=s}
function limpiar(){q='';tipo='';sort='rec';onlyRefill=false;selPlats=null}
function defIdx(card){const i=(card.options||[]).findIndex(o=>o.price===card.price);return i>=0?i:0}
function selOf(card){return (card.options||[])[pick[card.id]??defIdx(card)]||(card.options||[])[0]}
/* Item de UNA variante, con el mismo armado que hace el modal al
   elegirla: es lo que compran/agregan los botones de la fila. */
function variantItem(card,o){if(!o)return card;
 return {...card,options:undefined,id:card.id+'-'+o.name,price:o.price,
  title:card.title+' — '+o.name,desc:String(o.description||card.desc||'').replace(/\s*·\s*/g,' · '),
  refill:o.refill||card.refill||''}}
let addedT;function addSel(card,o){if(card.soldout||!o)return;const it=variantItem(card,o);
 addCart(it);addedId=it.id;clearTimeout(addedT);addedT=setTimeout(()=>addedId='',1800)}
function buySel(card,o){if(card.soldout||!o)return;onbuy?.(variantItem(card,o))}
</script>
<div class="layout section-layout">
 <button class="side-toggle" aria-expanded={fOpen} onclick={()=>fOpen=!fOpen}><span>🔎 Filtros{#if fAct}<em>{fAct}</em>{/if}</span><span class="st-chev">{fOpen?'▴':'▾'}</span></button>
 <aside class="side rg-side" class:open={fOpen}>
  <h3>Plataforma</h3>
  {#each plats as p (p.name)}
   <button class="rg-check" class:on={selSet.has(p.name)} onclick={()=>togglePlat(p.name)} aria-pressed={selSet.has(p.name)}>
    <span class="rg-box" class:on={selSet.has(p.name)}>{#if selSet.has(p.name)}✓{/if}</span>
    <span class="rg-pname"><span class="rg-dot" style="background:{p.color}"></span>{p.name}</span>
    {#if p.count!=null}<em>{p.count}</em>{/if}
   </button>
  {/each}
  <h3>Tipo de servicio</h3>
  <button class:on={!tipo} onclick={()=>tipo=''}><span>Todos los tipos</span>{#if totalSvc}<em>{totalSvc}</em>{/if}</button>
  {#each TIPOS as t}<button class:on={tipo===t} onclick={()=>tipo=t}><span>{t}</span></button>{/each}
  <h3>Ordenar por</h3>
  {#each [['rec','Recomendado'],['menor','Precio: menor a mayor'],['mayor','Precio: mayor a menor']] as [v,l]}
   <button class:on={sort===v} onclick={()=>sort=v}><span>{l}</span></button>{/each}
  <h3>Extras</h3>
  <button class="rg-tglrow" class:on={onlyRefill} onclick={()=>onlyRefill=!onlyRefill} aria-pressed={onlyRefill}>
   <span>Solo con refill</span><span class="rg-tgl" class:on={onlyRefill}></span>
  </button>
  <button class="clear" onclick={limpiar}>Limpiar filtros</button>
  <button class="side-done" onclick={()=>fOpen=false}>Ver resultados</button>
 </aside>
 <div class="section-main">
  <div class="tools results-head">
   <span class="count">{#if loaded}<b>{servSel}</b> servicios · <b>{view.length}</b> paquetes{:else}Redes{/if}</span>
   <input placeholder="Buscar servicio…" bind:value={q} aria-label="Buscar servicio">
  </div>
  {#if err}<p class="err">{err}</p>
  {:else if !loaded}<div class="rg-list" aria-busy="true" aria-label="Cargando servicios">{#each Array(5) as _}<div class="rg-row skeleton"><div class="rg-thumb sk"></div><div class="rg-info"><span class="sk-line"></span><span class="sk-line short"></span></div></div>{/each}</div>
  {:else if !view.length}<div class="empty"><p>No encontré servicios con esos filtros.</p><button class="cta" onclick={limpiar}>Limpiar filtros</button></div>
  {:else}<div class="rg-list">
   {#each view as card (card.id)}{@const sel=selOf(card)}
   <article class="rg-row" class:soldout={card.soldout}>
    <button class="rg-thumb" onclick={()=>onopen?.(card)} aria-label="Ver {card.title}">
     <img loading="lazy" decoding="async" src={img(card.image,320)} alt={card.title} onerror={e=>{e.currentTarget.src=card.fallbackImage||'/logo-vessel.webp'}}>
     {#if card.soldout}<span class="soldout-tag">AGOTADO</span>{/if}
    </button>
    <div class="rg-info">
     <h4><button class="title-link" onclick={()=>onopen?.(card)}>{card.title}</button></h4>
     <p class="rg-plat"><span class="rg-dot" style="background:{PLAT_COLOR[card.platform]||'#8b5cf6'}"></span>{card.platform}</p>
     {#if sel?.refill}<p class="rg-ref" class:ok={realRefill(sel.refill)}>{sel.refill}</p>{/if}
    </div>
    <div class="rg-pills" role="group" aria-label="Elige la cantidad">
     {#each card.options as o,i}<button class="rg-pill" class:sel={sel===o} onclick={()=>pick={...pick,[card.id]:i}} aria-pressed={sel===o}>{o.name} <b>{#key cur}{money(o.price)}{/key}</b></button>{/each}
    </div>
    <div class="rg-buy">
     <small>Precio final</small>
     {#key cur}<b class="rg-price">{sel?money(sel.price):money(card.price)}</b>{/key}
     <button class="rg-buybtn" disabled={card.soldout||!sel} onclick={()=>buySel(card,sel)}>⚡ Comprar</button>
     <button class="rg-addbtn" disabled={card.soldout||!sel} onclick={()=>addSel(card,sel)}>{addedId===(sel?card.id+'-'+sel.name:'')?'✓ Agregado':'+ Agregar al carrito'}</button>
    </div>
   </article>
   {/each}
  </div>{/if}
 </div>
</div>
<style>
/* Barra lateral G: casillas de plataforma y toggle de refill sobre
   el aside global de la tienda. */
.rg-box{width:17px;height:17px;border:2px solid #4a5170;border-radius:5px;flex:none;display:grid;place-items:center;font-size:11.5px;font-weight:950;color:#04241e;line-height:1}
.rg-box.on{background:var(--mint);border-color:var(--mint)}
.rg-pname{display:inline-flex;align-items:center;gap:8px}
.rg-dot{width:9px;height:9px;border-radius:50%;flex:none;display:inline-block}
.rg-tgl{margin-left:auto;width:38px;height:21px;border-radius:999px;background:#2a2f47;position:relative;flex:none;transition:background .2s}
.rg-tgl::after{content:"";position:absolute;left:3px;top:3px;width:15px;height:15px;background:#77809e;border-radius:50%;transition:left .2s,background .2s}
.rg-tgl.on{background:#0b2f2b}
.rg-tgl.on::after{left:20px;background:var(--mint)}
/* Barra lateral G compacta (fix de maquetación): con los tamaños
   globales de aside.side el panel medía ~1095px y a 1920×989 solo
   cabían ~841px, así que Ordenar/Extras/Limpiar quedaban fuera tras
   un scroll interno de 5px. Estos ajustes van SOLO sobre .rg-side
   (selectores con más especificidad que los globales) para que todo
   el panel se vea sin scroll interno; si en una pantalla más baja
   hiciera falta, la barra de scroll queda visible y digna. */
aside.side.rg-side{gap:3px;padding:12px;scrollbar-width:auto}
aside.side.rg-side::-webkit-scrollbar{width:10px}
aside.side.rg-side::-webkit-scrollbar-thumb{background:#2c3050;border-radius:99px}
aside.side.rg-side::-webkit-scrollbar-track{background:#ffffff08}
aside.side.rg-side h3{margin:8px 0 3px;font-size:11px}
aside.side.rg-side h3:first-child{margin-top:0}
aside.side.rg-side button{padding:4px 9px;font-size:12.5px;border-radius:8px}
aside.side.rg-side button em{font-size:11px;padding:1px 7px}
aside.side.rg-side button.clear{margin-top:6px}
aside.side.rg-side .rg-box{width:15px;height:15px;font-size:10.5px;border-radius:4px}
aside.side.rg-side .rg-tgl{width:34px;height:19px}
aside.side.rg-side .rg-tgl::after{width:13px;height:13px}
aside.side.rg-side .rg-tgl.on::after{left:18px}
/* Filas anchas G */
.rg-list{display:flex;flex-direction:column;gap:14px;margin-top:14px}
.rg-row{display:flex;gap:16px;align-items:flex-start;background:#10121c;border:1px solid var(--line);border-radius:16px;padding:15px 18px}
.rg-row.soldout{opacity:.75}
.rg-thumb{position:relative;width:118px;height:76px;flex:none;border:0;padding:0;border-radius:11px;overflow:hidden;background:#1b1e30;cursor:pointer}
.rg-thumb img{width:100%;height:100%;object-fit:cover;display:block}
.rg-row.soldout .rg-thumb img{filter:grayscale(.75);opacity:.62}
.rg-info{width:210px;flex:none;min-width:0}
.rg-info h4{margin:0;font-size:17.5px;font-weight:850;line-height:1.25}
.rg-plat{display:flex;align-items:center;gap:7px;color:var(--mut);font-size:13px;font-weight:700;margin:5px 0 0}
.rg-ref{color:#77809e;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.5px;margin:3px 0 0}
.rg-ref.ok{color:var(--mint)}
.rg-pills{flex:1;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:7px;align-content:start;min-width:0}
.rg-pill{display:flex;align-items:baseline;justify-content:space-between;gap:6px;background:#171a2a;border:1.5px solid var(--line);border-radius:10px;padding:5px 9px;font-size:12.5px;line-height:1.3;color:#e9e5ff;cursor:pointer;font-weight:650;text-align:left}
.rg-pill b{font-weight:850;white-space:nowrap}
.rg-pill:hover{border-color:#8b5cf688}
.rg-pill.sel{border-color:var(--mint);background:rgba(34,241,209,.09)}
.rg-pill.sel b{color:var(--mint)}
.rg-buy{width:160px;flex:none;text-align:right}
.rg-buy small{display:block;color:var(--mut);font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase}
.rg-price{display:block;font-size:23px;font-weight:900;margin:1px 0 7px}
.rg-buybtn{width:100%;background:var(--mint);color:#04241e;font-weight:900;font-size:14px;padding:10px 14px;border:0;border-radius:11px;cursor:pointer}
.rg-buybtn:hover:not(:disabled){filter:brightness(1.08)}
.rg-addbtn{width:100%;margin-top:7px;background:#10121c;border:1.5px solid #6d5bd0;color:#e6e2ff;font-weight:850;font-size:13.5px;padding:9px 14px;border-radius:11px;cursor:pointer}
.rg-addbtn:hover:not(:disabled){background:#1d1836}
.rg-buybtn:disabled,.rg-addbtn:disabled{opacity:.42;cursor:not-allowed;filter:grayscale(.5)}
.rg-row.skeleton{pointer-events:none}
.rg-thumb.sk{background:linear-gradient(100deg,#171a29 40%,#23263f 50%,#171a29 60%);background-size:200% 100%;animation:sk 1.3s infinite}
@media(max-width:1100px){.rg-info{width:200px}}
@media(max-width:900px){
 .rg-row{flex-wrap:wrap}
 .rg-info{width:auto;flex:1}
 .rg-pills{order:3;flex-basis:100%}
 .rg-buy{order:4;width:100%;text-align:left;display:flex;align-items:center;gap:9px;flex-wrap:wrap}
 .rg-buy small{width:100%}
 .rg-price{margin:0}
 .rg-buybtn,.rg-addbtn{flex:1;width:auto;margin-top:0}
}
@media(prefers-reduced-motion:reduce){.rg-thumb.sk{animation:none}.rg-tgl,.rg-tgl::after{transition:none}}
</style>
