<script>
import {getJSON,searchPrep,queryPlan,matchSearch} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';import Pager from '../Pager.svelte';
let {onopen,onbuy}= $props();let q=$state(''),err=$state(''),page=$state(0),gridEl;
const CACHE='vg_nuevo_fortnite_v2';
function cached(){try{const c=JSON.parse(localStorage.getItem(CACHE)||'null');
 return c&&c.date===new Date().toISOString().slice(0,10)&&Array.isArray(c.items)?c.items:[]}catch{return[]}}
let items=$state(cached());
const pesos=pavos=>Math.round(Number(pavos||0)*0.12);
function normalize(x){
 const br=x.brItems?.[0],tr=x.tracks?.[0],ins=x.instruments?.[0],car=x.cars?.[0];
 const title=x.bundle?.name||br?.name||tr?.title||ins?.name||car?.name||'';
 const render=x.newDisplayAsset?.renderImages?.find(r=>r.productTag==='Product.BR')?.image
  ||x.newDisplayAsset?.renderImages?.[0]?.image;
 const image=render||x.bundle?.image||br?.images?.featured||br?.images?.icon||br?.images?.smallIcon
  ||tr?.albumArt||ins?.images?.large||ins?.images?.small||car?.images?.large||car?.images?.small||'';
 if(!title||title==='Fortnite'||!image||!x.finalPrice)return null;
 const type=x.bundle?'Lote':br?.type?.displayValue||(tr?'Canción':ins?'Instrumento':car?'Vehículo':'Artículo');
 const section=x.layout?.name||'Tienda del día';
 const detail=tr?[tr.artist,tr.releaseYear].filter(Boolean).join(' · ')
  :[br?.description||ins?.description||car?.description||x.bundle?.info,br?.rarity?.displayValue].filter(Boolean).join(' · ');
 return{id:'fn-'+(x.offerId||section+'|'+title),title,_sp:searchPrep(title+' '+detail+' '+section),image,price:pesos(x.finalPrice),
  list:x.regularPrice>x.finalPrice?pesos(x.regularPrice):null,tag:'Fortnite',categoryLabel:'Fortnite',
  delivery:'Regalo a tu cuenta de Epic',region:'Global · cuenta Epic',
  desc:[type,detail,Number(x.finalPrice).toLocaleString('es-MX')+' pavos'].filter(Boolean).join(' · '),
  tags:[type,section].filter(Boolean),rank:x.layout?.rank??-999,priority:x.sortPriority||0,section};
}
function cargar(){ err='';
getJSON('https://fortnite-api.com/v2/shop?language=es').then(d=>{
 const seen=new Set();
 items=(d.data?.entries||[]).map(normalize).filter(Boolean)
  .sort((a,b)=>b.rank-a.rank||b.priority-a.priority)
  .filter(x=>{const k=x.section+'|'+x.title.toLowerCase();if(seen.has(k))return false;seen.add(k);return true});
 try{localStorage.setItem(CACHE,JSON.stringify({date:new Date().toISOString().slice(0,10),items}))}catch{}
}).catch(e=>{if(!items.length)err=e.message});
}
cargar();
/* Búsqueda v43: mismo sistema del buscador general (data.js) —
   por palabras en cualquier orden, sin acentos ni puntuación —
   sobre título, detalle y sección ya cargados en local. Antes era
   un includes() de la frase contigua tal cual, con acentos. El
   _sp se calcula al normalizar; los items de la caché local de un
   día anterior pueden no traerlo y se calcula al vuelo. */
let plan=$derived(q?queryPlan(q):null);
let filtered=$derived(items.filter(x=>!plan||!plan.groups.length||matchSearch(x._sp||searchPrep(x.title+' '+x.desc+' '+x.section),plan)));
let view=$derived(filtered.slice(page*50,page*50+50));
function goPage(n){page=n;gridEl?.scrollIntoView({behavior:'smooth',block:'start'})}
</script>
<Banner title="Fortnite" icon="🎯" sub="Skins, lotes y pases de la tienda del día, directo a tu cuenta." line="Tienda del día · Pavos" benefits={["Entrega inmediata"]} color="#38bdf8" img="/pose-fortnite.webp" sec="fortnite" covers={items.slice(0,3).map(x=>x.image)}/>
<div class="tools results-head" bind:this={gridEl}>
 <span class="count">{#if items.length}<b>{filtered.length.toLocaleString('es-MX')}</b> artículos · mostrando {view.length} · 50 por página{/if}</span>
 <input placeholder="Buscar en la tienda del día…" bind:value={q} oninput={()=>page=0} aria-label="Buscar en Fortnite">
</div>
{#if err}<p class="err">No se pudo cargar Fortnite.</p><button class="cta" onclick={cargar}>Reintentar</button>
{:else if !items.length}<div class="grid g6" aria-busy="true">{#each Array(12) as _}<div class="card skeleton"><div class="cover"></div><div class="body"><span class="sk-line"></span><span class="sk-line short"></span></div></div>{/each}</div>
{:else if !view.length}<div class="empty">Sin resultados con esa búsqueda.</div>
{:else}<div class="grid g6">{#each view as item (item.id)}<Card {item} {onopen} {onbuy}/>{/each}</div>
<Pager {page} total={filtered.length} onpage={goPage}/>{/if}
