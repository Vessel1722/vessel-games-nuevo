<script>
import {supa} from '../data.js';import Card from '../Card.svelte';import Banner from '../Banner.svelte';
let {onopen}= $props();let q=$state(''),items=$state([]);
supa('vg_actas_precios','select=tramite,precio&order=tramite.asc&limit=200').then(d=>items=d.map((x,i)=>({id:'acta-'+i,title:x.tramite,price:x.precio,tag:'Actas Gob',categoryLabel:'Actas Gob',delivery:'Entrega digital',desc:'Trámite oficial sin salir de casa',image:''})));
let view=$derived(items.filter(x=>!q||x.title.toLowerCase().includes(q.toLowerCase())));
</script>
<Banner title="Actas Gob" icon="📄" sub="Actas, CURP, RFC y trámites oficiales sin salir de casa." line="Nacimiento · Matrimonio · Defunción · CURP" benefits={["Entrega 3 a 8 horas hábiles"]} color="#f59e0b" img="/pose-actas.webp" sec="actas" count={items.length?items.length+" trámites":""}/>
<div class="tools"><input placeholder="Buscar trámite…" bind:value={q}><span>{view.length} trámites</span></div>
<div class="grid g6">{#each view as item}<Card {item} {onopen}/>{/each}</div>
