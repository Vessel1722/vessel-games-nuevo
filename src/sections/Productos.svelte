<script>
import {products,minPrice} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';
let {cat,title,sub,line,benefits,color,img,onopen,sec=''}= $props();
let q=$state(''),min=$state(''),max=$state(''),preset=$state(0),sort=$state('rec'),serv=$state(''),list=$state(false),items=$state([]),err=$state(''),loaded=$state(false);
const base=t=>t.replace(/^(Perfil|Cuenta)\s+/i,'').split(/[ ·—-]/)[0];
$effect(()=>{loaded=false;items=[];serv='';q='';min='';max='';preset=0;sort='rec';
 products(cat).then(d=>{
  if(cat==='streaming'){
   /* Como la actual: cada opción es una tarjeta (57 en total hoy):
      opciones activas + variantes + filas de products_admin. */
   items=d.flatMap(p=>{
    const opts=(p.options||[]).filter(o=>o.price>0);
    const cards=(p.active===false||p.adminExtra)?opts.slice(0,1):opts;
    return cards.map(o=>({id:`streaming-${p.id}-${o.name}`,title:p.title+' · '+o.name,service:base(p.title),image:p.image,price:o.price,list:o.old_price,from:false,tag:'STREAMING',options:opts,desc:p.description,badge:p.badge,fit:'contain',soldout:p.soldout}));
   });
  }else{
   items=d.map(p=>({id:cat+'-'+p.id,title:p.title,service:base(p.title),image:p.image,price:minPrice(p),from:(p.options||[]).filter(o=>o.price>0).length>1,tag:title,options:(p.options||[]).filter(o=>o.price>0),desc:p.description,badge:p.badge,soldout:p.soldout}));
  }
  loaded=true}).catch(e=>err='No se pudo cargar: '+e.message)});
let servicios=$derived([...new Set(items.map(x=>x.service))]);
let servCount=s=>items.filter(x=>x.service===s).length;
let view=$derived(items.filter(x=>(!serv||x.service===serv)&&(!q||x.title.toLowerCase().includes(q.toLowerCase()))&&(!min||x.price>=+min)&&(!max||x.price<=+max)&&(!preset||x.price<=preset))
 .sort((a,b)=>sort==='menor'?a.price-b.price:sort==='mayor'?b.price-a.price:sort==='nombre'?a.title.localeCompare(b.title):0));
function limpiar(){q='';min='';max='';preset=0;sort='rec';serv=''}
let gridClass=$derived(cat==='streaming'||cat==='software'?'grid g7':'grid g6');
</script>
<Banner {title} {sub} {line} {benefits} {color} {img} {sec} count={loaded?items.length+' productos':''} covers={items.slice(0,3).map(x=>x.image)}/>
<div class="layout">
 <aside class="side">
  <h3>{cat==='redes'?'Red social':'Servicio'}</h3>
  <button class:on={!serv} onclick={()=>serv=''}><span>Todos</span><em>{items.length}</em></button>
  {#each servicios as s}<button class:on={serv===s} onclick={()=>serv=s}><span>{s}</span><em>{servCount(s)}</em></button>{/each}
  <h3>Precio</h3>
  {#each [[0,'Todos los precios'],[100,'Hasta $100'],[300,'Hasta $300'],[500,'Hasta $500'],[1000,'Hasta $1,000']] as [v,l]}
   <button class:on={preset===v} onclick={()=>preset=v}><span>{l}</span><em>{v?items.filter(x=>x.price<=v).length:items.length}</em></button>{/each}
  <div class="range"><label>Desde $<input type="number" min="0" placeholder="0" bind:value={min}></label>
  <label>Hasta $<input type="number" min="0" placeholder="Sin límite" bind:value={max}></label></div>
  <h3>Orden</h3>
  {#each [['rec','Recomendado'],['menor','Precio menor'],['mayor','Precio mayor'],['nombre','Nombre A-Z']] as [v,l]}
   <button class:on={sort===v} onclick={()=>sort=v}><span>{l}</span></button>{/each}
  <button class="clear" onclick={limpiar}>Limpiar filtros</button>
 </aside>
 <div>
  <div class="tools"><input placeholder="Buscar…" bind:value={q}>
   <button class="viewbtn" onclick={()=>list=!list}>{list?'▦ Cuadrícula':'☰ Lista'}</button>
   <span class="count">{view.length} de {items.length} productos</span></div>
  {#if err}<p class="err">{err}</p>{:else if !loaded}<p>Cargando…</p>
  {:else if !view.length}<div class="empty"><p>No encontré productos con esos filtros.</p><button class="cta" onclick={limpiar}>Limpiar filtros</button></div>
  {:else}<div class={gridClass}>{#each view as item (item.id)}<Card {item} {onopen} {list}/>{/each}</div>{/if}
 </div>
</div>
