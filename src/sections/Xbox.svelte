<script>
import {supa,supaCount,countOnly} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';import Pager from '../Pager.svelte';
let {onopen}= $props();let q=$state(''),plat=$state(''),genre=$state(''),min=$state(''),max=$state(''),preset=$state(0),sort=$state('rec'),page=$state(0),items=$state([]),total=$state(0),loading=$state(false),list=$state(false),gridEl,counts=$state({}),genres=$state([]),gp=$state([]);
const ORD={rec:'orden.asc,slug.asc',menor:'price.asc,slug.asc',mayor:'price.desc,slug.asc',nombre:'title.asc,slug.asc'};
async function load(reset=true){if(reset)page=0;loading=true;
 let f=`select=slug,title,edicion,platform,price,precio_lista,image,generos&status=eq.active&order=${ORD[sort]}&limit=50&offset=`+(page*50);
 if(q)f+=`&title=ilike.*${encodeURIComponent(q)}*`;
 if(plat)f+=`&platform=ilike.*${plat}*`;
 if(genre)f+=`&generos=ilike.*${encodeURIComponent(genre)}*`;
 if(min)f+=`&price=gte.${min}`;if(max)f+=`&price=lte.${max}`;if(preset)f+=`&price=lte.${preset}`;
 try{const d=await supaCount('vg_xbox_games',f);total=d.total;
  items=d.rows.map(x=>{const ed=x.edicion&&x.edicion!=='Standard'&&!x.title.toLowerCase().includes(x.edicion.toLowerCase().replace(/ edition$/i,''))?' — '+x.edicion:'';
   return{id:'cod-'+x.slug,title:x.title+ed,image:x.image,price:x.price,list:x.precio_lista,
    tag:'Xbox · Código',categoryLabel:'Xbox',delivery:'Se entrega en código',desc:x.generos||x.platform}});
 }catch(e){console.error(e)}finally{loading=false}}
function goPage(n){page=n;load(false);gridEl?.scrollIntoView({behavior:'smooth',block:'start'})}
let t;function later(){clearTimeout(t);t=setTimeout(()=>load(),300)}
function limpiar(){q='';plat='';genre='';min='';max='';preset=0;sort='rec';load()}
load();
/* Bloque Game Pass arriba, misma fuente que edita el panel. */
fetch('/api/gamepass-precios').then(r=>r.ok?r.json():null).then(d=>{
 const nom={trial:'Game Pass Ultimate · Trial (cuentas nuevas)',personal:'Game Pass Ultimate · Personal (no acumulable)'};
 gp=(d?.productos||[]).filter(p=>p.estado==='activo'&&nom[p.tipo])
  .map(p=>({id:'gp-'+p.tipo,title:nom[p.tipo],price:p.precio_venta,list:p.xbox_precio,tag:'Xbox Cuentas',categoryLabel:'Game Pass',delivery:'Se entrega en cuenta nueva',cuenta:true,image:'/gamepass.jpg',desc:'Xbox One / Series · cuenta nueva'}));
}).catch(()=>{});
(async()=>{const base='status=eq.active';
 const [tot,one,ser,p100,p300,p500,p1000]=await Promise.all([
  countOnly('vg_xbox_games',base),countOnly('vg_xbox_games',base+'&platform=ilike.*One*'),
  countOnly('vg_xbox_games',base+'&platform=ilike.*Series*'),
  countOnly('vg_xbox_games',base+'&price=lte.100'),countOnly('vg_xbox_games',base+'&price=lte.300'),
  countOnly('vg_xbox_games',base+'&price=lte.500'),countOnly('vg_xbox_games',base+'&price=lte.1000')]);
 counts={tot,one,ser,p100,p300,p500,p1000};
 try{const rows=await supa('vg_xbox_games','select=generos&status=eq.active&limit=2500');
  const m=new Map();for(const r of rows)for(const g of String(r.generos||'').split('·').map(x=>x.trim()).filter(Boolean))m.set(g,(m.get(g)||0)+1);
  genres=[...m.entries()].sort((a,b)=>b[1]-a[1]).slice(0,14).map(([name,count])=>({name,count}));
 }catch{}})();
</script>
<div class="layout section-layout">
 <aside class="side">
  <h3>Plataforma</h3>
  {#each [['','Todos',counts.tot],['One','Xbox One',counts.one],['Series','Xbox Series',counts.ser]] as [v,l,c]}
   <button class:on={plat===v} onclick={()=>{plat=v;load()}}><span>{l}</span>{#if c!=null}<em>{c.toLocaleString('es-MX')}</em>{/if}</button>{/each}
  {#if genres.length}<h3>Género</h3>
   <button class:on={!genre} onclick={()=>{genre='';load()}}><span>Todos</span><em>{counts.tot?.toLocaleString('es-MX')||''}</em></button>
   {#each genres as g}<button class:on={genre===g.name} onclick={()=>{genre=g.name;load()}}><span>{g.name}</span><em>{g.count.toLocaleString('es-MX')}</em></button>{/each}
  {/if}
  <h3>Precio</h3>
  {#each [[0,'Todos los precios',counts.tot],[100,'Hasta $100',counts.p100],[300,'Hasta $300',counts.p300],[500,'Hasta $500',counts.p500],[1000,'Hasta $1,000',counts.p1000]] as [v,l,c]}
   <button class:on={preset===v} onclick={()=>{preset=v;load()}}><span>{l}</span>{#if c!=null}<em>{c.toLocaleString('es-MX')}</em>{/if}</button>{/each}
  <details class="range-details"><summary>Rango de precio</summary>
   <div class="range"><label>Desde $<input type="number" min="0" placeholder="0" bind:value={min} onchange={()=>load()}></label>
   <label>Hasta $<input type="number" min="0" placeholder="Sin límite" bind:value={max} onchange={()=>load()}></label></div>
  </details>
  <button class="clear" onclick={limpiar}>Limpiar filtros</button>
 </aside>
 <div class="section-main">
  <Banner title="Xbox One / Series" icon="🎮" sub="Juegos digitales para Xbox One y Xbox Series. Se entregan por código: lo canjeas en tu cuenta y el juego queda a tu nombre para siempre." line="Xbox One · Xbox Series X|S" benefits={["Entrega inmediata","Código original"]} color="#22c55e" img="/pose-xbox.webp" sec="xbox" count={counts.tot?counts.tot.toLocaleString('es-MX')+' juegos':''} covers={items.slice(0,3).map(x=>x.image)}/>
  {#if gp.length}<section class="gp-block" aria-label="Game Pass Ultimate">
   <div class="gp-head"><h2>Game Pass Ultimate</h2><span>cuenta nueva</span></div>
   <div class="grid g4 gp-grid">{#each gp as item}<Card {item} {onopen}/>{/each}</div>
  </section>{/if}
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
