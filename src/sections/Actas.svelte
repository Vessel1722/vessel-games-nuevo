<script>
import {supa,searchPrep,queryPlan,matchSearch} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';
import {ACTAS_GRUPOS,ACTAS_TOTAL,esActaClon,ACTA_CLON_BADGE,ACTA_CLON_DESC} from '../actas-data.js';
import {hashParts} from '../urlstate.js';
let {onopen,onbuy}= $props();
/* Llegada desde el buscador general (#actas?q=curp): la q siembra el
   buscador de la sección, como ya hacen Xbox/Cuentas/Productos. Si el
   cliente busca otro trámite estando ya aquí, el hash cambia solo en
   la q y se re-aplica sin remontar. */
const qParam=()=>{const h=hashParts();return h.sec==='actas'?(h.params.get('q')||''):''};
let q=$state(qParam()),grupo=$state(''),items=$state([]),preset=$state(0),sort=$state('rec');
addEventListener('hashchange',()=>{const n=qParam();if(n&&n!==q)q=n});
let fOpen=$state(false);let fAct=$derived(((grupo)?1:0)+(preset?1:0)+(sort!=='rec'?1:0));
/* 127 trámites como Prueba1; vg_actas_precios (editable en panel)
   manda sobre el precio base cuando trae fila para ese trámite. */
const base=ACTAS_GRUPOS.flatMap(g=>g.items.map(x=>({title:x.n,price:x.p,grupo:g.label,grupoId:g.id,tipo:x.t})));
function pintar(overrides={}){
 items=base.map((x,i)=>{const precio=overrides[x.title.toUpperCase()]??x.price;
  return{id:'acta-'+i,title:x.title,_sp:searchPrep(x.title),price:precio||0,tag:'Actas Gob',categoryLabel:x.grupo,
   delivery:'Entrega digital · 3 a 8 horas hábiles',region:'México',
   desc:!precio?'Precio por confirmar en el chat de tu cuenta':(esActaClon(x.title)?ACTA_CLON_DESC:'Trámite oficial sin salir de casa. Revisa que tus datos estén exactos antes de pagar.'),
   image:'/servicios/actas-'+x.grupoId+'.webp',fallbackImage:'/servicios/actas-actas.webp',watermark:true,fit:'contain',badge:!precio?'Por confirmar':(esActaClon(x.title)?ACTA_CLON_BADGE:'Disponible'),
   tags:[x.grupo],soldout:!precio,cta:precio?'Comprar':'Precio por confirmar',grupoId:x.grupoId,order:i}});
}
pintar();
supa('vg_actas_precios','select=tramite,precio&limit=300').then(d=>{
 const o={};for(const r of d)if(r.precio>0)o[String(r.tramite).toUpperCase()]=r.precio;
 pintar(o);
}).catch(()=>{});
/* Al escribir en el buscador se busca en TODOS los trámites (127):
   antes el grupo elegido (Actas = 4) limitaba la búsqueda y «CURP»
   daba 0 resultados aunque sí existe el trámite. */
/* Búsqueda v43: mismo sistema del buscador general (data.js) —
   por palabras en cualquier orden, sin acentos ni puntuación.
   Antes era un includes() sin acentos pero de frase contigua:
   «defuncion» ya salía, pero «acta defuncion» en otro orden o con
   signos no. */
let plan=$derived(q?queryPlan(q):null);
let view=$derived(items.filter(x=>((q||!grupo||x.grupoId===grupo))&&(!plan||!plan.groups.length||matchSearch(x._sp,plan))&&(!preset||(x.price>0&&x.price<=preset)))
 .sort((a,b)=>sort==='menor'?(a.price||1e9)-(b.price||1e9):sort==='mayor'?b.price-a.price:sort==='nombre'?a.title.localeCompare(b.title):a.order-b.order));
function limpiar(){q='';grupo='';preset=0;sort='rec'}
</script>
<div class="layout section-layout">
 <button class="side-toggle" aria-expanded={fOpen} onclick={()=>fOpen=!fOpen}><span>🔎 Filtros{#if fAct}<em>{fAct}</em>{/if}</span><span class="st-chev">{fOpen?'▴':'▾'}</span></button>
 <aside class="side" class:open={fOpen}>
  <h3>Trámites</h3>
  <button class:on={!grupo} onclick={()=>grupo=''}><span>Todos</span><em>{ACTAS_TOTAL}</em></button>
  {#each ACTAS_GRUPOS as g}
   <button class:on={grupo===g.id} onclick={()=>grupo=g.id}><span>{g.tab||g.label}</span><em>{g.items.length}</em></button>{/each}
  <h3>Precio</h3>
  {#each [[0,'Todos'],[100,'Hasta $100'],[300,'Hasta $300'],[500,'Hasta $500'],[1000,'Hasta $1,000']] as [v,l]}
   <button class:on={preset===v} onclick={()=>preset=v}><span>{l}</span><em>{v?items.filter(x=>(!grupo||x.grupoId===grupo)&&x.price>0&&x.price<=v).length:items.filter(x=>!grupo||x.grupoId===grupo).length}</em></button>{/each}
  <h3>Orden</h3>
  {#each [['rec','Recomendado'],['menor','Precio menor'],['mayor','Precio mayor'],['nombre','Nombre A-Z']] as [v,l]}
   <button class:on={sort===v} onclick={()=>sort=v}><span>{l}</span></button>{/each}
  <button class="clear" onclick={limpiar}>Limpiar filtros</button>
  <button class="side-done" onclick={()=>fOpen=false}>Ver resultados</button>
 </aside>
 <div class="section-main">
  <Banner title="Actas Gob" icon="📄" sub="Actas, CURP, RFC y trámites oficiales sin salir de casa." line="Nacimiento · Matrimonio · Defunción · CURP" benefits={["Entrega 3 a 8 horas hábiles"]} color="#f59e0b" img="/pose-actas.webp" sec="actas" pill="ACTAS GOB"/>
  <div class="actas-notices">
   <p><b>Datos exactos:</b> revisa nombre, CURP y datos del trámite antes de pagar; un dato mal escrito puede retrasar la entrega.</p>
   <p><b>Entrega:</b> estimada de 3 a 8 horas hábiles según el trámite y la disponibilidad del sistema.</p>
  </div>
  <div class="tools results-head"><input placeholder="Buscar trámite…" bind:value={q} aria-label="Buscar trámite"><span class="count"><b>{view.length}</b> de {ACTAS_TOTAL} trámites</span></div>
  <div class="group-rail" aria-label="Grupos de trámites">
   <button class:on={!grupo} onclick={()=>grupo=''}>Todos <em>{ACTAS_TOTAL}</em></button>
   {#each ACTAS_GRUPOS as g}<button class:on={grupo===g.id} onclick={()=>grupo=g.id}>{g.tab||g.label} <em>{g.items.length}</em></button>{/each}
  </div>
  <div class="grid g4">{#each view as item (item.id)}<Card {item} {onopen} {onbuy}/>{/each}</div>
  {#if !view.length}<div class="empty"><p>Sin resultados con esos filtros.</p><button class="cta" onclick={limpiar}>Limpiar filtros</button></div>{/if}
 </div>
</div>
