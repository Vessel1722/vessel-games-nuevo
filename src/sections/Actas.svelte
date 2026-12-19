<script>
import {supa} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';
import {ACTAS_GRUPOS,ACTAS_TOTAL} from '../actas-data.js';
let {onopen}= $props();let q=$state(''),grupo=$state(''),items=$state([]);
/* 127 trámites como Prueba1; vg_actas_precios (editable en panel)
   manda sobre el precio base cuando trae fila para ese trámite. */
const base=ACTAS_GRUPOS.flatMap(g=>g.items.map(x=>({title:x.n,price:x.p,grupo:g.label,grupoId:g.id})));
function pintar(overrides={}){
 items=base.map((x,i)=>{const precio=overrides[x.title.toUpperCase()]??x.price;
  return{id:'acta-'+i,title:x.title,price:precio||0,tag:'Actas Gob',categoryLabel:x.grupo,
   delivery:'Entrega digital',desc:precio?'Trámite oficial sin salir de casa':'Precio por confirmar en el chat de tu cuenta',
   image:'',soldout:!precio,cta:precio?'Comprar':'Precio por confirmar',grupoId:x.grupoId}});
}
pintar();
supa('vg_actas_precios','select=tramite,precio&limit=300').then(d=>{
 const o={};for(const r of d)if(r.precio>0)o[String(r.tramite).toUpperCase()]=r.precio;
 pintar(o);
}).catch(()=>{});
let view=$derived(items.filter(x=>(!grupo||x.grupoId===grupo)&&(!q||x.title.toLowerCase().includes(q.toLowerCase()))));
</script>
<div class="layout section-layout">
 <aside class="side">
  <h3>Trámites</h3>
  <button class:on={!grupo} onclick={()=>grupo=''}><span>Todos</span><em>{ACTAS_TOTAL}</em></button>
  {#each ACTAS_GRUPOS as g}
   <button class:on={grupo===g.id} onclick={()=>grupo=g.id}><span>{g.tab||g.label}</span><em>{g.items.length}</em></button>{/each}
 </aside>
 <div class="section-main">
  <Banner title="Actas Gob" icon="📄" sub="Actas, CURP, RFC y trámites oficiales sin salir de casa." line="Nacimiento · Matrimonio · Defunción · CURP" benefits={["Entrega 3 a 8 horas hábiles"]} color="#f59e0b" img="/pose-actas.webp" sec="actas" pill="ACTAS GOB" count={ACTAS_TOTAL+" trámites"}/>
  <div class="tools results-head"><input placeholder="Buscar trámite…" bind:value={q} aria-label="Buscar trámite"><span class="count"><b>{view.length}</b> de {ACTAS_TOTAL} trámites</span></div>
  <div class="grid g4">{#each view as item (item.id)}<Card {item} {onopen}/>{/each}</div>
  {#if !view.length}<div class="empty">Sin resultados con esa búsqueda.</div>{/if}
 </div>
</div>
