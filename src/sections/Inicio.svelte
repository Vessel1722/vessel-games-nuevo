<script>
import {supa} from '../data.js';import Card from '../Card.svelte';
let {onopen,go}= $props();let ofertas=$state([]),cuentas=$state([]);
supa('vg_xbox_games','select=slug,title,image,price,precio_lista&status=eq.active&price=lte.300&order=price.asc&limit=12').then(d=>ofertas=d.map(x=>({id:'cod-'+x.slug,title:x.title,image:x.image,price:x.price,list:x.precio_lista,tag:'SE ENTREGA EN CÓDIGO'}))).catch(()=>{});
supa('vg_xbox_tr','select=slug,title,image,venta_mxn,platform&status=eq.active&order=title.asc&limit=12').then(d=>cuentas=d.map(x=>({id:'cta-'+x.slug,title:x.title,image:x.image,price:x.venta_mxn,tag:'SE ENTREGA EN CUENTA NUEVA',cuenta:true}))).catch(()=>{});
</script>
<section class="hero"><div><h1>TU PRÓXIMA PARTIDA<br>EMPIEZA AQUÍ</h1><p>Juegos Xbox, diamantes, streaming, actas y redes. Precios en MXN.</p>
<button class="cta" onclick={()=>go('cuentas')}>Ver Xbox Cuentas</button></div><img src="/vesselito.webp" alt="Vesselito" width="260" height="260"></section>
<h2>Ofertas destacadas <small>código hasta $300 MXN</small></h2><div class="grid">{#each ofertas as item}<Card {item} {onopen}/>{/each}</div>
<h2>Xbox Cuentas <small>cuenta nueva</small></h2><div class="grid">{#each cuentas as item}<Card {item} {onopen}/>{/each}</div>
