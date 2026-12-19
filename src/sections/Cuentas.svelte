<script>
import {supaCount,countOnly} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';import Pager from '../Pager.svelte';
let {onopen}= $props();let q=$state(''),plat=$state(''),min=$state(''),max=$state(''),preset=$state(0),sort=$state('rec'),page=$state(0),items=$state([]),total=$state(0),loading=$state(false),list=$state(false),gridEl,counts=$state({});
const plats=[['','Todos'],['Clásico','Xbox Clásico'],['Xbox 360','Xbox 360'],['Xbox One','Xbox One'],['Xbox Series','Xbox Series']];
const platFilter=v=>v==='Xbox One'?'platform=ilike.*One*':v==='Xbox Series'?'platform=ilike.*Series*':v?`platform=eq.${encodeURIComponent(v)}`:'';
async function load(reset=true){if(reset)page=0;loading=true;
 /* Recomendado NO es alfabético (símbolos/números primero) ni el más
    barato (también abre con números): mayor valor en México primero,
    con desempate estable. Precio menor sí es venta ascendente. */
 const ord=sort==='mayor'?'venta_mxn.desc,slug.asc':sort==='nombre'?'title.asc,slug.asc':sort==='menor'?'venta_mxn.asc,slug.asc':'mx.desc,venta_mxn.asc,slug.asc';
 let f=`select=slug,title,image,venta_mxn,mx,platform&status=eq.active&order=${ord}&limit=50&offset=`+(page*50);
 if(q)f+=`&title=ilike.*${encodeURIComponent(q)}*`;
 if(plat)f+=`&`+platFilter(plat);
 if(min)f+=`&venta_mxn=gte.${min}`;if(max)f+=`&venta_mxn=lte.${max}`;if(preset)f+=`&venta_mxn=lte.${preset}`;
 try{const d=await supaCount('vg_xbox_tr',f);total=d.total;
  items=d.rows.map(x=>({id:'cta-'+x.slug,title:x.title,image:x.image,price:x.venta_mxn,
   list:x.mx&&x.mx>x.venta_mxn?x.mx:null,from:true,tag:'Xbox Cuentas',categoryLabel:'Xbox Cuentas',
   delivery:'Se entrega en cuenta nueva',desc:x.platform,cuenta:true}));
 }catch(e){console.error(e)}finally{loading=false}}
function goPage(n){page=n;load(false);gridEl?.scrollIntoView({behavior:'smooth',block:'start'})}
let t;function later(){clearTimeout(t);t=setTimeout(()=>load(),300)}
function limpiar(){q='';plat='';min='';max='';preset=0;sort='rec';load()}
load();
(async()=>{const base='status=eq.active';const vals=await Promise.all([
 countOnly('vg_xbox_tr',base),
 ...plats.slice(1).map(([v])=>countOnly('vg_xbox_tr',base+'&'+platFilter(v))),
 countOnly('vg_xbox_tr',base+'&venta_mxn=lte.100'),countOnly('vg_xbox_tr',base+'&venta_mxn=lte.300'),
 countOnly('vg_xbox_tr',base+'&venta_mxn=lte.500'),countOnly('vg_xbox_tr',base+'&venta_mxn=lte.1000')]);
 counts={tot:vals[0],plats:vals.slice(1,5),p100:vals[5],p300:vals[6],p500:vals[7],p1000:vals[8]};})();
</script>
<div class="layout section-layout">
 <!-- Sidebar abreviada como pidió Miguel: plataformas + precio. -->
 <aside class="side">
  <h3>Plataforma</h3>
  {#each plats as [v,l],i}
   <button class:on={plat===v} onclick={()=>{plat=v;load()}}><span>{l}</span>{#if counts.tot!=null}<em>{(i===0?counts.tot:counts.plats[i-1]).toLocaleString('es-MX')}</em>{/if}</button>{/each}
  <h3>Precio</h3>
  {#each [[0,'Todos',counts.tot],[100,'Hasta $100',counts.p100],[300,'Hasta $300',counts.p300],[500,'Hasta $500',counts.p500],[1000,'Hasta $1,000',counts.p1000]] as [v,l,c]}
   <button class:on={preset===v} onclick={()=>{preset=v;load()}}><span>{l}</span>{#if c!=null}<em>{c.toLocaleString('es-MX')}</em>{/if}</button>{/each}
  <details class="range-details"><summary>Rango de precio</summary>
   <div class="range"><label>Desde $<input type="number" min="0" placeholder="0" bind:value={min} onchange={()=>load()}></label>
   <label>Hasta $<input type="number" min="0" placeholder="Sin límite" bind:value={max} onchange={()=>load()}></label></div>
  </details>
  <button class="clear" onclick={limpiar}>Limpiar filtros</button>
 </aside>
 <div class="section-main">
  <Banner title="Xbox Cuentas" icon="👤" sub="Juegos en cuenta nueva, solo para ti. Arma tu combo y ahorra." line="Xbox Clásico · Xbox 360 · Xbox One · Xbox Series" benefits={["Cuenta nueva","Entrega inmediata"]} color="#a855f7" img="/pose-cuentas.webp" sec="cuentas" note="COMPRA MÍNIMA $200 MXN|EN ESTA SECCIÓN" count={counts.tot?counts.tot.toLocaleString('es-MX')+' juegos':''} covers={items.slice(0,3).map(x=>x.image)}/>
  <div class="tools results-head" bind:this={gridEl}>
   <span class="count"><b>{total.toLocaleString('es-MX')}</b> juegos · 50 por página</span>
   <input placeholder="Buscar juego…" bind:value={q} oninput={later} aria-label="Buscar juego">
   <label class="sort-label">Orden
    <select bind:value={sort} onchange={()=>load()} aria-label="Ordenar">
     <option value="rec">Recomendado</option><option value="menor">Precio menor</option>
     <option value="mayor">Precio mayor</option><option value="nombre">Nombre A-Z</option>
    </select></label>
   <div class="view-toggle" role="group" aria-label="Vista">
    <button class:on={!list} onclick={()=>list=false} aria-label="Cuadrícula" title="Cuadrícula">▦</button>
    <button class:on={list} onclick={()=>list=true} aria-label="Lista" title="Lista">☰</button>
   </div>
  </div>
  <div class="grid g4">{#each items as item (item.id)}<Card {item} {onopen} {list}/>{/each}</div>
  {#if loading&&!items.length}<div class="grid g4" aria-busy="true">{#each Array(8) as _}<div class="card skeleton"><div class="cover"></div><div class="body"><span class="sk-line"></span><span class="sk-line short"></span></div></div>{/each}</div>
  {:else if !items.length}<div class="empty">Sin resultados.</div>{/if}
  <Pager {page} {total} onpage={goPage}/>
 </div>
</div>
