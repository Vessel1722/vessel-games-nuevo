<script>
import {supaCount,products,supa,minPrice,searchIndexFull,runSearch,queryPlan,matchSearch,searchPrep} from '../data.js';
import {ACTAS_GRUPOS,esActaClon,ACTA_CLON_BADGE,ACTA_CLON_DESC} from '../actas-data.js';
import Card from '../Card.svelte';
import {serviceImage,serviceFallback,productImage} from '../service-images.js';
import {hashParts} from '../urlstate.js';
import {onMount} from 'svelte';
let {onopen,onbuy,go}=$props();
/* Vista COMPLETA de resultados del buscador general (pedido de
   Miguel, 2026-12-21): el desplegable del encabezado solo deja
   elegir UN resultado de la lista; buscando «gears of war» no
   había forma de ver todas las ediciones con sus precios. Esta
   vista lista TODAS las coincidencias que el buscador ya indexa
   (juegos en código, cuenta nueva y los catálogos de products),
   como tarjetas normales con su precio, agrupadas por sección
   con su conteo. Cada tarjeta abre su ficha igual que en su
   sección, y cada grupo trae «Ver todos en <sección>», que lleva
   a la sección con la búsqueda aplicada (#seccion?q=...): Xbox y
   Cuentas ya leían la q de la URL; Productos y Redes la leen
   desde esta misma pasada. COINS no tiene buscador de texto (es
   selector de moneda), así que su enlace va a la sección. */
const LIM=200;
let q=$state(hashParts().params.get('q')||'');
let groups=$state([]),loading=$state(true),seq=0;
let totalAll=$derived(groups.reduce((a,g)=>a+g.total,0));
/* Mismos mapeos que usa cada sección para construir sus tarjetas,
   para que la ficha se abra idéntica desde aquí. */
const mapCod=x=>({id:'cod-'+x.slug,title:x.title,edition:x.edicion&&!/^standard/i.test(x.edicion)?x.edicion+' Edition':x.platform,image:x.image,price:x.price,list:x.precio_lista,
 tag:'Xbox · Código',categoryLabel:'Xbox',delivery:'Se entrega en código',region:x.platform,desc:x.generos||x.platform,sec:'xbox',copyLink:true,tags:[x.platform,'Código']});
const mapCta=x=>({id:'cta-'+x.slug,title:x.title,image:x.image,price:x.venta_mxn,
 list:x.mx&&x.mx>x.venta_mxn?x.mx:null,from:true,tag:'Xbox Cuentas',categoryLabel:'Xbox Cuentas',
 delivery:'Se entrega en cuenta nueva',desc:x.platform,cuenta:true,sec:'cuentas',copyLink:true,tags:[x.platform,'Cuenta nueva']});
const base=t=>{const x=t.replace(/^(Perfil|Cuenta)\s+/i,'').split(/[ ·—-]/)[0];return x==='IG'?'Instagram':x};
function mapProd(p,cat,label,i){const opts=(p.options||[]).filter(o=>o.price>0);
 /* Mismo criterio que la sección (Productos.svelte): el precio de
    la tarjeta es el MÍNIMO real (minPrice compartido de data.js),
    porque la tarjeta dice «DESDE»; el tachado es el old_price de
    esa variante mínima. */
 const minOpt=opts.reduce((a,o)=>!a||o.price<a.price?o:a,null);
 const variants=[...new Set(opts.map(o=>o.name.split(/[·-]/)[0].trim()).filter(Boolean))].slice(0,3);
 /* Foto: la propia de la fila (products.image, la del panel) manda
    sobre el patrón por título; COINS ('gaming') queda fuera: usa
    siempre su arte fijo por moneda vía serviceImage. */
 return{id:cat+'-'+p.id,title:p.title,service:base(p.title),image:cat==='gaming'?serviceImage(cat,p.title):productImage(cat,p.title,p.image),fallbackImage:serviceFallback(cat),watermark:true,
  price:minPrice(p),list:minOpt?.old_price||null,from:opts.length>1,
  tag:label,categoryLabel:label,options:opts,desc:p.description,
  refill:p.refill||'',delivery:cat==='redes'?'Entrega a tu usuario o enlace':cat==='streaming'?'Perfil o cuenta · ver variantes':'Entrega digital · ver variantes',
  region:cat==='redes'?'Global':'México / global según variante',
  tags:cat==='redes'?[]:variants,badge:p.soldout?'Agotado':(p.badge||'Disponible'),
  fit:'contain',soldout:p.soldout,order:i,cta:'Ver opciones'}}
const PCATS=[['gaming','COINS','coins'],['streaming','Streaming','streaming'],['software','Software','software'],['redes','Redes','redes']];
/* Actas Gob (127 trámites) no vive en products: mismo mapeo y mismos
   ids (acta-<índice global>) que la sección, con el precio editable
   de vg_actas_precios mandando sobre el base, igual que allá. Desde
   v38 la coincidencia es por palabras sin acentos (matchSearch, la
   misma del resto del buscador), no la frase contigua. */
function actasGroup(plan,overrides){
 let i=-1;const items=[];
 for(const g of ACTAS_GRUPOS)for(const x of g.items){i++;
  if(!matchSearch(searchPrep(x.n),plan))continue;
  const precio=overrides[x.n.toUpperCase()]??x.p;
  items.push({id:'acta-'+i,title:x.n,price:precio||0,tag:'Actas Gob',categoryLabel:g.label,
   delivery:'Entrega digital · 3 a 8 horas hábiles',region:'México',
   desc:!precio?'Precio por confirmar en el chat de tu cuenta':(esActaClon(x.n)?ACTA_CLON_DESC:'Trámite oficial sin salir de casa. Revisa que tus datos estén exactos antes de pagar.'),
   image:'/servicios/actas-'+g.id+'.webp',fallbackImage:'/servicios/actas-actas.webp',watermark:true,fit:'contain',badge:!precio?'Por confirmar':(esActaClon(x.n)?ACTA_CLON_BADGE:'Disponible'),
   tags:[g.label],soldout:!precio,cta:precio?'Comprar':'Precio por confirmar',order:i})}
 return items.length?{key:'actas',label:'Actas Gob',secLabel:'Actas Gob',sec:'actas',grid:'g4',total:items.length,items}:null}
async function run(){
 const my=++seq,s=q.trim();
 groups=[];
 if(s.length<2){loading=false;return}
 loading=true;
 const enc=encodeURIComponent(s),planQ=queryPlan(s);
 /* Juegos primero (es el uso que pidió Miguel): se pintan en
    cuanto llegan, sin esperar a los catálogos de servicios. Desde
    v38 salen del índice local del catálogo completo (data.js):
    coincidencia por palabras sin acentos ni puntuación, con el
    total real de coincidencias y las primeras LIM tarjetas por
    precio, como antes. Si el índice no pudo bajar, se cae a las
    consultas ilike de antes para no dejar la vista sin juegos. */
 const out=[];
 const idx=await searchIndexFull().catch(()=>null);
 if(my!==seq)return;
 if(idx){
  const r=runSearch(idx,s);
  if(r.cod.length)out.push({key:'cod',label:'Xbox One / Series — Código',secLabel:'Xbox One / Series',sec:'xbox',grid:'g6',total:r.cod.length,items:r.cod.slice(0,LIM).map(mapCod)});
  if(r.cta.length)out.push({key:'cta',label:'Xbox Cuentas — Cuenta nueva',secLabel:'Xbox Cuentas',sec:'cuentas',grid:'g6',total:r.cta.length,items:r.cta.slice(0,LIM).map(mapCta)});
 }else{
  const [cod,cta]=await Promise.allSettled([
   supaCount('vg_xbox_games',`select=slug,title,edicion,platform,price,precio_lista,image,generos&status=eq.active&title=ilike.*${enc}*&order=price.asc,slug.asc&limit=${LIM}`),
   supaCount('vg_xbox_tr',`select=slug,title,image,venta_mxn,mx,platform&status=eq.active&title=ilike.*${enc}*&order=venta_mxn.asc,slug.asc&limit=${LIM}`)]);
  if(my!==seq)return;
  if(cod.status==='fulfilled'&&cod.value.rows.length)out.push({key:'cod',label:'Xbox One / Series — Código',secLabel:'Xbox One / Series',sec:'xbox',grid:'g6',total:cod.value.total,items:cod.value.rows.map(mapCod)});
  if(cta.status==='fulfilled'&&cta.value.rows.length)out.push({key:'cta',label:'Xbox Cuentas — Cuenta nueva',secLabel:'Xbox Cuentas',sec:'cuentas',grid:'g6',total:cta.value.total,items:cta.value.rows.map(mapCta)});
 }
 groups=out;loading=false;
 const [prods,actPrecios]=await Promise.all([Promise.allSettled(PCATS.map(([cat])=>products(cat))),
  supa('vg_actas_precios','select=tramite,precio&limit=300').catch(()=>[])]);
 if(my!==seq)return;
 const extra=[];
 prods.forEach((r,i)=>{if(r.status!=='fulfilled')return;const [cat,label,sec]=PCATS[i];
  const rows=r.value.filter(p=>matchSearch(searchPrep(p.title),planQ));
  if(rows.length)extra.push({key:cat,label,secLabel:label,sec,grid:'g5',total:rows.length,items:rows.map((p,j)=>mapProd(p,cat,label,j))})});
 const ov={};for(const r of actPrecios||[])if(r.precio>0)ov[String(r.tramite).toUpperCase()]=r.precio;
 const ag=actasGroup(planQ,ov);if(ag)extra.push(ag);
 groups=[...out,...extra];
}
function verTodos(g){
 if(g.sec==='coins'){go?.('coins');return}
 location.hash=g.sec+'?q='+encodeURIComponent(q.trim());
}
/* Si el cliente busca OTRA cosa desde el encabezado estando ya en
   esta vista, el hash cambia solo en la q: App no recarga la
   sección (es la misma), así que la vista se re-aplica sola, como
   hacen Xbox y Cuentas con sus filtros. */
onMount(()=>{const h=()=>{const hp=hashParts();if(hp.sec!=='buscar')return;
 const nq=hp.params.get('q')||'';if(nq!==q){q=nq;window.scrollTo({top:0});run()}};
 addEventListener('hashchange',h);return()=>removeEventListener('hashchange',h)});
run();
</script>
<div class="section-main sr">
 <div class="sr-head">
  <h1>Resultados para “{q}”</h1>
  {#if groups.length}<p class="sr-sub"><b>{totalAll.toLocaleString('es-MX')}</b> resultado{totalAll===1?'':'s'} en {groups.length} secci{groups.length===1?'ón':'ones'}</p>{/if}
 </div>
 {#if loading&&!groups.length}
  <div class="grid g6" aria-busy="true" aria-label="Buscando">{#each Array(6) as _}<div class="card skeleton"><div class="cover"></div><div class="body"><span class="sk-line"></span><span class="sk-line short"></span></div></div>{/each}</div>
 {:else if !groups.length}
  <div class="empty"><p>Sin resultados para “{q}”.</p><p class="sr-tip">Revisa la ortografía o prueba con el nombre del juego o servicio, por ejemplo “Gears of War” o “Netflix”.</p></div>
 {:else}
  {#each groups as g (g.key)}
   <section class="sr-group" data-group={g.key}>
    <div class="sr-ghead"><h2>{g.label}</h2><span class="sr-count">{g.total.toLocaleString('es-MX')}</span><button class="sr-all" onclick={()=>verTodos(g)}>Ver todos en {g.secLabel} →</button></div>
    <div class="grid {g.grid}">{#each g.items as item (item.id)}<Card {item} {onopen} {onbuy}/>{/each}</div>
    {#if g.total>g.items.length}<p class="sr-more">Mostrando los primeros {g.items.length} de {g.total.toLocaleString('es-MX')} · <button class="sr-all sr-inline" onclick={()=>verTodos(g)}>Ver todos en {g.secLabel} →</button></p>{/if}
   </section>
  {/each}
 {/if}
</div>
<style>
.sr-head h1{font-size:clamp(24px,3.4vw,36px);margin:6px 0 2px}
.sr-sub{color:var(--mut);margin:0 0 8px}
.sr-sub b{color:#fff}
.sr-group{margin:26px 0 8px}
.sr-ghead{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px}
.sr-ghead h2{font-size:20px;margin:0}
.sr-count{background:#23263a;border:1px solid var(--line);color:#cfd6f2;border-radius:999px;padding:2px 10px;font-size:12.5px;font-weight:800}
.sr-all{margin-left:auto;background:none;border:0;color:var(--mint);font-weight:800;font-size:14.5px;cursor:pointer;padding:6px 2px}
.sr-all:hover{text-decoration:underline}
.sr-inline{margin-left:0;padding:0;font-size:inherit}
.sr-more{color:var(--mut);margin:12px 0 0}
.sr-tip{color:var(--mut)}
@media (max-width:640px){.sr-all{margin-left:0}.sr-ghead{gap:8px}}
</style>
