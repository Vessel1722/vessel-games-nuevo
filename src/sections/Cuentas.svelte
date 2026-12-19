<script>
import {supaCount,countOnly} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';import Pager from '../Pager.svelte';
let {onopen}= $props();let q=$state(''),plat=$state(''),min=$state(''),max=$state(''),preset=$state(0),sort=$state('rec'),page=$state(0),items=$state([]),total=$state(0),loading=$state(false),gridEl,counts=$state({});
const plats=[['','Todos'],['Clásico','Xbox Clásico'],['Xbox 360','Xbox 360'],['Xbox One','Xbox One'],['Xbox Series','Xbox Series']];
const platFilter=v=>v==='Xbox One'?'platform=ilike.*One*':v==='Xbox Series'?'platform=ilike.*Series*':v?`platform=eq.${encodeURIComponent(v)}`:'';
async function load(reset=true){if(reset)page=0;loading=true;
 let f='select=slug,title,image,venta_mxn,platform&status=eq.active&limit=50&offset='+(page*50);
 f+='&order='+(sort==='menor'?'venta_mxn.asc,slug.asc':sort==='mayor'?'venta_mxn.desc,slug.asc':'title.asc,slug.asc');
 if(q)f+=`&title=ilike.*${encodeURIComponent(q)}*`;
 if(plat)f+='&'+platFilter(plat);
 if(min)f+=`&venta_mxn=gte.${min}`;if(max)f+=`&venta_mxn=lte.${max}`;if(preset)f+=`&venta_mxn=lte.${preset}`;
 try{const d=await supaCount('vg_xbox_tr',f);total=d.total;
  items=d.rows.map(x=>({id:'cta-'+x.slug,title:x.title,image:x.image,price:x.venta_mxn,from:true,tag:x.platform+' · CUENTA NUEVA',cuenta:true}));
 }catch(e){console.error(e)}finally{loading=false}}
function goPage(n){page=n;load(false);gridEl?.scrollIntoView({behavior:'smooth',block:'start'})}
let t;function later(){clearTimeout(t);t=setTimeout(()=>load(),300)}
function limpiar(){q='';plat='';min='';max='';preset=0;sort='rec';load()}
load();
(async()=>{const base='status=eq.active';const vals=await Promise.all([
 countOnly('vg_xbox_tr',base),
 ...plats.slice(1).map(([v])=>countOnly('vg_xbox_tr',base+'&'+platFilter(v))),
 countOnly('vg_xbox_tr',base+'&venta_mxn=lte.100'),countOnly('vg_xbox_tr',base+'&venta_mxn=lte.300'),
 countOnly('vg_xbox_tr',base+'&venta_mxn=lte.500')]);
 counts={tot:vals[0],plats:vals.slice(1,5),p100:vals[5],p300:vals[6],p500:vals[7]};})();
</script>
<Banner title="XBOX CUENTAS" sub="Juegos en cuenta nueva, solo para ti. Arma tu combo y ahorra." line="Xbox Clásico · Xbox 360 · Xbox One · Xbox Series" benefits={["Cuenta nueva","Entrega inmediata"]} color="#a855f7" img="/pose-cuentas.webp" sec="cuentas" note="COMPRA MÍNIMA $200 MXN EN ESTA SECCIÓN" count={counts.tot?counts.tot.toLocaleString('es-MX')+' juegos':''} covers={items.slice(0,3).map(x=>x.image)}/>
<div class="layout">
 <!-- Sidebar abreviada como pidió Miguel: plataformas + precio. -->
 <aside class="side">
  <h3>Plataforma</h3>
  {#each plats as [v,l],i}
   <button class:on={plat===v} onclick={()=>{plat=v;load()}}><span>{l}</span>{#if counts.tot!=null}<em>{(i===0?counts.tot:counts.plats[i-1]).toLocaleString('es-MX')}</em>{/if}</button>{/each}
  <h3>Precio</h3>
  {#each [[0,'Todos',counts.tot],[100,'Hasta $100',counts.p100],[300,'Hasta $300',counts.p300],[500,'Hasta $500',counts.p500]] as [v,l,c]}
   <button class:on={preset===v} onclick={()=>{preset=v;load()}}><span>{l}</span>{#if c!=null}<em>{c.toLocaleString('es-MX')}</em>{/if}</button>{/each}
  <div class="range"><label>Desde $<input type="number" min="0" placeholder="0" bind:value={min} onchange={()=>load()}></label>
  <label>Hasta $<input type="number" min="0" placeholder="Sin límite" bind:value={max} onchange={()=>load()}></label></div>
  <button class="clear" onclick={limpiar}>Limpiar filtros</button>
 </aside>
 <div><div class="tools" bind:this={gridEl}><input placeholder="Buscar juego…" bind:value={q} oninput={later}>
 <select bind:value={sort} onchange={()=>load()}><option value="rec">Recomendado</option><option value="menor">Precio menor</option><option value="mayor">Precio mayor</option></select>
 <span class="count">{total.toLocaleString('es-MX')} juegos · 50 por página</span></div>
 <div class="grid g4">{#each items as item (item.id)}<Card {item} {onopen}/>{/each}</div>
 {#if loading}<p>Cargando…</p>{:else if !items.length}<div class="empty">Sin resultados.</div>{/if}<Pager {page} {total} onpage={goPage}/></div>
</div>
