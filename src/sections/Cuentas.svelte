<script module>
import {countOnly} from '../data.js';
/* Caché de módulo (auditoría v9): conteos y grupos viven fuera de la
   instancia. Antes cada montaje arrancaba en vacío y las cifras del
   sidebar/banner tardaban segundos en llegar (11 consultas), así que
   en el video de Miguel los conteos «desaparecían» y volvían por
   partes, con pinta de duplicados/encimados. Ahora se piden UNA vez
   por sesión y al re-entrar se pintan al instante. */
let countsCache=null;
export function cuentasCounts(){
 if(!countsCache){
  const base='status=eq.active';
  const plats=['Clásico','Xbox 360','Xbox One','Xbox Series','Xbox One / Series'];
  countsCache=Promise.all([
   countOnly('vg_xbox_tr',base),
   ...plats.map(v=>countOnly('vg_xbox_tr',base+'&platform=eq.'+encodeURIComponent(v))),
   countOnly('vg_xbox_tr',base+'&venta_mxn=lte.100'),
   countOnly('vg_xbox_tr',base+'&venta_mxn=lte.300'),
   countOnly('vg_xbox_tr',base+'&venta_mxn=lte.500'),
   countOnly('vg_xbox_tr',base+'&venta_mxn=lte.1000')])
  .then(vals=>({tot:vals[0],plats:vals.slice(1,6),pAll:vals[0],p100:vals[6],p300:vals[7],p500:vals[8],p1000:vals[9]}))
  .catch(()=>null);
 }
 return countsCache;
}
let groupsCache=null;
export function getGroupsCache(){return groupsCache}
export function setGroupsCache(g){groupsCache=g}
</script>
<script>
import {supa,supaCount,warmCuentasIndex,cuentasIndex,cuentasIndexReady,queryPlan,matchSearch,searchPrep} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';import Pager from '../Pager.svelte';
import {hashParts,writeHash,shareUrl,copyText} from '../urlstate.js';import {onMount} from 'svelte';
let {onopen,onbuy}= $props();
let q=$state(''),plat=$state(''),min=$state(''),max=$state(''),preset=$state(0),sort=$state('rec'),page=$state(0),allTotal=$state(null),
 items=$state([]),total=$state(null),loading=$state(true),list=$state(false),gridEl,counts=$state({}),groups=$state(getGroupsCache()||[]),bannerCovers=$state((getGroupsCache()||[]).flatMap(g=>g.items.slice(0,1).map(x=>x.image)).slice(0,3)),copied=$state(false);
let fOpen=$state(false);let fAct=$derived((plat?1:0)+(preset?1:0)+(((min!==''&&min!=null)||(max!==''&&max!=null))?1:0)+(sort!=='rec'?1:0));
/* Sidebar abreviada como pidió Miguel + «Xbox One / Series» como
   balde propio, igual que la vista agrupada y que Xbox código: cada
   juego cuenta UNA vez, en su plataforma exacta, y la suma de
   plataformas da el total (antes One y Series incluían también los
   One / Series y la suma pasaba del total: 12,979 contra 9,511). */
const plats=[['','Todos'],['Clásico','Xbox Clásico'],['Xbox 360','Xbox 360'],['Xbox One','Xbox One'],['Xbox Series','Xbox Series'],['Xbox One / Series','Xbox One / Series']];
const platFilter=v=>v?`platform=eq.${encodeURIComponent(v)}`:'';
const noBundle=x=>!/bundle|paquete|collection|colecci|pack|trilogy|trilog/i.test(x.title);
const mapItem=x=>({id:'cta-'+x.slug,title:x.title,image:x.image,price:x.venta_mxn,
 list:x.mx&&x.mx>x.venta_mxn?x.mx:null,from:true,tag:'Xbox Cuentas',categoryLabel:'Xbox Cuentas',
 delivery:'Se entrega en cuenta nueva',desc:x.platform,cuenta:true,sec:'cuentas',copyLink:true,tags:[x.platform,'Cuenta nueva']});
let grouped=$derived(!plat&&!q&&!min&&!max&&!preset&&sort==='rec'&&page===0);
let filtered=$derived(!!plat||!!q||!!min||!!max||!!preset||sort!=='rec');
/* UN SOLO criterio para rejilla, encabezado y sidebar (auditoría
   v9, mismo criterio que Xbox código): catálogo activo completo y
   los filtros que el cliente eligió, sin recortes ocultos. El viejo
   «Recomendado» escondía de la rejilla plana 2,128 juegos ACTIVOS
   (los de más de $300 y cualquier título con bundle/pack/collection/
   trilogy en el nombre) y hacía que el sidebar mezclara tres
   totales distintos (9,511 / 7,383 / suma de plataformas 12,979):
   esos son parte de los «servicios que no salen» que reportó
   Miguel. «Recomendado» queda solo como ORDEN (mayor valor en
   México primero), ya no como filtro escondido. */
function predicate(){
 let f='status=eq.active';
 if(q)f+=`&title=ilike.*${encodeURIComponent(q)}*`;
 if(plat)f+='&'+platFilter(plat);
 if(min)f+=`&venta_mxn=gte.${min}`;
 if(max)f+=`&venta_mxn=lte.${max}`;
 if(preset)f+=`&venta_mxn=lte.${preset}`;
 return f;
}
async function loadGroups(){
 const defs=[['Clásico','Xbox Clásico'],['Xbox 360','Xbox 360'],['Xbox One','Xbox One'],['Xbox Series','Xbox Series'],['Xbox One / Series','Xbox One / Series']];
 const sel='select=slug,title,image,venta_mxn,mx,platform&status=eq.active&venta_mxn=gte.20&venta_mxn=lte.120&order=venta_mxn.asc,mx.desc,slug.asc&limit=40';
 const rs=await Promise.allSettled(defs.map(([v])=>supa('vg_xbox_tr',sel+'&platform=eq.'+encodeURIComponent(v))));
 groups=defs.map(([v,label],i)=>({v,label,items:(rs[i].status==='fulfilled'?rs[i].value:[]).filter(noBundle).slice(0,12).map(mapItem)})).filter(g=>g.items.length);
 setGroupsCache(groups);
 bannerCovers=groups.flatMap(g=>g.items.slice(0,1).map(x=>x.image)).slice(0,3);
}
/* Filtros compartibles: el estado vive también en la URL
   (#cuentas?q=...&grupo=Xbox 360&p=2) para copiar y abrir links. */
function currentParams(){const p=new URLSearchParams();
 if(q)p.set('q',q);
 if(plat)p.set('grupo',plat);
 if(min!==''&&min!=null)p.set('min',min);
 if(max!==''&&max!=null)p.set('max',max);
 if(preset)p.set('preset',preset);
 if(sort!=='rec')p.set('orden',sort);
 if(page>0)p.set('p',page+1);
 return p}
/* Solo escribo MI hash: si la URL ya es de otra sección (navegación
   en curso), no la reescribo (bug «0 de 0 productos», auditoría v9). */
function syncUrl(){const cur=hashParts().sec;if(cur&&cur!=='cuentas')return;writeHash('cuentas',currentParams())}
function applyParams(){const {sec,params}=hashParts();if(sec!=='cuentas')return false;
 q=params.get('q')||'';
 const g=params.get('grupo')||params.get('plataforma')||'';
 plat=plats.some(([v])=>v===g)?g:'';
 min=params.get('min')||'';max=params.get('max')||'';
 preset=+params.get('preset')||0;
 const o=params.get('orden');sort=['rec','menor','mayor','nombre'].includes(o)?o:'rec';
 page=Math.max(0,(parseInt(params.get('p'),10)||1)-1);
 return true}
let copyT;async function copiar(){copied=await copyText(shareUrl('cuentas',currentParams()));clearTimeout(copyT);copyT=setTimeout(()=>copied=false,1800)}
onMount(()=>{const h=()=>{if(applyParams())load(false)};addEventListener('hashchange',h);return()=>removeEventListener('hashchange',h)});
async function load(reset=true){if(reset)page=0;syncUrl();
 if(q.trim())return loadSearch();
 const my=++loadSeq;loading=true;
 /* Recomendado: desde $20, 360/Clásico primero en carruseles y sin
    bundles caros; en rejilla, mayor valor en México con precio bajo. */
 const ord=sort==='mayor'?'venta_mxn.desc,slug.asc':sort==='nombre'?'title.asc,slug.asc'
  :sort==='menor'?'venta_mxn.asc,slug.asc':'mx.desc,venta_mxn.asc,slug.asc';
 const f=`select=slug,title,image,venta_mxn,mx,platform&${predicate()}&order=${ord}&limit=50&offset=`+(page*50);
 try{
  if(grouped&&!groups.length)await loadGroups();
  const d=await supaCount('vg_xbox_tr',f);
  if(my!==loadSeq)return;
  total=d.total;
  items=d.rows.map(mapItem);
  if(!bannerCovers.length)bannerCovers=items.slice(0,3).map(x=>x.image);
 }catch(e){console.error(e)}finally{if(my===loadSeq)loading=false}}
/* Modo búsqueda (v43, pedido de Miguel: «aplícalo a todos los
   buscadores»): con texto en la caja, la sección busca en el índice
   local compartido del buscador general (data.js) — por palabras en
   cualquier orden, sin acentos ni puntuación y con alias de jugador
   («gta v», «pinata» sin acento) — sobre el catálogo completo de
   cuentas (9,510), sin viaje al servidor por tecla. Plataforma,
   precio y el orden elegido se aplican en local y la paginación de
   50 es un corte local; al limpiar la caja vuelve la vista agrupada
   y la paginación del servidor de siempre. Mientras el índice no
   está listo manda el estado de carga: nunca «Sin resultados» en
   falso. */
let loadSeq=0;
async function loadSearch(){const my=++loadSeq;loading=true;syncUrl();warmCuentasIndex();
 /* Si el índice aún no baja, fuera la página anterior: mostrar el
    catálogo sin filtrar rotulado «con esos filtros» sería un falso
    positivo; mandan los esqueletos de carga hasta que esté. */
 if(!cuentasIndexReady()){items=[];total=null}
 const ctaRows=await cuentasIndex().catch(()=>null);
 if(my!==loadSeq)return;
 if(!ctaRows){items=[];total=0;loading=false;return}
 const plan=queryPlan(q);let rows=ctaRows.filter(r=>matchSearch(r,plan));
 if(plat)rows=rows.filter(r=>r.platform===plat);
 if(min)rows=rows.filter(r=>r.venta_mxn>=+min);
 if(max)rows=rows.filter(r=>r.venta_mxn<=+max);
 if(preset)rows=rows.filter(r=>r.venta_mxn<=preset);
 if(sort==='menor')rows.sort((a,b)=>a.venta_mxn-b.venta_mxn||(a.slug<b.slug?-1:1));
 else if(sort==='mayor')rows.sort((a,b)=>b.venta_mxn-a.venta_mxn||(a.slug<b.slug?-1:1));
 else if(sort==='nombre')rows.sort((a,b)=>a._n.localeCompare(b._n)||(a.slug<b.slug?-1:1));
 else rows.sort((a,b)=>((b.mx||0)-(a.mx||0))||a.venta_mxn-b.venta_mxn||(a.slug<b.slug?-1:1));
 total=rows.length;
 items=rows.slice(page*50,page*50+50).map(mapItem);
 if(!bannerCovers.length)bannerCovers=items.slice(0,3).map(x=>x.image);
 loading=false}
function verTodos(v){plat=v;sort='rec';load();gridEl?.scrollIntoView({behavior:'smooth',block:'start'})}
function goPage(n){page=n;load(false);gridEl?.scrollIntoView({behavior:'smooth',block:'start'})}
let t;function later(){clearTimeout(t);t=setTimeout(()=>load(),150)}
function limpiar(){q='';plat='';min='';max='';preset=0;sort='rec';load()}
applyParams();load(false);
/* Conteos del catálogo desde la caché de módulo (una sola vez por
   sesión): «Todos», plataformas exactas y precios salen de la misma
   base (status=eq.active) que usa Xbox código, así que la suma de
   plataformas da el total y ningún número contradice a otro. */
cuentasCounts().then(c=>{if(c){counts=c;allTotal=c.tot}});
function scrollRow(e,dir){e.currentTarget.closest('.plat-group')?.querySelector('.carousel-row')?.scrollBy({left:dir*640,behavior:'smooth'})}
</script>
<div class="layout section-layout">
 <button class="side-toggle" aria-expanded={fOpen} onclick={()=>fOpen=!fOpen}><span>🔎 Filtros{#if fAct}<em>{fAct}</em>{/if}</span><span class="st-chev">{fOpen?'▴':'▾'}</span></button>
 <aside class="side" class:open={fOpen}>
  <h3>Plataforma</h3>
  <p class="side-note">Conteos del catálogo activo completo: cada juego cuenta una sola vez, en su plataforma. Los de «Xbox One / Series» funcionan en ambas consolas.</p>
  {#each plats as [v,l],i}
   <button class:on={plat===v} onclick={()=>{plat=v;load()}}><span>{l}</span>{#if counts.tot!=null}<em>{(i===0?counts.tot:counts.plats[i-1]).toLocaleString('es-MX')}</em>{/if}</button>{/each}
  <h3>Precio</h3>
  {#each [[0,'Todos',counts.pAll],[100,'Hasta $100',counts.p100],[300,'Hasta $300',counts.p300],[500,'Hasta $500',counts.p500],[1000,'Hasta $1,000',counts.p1000]] as [v,l,c]}
   <button class:on={preset===v} onclick={()=>{preset=v;min='';max='';load()}}><span>{l}</span>{#if c!=null}<em>{c.toLocaleString('es-MX')}</em>{/if}</button>{/each}
  <details class="range-details"><summary>Rango de precio</summary>
   <div class="range"><label>Desde $<input type="number" min="0" placeholder="0" bind:value={min} onchange={()=>{preset=0;load()}}></label>
   <label>Hasta $<input type="number" min="0" placeholder="Sin límite" bind:value={max} onchange={()=>{preset=0;load()}}></label></div>
  </details>
  <h3>Orden</h3>
  {#each [['rec','Recomendado'],['menor','Precio menor'],['mayor','Precio mayor'],['nombre','Nombre A-Z']] as [v,l]}
   <button class:on={sort===v} onclick={()=>{sort=v;load()}}><span>{l}</span></button>{/each}
  <button class="clear" onclick={limpiar}>Limpiar filtros</button>
  <button class="side-done" onclick={()=>fOpen=false}>Ver resultados</button>
 </aside>
 <div class="section-main">
  <Banner title="Xbox Cuentas" icon="👤" sub="Juegos en cuenta nueva, solo para ti. Arma tu combo y ahorra." line="Xbox Clásico · Xbox 360 · Xbox One · Xbox Series" benefits={["Cuenta nueva","Entrega inmediata"]} color="#a855f7" img="/pose-cuentas.webp" sec="cuentas" pill="XBOX CUENTAS" note="COMPRA MÍNIMA $200 MXN|POR CUENTA · SOLO EN ESTA SECCIÓN" nocopy covers={bannerCovers}/>
  <div class="tools results-head" bind:this={gridEl}>
   <span class="count">{#if grouped&&allTotal!=null}<b>{allTotal.toLocaleString('es-MX')}</b> juegos en total · agrupados por plataforma{:else if total!=null}<b>{total.toLocaleString('es-MX')}</b> juegos{preset?' hasta $'+preset.toLocaleString('es-MX'):filtered?' con esos filtros':''} · mostrando {items.length} · 50 por página{:else}Juegos en cuenta nueva{/if}</span>
   <input placeholder="Buscar juego…" bind:value={q} oninput={later} aria-label="Buscar juego">
   <button class="copy-link" onclick={copiar} aria-label="Copiar link con estos filtros" title="Copiar link con estos filtros">{copied?'✓ ¡Copiado!':'🔗 Copiar link'}</button>
   <div class="view-toggle" role="group" aria-label="Vista">
    <button class:on={!list} onclick={()=>list=false} aria-label="Cuadrícula" title="Cuadrícula">▦</button>
    <button class:on={list} onclick={()=>list=true} aria-label="Lista" title="Lista">☰</button>
   </div>
  </div>
  {#if grouped&&!groups.length&&loading}
   <div aria-busy="true" aria-label="Cargando juegos por plataforma">{#each Array(3) as _}<section class="plat-group"><div class="sk-line" style="width:230px;height:24px;margin:6px 0 12px"></div><div class="carousel-row">{#each Array(5) as _}<div class="card skeleton"><div class="cover"></div><div class="body"><span class="sk-line"></span><span class="sk-line short"></span></div></div>{/each}</div></section>{/each}</div>
  {:else if grouped&&groups.length}
   {#each groups as g}
    <section class="plat-group">
     <h2 class="sec">{g.label} <small>desde ${Math.min(...g.items.map(x=>x.price)).toLocaleString('es-MX')} MXN · cuenta nueva</small>
      <span class="row-arrows"><button aria-label="Anterior" onclick={e=>scrollRow(e,-1)}>‹</button><button aria-label="Siguiente" onclick={e=>scrollRow(e,1)}>›</button></span>
      <button class="sec-link" onclick={()=>verTodos(g.v)}>Ver todos</button></h2>
     <div class="carousel-row">{#each g.items as item (item.id)}<Card {item} {onopen} {onbuy}/>{/each}</div>
    </section>
   {/each}
  {:else}
   <div class="grid g6">{#each items as item (item.id)}<Card {item} {onopen} {onbuy} {list}/>{/each}</div>
   {#if loading&&!items.length}<div class="grid g6" aria-busy="true" aria-label="Cargando juegos">{#each Array(8) as _}<div class="card skeleton"><div class="cover"></div><div class="body"><span class="sk-line"></span><span class="sk-line short"></span></div></div>{/each}</div>
   {:else if !loading&&!items.length}<div class="empty">Sin resultados con esos filtros.</div>{/if}
   {#if total!=null}<Pager {page} {total} onpage={goPage}/>{/if}
  {/if}
 </div>
</div>
