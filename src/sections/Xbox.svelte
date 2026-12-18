<script>
import {supa} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';
let {onopen}= $props();let q=$state(''),plat=$state(''),max=$state(0),page=$state(0),items=$state([]),loading=$state(false);
async function load(reset=true){if(reset)page=0;loading=true;let f='select=slug,title,edicion,platform,price,precio_lista,image&status=eq.active&order=price.asc&limit=24&offset='+(page*24);
if(q)f+=`&title=ilike.*${encodeURIComponent(q)}*`;if(max)f+=`&price=lte.${max}`;if(plat)f+=`&platform=ilike.*${plat}*`;
try{const d=await supa('vg_xbox_games',f);const m=d.map(x=>({id:'cod-'+x.slug,title:x.title+(x.edicion&&x.edicion!=='Standard'?' — '+x.edicion:''),image:x.image,price:x.price,list:x.precio_lista,tag:x.platform+' · CÓDIGO'}));items=reset?m:[...items,...m]}catch(e){console.error(e)}finally{loading=false}}
let t;function later(){clearTimeout(t);t=setTimeout(()=>load(),300)}load();
</script>
<Banner title="XBOX ONE / SERIES" sub="Juegos en código · Entrega inmediata" color="#22c55e"/>
<div class="layout"><aside><h3>Plataforma</h3>{#each [['','Todos'],['One','Xbox One'],['Series','Xbox Series']] as [v,l]}<button class:on={plat===v} onclick={()=>{plat=v;load()}}>{l}</button>{/each}
<h3>Precio</h3>{#each [[0,'Todos'],[100,'Hasta $100'],[300,'Hasta $300'],[500,'Hasta $500']] as [v,l]}<button class:on={max===v} onclick={()=>{max=v;load()}}>{l}</button>{/each}</aside>
<div><div class="tools"><input placeholder="Buscar juego…" bind:value={q} oninput={later}></div>
<div class="grid">{#each items as item (item.id)}<Card {item} {onopen}/>{/each}</div>
{#if !loading&&!items.length}<p>Sin resultados.</p>{/if}<button class="more" disabled={loading} onclick={()=>{page++;load(false)}}>{loading?'Cargando…':'Cargar más'}</button></div></div>
