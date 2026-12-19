<script>
import {supaCount} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';import Pager from '../Pager.svelte';
let {onopen}= $props();let q=$state(''),plat=$state(''),max=$state(0),page=$state(0),items=$state([]),total=$state(0),loading=$state(false),gridEl;
async function load(reset=true){if(reset)page=0;loading=true;let f='select=slug,title,edicion,platform,price,precio_lista,image&status=eq.active&order=price.asc,slug.asc&limit=50&offset='+(page*50);
if(q)f+=`&title=ilike.*${encodeURIComponent(q)}*`;if(max)f+=`&price=lte.${max}`;if(plat)f+=`&platform=ilike.*${plat}*`;
try{const d=await supaCount('vg_xbox_games',f);total=d.total;const m=d.rows.map(x=>({id:'cod-'+x.slug,title:x.title+(x.edicion&&x.edicion!=='Standard'?' — '+x.edicion:''),image:x.image,price:x.price,list:x.precio_lista,tag:x.platform+' · CÓDIGO'}));items=m}catch(e){console.error(e)}finally{loading=false}}
function goPage(n){page=n;load(false);gridEl?.scrollIntoView({behavior:'smooth',block:'start'})}
let t;function later(){clearTimeout(t);t=setTimeout(()=>load(),300)}load();
</script>
<Banner title="XBOX" sub="Juegos Xbox One y Series en código, listos para canjear en tu cuenta." line="Xbox One · Xbox Series X|S" benefits={["Entrega inmediata","Código original"]} color="#22c55e" img="/pose-xbox.webp"/>
<div class="layout"><aside class="side"><h3>Plataforma</h3>{#each [['','Todos'],['One','Xbox One'],['Series','Xbox Series']] as [v,l]}<button class:on={plat===v} onclick={()=>{plat=v;load()}}>{l}</button>{/each}
<h3>Precio</h3>{#each [[0,'Todos'],[100,'Hasta $100'],[300,'Hasta $300'],[500,'Hasta $500']] as [v,l]}<button class:on={max===v} onclick={()=>{max=v;load()}}>{l}</button>{/each}</aside>
<div><div class="tools" bind:this={gridEl}><input placeholder="Buscar juego…" bind:value={q} oninput={later}><span class="count">{total.toLocaleString('es-MX')} juegos</span></div>
<div class="grid">{#each items as item (item.id)}<Card {item} {onopen}/>{/each}</div>
{#if loading}<p>Cargando…</p>{:else if !items.length}<div class="empty">Sin resultados.</div>{/if}<Pager {page} {total} onpage={goPage}/></div></div>
