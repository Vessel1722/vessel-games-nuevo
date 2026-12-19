<script>
import {supa,supaCount,countOnly} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';import Pager from '../Pager.svelte';
import {hashParts,writeHash,shareUrl,copyText} from '../urlstate.js';import {onMount} from 'svelte';
let {onopen}= $props();
let q=$state(''),plat=$state(''),min=$state(''),max=$state(''),preset=$state(0),sort=$state('rec'),page=$state(0),allTotal=$state(null),
 items=$state([]),total=$state(null),loading=$state(true),list=$state(false),gridEl,counts=$state({}),groups=$state([]),bannerCovers=$state([]),copied=$state(false);
/* Sidebar abreviada como pidió Miguel. One y Series incluyen los
   One / Series al filtrar; el carrusel los agrupa aparte. */
const plats=[['','Todos'],['Clásico','Xbox Clásico'],['Xbox 360','Xbox 360'],['Xbox One','Xbox One'],['Xbox Series','Xbox Series']];
const platFilter=v=>v==='Xbox One'?'platform=in.('+encodeURIComponent('"Xbox One","Xbox One / Series"')+')'
 :v==='Xbox Series'?'platform=in.('+encodeURIComponent('"Xbox Series","Xbox One / Series"')+')'
 :v?`platform=eq.${encodeURIComponent(v)}`:'';
const noBundle=x=>!/bundle|paquete|collection|colecci|pack|trilogy|trilog/i.test(x.title);
const mapItem=x=>({id:'cta-'+x.slug,title:x.title,image:x.image,price:x.venta_mxn,
 list:x.mx&&x.mx>x.venta_mxn?x.mx:null,from:true,tag:'Xbox Cuentas',categoryLabel:'Xbox Cuentas',
 delivery:'Se entrega en cuenta nueva',desc:x.platform,cuenta:true,sec:'cuentas',copyLink:true,tags:[x.platform,'Cuenta nueva']});
let grouped=$derived(!plat&&!q&&!min&&!max&&!preset&&sort==='rec'&&page===0);
let filtered=$derived(!!plat||!!q||!!min||!!max||!!preset||sort!=='rec');
/* Un solo predicado para rejilla, encabezado y sidebar: antes el
   encabezado siempre enseñaba el total general y los conteos del
   sidebar ignoraban el recorte de Recomendado ($20-$300 sin bundles),
   así que filtrar daba tres cifras distintas. */
function predicate({platform=plat,pricePreset=preset,manual=true}={}){
 let f='status=eq.active';
 /* Recomendado recorta a $20-$300, pero un preset/rango mayor manda:
    Hasta $500/$1,000 amplía el tope en vez de quedar anulado por $300. */
 const cap=Math.max(300,pricePreset||0,manual&&max?+max:0,manual&&min?+min:0);
 if(sort==='rec'&&!q)f+=`&venta_mxn=gte.20&venta_mxn=lte.${cap}`;
 if(sort==='rec'&&!q)for(const w of ['bundle','paquete','collection','pack','trilogy'])f+=`&title=not.ilike.*${w}*`;
 if(q)f+=`&title=ilike.*${encodeURIComponent(q)}*`;
 if(platform)f+='&'+platFilter(platform);
 if(manual&&min)f+=`&venta_mxn=gte.${min}`;
 if(manual&&max)f+=`&venta_mxn=lte.${max}`;
 if(pricePreset)f+=`&venta_mxn=lte.${pricePreset}`;
 return f;
}
async function loadGroups(){
 const defs=[['Clásico','Xbox Clásico'],['Xbox 360','Xbox 360'],['Xbox One','Xbox One'],['Xbox Series','Xbox Series'],['Xbox One / Series','Xbox One / Series']];
 const sel='select=slug,title,image,venta_mxn,mx,platform&status=eq.active&venta_mxn=gte.20&venta_mxn=lte.120&order=venta_mxn.asc,mx.desc,slug.asc&limit=40';
 const rs=await Promise.allSettled(defs.map(([v])=>supa('vg_xbox_tr',sel+'&platform=eq.'+encodeURIComponent(v))));
 groups=defs.map(([v,label],i)=>({v,label,items:(rs[i].status==='fulfilled'?rs[i].value:[]).filter(noBundle).slice(0,12).map(mapItem)})).filter(g=>g.items.length);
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
function syncUrl(){writeHash('cuentas',currentParams())}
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
async function load(reset=true){if(reset)page=0;loading=true;syncUrl();
 /* Recomendado: desde $20, 360/Clásico primero en carruseles y sin
    bundles caros; en rejilla, mayor valor en México con precio bajo. */
 const ord=sort==='mayor'?'venta_mxn.desc,slug.asc':sort==='nombre'?'title.asc,slug.asc'
  :sort==='menor'?'venta_mxn.asc,slug.asc':'mx.desc,venta_mxn.asc,slug.asc';
 const f=`select=slug,title,image,venta_mxn,mx,platform&${predicate()}&order=${ord}&limit=50&offset=`+(page*50);
 try{
  if(grouped&&!groups.length)await loadGroups();
  const d=await supaCount('vg_xbox_tr',f);total=d.total;loadCounts();
  items=d.rows.map(mapItem); /* servidor ya excluye bundles: 50 exactos */
  if(!bannerCovers.length)bannerCovers=items.slice(0,3).map(x=>x.image);
 }catch(e){console.error(e)}finally{loading=false}}
function verTodos(v){plat=v==='Xbox One / Series'?'Xbox One':v;sort='rec';load();gridEl?.scrollIntoView({behavior:'smooth',block:'start'})}
function goPage(n){page=n;load(false);gridEl?.scrollIntoView({behavior:'smooth',block:'start'})}
let t;function later(){clearTimeout(t);t=setTimeout(()=>load(),150)}
function limpiar(){q='';plat='';min='';max='';preset=0;sort='rec';load()}
applyParams();load(false);
let countsSeq=0;
async function loadCounts(){
 const seq=++countsSeq;
 const vals=await Promise.all([
  countOnly('vg_xbox_tr',predicate({platform:''})),
  ...plats.slice(1).map(([v])=>countOnly('vg_xbox_tr',predicate({platform:v}))),
  countOnly('vg_xbox_tr',predicate({pricePreset:0,manual:false})),
  countOnly('vg_xbox_tr',predicate({pricePreset:100,manual:false})),
  countOnly('vg_xbox_tr',predicate({pricePreset:300,manual:false})),
  countOnly('vg_xbox_tr',predicate({pricePreset:500,manual:false})),
  countOnly('vg_xbox_tr',predicate({pricePreset:1000,manual:false})),
  countOnly('vg_xbox_tr','status=eq.active')]);
 if(seq!==countsSeq)return;
 /* v4: «Todos» del sidebar usa LA MISMA cifra que el encabezado y el
    banner (allTotal = filas activas de vg_xbox_tr, sin recorte de
    recomendado). Antes el sidebar enseñaba el conteo recomendado
    (7,385) mientras el encabezado enseñaba el total (9,517). */
 counts={tot:vals[10],plats:vals.slice(1,5),pAll:vals[5],p100:vals[6],p300:vals[7],p500:vals[8],p1000:vals[9]};
 allTotal=vals[10];
}
loadCounts();
function scrollRow(e,dir){e.currentTarget.closest('.plat-group')?.querySelector('.carousel-row')?.scrollBy({left:dir*640,behavior:'smooth'})}
</script>
<div class="layout section-layout">
 <aside class="side">
  <h3>Plataforma</h3>
  <p class="side-note">{sort==='rec'?'«Todos» es el total general del catálogo activo, igual que en el encabezado. Plataformas y precios cuentan los recomendados: desde $20 hasta $'+(preset>300?preset.toLocaleString('es-MX'):'300')+', sin paquetes.':'Conteos según los filtros actuales.'}</p>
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
 </aside>
 <div class="section-main">
  <Banner title="Xbox Cuentas" icon="👤" sub="Juegos en cuenta nueva, solo para ti. Arma tu combo y ahorra." line="Xbox Clásico · Xbox 360 · Xbox One · Xbox Series" benefits={["Cuenta nueva","Entrega inmediata"]} color="#a855f7" img="/pose-cuentas.webp" sec="cuentas" pill="XBOX CUENTAS" note="COMPRA MÍNIMA $200 MXN|EN ESTA SECCIÓN" count={allTotal!=null?allTotal.toLocaleString('es-MX')+' juegos en total':''} covers={bannerCovers}/>
  <p class="min-explain">La compra mínima es de <b>$200 MXN por cuenta</b>: suma varios juegos en cuenta nueva hasta llegar a $200. Los juegos en código y otros servicios no cuentan para ese mínimo.</p>
  <div class="tools results-head" bind:this={gridEl}>
   <span class="count">{#if grouped&&allTotal!=null}<b>{allTotal.toLocaleString('es-MX')}</b> juegos en total · agrupados por plataforma{:else if total!=null}<b>{total.toLocaleString('es-MX')}</b> juegos{preset?' hasta $'+preset.toLocaleString('es-MX'):filtered?' con esos filtros':sort==='rec'?' recomendados':''} · mostrando {items.length} · 50 por página{:else}Juegos en cuenta nueva{/if}</span>
   <input placeholder="Buscar juego…" bind:value={q} oninput={later} aria-label="Buscar juego">
   <button class="copy-link" onclick={copiar} aria-label="Copiar link con estos filtros" title="Copiar link con estos filtros">{copied?'✓ ¡Copiado!':'🔗 Copiar link'}</button>
   <div class="view-toggle" role="group" aria-label="Vista">
    <button class:on={!list} onclick={()=>list=false} aria-label="Cuadrícula" title="Cuadrícula">▦</button>
    <button class:on={list} onclick={()=>list=true} aria-label="Lista" title="Lista">☰</button>
   </div>
  </div>
  {#if grouped&&groups.length}
   {#each groups as g}
    <section class="plat-group">
     <h2 class="sec">{g.label} <small>desde ${Math.min(...g.items.map(x=>x.price)).toLocaleString('es-MX')} MXN · cuenta nueva</small>
      <span class="row-arrows"><button aria-label="Anterior" onclick={e=>scrollRow(e,-1)}>‹</button><button aria-label="Siguiente" onclick={e=>scrollRow(e,1)}>›</button></span>
      <button class="sec-link" onclick={()=>verTodos(g.v)}>Ver todos</button></h2>
     <div class="carousel-row">{#each g.items as item (item.id)}<Card {item} {onopen}/>{/each}</div>
    </section>
   {/each}
  {:else}
   <div class="grid g4">{#each items as item (item.id)}<Card {item} {onopen} {list}/>{/each}</div>
   {#if loading&&!items.length}<div class="grid g4" aria-busy="true" aria-label="Cargando juegos">{#each Array(8) as _}<div class="card skeleton"><div class="cover"></div><div class="body"><span class="sk-line"></span><span class="sk-line short"></span></div></div>{/each}</div>
   {:else if !loading&&!items.length}<div class="empty">Sin resultados con esos filtros.</div>{/if}
   {#if total!=null}<Pager {page} {total} onpage={goPage}/>{/if}
  {/if}
 </div>
</div>
