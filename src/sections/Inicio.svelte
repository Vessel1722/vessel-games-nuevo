<script>
import {supa,supaCount,products,minPrice,money} from '../data.js';import Card from '../Card.svelte';
let {onopen,go}= $props();
let ofertas=$state([]),cuentas=$state([]),gp=$state([]),slide=$state(0),ff=$state(null),reco=$state([]),ticker=$state([]),cur=$state(0),cuentasTotal=$state(0);
addEventListener('currency',()=>cur++);
/* Hero GTA VI + Office: precios de la oferta en producción. Office $120
   es solo esta oferta; en Software sigue su precio de catálogo. */
const hero=[
 {id:'hero-gta-vi',title:'Grand Theft Auto VI',sub:'Xbox Series X|S · SE ENTREGA EN CÓDIGO',price:1350,list:1499,image:'/gta-vi-hero.jpg',tag:'SE ENTREGA EN CÓDIGO'},
 {id:'hero-office',title:'Office 365 · 12 meses',sub:'Precio especial solo en esta oferta',price:120,list:285,image:'/office-hero.jpg',tag:'OFERTA'}];
const iv=setInterval(()=>slide=(slide+1)%hero.length,6000);
supa('vg_xbox_games','select=slug,title,image,price,precio_lista,platform&status=eq.active&price=lte.300&order=price.asc,slug.asc&limit=12')
 .then(d=>ofertas=d.map(x=>({id:'cod-'+x.slug,title:x.title,image:x.image,price:x.price,list:x.precio_lista,tag:x.platform+' · CÓDIGO'}))).catch(()=>{});
(async()=>{try{
 const q='select=slug,title,image,venta_mxn,platform&status=eq.active&order=venta_mxn.asc,slug.asc';
 const {total}=await supaCount('vg_xbox_tr',q+'&limit=1');cuentasTotal=total;
 const dia=Math.floor(Date.now()/864e5),off=total>12?(dia*12)%(total-12):0;
 const d=await supa('vg_xbox_tr',q+`&limit=12&offset=${off}`);
 cuentas=d.map(x=>({id:'cta-'+x.slug,title:x.title,image:x.image,price:x.venta_mxn,from:true,tag:x.platform+' · CUENTA NUEVA',cuenta:true}));
}catch{}})();
fetch('/api/gamepass-precios').then(r=>r.ok?r.json():null).then(d=>{
 const nom={trial:'Game Pass Ultimate · Trial (cuentas nuevas)',personal:'Game Pass Ultimate · Personal (no acumulable)'};
 gp=(d?.productos||[]).filter(p=>p.estado==='activo'&&nom[p.tipo])
  .map(p=>({id:'gp-'+p.tipo,title:nom[p.tipo],price:p.precio_venta,list:p.xbox_precio,tag:'XBOX CUENTAS',cuenta:true,image:'/gamepass.jpg'}));
}).catch(()=>{});
/* Free Fire (izquierda) y Recomendado 2x2 (derecha), datos reales. */
products('gaming').then(d=>{const p=d.find(x=>x.title.toLowerCase().includes('free fire'));
 if(p)ff={id:'coin-'+p.id,title:'Diamantes Free Fire',image:p.image,price:minPrice(p),from:true,tag:'COINS',options:p.options,desc:'Recarga diamantes al mejor precio, con entrega rápida.'}}).catch(()=>{});
Promise.allSettled([products('streaming'),products('software'),products('redes')]).then(rs=>{
 const all=rs.flatMap(r=>r.status==='fulfilled'?r.value:[]).filter(p=>p.image&&minPrice(p)>0&&!p.soldout);
 const dia=Math.floor(Date.now()/864e5);
 reco=[0,1,2,3].map(i=>all[(dia*4+i*7)%all.length]).filter(Boolean)
  .map(p=>({id:p.category+'-'+p.id,title:p.title,image:p.image,price:minPrice(p),from:true,tag:p.category.toUpperCase(),options:p.options,desc:p.description,fit:p.category==='streaming'?'contain':undefined}));
});
supa('vg_inicio_contenido','select=titulo,orden&tipo=eq.cinta&activo=eq.true&order=orden.asc')
 .then(d=>ticker=d.map(x=>x.titulo)).catch(()=>{});
let cinta=$derived([...ticker.map(t=>t.replace(/1,583/g,cuentasTotal?cuentasTotal.toLocaleString('es-MX'):'miles')),
 'Xbox Cuentas: '+(cuentasTotal?cuentasTotal.toLocaleString('es-MX'):'')+' juegos en cuenta nueva',
 'Entrega estimada de 20 minutos a 2 horas','Precios en MXN · Pago por transferencia, OXXO o Binance Pay']);
</script>
<section class="home-top">
 <aside class="ff-card">
  {#if ff}<button class="ff-media" onclick={()=>onopen(ff)}><img src={ff.image} alt="Diamantes Free Fire"><span>OFERTA ESPECIAL</span></button>
  <div class="ff-body"><small>COINS</small><h2>Diamantes Free Fire</h2><p>Recarga diamantes al mejor precio, con entrega rápida.</p>
  {#key cur}<div class="price"><span class="from">DESDE</span><span class="amt">{money(ff.price)}</span></div>{/key}
  <button class="add" onclick={()=>go('coins')}>Ver diamantes</button></div>
  {:else}<p>Cargando…</p>{/if}
 </aside>
 <div class="carousel">
  {#each hero as h,i}{#if i===slide}
   <button class="hero-card" onclick={()=>onopen(h)}>
    <img src={h.image} alt={h.title}>
    <span class="hero-txt"><small>{h.sub}</small><strong>{h.title}</strong>
    {#key cur}<span class="price"><span class="amt">{money(h.price)}</span><s>{money(h.list)}</s></span>{/key}
    <span class="add">Ver oferta</span></span>
   </button>{/if}{/each}
  <button class="arrow prev" aria-label="Anterior" onclick={()=>slide=(slide+hero.length-1)%hero.length}>‹</button>
  <button class="arrow next" aria-label="Siguiente" onclick={()=>slide=(slide+1)%hero.length}>›</button>
  <div class="dots">{#each hero as _,i}<button class:on={i===slide} aria-label="Oferta {i+1}" onclick={()=>slide=i}></button>{/each}</div>
 </div>
 <aside class="reco"><h3>Recomendado para ti</h3>
  <div class="reco-grid">{#each reco as item (item.id)}<Card {item} {onopen}/>{/each}</div>
 </aside>
</section>
<div class="ticker" aria-hidden="true"><div class="ticker-track">
 {#each [...cinta,...cinta] as t}<span>{t}</span>{/each}
</div></div>
{#if gp.length}<h2 class="sec">Game Pass Ultimate <small>cuenta nueva</small></h2>
<div class="grid g6">{#each gp as item}<Card {item} {onopen}/>{/each}</div>{/if}
<h2 class="sec">Ofertas destacadas <small>juegos en código baratos · hasta $300 MXN · 12 nuevos cada día</small>
 <button class="sec-link" onclick={()=>go('xbox')}>Ver todos los códigos</button></h2>
<div class="grid g6">{#each ofertas as item}<Card {item} {onopen}/>{/each}</div>
<h2 class="sec">Xbox Cuentas <small>cuenta nueva · rotan cada día</small>
 <button class="sec-link" onclick={()=>go('cuentas')}>Ver Xbox Cuentas</button></h2>
<div class="grid g6">{#each cuentas as item}<Card {item} {onopen}/>{/each}</div>
