<script>
import {supaCount} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';import Pager from '../Pager.svelte';
let {onopen}= $props();let q=$state(''),plat=$state(''),max=$state(0),sort=$state('rec'),page=$state(0),items=$state([]),total=$state(0),loading=$state(false),gridEl;
const plats=[['','Todos'],['Clásico','Xbox Clásico'],['Xbox 360','Xbox 360'],['Xbox One','Xbox One'],['Xbox Series','Xbox Series']];
async function load(reset=true){if(reset)page=0;loading=true;let f='select=slug,title,image,venta_mxn,platform&status=eq.active&limit=50&offset='+(page*50);
f+='&order='+(sort==='menor'?'venta_mxn.asc,slug.asc':sort==='mayor'?'venta_mxn.desc,slug.asc':'title.asc,slug.asc');
if(q)f+=`&title=ilike.*${encodeURIComponent(q)}*`;if(max)f+=`&venta_mxn=lte.${max}`;
if(plat==='Xbox One'||plat==='Xbox Series')f+=`&platform=ilike.*${plat.split(' ')[1]}*`;else if(plat)f+=`&platform=eq.${encodeURIComponent(plat)}`;
try{const d=await supaCount('vg_xbox_tr',f);total=d.total;const m=d.rows.map(x=>({id:'cta-'+x.slug,title:x.title,image:x.image,price:x.venta_mxn,tag:x.platform+' · CUENTA NUEVA',cuenta:true}));items=m}catch(e){console.error(e)}finally{loading=false}}
function goPage(n){page=n;load(false);gridEl?.scrollIntoView({behavior:'smooth',block:'start'})}
let t;function later(){clearTimeout(t);t=setTimeout(()=>load(),300)}load();
</script>
<Banner title="XBOX CUENTAS" sub="Juegos en cuenta nueva, solo para ti. Arma tu combo y ahorra." line="Xbox Clásico · Xbox 360 · Xbox One · Xbox Series" benefits={["Cuenta nueva","Entrega inmediata"]} color="#a855f7" img="/pose-cuentas.webp" note="COMPRA MÍNIMA $200 MXN EN ESTA SECCIÓN"/>
<div class="layout"><aside class="side"><h3>Plataforma</h3>{#each plats as [v,l]}<button class:on={plat===v} onclick={()=>{plat=v;load()}}>{l}</button>{/each}
<h3>Precio</h3>{#each [[0,'Todos'],[100,'Hasta $100'],[300,'Hasta $300'],[500,'Hasta $500']] as [v,l]}<button class:on={max===v} onclick={()=>{max=v;load()}}>{l}</button>{/each}</aside>
<div><div class="tools" bind:this={gridEl}><input placeholder="Buscar juego…" bind:value={q} oninput={later}>
<select bind:value={sort} onchange={()=>load()}><option value="rec">Recomendado</option><option value="menor">Precio menor</option><option value="mayor">Precio mayor</option></select><span>{total.toLocaleString('es-MX')} juegos</span></div>
<div class="grid">{#each items as item (item.id)}<Card {item} {onopen}/>{/each}</div>
{#if loading}<p>Cargando…</p>{:else if !items.length}<div class="empty">Sin resultados.</div>{/if}<Pager {page} {total} onpage={goPage}/></div></div>
