<script>
import {supaCount,countOnly} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';import Pager from '../Pager.svelte';
let {onopen}= $props();let q=$state(''),plat=$state(''),min=$state(''),max=$state(''),preset=$state(0),sort=$state('rec'),page=$state(0),items=$state([]),total=$state(0),loading=$state(false),gridEl,counts=$state({});
const ORD={rec:'orden.asc,slug.asc',menor:'price.asc,slug.asc',mayor:'price.desc,slug.asc',nombre:'title.asc,slug.asc'};
async function load(reset=true){if(reset)page=0;loading=true;
 let f=`select=slug,title,edicion,platform,price,precio_lista,image&status=eq.active&order=${ORD[sort]}&limit=50&offset=`+(page*50);
 if(q)f+=`&title=ilike.*${encodeURIComponent(q)}*`;
 if(plat)f+=`&platform=ilike.*${plat}*`;
 if(min)f+=`&price=gte.${min}`;if(max)f+=`&price=lte.${max}`;if(preset)f+=`&price=lte.${preset}`;
 try{const d=await supaCount('vg_xbox_games',f);total=d.total;
  items=d.rows.map(x=>({id:'cod-'+x.slug,title:x.title+(x.edicion&&x.edicion!=='Standard'?' — '+x.edicion:''),image:x.image,price:x.price,list:x.precio_lista,tag:x.platform+' · CÓDIGO'}));
 }catch(e){console.error(e)}finally{loading=false}}
function goPage(n){page=n;load(false);gridEl?.scrollIntoView({behavior:'smooth',block:'start'})}
let t;function later(){clearTimeout(t);t=setTimeout(()=>load(),300)}
function limpiar(){q='';plat='';min='';max='';preset=0;sort='rec';load()}
load();
(async()=>{const base='status=eq.active';
 const [tot,one,ser,p100,p300,p500]=await Promise.all([
  countOnly('vg_xbox_games',base),countOnly('vg_xbox_games',base+'&platform=ilike.*One*'),
  countOnly('vg_xbox_games',base+'&platform=ilike.*Series*'),
  countOnly('vg_xbox_games',base+'&price=lte.100'),countOnly('vg_xbox_games',base+'&price=lte.300'),
  countOnly('vg_xbox_games',base+'&price=lte.500')]);
 counts={tot,one,ser,p100,p300,p500};})();
</script>
<Banner title="XBOX ONE / SERIES" sub="Juegos digitales para Xbox One y Xbox Series. Se entregan por código: lo canjeas en tu cuenta y el juego queda a tu nombre para siempre." line="Xbox One · Xbox Series X|S" benefits={["Entrega inmediata","Código original"]} color="#22c55e" img="/pose-xbox.webp" sec="xbox" count={counts.tot?counts.tot.toLocaleString('es-MX')+' juegos':''} covers={items.slice(0,3).map(x=>x.image)}/>
<div class="layout">
 <aside class="side">
  <h3>Plataforma</h3>
  {#each [['','Todos',counts.tot],['One','Xbox One',counts.one],['Series','Xbox Series',counts.ser]] as [v,l,c]}
   <button class:on={plat===v} onclick={()=>{plat=v;load()}}><span>{l}</span>{#if c!=null}<em>{c.toLocaleString('es-MX')}</em>{/if}</button>{/each}
  <h3>Precio</h3>
  {#each [[0,'Todos los precios',counts.tot],[100,'Hasta $100',counts.p100],[300,'Hasta $300',counts.p300],[500,'Hasta $500',counts.p500]] as [v,l,c]}
   <button class:on={preset===v} onclick={()=>{preset=v;load()}}><span>{l}</span>{#if c!=null}<em>{c.toLocaleString('es-MX')}</em>{/if}</button>{/each}
  <div class="range"><label>Desde $<input type="number" min="0" placeholder="0" bind:value={min} onchange={()=>load()}></label>
  <label>Hasta $<input type="number" min="0" placeholder="Sin límite" bind:value={max} onchange={()=>load()}></label></div>
  <h3>Orden</h3>
  {#each [['rec','Recomendado'],['menor','Precio menor'],['mayor','Precio mayor'],['nombre','Nombre A-Z']] as [v,l]}
   <button class:on={sort===v} onclick={()=>{sort=v;load()}}><span>{l}</span></button>{/each}
  <button class="clear" onclick={limpiar}>Limpiar filtros</button>
 </aside>
 <div><div class="tools" bind:this={gridEl}><input placeholder="Buscar juego…" bind:value={q} oninput={later}><span class="count">{total.toLocaleString('es-MX')} juegos · 50 por página</span></div>
 <div class="grid g4">{#each items as item (item.id)}<Card {item} {onopen}/>{/each}</div>
 {#if loading}<p>Cargando…</p>{:else if !items.length}<div class="empty">Sin resultados.</div>{/if}<Pager {page} {total} onpage={goPage}/></div>
</div>
