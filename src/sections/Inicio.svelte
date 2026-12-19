<script>
import {supa,supaCount,mxn,addCart} from '../data.js';import Card from '../Card.svelte';
let {onopen,go}= $props();let ofertas=$state([]),cuentas=$state([]),gp=$state([]),slide=$state(0);
/* Hero GTA VI + Office: mismos precios que la oferta en producción
   (verificados 2026-12-18 en vesselgames.xyz). Si la vigilancia sube
   GTA VI en producción, actualizar aquí también. Office $120 es solo
   precio de esta oferta; en Software sigue $285. */
const hero=[
 {id:'hero-gta-vi',title:'Grand Theft Auto VI',sub:'Xbox Series X|S · SE ENTREGA EN CÓDIGO',price:1350,list:1499,image:'/gta-vi-hero.jpg',tag:'SE ENTREGA EN CÓDIGO'},
 {id:'hero-office',title:'Office 365 · 12 meses',sub:'Precio especial solo en esta oferta',price:120,list:285,image:'/office-hero.jpg',tag:'OFERTA'}];
setInterval(()=>slide=(slide+1)%hero.length,6000);
supa('vg_xbox_games','select=slug,title,image,price,precio_lista&status=eq.active&price=lte.300&order=price.asc,slug.asc&limit=12').then(d=>ofertas=d.map(x=>({id:'cod-'+x.slug,title:x.title,image:x.image,price:x.price,list:x.precio_lista,tag:'SE ENTREGA EN CÓDIGO'}))).catch(()=>{});
/* Xbox Cuentas: 12 por día rotando (no siempre los mismos). */
(async()=>{try{
 const q='select=slug,title,image,venta_mxn,platform&status=eq.active&order=venta_mxn.asc';
 const {total}=await supaCount('vg_xbox_tr',q+'&limit=1');
 const dia=Math.floor(Date.now()/864e5),off=total>12?(dia*12)%(total-12):0;
 const d=await supa('vg_xbox_tr',q+`&limit=12&offset=${off}`);
 cuentas=d.map(x=>({id:'cta-'+x.slug,title:x.title,image:x.image,price:x.venta_mxn,tag:'SE ENTREGA EN CUENTA NUEVA',cuenta:true}));
}catch{}})();
/* Game Pass Trial/Personal: misma fuente que edita el panel
   (api/gamepass-precios). Si no responde, no se muestra nada:
   nunca un precio inventado. */
fetch('/api/gamepass-precios').then(r=>r.ok?r.json():null).then(d=>{
 const nom={trial:'Game Pass Ultimate · Trial (cuentas nuevas)',personal:'Game Pass Ultimate · Personal (no acumulable)'};
 gp=(d?.productos||[]).filter(p=>p.estado==='activo'&&nom[p.tipo])
  .map(p=>({id:'gp-'+p.tipo,title:nom[p.tipo],price:p.precio_venta,list:p.xbox_precio,tag:'SE ENTREGA EN CUENTA NUEVA',cuenta:true,image:'/gamepass.jpg'}));
}).catch(()=>{});
</script>
<section class="hero"><div><h1>TU PRÓXIMA PARTIDA<br><b>EMPIEZA AQUÍ</b></h1><p>Juegos Xbox, diamantes, streaming, actas y redes. Precios en MXN.</p>
<button class="cta" onclick={()=>go('cuentas')}>Ver Xbox Cuentas</button></div><img src="/vesselito.webp" alt="Vesselito" width="260" height="260"></section>
<section class="hero-oferta">
 {#each hero as h,i}{#if i===slide}
 <button class="hero-card" onclick={()=>onopen(h)}>
  <img src={h.image} alt={h.title}>
  <span class="hero-txt"><small>{h.sub}</small><strong>{h.title}</strong>
  <span class="price"><span class="amt">{mxn(h.price)}</span><s>{mxn(h.list)}</s></span>
  <span class="add">Ver oferta</span></span>
 </button>{/if}{/each}
 <div class="dots">{#each hero as _,i}<button class:on={i===slide} aria-label="Oferta {i+1}" onclick={()=>slide=i}></button>{/each}</div>
</section>
{#if gp.length}<h2 class="sec">Game Pass Ultimate <small>cuenta nueva</small></h2>
<div class="grid gp">{#each gp as item}<Card {item} {onopen}/>{/each}</div>{/if}
<h2 class="sec">Ofertas destacadas <small>código hasta $300 MXN</small></h2><div class="grid">{#each ofertas as item}<Card {item} {onopen}/>{/each}</div>
<h2 class="sec">Xbox Cuentas <small>cuenta nueva · rotan cada día</small></h2><div class="grid">{#each cuentas as item}<Card {item} {onopen}/>{/each}</div>
