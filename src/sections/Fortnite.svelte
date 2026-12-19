<script>
import {getJSON} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';
let {onopen}= $props();let q=$state(''),items=$state([]),err=$state('');
getJSON('https://fortnite-api.com/v2/shop').then(d=>{const e=d.data?.entries||[];items=e.filter(x=>x.finalPrice).map((x,i)=>{const b=x.brItems?.[0]||x.bundle;return{id:'fn-'+i,title:x.bundle?.name||b?.name||'Fortnite',image:b?.images?.featured||b?.images?.icon||'',price:Math.round(x.finalPrice*0.12),tag:'Fortnite',categoryLabel:'Fortnite',delivery:'Regalo a tu cuenta de Epic',desc:(x.finalPrice).toLocaleString()+' pavos · tienda del día'}})}).catch(e=>err=e.message);
let view=$derived(items.filter(x=>!q||x.title.toLowerCase().includes(q.toLowerCase())).slice(0,48));
</script>
<Banner title="Fortnite" icon="🎯" sub="Skins, lotes y pases de la tienda del día, directo a tu cuenta." line="Tienda del día · Pavos" benefits={["Entrega inmediata"]} color="#38bdf8" img="/pose-fortnite.webp" sec="fortnite" count={items.length?items.length+" artículos":""} covers={items.slice(0,3).map(x=>x.image)}/>
<div class="tools"><input placeholder="Buscar…" bind:value={q}>{#if items.length}<span>{items.length} artículos</span>{/if}</div>
{#if err}<p class="err">No se pudo cargar Fortnite.</p>{/if}
<div class="grid g6">{#each view as item}<Card {item} {onopen}/>{/each}</div>
