<script>
import {supa,supaCount,countOnly,products,minPrice,warmSearchIndex,searchIndex,searchIndexReady,queryPlan,matchSearch,searchPrep} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';import Pager from '../Pager.svelte';
import {hashParts,writeHash,shareUrl,copyText} from '../urlstate.js';import {onMount} from 'svelte';
let {onopen,onbuy}= $props();let q=$state(''),plat=$state(''),genre=$state(''),min=$state(''),max=$state(''),preset=$state(0),sort=$state('rec'),page=$state(0),items=$state([]),total=$state(null),loading=$state(true),list=$state(false),gridEl,counts=$state({}),genres=$state([]),gp=$state([]),bannerCovers=$state([]),copied=$state(false);
let fOpen=$state(false);let fAct=$derived((plat?1:0)+(genre?1:0)+(preset?1:0)+(((min!==''&&min!=null)||(max!==''&&max!=null))?1:0)+(sort!=='rec'?1:0));
const ORD={rec:'orden.asc,slug.asc',menor:'price.asc,slug.asc',mayor:'price.desc,slug.asc',nombre:'title.asc,slug.asc'};
/* Filtros compartibles: el estado vive también en la URL
   (#xbox?q=halo&plataforma=...&p=2) para poder copiar y abrir links. */
function currentParams(){const p=new URLSearchParams();
 if(q)p.set('q',q);
 if(plat)p.set('plataforma',plat);
 if(genre)p.set('genero',genre);
 if(min!==''&&min!=null)p.set('min',min);
 if(max!==''&&max!=null)p.set('max',max);
 if(preset)p.set('preset',preset);
 if(sort!=='rec')p.set('orden',sort);
 if(page>0)p.set('p',page+1);
 return p}
/* Solo escribo MI hash: si la URL ya es de otra sección (navegación
   en curso), no la reescribo (bug «0 de 0 productos», auditoría v9). */
function syncUrl(){const cur=hashParts().sec;if(cur&&cur!=='xbox')return;writeHash('xbox',currentParams())}
function applyParams(){const {sec,params}=hashParts();if(sec!=='xbox')return false;
 q=params.get('q')||'';plat=params.get('plataforma')||'';genre=params.get('genero')||'';
 min=params.get('min')||'';max=params.get('max')||'';
 preset=+params.get('preset')||0;
 const o=params.get('orden');sort=ORD[o]?o:'rec';
 page=Math.max(0,(parseInt(params.get('p'),10)||1)-1);
 return true}
let copyT;async function copiar(){copied=await copyText(shareUrl('xbox',currentParams()));clearTimeout(copyT);copyT=setTimeout(()=>copied=false,1800)}
onMount(()=>{const h=()=>{if(applyParams())load(false)};addEventListener('hashchange',h);return()=>removeEventListener('hashchange',h)});
async function load(reset=true){if(reset)page=0;syncUrl();
 if(q.trim())return loadSearch();
 const my=++loadSeq;loading=true;
 let f=`select=slug,title,edicion,platform,price,precio_lista,image,generos&status=eq.active&order=${ORD[sort]}&limit=50&offset=`+(page*50);
 if(q)f+=`&title=ilike.*${encodeURIComponent(q)}*`;
 if(plat)f+=`&platform=eq.${encodeURIComponent(plat)}`;
 if(genre)f+=`&generos=ilike.*${encodeURIComponent(genre)}*`;
 if(min)f+=`&price=gte.${min}`;if(max)f+=`&price=lte.${max}`;if(preset)f+=`&price=lte.${preset}`;
 try{const d=await supaCount('vg_xbox_games',f);
  if(my!==loadSeq)return;
  total=d.total;
  items=d.rows.map(x=>({id:'cod-'+x.slug,title:x.title,edition:x.edicion&&!/^standard/i.test(x.edicion)?x.edicion+' Edition':x.platform,image:x.image,price:x.price,list:x.precio_lista,
    tag:'Xbox · Código',categoryLabel:'Xbox',delivery:'Se entrega en código',region:x.platform,desc:x.generos||x.platform,sec:'xbox',copyLink:true,tags:[x.platform,'Código']}));
 }catch(e){console.error(e)}finally{if(my===loadSeq)loading=false}}
/* Modo búsqueda (v43, pedido de Miguel: «aplícalo a todos los
   buscadores»): con texto en la caja, la sección busca en el índice
   local compartido del buscador general (data.js) — por palabras en
   cualquier orden, sin acentos ni puntuación y con alias de jugador
   («gow», «rdr2», «fifa 26») — sin viaje al servidor por tecla.
   Plataforma, género, precio y el orden elegido se aplican en local
   sobre el mismo índice y la paginación de 50 es un corte local;
   al limpiar la caja se vuelve a la paginación del servidor de
   siempre. Mientras el índice no está listo manda el estado de
   carga (esqueletos): nunca «Sin resultados» en falso. */
let loadSeq=0;
async function loadSearch(){const my=++loadSeq;loading=true;syncUrl();warmSearchIndex();
 /* Si el índice aún no baja, fuera la página anterior: mostrar el
    catálogo sin filtrar rotulado como resultado sería un falso
    positivo; mandan los esqueletos de carga hasta que esté. */
 if(!searchIndexReady()){items=[];total=null}
 const idx=await searchIndex().catch(()=>null);
 if(my!==loadSeq)return;
 if(!idx){items=[];total=0;loading=false;return}
 const plan=queryPlan(q);let rows=idx.cod.filter(r=>matchSearch(r,plan));
 if(plat)rows=rows.filter(r=>r.platform===plat);
 if(genre){const gn=searchPrep(genre)._n;rows=rows.filter(r=>searchPrep(r.generos||'')._n.includes(gn))}
 if(min)rows=rows.filter(r=>r.price>=+min);
 if(max)rows=rows.filter(r=>r.price<=+max);
 if(preset)rows=rows.filter(r=>r.price<=preset);
 const qn=searchPrep(q)._n;
 if(sort==='menor')rows.sort((a,b)=>a.price-b.price||(a.slug<b.slug?-1:1));
 else if(sort==='mayor')rows.sort((a,b)=>b.price-a.price||(a.slug<b.slug?-1:1));
 else if(sort==='nombre')rows.sort((a,b)=>a._n.localeCompare(b._n)||(a.slug<b.slug?-1:1));
 else rows.sort((a,b)=>((a._n===qn?0:1)-(b._n===qn?0:1))||a.price-b.price||(a.slug<b.slug?-1:1));
 total=rows.length;
 items=rows.slice(page*50,page*50+50).map(x=>({id:'cod-'+x.slug,title:x.title,edition:x.edicion&&!/^standard/i.test(x.edicion)?x.edicion+' Edition':x.platform,image:x.image,price:x.price,list:x.precio_lista,
   tag:'Xbox · Código',categoryLabel:'Xbox',delivery:'Se entrega en código',region:x.platform,desc:x.generos||x.platform,sec:'xbox',copyLink:true,tags:[x.platform,'Código']}));
 loading=false}
function goPage(n){page=n;load(false);gridEl?.scrollIntoView({behavior:'smooth',block:'start'})}
let t;function later(){clearTimeout(t);t=setTimeout(()=>load(),150)}
function limpiar(){q='';plat='';genre='';min='';max='';preset=0;sort='rec';load()}
applyParams();load(false);
/* Game Pass Trial/Personal EN CÓDIGO, misma fuente del panel.
   Regla de Miguel (2026-12-20): Game Pass se entrega en código, no en
   cuenta nueva; solo el Trial es código para cuenta nueva. */
(async()=>{let d=null;
 for(const url of ['/api/gamepass-precios','https://www.vesselgames.xyz/api/gamepass-precios']){
  try{const r=await fetch(url);if(r.ok){d=await r.json();break}}catch{}}
 const nom={trial:'Game Pass Ultimate · Trial (cuentas nuevas)',personal:'Game Pass Ultimate · Personal (no acumulable)'};
 gp=(d?.productos||[]).filter(x=>x.estado==='activo'&&nom[x.tipo]).map(x=>({
  id:'gp-'+x.tipo,title:nom[x.tipo],edition:'En código',image:'/gamepass.webp',watermark:true,
  price:x.precio_venta,list:x.xbox_precio,tag:'Game Pass',categoryLabel:'Game Pass',
  delivery:'Se entrega en código',region:'Xbox One / Series',
  desc:x.tipo==='trial'?'Código para cuenta nueva · Xbox One / Series':'Xbox One / Series · en código',
  badge:'Oferta',tags:['Xbox One / Series','Código']}));})();
supa('vg_xbox_games','select=image&status=eq.active&image=not.is.null&order=orden.asc,slug.asc&limit=3')
 .then(d=>bannerCovers=d.map(x=>x.image)).catch(()=>{});
(async()=>{const base='status=eq.active';
 const [tot,one,ser,both,p100,p300,p500,p1000]=await Promise.all([
  countOnly('vg_xbox_games',base),countOnly('vg_xbox_games',base+'&platform=eq.'+encodeURIComponent('Xbox One')),
  countOnly('vg_xbox_games',base+'&platform=eq.'+encodeURIComponent('Xbox Series')),
  countOnly('vg_xbox_games',base+'&platform=eq.'+encodeURIComponent('Xbox One / Series')),
  countOnly('vg_xbox_games',base+'&price=lte.100'),countOnly('vg_xbox_games',base+'&price=lte.300'),
  countOnly('vg_xbox_games',base+'&price=lte.500'),countOnly('vg_xbox_games',base+'&price=lte.1000')]);
 counts={tot,one,ser,both,p100,p300,p500,p1000};
 try{const rows=await supa('vg_xbox_games','select=generos&status=eq.active&limit=3000');
  const m=new Map();for(const r of rows)for(const g of String(r.generos||'').split('·').map(x=>x.trim()).filter(Boolean))m.set(g,(m.get(g)||0)+1);
  genres=[...m.entries()].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([name,count])=>({name,count}));
 }catch{}})();
</script>
<div class="layout section-layout">
 <button class="side-toggle" aria-expanded={fOpen} onclick={()=>fOpen=!fOpen}><span>🔎 Filtros{#if fAct}<em>{fAct}</em>{/if}</span><span class="st-chev">{fOpen?'▴':'▾'}</span></button>
 <aside class="side" class:open={fOpen}>
  <h3>Plataforma</h3>
  {#each [['','Todos',counts.tot],['Xbox One','Xbox One',counts.one],['Xbox Series','Xbox Series',counts.ser],['Xbox One / Series','Xbox One / Series',counts.both]] as [v,l,c]}
   <button class:on={plat===v} onclick={()=>{plat=v;load()}}><span>{l}</span>{#if c!=null}<em>{c.toLocaleString('es-MX')}</em>{/if}</button>{/each}
  {#if genres.length}<details class="side-details" open={!!genre}>
   <summary>Género <span>{genre||'12 principales'}</span></summary>
   <button class:on={!genre} onclick={()=>{genre='';load()}}><span>Todos</span><em>{counts.tot?.toLocaleString('es-MX')||''}</em></button>
   {#each genres as g}<button class:on={genre===g.name} onclick={()=>{genre=g.name;load()}}><span>{g.name}</span><em>{g.count.toLocaleString('es-MX')}</em></button>{/each}
  </details>{/if}
  <h3>Precio</h3>
  {#each [[0,'Todos los precios',counts.tot],[100,'Hasta $100',counts.p100],[300,'Hasta $300',counts.p300],[500,'Hasta $500',counts.p500],[1000,'Hasta $1,000',counts.p1000]] as [v,l,c]}
   <button class:on={preset===v} onclick={()=>{preset=v;load()}}><span>{l}</span>{#if c!=null}<em>{c.toLocaleString('es-MX')}</em>{/if}</button>{/each}
  <details class="range-details"><summary>Rango de precio</summary>
   <div class="range"><label>Desde $<input type="number" min="0" placeholder="0" bind:value={min} onchange={()=>load()}></label>
   <label>Hasta $<input type="number" min="0" placeholder="Sin límite" bind:value={max} onchange={()=>load()}></label></div>
  </details>
  <h3>Orden</h3>
  {#each [['rec','Recomendado'],['menor','Precio menor'],['mayor','Precio mayor'],['nombre','Nombre A-Z']] as [v,l]}
   <button class:on={sort===v} onclick={()=>{sort=v;load()}}><span>{l}</span></button>{/each}
  <button class="clear" onclick={limpiar}>Limpiar filtros</button>
  <button class="side-done" onclick={()=>fOpen=false}>Ver resultados</button>
 </aside>
 <div class="section-main">
  <Banner title="Xbox One / Series" icon="🎮" sub="Juegos digitales para Xbox One y Xbox Series. Se entregan por código: lo canjeas en tu cuenta y el juego queda a tu nombre para siempre." line="Xbox One · Xbox Series X|S" benefits={["Entrega inmediata","Código original"]} color="#22c55e" img="/pose-xbox.webp" sec="xbox" pill="XBOX ONE / SERIES" nocopy covers={bannerCovers.length?bannerCovers:items.slice(0,3).map(x=>x.image)}/>
  {#if gp.length}<section class="gp-block" aria-label="Game Pass Ultimate">
   <div class="gp-head"><h2>Game Pass Ultimate</h2><span>{gp.map(x=>`${x.id==='gp-trial'?'Trial':'Personal'} $${x.price}`).join(' · ')} · en código</span></div>
   <div class="grid g4 gp-grid">{#each gp as item}<Card {item} {onopen} {onbuy}/>{/each}</div>
  </section>{/if}
  <div class="tools results-head" bind:this={gridEl}>
   <span class="count">{#if total!=null}<b>{total.toLocaleString('es-MX')}</b> {total===1?'juego':'juegos'} · 50 por página{:else}Juegos en código{/if}</span>
   <input placeholder="Buscar juego…" bind:value={q} oninput={later} aria-label="Buscar juego">
   <button class="copy-link" onclick={copiar} aria-label="Copiar link con estos filtros" title="Copiar link con estos filtros">{copied?'✓ ¡Copiado!':'🔗 Copiar link'}</button>
   <div class="view-toggle" role="group" aria-label="Vista">
    <button class:on={!list} onclick={()=>list=false} aria-label="Cuadrícula" title="Cuadrícula">▦</button>
    <button class:on={list} onclick={()=>list=true} aria-label="Lista" title="Lista">☰</button>
   </div>
  </div>
  <div class="grid g6">{#each items as item (item.id)}<Card {item} {onopen} {onbuy} {list}/>{/each}</div>
  {#if loading&&!items.length}<div class="grid g6" aria-busy="true" aria-label="Cargando juegos">{#each Array(8) as _}<div class="card skeleton"><div class="cover"></div><div class="body"><span class="sk-line"></span><span class="sk-line short"></span></div></div>{/each}</div>
  {:else if !loading&&!items.length}<div class="empty">Sin resultados con esos filtros.</div>{/if}
  {#if total!=null}<Pager {page} {total} onpage={goPage}/>{/if}
 </div>
</div>
