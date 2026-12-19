<script>
import {products,minPrice} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';
let {cat,title,sub,line,benefits,color,img,onopen}= $props();
let q=$state(''),max=$state(0),sort=$state('rec'),serv=$state(''),list=$state(false),items=$state([]),err=$state(''),loaded=$state(false);
$effect(()=>{loaded=false;items=[];serv='';q='';max=0;sort='rec';
 products(cat).then(d=>{items=d.map(p=>({id:cat+'-'+p.id,title:p.title,image:p.image,price:minPrice(p),from:(p.options||[]).length>1,tag:title,options:p.options,desc:p.description,badge:p.badge,fit:cat==='streaming'?'contain':undefined}));loaded=true}).catch(e=>err='No se pudo cargar: '+e.message)});
let servicios=$derived([...new Set(items.map(x=>x.title.split(/[ ·—-]/)[0]))].slice(0,18));
let view=$derived(items.filter(x=>(!serv||x.title.toLowerCase().startsWith(serv.toLowerCase()))&&(!q||x.title.toLowerCase().includes(q.toLowerCase()))&&(!max||x.price<=max))
 .sort((a,b)=>sort==='menor'?a.price-b.price:sort==='mayor'?b.price-a.price:0));
function limpiar(){q='';max=0;sort='rec';serv=''}
</script>
<Banner {title} {sub} {line} {benefits} {color} {img}/>
<div class="layout">
 <aside class="side"><h3>Servicio</h3>
  <button class:on={!serv} onclick={()=>serv=''}>Todos ({items.length})</button>
  {#each servicios as s}<button class:on={serv===s} onclick={()=>serv=s}>{s}</button>{/each}
  <h3>Precio</h3>
  {#each [[0,'Todos los precios'],[100,'Hasta $100'],[300,'Hasta $300'],[500,'Hasta $500']] as [v,l]}<button class:on={max===v} onclick={()=>max=v}>{l}</button>{/each}
  <button class="clear" onclick={limpiar}>Limpiar filtros</button>
 </aside>
 <div>
  <div class="tools">{#if cat!=='streaming'&&cat!=='software'}<input placeholder="Buscar…" bind:value={q}>{/if}
   <select bind:value={sort}><option value="rec">Recomendado</option><option value="menor">Precio menor</option><option value="mayor">Precio mayor</option></select>
   <button class="viewbtn" onclick={()=>list=!list}>{list?'▦ Cuadrícula':'☰ Lista'}</button>
   <span class="count">{view.length} productos</span></div>
  {#if err}<p class="err">{err}</p>{:else if !loaded}<p>Cargando…</p>
  {:else if !view.length}<div class="empty"><p>No encontré productos con esos filtros.</p><button class="cta" onclick={limpiar}>Limpiar filtros</button></div>
  {:else}<div class="grid">{#each view as item (item.id)}<Card {item} {onopen} {list}/>{/each}</div>{/if}
 </div>
</div>
