<script>
import {getJSON} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';import Pager from '../Pager.svelte';
let {onopen}= $props();let q=$state(''),items=$state([]),err=$state(''),page=$state(0),gridEl;
getJSON('https://fortnite-api.com/v2/shop').then(d=>{const e=d.data?.entries||[];
 items=e.filter(x=>x.finalPrice).map((x,i)=>{const b=x.brItems?.[0]||x.bundle;
  return{id:'fn-'+(x.offerId||i),title:x.bundle?.name||b?.name||'Fortnite',
   image:b?.images?.featured||b?.images?.icon||x.newDisplayAsset?.renderImages?.[0]?.image||'',
   price:Math.round(x.finalPrice*0.12),tag:'Fortnite',categoryLabel:'Fortnite',
   delivery:'Regalo a tu cuenta de Epic',region:'Global · cuenta Epic',
   desc:(x.finalPrice).toLocaleString('es-MX')+' pavos · tienda del día'}})})
 .catch(e=>err=e.message);
let filtered=$derived(items.filter(x=>!q||x.title.toLowerCase().includes(q.toLowerCase())));
let view=$derived(filtered.slice(page*50,page*50+50));
function goPage(n){page=n;gridEl?.scrollIntoView({behavior:'smooth',block:'start'})}
</script>
<Banner title="Fortnite" icon="🎯" sub="Skins, lotes y pases de la tienda del día, directo a tu cuenta." line="Tienda del día · Pavos" benefits={["Entrega inmediata"]} color="#38bdf8" img="/pose-fortnite.webp" sec="fortnite" count={items.length?items.length+" artículos":""} covers={items.slice(0,3).map(x=>x.image)}/>
<div class="tools results-head" bind:this={gridEl}>
 <span class="count">{#if items.length}<b>{filtered.length.toLocaleString('es-MX')}</b> artículos · mostrando {view.length} · 50 por página{/if}</span>
 <input placeholder="Buscar en la tienda del día…" bind:value={q} oninput={()=>page=0} aria-label="Buscar en Fortnite">
</div>
{#if err}<p class="err">No se pudo cargar Fortnite.</p>
{:else if !items.length}<div class="grid g6" aria-busy="true">{#each Array(12) as _}<div class="card skeleton"><div class="cover"></div><div class="body"><span class="sk-line"></span><span class="sk-line short"></span></div></div>{/each}</div>
{:else if !view.length}<div class="empty">Sin resultados con esa búsqueda.</div>
{:else}<div class="grid g6">{#each view as item (item.id)}<Card {item} {onopen}/>{/each}</div>
<Pager {page} total={filtered.length} onpage={goPage}/>{/if}
