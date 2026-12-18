<script>
import {products,minPrice} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';
let {cat,title,sub,color,onopen}= $props();let q=$state(''),max=$state(0),sort=$state('rec'),items=$state([]),err=$state('');
$effect(()=>{products(cat).then(d=>items=d.map(p=>({id:cat+'-'+p.id,title:p.title,image:p.image,price:minPrice(p),from:(p.options||[]).length>1,tag:title,options:p.options,desc:p.description}))).catch(e=>err='No se pudo cargar: '+e.message)});
let view=$derived(items.filter(x=>(!q||x.title.toLowerCase().includes(q.toLowerCase()))&&(!max||x.price<=max)).sort((a,b)=>sort==='menor'?a.price-b.price:sort==='mayor'?b.price-a.price:0));
</script>
<Banner {title} {sub} {color}/>
<div class="tools"><input placeholder="Buscar…" bind:value={q}><select bind:value={max}><option value="0">Todos los precios</option><option value="100">Hasta $100</option><option value="300">Hasta $300</option><option value="500">Hasta $500</option></select>
<select bind:value={sort}><option value="rec">Recomendado</option><option value="menor">Precio menor</option><option value="mayor">Precio mayor</option></select><span>{view.length} productos</span></div>
{#if err}<p class="err">{err}</p>{:else if !items.length}<p>Cargando…</p>{:else if !view.length}<p>Sin resultados.</p>{/if}
<div class="grid">{#each view as item (item.id)}<Card {item} {onopen}/>{/each}</div>
