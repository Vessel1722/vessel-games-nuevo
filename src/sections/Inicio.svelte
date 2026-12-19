<script>
import {supa,supaCount,countOnly,products,minPrice,money} from '../data.js';import {serviceImage} from '../service-images.js';import Card from '../Card.svelte';
let {onopen,go}= $props();
/* Snapshot local: Inicio pinta al instante con la última copia buena
   (sin skeletons, sin contadores en — y sin Recomendado vacío) y los
   datos reales refrescan encima en segundo plano. */
const SNAP_KEY='vg_nuevo_inicio_v3';
const SNAP=(()=>{try{const c=JSON.parse(localStorage.getItem(SNAP_KEY)||'null');
 return c&&Date.now()-c.ts<864e5?c:{}}catch{return{}}})();
let ofertas=$state(SNAP.ofertas||[]),cuentas=$state(SNAP.cuentas||[]),streaming=$state(SNAP.streaming||[]),
 gp=$state(SNAP.gp||[]),slide=$state(0),ff=$state(SNAP.ff||null),reco=$state(SNAP.reco||[]),
 ticker=$state(SNAP.ticker||[]),cur=$state(0),cuentasTotal=$state(SNAP.cuentasTotal||0),counts=$state(SNAP.counts||{});
$effect(()=>{try{localStorage.setItem(SNAP_KEY,JSON.stringify({ts:Date.now(),
 ofertas,cuentas,streaming,gp,ff,reco,ticker,cuentasTotal,counts}))}catch{}});
/* Listener con limpieza al desmontar (patrón de Card/Account): sin
   esto, cada visita a Inicio dejaba un listener global más vivo. */
import {onMount} from 'svelte';
onMount(()=>{const f=()=>cur++;addEventListener('currency',f);return()=>removeEventListener('currency',f)});
/* Hero GTA VI + Office: precios de la oferta en producción. Office $120
   es solo esta oferta; en Software sigue su precio de catálogo. */
const hero=[
 {id:'hero-gta-vi',title:'Grand Theft Auto VI',sub:'Xbox Series X|S · SE ENTREGA EN CÓDIGO',price:1350,list:1499,image:'/gta-vi-hero.jpg',tag:'SE ENTREGA EN CÓDIGO',categoryLabel:'Xbox',delivery:'Se entrega en código',watermark:true,bare:true},
 {id:'hero-office',title:'Office 365 · 12 meses',sub:'Precio especial solo en esta oferta',price:120,list:285,image:'/office-hero.webp',tag:'OFERTA',categoryLabel:'Software',delivery:'Entrega digital',watermark:true,bare:true}];
const iv=setInterval(()=>slide=(slide+1)%hero.length,6000);
import {onDestroy} from 'svelte';onDestroy(()=>clearInterval(iv));
supa('vg_xbox_games','select=slug,title,image,price,precio_lista,platform,generos&status=eq.active&price=lte.300&order=price.asc,slug.asc&limit=60')
 .then(d=>{const map=x=>({id:'cod-'+x.slug,title:x.title,image:x.image,price:x.price,list:x.precio_lista,tag:'Xbox',categoryLabel:'Xbox',delivery:'Se entrega en código',region:x.platform,desc:x.generos||x.platform});
  const pool=d.filter(x=>!/grand theft|office/i.test(x.title));
  const required=['xcom-2-standard','yuoni-standard'].map(slug=>pool.find(x=>x.slug===slug)).filter(Boolean);
  const rest=pool.filter(x=>!required.some(r=>r.slug===x.slug));
  const dia=Math.floor(Date.now()/864e5),start=rest.length>10?(dia*10)%(rest.length-10):0;
  let pick=[...rest.slice(start,start+10),...required];
  ofertas=pick.slice(0,12).map(map)}).catch(()=>{});
(async()=>{try{
 const sel='select=slug,title,image,venta_mxn,mx,platform&status=eq.active&venta_mxn=gte.20&venta_mxn=lte.55&order=mx.desc,venta_mxn.asc,slug.asc';
 const noBundle=x=>!/bundle|paquete|collection|colecci|pack|trilogy|trilog/i.test(x.title);
 const [clas,tre,one]=await Promise.all([
  supa('vg_xbox_tr',sel+'&platform=eq.'+encodeURIComponent('Clásico')+'&limit=30'),
  supa('vg_xbox_tr',sel+'&platform=eq.'+encodeURIComponent('Xbox 360')+'&limit=30'),
  supa('vg_xbox_tr',sel+'&platform=in.('+encodeURIComponent('"Xbox One","Xbox Series","Xbox One / Series"')+')&limit=30')]);
 const mezcla=[];const a=clas.filter(noBundle),b=tre.filter(noBundle),c=one.filter(noBundle);
 for(let i=0;i<6;i++){if(b[i])mezcla.push(b[i]);if(a[i])mezcla.push(a[i])}
 cuentas=[...mezcla,...c].slice(0,12).map(x=>({id:'cta-'+x.slug,title:x.title,image:x.image,price:x.venta_mxn,list:x.mx>x.venta_mxn?x.mx:null,from:true,tag:'Xbox Cuentas',categoryLabel:'Xbox Cuentas',delivery:'Se entrega en cuenta nueva',desc:x.platform,cuenta:true,sec:'cuentas',copyLink:true}));
 const {total}=await supaCount('vg_xbox_tr','select=slug&status=eq.active&limit=1');cuentasTotal=total;
}catch{}})();
/* Fila Streaming agrupada como la sección: 16 productos. */
products('streaming').then(d=>{const rank=p=>/viki/i.test(p.title)?0:/youtube/i.test(p.title)?1:/spotify/i.test(p.title)?2:3;
 streaming=[...d].sort((a,b)=>rank(a)-rank(b)).slice(0,12).map(p=>{const opts=(p.options||[]).filter(o=>o.price>0);
 return{id:'streaming-'+p.id,title:p.title,image:serviceImage('streaming',p.title),price:opts[0]?.price||0,from:opts.length>1,tag:'Streaming',categoryLabel:'Streaming',options:opts,desc:p.description,badge:p.soldout?'Agotado':(p.badge||'Disponible'),fit:'contain',fallbackImage:'/servicios/streaming.webp',watermark:true,soldout:p.soldout,cta:'Ver opciones',delivery:'Perfil o cuenta · ver variantes',tags:[opts[0]?.name].filter(Boolean)}})}).catch(()=>{});
fetch('/api/gamepass-precios').then(r=>r.ok?r.json():null).then(d=>{
 const nom={trial:'Game Pass Ultimate · Trial (cuentas nuevas)',personal:'Game Pass Ultimate · Personal (no acumulable)'};
 gp=(d?.productos||[]).filter(p=>p.estado==='activo'&&nom[p.tipo])
  .map(p=>({id:'gp-'+p.tipo,title:nom[p.tipo],price:p.precio_venta,list:p.xbox_precio,tag:'Game Pass',categoryLabel:'Game Pass',delivery:'Se entrega en cuenta nueva',cuenta:true,image:'/gamepass.webp',watermark:true,desc:'Xbox One / Series · cuenta nueva'}));
}).catch(()=>{});
products('gaming').then(d=>{const p=d.find(x=>x.title.toLowerCase().includes('free fire'));
 if(p)ff={id:'coin-'+p.id,title:'Diamantes Free Fire',image:serviceImage('gaming',p.title),fallbackImage:'/servicios/coins-free-fire.webp',watermark:true,price:minPrice(p),from:true,tag:'Coins',categoryLabel:'Coins',options:p.options,desc:'Recarga diamantes al mejor precio, con entrega rápida.'}}).catch(()=>{});
products('gaming').then(d=>{
 const picks=[['codpoints','CODPoints Warzone'],['halo','Créditos Halo Infinite'],['robux','Robux para Roblox'],['mobile legends','Diamantes Mobile Legends']];
 reco=picks.map(([key,label])=>{const p=d.find(x=>x.title.toLowerCase().includes(key));if(!p)return null;
  const opts=(p.options||[]).filter(o=>o.price>0);
  return{id:'coin-'+p.id,title:label,image:serviceImage('gaming',label),fallbackImage:'/servicios/coins-free-fire.webp',watermark:true,price:Math.min(...opts.map(o=>o.price)),from:true,tag:'COINS',categoryLabel:'COINS',options:opts,desc:key==='codpoints'?'2,400 CP desde $295 MXN · Solo Xbox':p.description,badge:p.badge,cta:'Ver opciones'}}).filter(Boolean);
}).catch(()=>{});
supa('vg_inicio_contenido','select=titulo,orden&tipo=eq.cinta&activo=eq.true&order=orden.asc')
 .then(d=>ticker=d.map(x=>x.titulo)).catch(()=>{});
(async()=>{const [xbox,actas,redes,software]=await Promise.allSettled([
 countOnly('vg_xbox_games','status=eq.active'),
 Promise.resolve(127),
 products('redes').then(d=>d.length),products('software').then(d=>d.length)]);
 counts={xbox:xbox.value||0,actas:actas.value||0,redes:redes.value||0,software:software.value||0};})();
let cinta=$derived([...ticker.map(t=>t.replace(/1,583/g,cuentasTotal?cuentasTotal.toLocaleString('es-MX'):'miles')),
 ...(cuentasTotal?['Xbox Cuentas: '+cuentasTotal.toLocaleString('es-MX')+' juegos en cuenta nueva']:[]),
 'Entrega estimada de 20 minutos a 2 horas','Precios en MXN · Pago por transferencia, OXXO o Binance Pay']
 .filter(t=>t&&t.trim()));
let todoVessel=$derived([
 ['coins','🪙','Coins','7 monedas'],['fortnite','🎯','Fortnite','Tienda del día'],
 ['xbox','🎮','Xbox One / Series',counts.xbox?counts.xbox.toLocaleString('es-MX')+' juegos':'Juegos en código'],
 ['cuentas','👤','Xbox Cuentas',cuentasTotal?cuentasTotal.toLocaleString('es-MX')+' juegos':'Cuenta nueva'],
 ['streaming','🍿','Streaming','16 productos'],['software','💻','Software',(counts.software||16)+' productos'],
 ['actas','📄','Actas Gob','127 trámites'],['redes','📱','Redes',counts.redes?counts.redes+' servicios':'Seguidores y likes'],
 ['xbox','🏆','Game Pass','Código y cuenta nueva'],['coins','💎','Diamantes Free Fire','Recarga por ID'],
 ['coins','🎖️','CODPoints','Warzone · Xbox'],['coins','⛏️','Pavos Fortnite','Regalo a tu cuenta'],
 ['actas','🎓','Certificados','Primaria · Secundaria · Preparatoria'],['actas','🏥','Seguro médico','Alta IMSS y vigencia'],
 ['coins','🎮','Gaming','Monedas y recargas'],['cuentas','🕹️','Xbox Clásicos','Clásico y Xbox 360 en cuenta nueva']]);
</script>
<section class="home-top" class:has-ff={!!ff} class:has-reco={reco.length>0}>
 {#if ff}<aside class="ff-card"><button class="ff-media" onclick={()=>onopen(ff)}><img src={ff.image} alt="Diamantes Free Fire"><span>OFERTA ESPECIAL</span></button>
  <div class="ff-body"><small>COINS</small><h2>Diamantes Free Fire</h2><p>Recarga diamantes al mejor precio, con entrega rápida.</p>
  {#key cur}<div class="price"><span class="from">DESDE</span><span class="amt">{money(ff.price)}</span></div>{/key}
  <button class="add buy" onclick={()=>go('coins')}>Ver diamantes</button></div>
 </aside>{/if}
 <div class="carousel">
  {#each hero as h,i}{#if i===slide}
   <button class="hero-card" class:bare={h.bare} onclick={()=>onopen(h)}>
    <img src={h.image} alt={h.title}>
    <span class="hero-txt"><span class="promo-pill">PROMOCIÓN</span>{#if !h.bare}<small>{h.sub}</small><strong>{h.title}</strong>{/if}
    {#key cur}<span class="price"><span class="amt">{money(h.price)}</span><s>{money(h.list)}</s></span>{/key}
    <span class="add buy">Ver promoción</span></span>
   </button>{/if}{/each}
  <button class="arrow prev" aria-label="Anterior" onclick={()=>slide=(slide+hero.length-1)%hero.length}>‹</button>
  <button class="arrow next" aria-label="Siguiente" onclick={()=>slide=(slide+1)%hero.length}>›</button>
  <div class="dots">{#each hero as _,i}<button class:on={i===slide} aria-label="Oferta {i+1}" onclick={()=>slide=i}></button>{/each}</div>
 </div>
 {#if reco.length}<aside class="reco"><h3>Recomendado para ti</h3>
  <div class="reco-grid home-rows">{#each reco as item (item.id)}<Card {item} {onopen} compact/>{/each}</div>
 </aside>{/if}
</section>
<div class="ticker" aria-hidden="true"><div class="ticker-track">
 {#each [...cinta,...cinta] as t}<span>{t}</span>{/each}
</div></div>

{#if ofertas.length}<h2 class="sec">Ofertas destacadas <small>juegos en código baratos · hasta $300 · 12 nuevos cada día</small>
 <button class="sec-link" onclick={()=>go('xbox')}>Ver todos los códigos</button></h2>
<div class="grid g6 home-rows">{#each ofertas as item}<Card {item} {onopen}/>{/each}</div>{/if}

{#if cuentas.length}<h2 class="sec">Xbox Cuentas <small>juegos de $20 a $55 MXN · selección actual · compra mínima $200 MXN</small>
 <button class="sec-link" onclick={()=>go('cuentas')}>Ver Xbox Cuentas</button></h2>
<div class="grid g6 home-rows">{#each cuentas as item}<Card {item} {onopen}/>{/each}</div>{/if}

{#if gp.length}<h2 class="sec">Game Pass Ultimate <small>cuenta nueva</small></h2>
<div class="grid g6 home-rows">{#each gp as item}<Card {item} {onopen}/>{/each}</div>{/if}

{#if streaming.length}<h2 class="sec">Streaming <small>desde $50 MXN · YouTube Premium y Spotify · 16 productos</small>
 <button class="sec-link" onclick={()=>go('streaming')}>Ver Streaming</button></h2>
<div class="grid g6 home-rows">{#each streaming as item}<Card {item} {onopen}/>{/each}</div>{/if}


<section class="home-block">
 <h2 class="sec">Todo Vessel <small>todas las secciones de la tienda</small></h2>
 <div class="todo-grid">
  {#each todoVessel as [id,icon,label,count]}
   <button class="todo-tile" onclick={()=>go(id)}><span class="todo-icon" aria-hidden="true">{icon}</span>
    <b>{label}</b><small>{count}</small></button>
  {/each}
 </div>
</section>

<section class="home-block benefits" aria-label="Beneficios">
 <article><span>⚡</span><b>Entrega rápida</b><p>Entrega estimada de 20 minutos a 2 horas según el flujo de pedidos.</p></article>
 <article><span>🛡️</span><b>Compra informada</b><p>Precio final en MXN, sin sorpresas, y condiciones claras antes de pagar.</p></article>
 <article><span>💬</span><b>Atención por chat</b><p>Tu pedido se confirma en el chat de tu cuenta antes de procesarse.</p></article>
</section>

{#if gp.length||ofertas.length}<section class="home-block">
 <h2 class="sec">Ofertas de la semana <small>Game Pass Trial $185 · Personal $280 · precios verificados</small></h2>
 <div class="grid g6 home-rows">
  {#each gp as item}<Card {item} {onopen}/>{/each}
  {#each ofertas.slice(0,4) as item}<Card {item} {onopen}/>{/each}
 </div>
</section>{/if}

<section class="home-block tokens-block">
 <img class="tokens-vesselito" src="/vesselito-control.webp" alt="Vesselito con control">
 <div class="tokens-copy">
  <span class="tokens-badge">🎁 REGALOS PARA CLIENTES</span>
  <h2>Tokens Vessel</h2>
  <p>Los tokens son regalos que Miguel pone en tu cuenta. Al entrar ves tu saldo, eliges un producto marcado con tokens y pides el canje; se confirma en el chat de tu cuenta antes de entregarse. No se cambian por dinero, no bajan el precio de otros productos y cada regalo muestra su costo en tokens antes de canjear.</p>
  <div class="token-steps"><span>1 · Entra a tu cuenta</span><span>2 · Revisa tu saldo</span><span>3 · Elige tu regalo</span><span>4 · Confirma en el chat</span></div>
 </div>
 <div class="tokens-side">
  <p class="tokens-gift">⭐ Tu saldo se convierte en <b>regalos reales</b>: juegos, saldos y servicios del catálogo de tokens.</p>
  <button class="add buy tokens-cta" onclick={()=>go('cuenta')}>Ver mis tokens y regalos</button>
  <small>Entra y revisa tu saldo al instante</small>
 </div>
</section>

<section class="home-block">
 <h2 class="sec">Compra fácil <small>en tres pasos</small></h2>
 <div class="steps">
  <article><b>1</b><h3>Elige tu producto</h3><p>Busca el juego o servicio y elige la opción en su ficha.</p></article>
  <article><b>2</b><h3>Paga seguro</h3><p>Transferencia, Spin by OXXO o Binance Pay. Envía tu comprobante.</p></article>
  <article><b>3</b><h3>Recibe tu entrega</h3><p>Te entregamos por el chat de tu cuenta y te avisamos ahí mismo.</p></article>
 </div>
</section>

<section class="home-block">
 <h2 class="sec">Vessel Games en números <small>catálogo vivo, sin cifras inventadas</small></h2>
 <div class="stats-grid">
  {#if cuentasTotal}<article><b>{cuentasTotal.toLocaleString('es-MX')}</b><span>juegos en cuenta nueva</span></article>{/if}
  {#if counts.xbox}<article><b>{counts.xbox.toLocaleString('es-MX')}</b><span>juegos Xbox en código</span></article>{/if}
  <article><b>127</b><span>trámites de Actas Gob</span></article>
  <article><b>20 min – 2 h</b><span>entrega estimada</span></article>
 </div>
 <h3 class="testi-title">Testimonios y referencias</h3>
 <div class="reviews-grid">
  <article><span>★★★★★</span><b>Grupo VESSEL GAMES</b><p>Clientes del grupo dejan referencias de sus entregas y pueden pedir trato con admin.</p></article>
  <article><span>★★★★★</span><b>México y el extranjero</b><p>Compran desde México, Colombia, USA y Canadá, con precios claros en MXN.</p></article>
  <article><span>★★★★★</span><b>Seguimiento por chat</b><p>Cada pedido se confirma antes de procesarse para evitar errores de producto, opción o precio.</p></article>
 </div>
</section>

<section class="home-block faq">
 <h2 class="sec">Preguntas frecuentes</h2>
 <details><summary>¿En cuánto tiempo entregan?</summary><p>La entrega estimada es de 20 minutos a 2 horas, dependiendo del flujo de pedidos y la disponibilidad del servicio.</p></details>
 <details><summary>¿Qué es cuenta nueva y por qué el mínimo de $200?</summary><p>El juego se entrega en una cuenta nueva, solo para ti. La compra mínima en esa sección es de $200 MXN por cuenta; puedes armar tu combo con varios juegos.</p></details>
 <details><summary>¿Cómo se entrega un juego en código?</summary><p>Recibes el código, lo canjeas en tu cuenta y el juego queda a tu nombre para siempre.</p></details>
 <details><summary>¿Qué métodos de pago aceptan?</summary><p>BBVA, Spin by OXXO y Binance Pay. El pedido se procesa después de confirmar tu comprobante.</p></details>
 <details><summary>¿Hay devoluciones?</summary><p>Una vez entregado el producto digital, no aplica devolución si el servicio fue usado, activado o modificado.</p></details>
 <details><summary>¿Puedo armar un combo en Xbox Cuentas?</summary><p>Sí. Suma varios juegos en cuenta nueva hasta llegar a la compra mínima de $200 MXN; los productos en código no cuentan para ese mínimo.</p></details>
 <details><summary>¿Cómo canjeo mis tokens?</summary><p>Entra a tu cuenta, revisa tu saldo y elige un producto marcado con tokens. El canje se confirma en el chat de tu cuenta.</p></details>
</section>
