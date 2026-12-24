<script>
import {products,minPrice,searchPrep,queryPlan,matchSearch} from '../data.js';import {serviceImage,serviceFallback,productImage} from '../service-images.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';
import {hashParts} from '../urlstate.js';
let {cat,title,sub,line,benefits,color,img,onopen,onbuy,sec='',icon='◆'}= $props();
/* Búsqueda aplicada al llegar con link (#streaming?q=netflix): la
   vista «Ver todos» del buscador general enlaza a la sección con
   la q en la URL, como ya hacían Xbox y Cuentas (v31). Se captura
   al montar (cada sección es una instancia nueva por {#key sec})
   y el $effect la siembra en vez de arrancar en blanco. */
const qParam=(()=>{const h=hashParts();return (h.sec===sec||h.sec===cat)?(h.params.get('q')||''):''})();
let q=$state(''),min=$state(''),max=$state(''),preset=$state(0),sort=$state('rec'),serv=$state(''),list=$state(false),items=$state([]),err=$state(''),loaded=$state(false);
let fOpen=$state(false);let fAct=$derived((serv?1:0)+(preset?1:0)+(((min!==''&&min!=null)||(max!==''&&max!=null))?1:0)+(sort!=='rec'?1:0));
const base=t=>{const x=t.replace(/^(Perfil|Cuenta)\s+/i,'').split(/[ ·—-]/)[0];return x==='IG'?'Instagram':x};
const catLabel={streaming:'Streaming',software:'Software',redes:'Redes'}[cat]||title;
$effect(()=>{loaded=false;items=[];serv='';q=qParam;min='';max='';preset=0;sort='rec';err='';
 products(cat).then(d=>{
  /* Agrupado como la actual: UNA tarjeta por producto (Streaming 16,
     Software 16). Las variantes viven en la ficha (options).
     Precio de tarjeta = MÍNIMO real entre variantes (minPrice de
     data.js, la función compartida): la tarjeta dice «DESDE» y
     debe ser el menor, no la primera opción. Antes salía la
     primera (Spotify $90 con variante de $60, CCleaner $245 con
     una de $185 — auditoría de producción 2026-12-21). El tachado
     es el old_price de ESA variante mínima, para que el par
     precio/tachado sea de la misma opción. */
  items=d.map((p,i)=>{const opts=(p.options||[]).filter(o=>o.price>0);
   const minOpt=opts.reduce((a,o)=>!a||o.price<a.price?o:a,null);
   const variants=[...new Set(opts.map(o=>o.name.split(/[·-]/)[0].trim()).filter(Boolean))].slice(0,3);
   return{id:cat+'-'+p.id,title:p.title,service:base(p.title),_sp:searchPrep(p.title+' '+base(p.title)+' '+(p.description||'')),image:productImage(cat,p.title,p.image),fallbackImage:serviceFallback(cat),watermark:true,
    price:minPrice(p),list:minOpt?.old_price||null,from:opts.length>1,
    tag:catLabel,categoryLabel:catLabel,options:opts,desc:p.description,
    refill:p.refill||'',delivery:cat==='redes'?'Entrega a tu usuario o enlace':cat==='streaming'?'Perfil o cuenta · ver variantes':'Entrega digital · ver variantes',
    region:cat==='redes'?'Global':'México / global según variante',
    tags:cat==='redes'?[]:variants,badge:p.soldout?'Agotado':(p.badge||'Disponible'),
    fit:'contain',soldout:p.soldout,order:i,cta:'Ver opciones'}});
  loaded=true}).catch(e=>{console.error(e);err='No se pudo cargar la sección. Revisa tu conexión e intenta de nuevo.';loaded=true})});
let servicios=$derived([...new Set(items.map(x=>x.service))]);
let servCount=s=>items.filter(x=>x.service===s).length;
/* Búsqueda v43: mismo sistema del buscador general (data.js) —
   por palabras en cualquier orden, sin acentos ni puntuación —
   sobre título, servicio y descripción ya cargados en local.
   Antes era un includes() de la frase contigua tal cual, con
   acentos: «disney» no encontraba «Disney+» si el orden o el
   signo cambiaban. */
let plan=$derived(q?queryPlan(q):null);
let view=$derived(items.filter(x=>(!serv||x.service===serv)&&(!plan||!plan.groups.length||matchSearch(x._sp,plan))&&(!min||x.price>=+min)&&(!max||x.price<=+max)&&(!preset||x.price<=preset))
 .sort((a,b)=>sort==='menor'?a.price-b.price||a.order-b.order:sort==='mayor'?b.price-a.price||a.order-b.order:sort==='nombre'?a.title.localeCompare(b.title):a.order-b.order));
function limpiar(){q='';min='';max='';preset=0;sort='rec';serv=''}
/* Frente v13 (pedido de Miguel): Streaming y Software usaban una
   rejilla g7 con tarjetas «compact» — se veían más chicas y con otro
   aire que el resto de la tienda. Ahora las TRES categorías usan el
   MISMO sistema de tarjeta que Redes: rejilla g5 y Card completa
   (imagen G 16:10, descripción, entrega y pie con precio y botones;
   la compra directa de los productos con variantes vive en la
   ficha, y los de precio único la llevan en la tarjeta). */
let gridClass='grid g5';
</script>
<div class="layout section-layout">
 <button class="side-toggle" aria-expanded={fOpen} onclick={()=>fOpen=!fOpen}><span>🔎 Filtros{#if fAct}<em>{fAct}</em>{/if}</span><span class="st-chev">{fOpen?'▴':'▾'}</span></button>
 <aside class="side" class:open={fOpen}>
  {#if cat!=='software'}
   <h3>{cat==='redes'?'Red social':'Servicio'}</h3>
   <button class:on={!serv} onclick={()=>serv=''}><span>Todos</span>{#if loaded}<em>{items.length}</em>{/if}</button>
   {#each servicios as s}<button class:on={serv===s} onclick={()=>serv=s}><span>{s}</span><em>{servCount(s)}</em></button>{/each}
  {/if}
  <h3>Precio</h3>
  {#each [[0,'Todos los precios'],[100,'Hasta $100'],[300,'Hasta $300'],[500,'Hasta $500'],[1000,'Hasta $1,000']] as [v,l]}
   <button class:on={preset===v} onclick={()=>preset=v}><span>{l}</span>{#if loaded}<em>{v?items.filter(x=>x.price<=v).length:items.length}</em>{/if}</button>{/each}
  <details class="range-details">
   <summary>Rango de precio</summary>
   <div class="range"><label>Desde $<input type="number" min="0" placeholder="0" bind:value={min}></label>
   <label>Hasta $<input type="number" min="0" placeholder="Sin límite" bind:value={max}></label></div>
  </details>
  <h3>Orden</h3>
  {#each [['rec','Recomendado'],['menor','Precio menor'],['mayor','Precio mayor'],['nombre','Nombre A-Z']] as [v,l]}
   <button class:on={sort===v} onclick={()=>sort=v}><span>{l}</span></button>{/each}
  <button class="clear" onclick={limpiar}>Limpiar filtros</button>
  <button class="side-done" onclick={()=>fOpen=false}>Ver resultados</button>
 </aside>
 <div class="section-main">
  <Banner {title} {sub} {line} {benefits} {color} {img} {sec} {icon} wide covers={items.slice(0,3).map(x=>x.image)}/>
  <div class="tools results-head">
   <span class="count">{#if loaded}<b>{view.length}</b> de {items.length} productos{:else}{title}{/if}</span>
   <input placeholder="Buscar…" bind:value={q} aria-label="Buscar en la sección">
   <div class="view-toggle" role="group" aria-label="Vista">
    <button class:on={!list} onclick={()=>list=false} aria-label="Cuadrícula" title="Cuadrícula">▦</button>
    <button class:on={list} onclick={()=>list=true} aria-label="Lista" title="Lista">☰</button>
   </div>
  </div>
  {#if err}<p class="err">{err}</p>
  {:else if !loaded}<div class={gridClass} aria-busy="true" aria-label="Cargando productos">{#each Array(8) as _}<div class="card skeleton"><div class="cover"></div><div class="body"><span class="sk-line"></span><span class="sk-line short"></span><span class="sk-line"></span></div></div>{/each}</div>
  {:else if !view.length}<div class="empty"><p>No encontré productos con esos filtros.</p><button class="cta" onclick={limpiar}>Limpiar filtros</button></div>
  {:else}<div class={gridClass}>{#each view as item (item.id)}<Card {item} {onopen} {onbuy} {list}/>{/each}</div>{/if}
 </div>
</div>
