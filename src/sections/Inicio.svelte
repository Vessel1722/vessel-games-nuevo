<script>
import {supa,supaCount,countOnly,products,minPrice,money,img,addCart} from '../data.js';import {serviceImage} from '../service-images.js';import KCard from '../KCard.svelte';
let {onopen,onbuy,go}= $props();
/* Filas de Xbox Cuentas en Inicio (regla final de botones): su botón
   «Agregar» agrega al carrito de verdad — en Cuentas no hay compra
   directa y la ficha no es un paso obligatorio para armar el combo. */
let addedRow=$state('');let addedRowT;
function addRow(item){if(item.soldout)return;addCart(item);addedRow=item.id;clearTimeout(addedRowT);addedRowT=setTimeout(()=>addedRow='',1800)}
/* Snapshot local: Inicio pinta al instante con la última copia buena
   (sin skeletons, sin contadores en — y sin Recomendado vacío) y los
   datos reales refrescan encima en segundo plano. */
/* v4: la llave v3 quedó invalidada a propósito (2026-12-20). En el
   navegador de Miguel un snapshot v3 guardaba precios de Streaming
   incorrectos (los 4 servicios en $200) y el Inicio los pintaba tal
   cual desde localStorage; al cambiar la llave, ese snapshot envenenado
   se ignora y el Inicio arranca de las fuentes reales. */
const SNAP_KEY='vg_nuevo_inicio_v4';
const SNAP=(()=>{try{const c=JSON.parse(localStorage.getItem(SNAP_KEY)||'null');
 return c&&Date.now()-c.ts<864e5?c:{}}catch{return{}}})();
let ofertas=$state(SNAP.ofertas||[]),cuentas=$state(SNAP.cuentas||[]),streaming=$state(SNAP.streaming||[]),
 gp=$state(SNAP.gp||[]),ff=$state(SNAP.ff||null),ffArt=$state(SNAP.ffArt||''),
 ticker=$state(SNAP.ticker||[]),cur=$state(0),cuentasTotal=$state(SNAP.cuentasTotal||0),counts=$state(SNAP.counts||{});
/* El snapshot SOLO se guarda cuando las fuentes con precios ya
   respondieron en esta sesión (ofertas, cuentas, streaming, Game Pass
   y gaming). Antes se guardaba en cada montaje, así que un snapshot
   con precios malos renovaba su propia vigencia de 24 h en cada
   visita y nunca expiraba: los precios incorrectos se quedaban
   pintados aunque la fuente real dijera otra cosa. */
let snapOk=$state(0);
const snapMark=()=>{snapOk++};
$effect(()=>{if(snapOk<5)return;try{localStorage.setItem(SNAP_KEY,JSON.stringify({ts:Date.now(),
 ofertas,cuentas,streaming,gp,ff,ffArt,ticker,cuentasTotal,counts}))}catch{}});
/* Listener con limpieza al desmontar (patrón de Card/Account): sin
   esto, cada visita a Inicio dejaba un listener global más vivo. */
import {onMount} from 'svelte';
onMount(()=>{const f=()=>cur++;addEventListener('currency',f);return()=>removeEventListener('currency',f)});
/* Hero GTA VI + Office: precios de la oferta en producción. Office $120
   es solo esta oferta; en Software sigue su precio de catálogo. */
const hero=[
 {id:'hero-gta-vi',title:'Grand Theft Auto VI',sub:'Xbox Series X|S · SE ENTREGA EN CÓDIGO',price:1350,list:1499,image:'/gta-vi-hero.jpg',tag:'SE ENTREGA EN CÓDIGO',categoryLabel:'Xbox',delivery:'Se entrega en código',watermark:true,bare:true},
 {id:'hero-office',title:'Office 365 · 12 meses',sub:'Precio especial solo en esta oferta',price:120,list:285,image:'/servicios/software-office-365.webp',tag:'OFERTA',categoryLabel:'Software',delivery:'Entrega digital',watermark:true,bare:true}];
/* Carrusel estilo Kinguin (muestra aprobada 2026-12-20): las láminas
   salen de las fuentes reales — oferta hero vigente, conteo real de
   Xbox Cuentas con ejemplos de la fila, y precios Game Pass de la API.
   Nada de texto ni precios quemados de la muestra. */
let carr=$state(0),paused=$state(false);
let gpTrial=$derived(gp.find(x=>x.id==='gp-trial')?.price||0),gpPersonal=$derived(gp.find(x=>x.id==='gp-personal')?.price||0);
let slides=$derived.by(()=>{const s=[
 {key:'gta',img:'/gta-vi-hero.jpg',kick:'Xbox · Se entrega en código',title:'Grand Theft Auto <span class="hl">VI</span>',
  desc:'Xbox Series X|S en código, para tu propia cuenta. Precio de oferta frente al oficial de Xbox.',price:1350,list:1499,cta:'Ver promoción',act:()=>onopen(hero[0])},
 /* Lámina Office con la imagen ACTUAL estilo G (frente v13): la
    anterior (/office-hero.webp) era la ilustración vieja y su propio
    «Office 365» impreso se encimaba con el título de la lámina. La
    imagen G ya trae título y subtítulo impresos, así que la lámina
    va «bare»: sin kick/título/descripción encima, solo precio y CTA. */
 {key:'office',img:'/servicios/software-office-365.webp',bare:true,
  price:120,list:285,cta:'Ver promoción',act:()=>onopen(hero[1])}];
 if(cuentasTotal)s.push({key:'cuentas',img:cuentas[0]?.image||'',kick:'Xbox Cuentas · Cuenta nueva',
  title:cuentasTotal.toLocaleString('es-MX')+' juegos <span class="hl">bajo el precio</span> de México',
  desc:cuentas.length?cuentas.slice(0,2).map(x=>x.title+' a '+money(x.price)).join(', ')+' y miles más en cuenta nueva.':'Miles de juegos en cuenta nueva, por debajo del precio oficial de México.',
  cta:'Ver Xbox Cuentas',act:()=>go('cuentas')});
 if(gp.length&&gpTrial&&gpPersonal)s.push({key:'gp',img:'/gamepass.webp',kick:'Gaming · Suscripciones',
  title:'Game Pass <span class="hl">Ultimate</span>',
  desc:'En código: Trial para cuentas nuevas '+money(gpTrial)+' · Personal no acumulable '+money(gpPersonal)+'.',
  cta:'Ver Game Pass',act:()=>document.getElementById('k-gamepass')?.scrollIntoView({behavior:'smooth'})});
 return s});
$effect(()=>{if(carr>=slides.length)carr=0});
function goSlide(i){carr=(i+slides.length)%slides.length}
onMount(()=>{const t=setInterval(()=>{if(!paused&&!document.hidden&&slides.length>1)carr=(carr+1)%slides.length},5600);
 return()=>clearInterval(t)});
let touchX=null;
function swipeStart(e){touchX=e.changedTouches[0].clientX}
function swipeEnd(e){if(touchX===null)return;const dx=e.changedTouches[0].clientX-touchX;
 if(Math.abs(dx)>42)goSlide(carr+(dx<0?1:-1));touchX=null}
/* Recomendados 2×2 de la zona hero: mezcla real como la muestra
   (cuenta nueva + streaming), sin repetir tarjetas dentro del bloque. */
let recoPool=$derived.by(()=>{const out=[];const push=x=>{if(x&&!out.some(y=>y.id===x.id))out.push(x)};
 push(cuentas[0]);push(cuentas[1]);
 push(streaming.find(x=>/netflix/i.test(x.title))||streaming[0]);
 push(cuentas[2]);return out.slice(0,4)});
/* Destacados con chips (Todos / Xbox Cuentas / Streaming), como la
   muestra: 6 de cuenta nueva + 2 de streaming de las filas reales. */
let destFilter=$state('all');
let destacados=$derived.by(()=>[...cuentas.slice(0,6).map(x=>({...x,kcat:'cuentas'})),
 ...streaming.slice(0,2).map(x=>({...x,kcat:'streaming'}))]);
let destacadosVis=$derived(destFilter==='all'?destacados:destacados.filter(x=>x.kcat===destFilter));
/* Aparición al hacer scroll como MEJORA PROGRESIVA: el contenido es
   VISIBLE por defecto (CSS base sin opacidad 0). Solo se oculta cuando
   hay IntersectionObserver disponible y el nodo ya quedó observado
   (clase k-armed), y un temporizador de seguridad lo revela sí o sí
   aunque el observador nunca entregue callbacks: ningún bloque puede
   quedarse invisible esperando al scroll. Las clases de estado van con
   :global() en el CSS porque Svelte poda del selector compilado las
   clases que no aparecen en el markup (eso rompía el .in anterior). */
function reveal(node){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window))return{};
 node.classList.add('k-armed');
 let shown=false,timer;
 const io=new IntersectionObserver(es=>{es.forEach(en=>{if(en.isIntersecting)show()})},
  {threshold:.05,rootMargin:'220px 0px'});
 function show(){if(shown)return;shown=true;clearTimeout(timer);io.disconnect();
  node.classList.add('in')}
 io.observe(node);
 timer=setTimeout(show,1600);
 return{destroy(){clearTimeout(timer);io.disconnect()}}}
supa('vg_xbox_games','select=slug,title,image,price,precio_lista,platform,generos&status=eq.active&price=lte.300&order=price.asc,slug.asc&limit=60')
 .then(d=>{const map=x=>({id:'cod-'+x.slug,title:x.title,image:x.image,price:x.price,list:x.precio_lista,tag:'Xbox',categoryLabel:'Xbox',delivery:'Se entrega en código',region:x.platform,desc:x.generos||x.platform});
  const pool=d.filter(x=>!/grand theft|office/i.test(x.title));
  const required=['xcom-2-standard','yuoni-standard'].map(slug=>pool.find(x=>x.slug===slug)).filter(Boolean);
  const rest=pool.filter(x=>!required.some(r=>r.slug===x.slug));
  const dia=Math.floor(Date.now()/864e5),start=rest.length>10?(dia*10)%(rest.length-10):0;
  let pick=[...rest.slice(start,start+10),...required];
  ofertas=pick.slice(0,12).map(map);snapMark()}).catch(()=>{});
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
 const {total}=await supaCount('vg_xbox_tr','select=slug&status=eq.active&limit=1');cuentasTotal=total;snapMark();
}catch{}})();
/* Fila Streaming agrupada como la sección: 16 productos. */
products('streaming').then(d=>{const rank=p=>/viki/i.test(p.title)?0:/youtube/i.test(p.title)?1:/spotify/i.test(p.title)?2:3;
 streaming=[...d].sort((a,b)=>rank(a)-rank(b)).slice(0,12).map(p=>{const opts=(p.options||[]).filter(o=>o.price>0);
 /* «Desde» = mínimo real (minPrice compartido), como en la
    sección: aquí salía la primera opción y Spotify daba $80 en
    Inicio contra $90 en Streaming (auditoría 2026-12-21). La
    etiqueta muestra el nombre de esa variante mínima. */
 const mp=minPrice(p),mOpt=opts.find(o=>+o.price===mp);
 return{id:'streaming-'+p.id,title:p.title,image:serviceImage('streaming',p.title),price:mp,from:opts.length>1,tag:'Streaming',categoryLabel:'Streaming',options:opts,desc:p.description,badge:p.soldout?'Agotado':(p.badge||'Disponible'),fit:'contain',fallbackImage:'/servicios/streaming.webp',watermark:true,soldout:p.soldout,cta:'Ver opciones',delivery:'Perfil o cuenta · ver variantes',tags:[mOpt?.name].filter(Boolean)}});snapMark()}).catch(()=>{});
fetch('/api/gamepass-precios').then(r=>r.ok?r.json():null).then(d=>{
 const nom={trial:'Game Pass Ultimate · Trial (cuentas nuevas)',personal:'Game Pass Ultimate · Personal (no acumulable)'};
 gp=(d?.productos||[]).filter(p=>p.estado==='activo'&&nom[p.tipo])
  /* Game Pass es EN CÓDIGO (regla de Miguel, 2026-12-20): nada de
     distintivo ni texto de cuenta nueva. Solo el Trial es código
     para cuenta nueva y solo él lleva esa nota, en su descripción. */
  .map(p=>({id:'gp-'+p.tipo,title:nom[p.tipo],price:p.precio_venta,list:p.xbox_precio,tag:'Game Pass',categoryLabel:'Game Pass',delivery:'Se entrega en código',image:'/gamepass.webp',watermark:true,desc:p.tipo==='trial'?'Código para cuenta nueva · Xbox One / Series':'Xbox One / Series · en código'}));
 snapMark();
}).catch(()=>{});
products('gaming').then(d=>{const p=d.find(x=>x.title.toLowerCase().includes('free fire'));
 if(p)ff={id:'coin-'+p.id,title:'Diamantes Free Fire',image:serviceImage('gaming',p.title),fallbackImage:'/servicios/coins-free-fire.webp',watermark:true,price:minPrice(p),from:true,tag:'Coins',categoryLabel:'Coins',options:p.options,desc:'Recarga diamantes al mejor precio, con entrega rápida.'}
 snapMark()}).catch(()=>{});
/* Arte del banner lateral: la temporada vigente de Free Fire, de la
   misma tabla que alimenta COINS (editable en el panel). Si no hay
   temporada con imagen, se usa la imagen de servicio estilo G. */
supa('vg_coins_temporadas','select=imagen,inicio,fin&juego=eq.free_fire&activo=eq.true')
 .then(d=>{const hoy=new Date().toISOString().slice(0,10);
  const r=(d||[]).find(x=>(!x.inicio||x.inicio<=hoy)&&(!x.fin||x.fin>=hoy));
  if(r?.imagen)ffArt=r.imagen}).catch(()=>{});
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
let tiles=$derived([
 ['cuentas','#107c10','Xbox Cuentas',cuentasTotal?cuentasTotal.toLocaleString('es-MX')+' juegos en cuenta nueva: 360, Clásico, One y Series.':'Juegos en cuenta nueva: 360, Clásico, One y Series.','Ver juegos →'],
 ['fortnite','#7b2ff7','Fortnite','Tienda del día: skins, lotes, bailes, picos y música.','Ver artículos →'],
 ['streaming','#e50914','Streaming','Netflix, Disney+, MAX, Prime Video, Crunchyroll, Spotify.','Ver planes →'],
 ['software','#2b579a','Software','Office 365, ChatGPT Plus, Canva Pro, Adobe y más.','Ver software →'],
 ['actas','#b8860b','Actas Gob','Actas de nacimiento por estado y certificados de estudios.','Ver trámites →'],
 ['redes','#e1306c','Redes',counts.redes?counts.redes+' servicios: seguidores, likes y reproducciones.':'Seguidores, likes y reproducciones para Instagram y TikTok.','Ver paquetes →']]);
let todoVessel=$derived([
 ['coins','🪙','Coins','7 monedas'],['fortnite','🎯','Fortnite','Tienda del día'],
 ['xbox','🎮','Xbox One / Series',counts.xbox?counts.xbox.toLocaleString('es-MX')+' juegos':'Juegos en código'],
 ['cuentas','👤','Xbox Cuentas',cuentasTotal?cuentasTotal.toLocaleString('es-MX')+' juegos':'Cuenta nueva'],
 ['streaming','🍿','Streaming','16 productos'],['software','💻','Software',(counts.software||16)+' productos'],
 ['actas','📄','Actas Gob','127 trámites'],['redes','📱','Redes',counts.redes?counts.redes+' servicios':'Seguidores y likes'],
 ['xbox','🏆','Game Pass','En código · Trial y Personal'],['coins','💎','Diamantes Free Fire','Recarga por ID'],
 ['coins','🎖️','CODPoints','Warzone · Xbox'],['coins','⛏️','Pavos Fortnite','Cuenta nueva cargada'],
 ['actas','🎓','Certificados','Primaria · Secundaria · Preparatoria'],['actas','🏥','Seguro médico','Alta IMSS y vigencia'],
 ['coins','🎮','Gaming','Monedas y recargas'],['cuentas','🕹️','Xbox Clásicos','Clásico y Xbox 360 en cuenta nueva']]);
</script>
<div class="k-home">
 <!-- Zona hero estilo Kinguin: banner lateral + carrusel + recomendados -->
 <div class="k-hero-zone">
  <div class="k-hero-labels" class:no-ff={!ff} class:no-reco={!recoPool.length}>
   <h2 class="lbl-left">Recargas</h2><h2>Lo más buscado</h2><h2 class="hot">Recomendado para ti</h2>
  </div>
  <div class="k-hero-grid" class:no-ff={!ff} class:no-reco={!recoPool.length}>
   {#if ff}<aside class="k-side">
    <img class="bg" src={ffArt||ff.image} alt="Diamantes Free Fire" onerror={e=>{e.currentTarget.src=ff.image}}>
    <div class="shine" aria-hidden="true"></div>
    <div class="k-side-txt">
     <div class="big">Diamantes Free Fire</div>
     <p>Recarga inmediata para tu cuenta, al mejor precio en MXN.</p>
     {#key cur}<div class="k-side-price"><span>DESDE</span>{money(ff.price)}</div>{/key}
     <button class="k-btn-white" onclick={()=>go('coins')}>Recargar ahora</button>
    </div>
   </aside>{/if}
   <div class="k-carousel" role="region" aria-roledescription="carrusel" aria-label="Promociones destacadas"
    onmouseenter={()=>paused=true} onmouseleave={()=>paused=false}
    ontouchstart={swipeStart} ontouchend={swipeEnd}>
    {#key carr}{#if slides[carr]}{@const s = slides[carr]}
    <article class="k-slide" class:bare={s.bare}>
     {#if s.img}<img class="k-bgimg" src={s.img} alt="">{/if}
     <div class="k-slide-txt">
      {#if !s.bare}
      <span class="k-kick anim d1">{s.kick}</span>
      <h3 class="anim d2">{@html s.title}</h3>
      <p class="anim d3">{s.desc}</p>
      {/if}
      {#if s.price}{#key cur}<div class="k-slide-price anim d3"><span class="amt">{money(s.price)}</span>{#if s.list}<s>{money(s.list)}</s>{/if}</div>{/key}{/if}
      <button class="k-cta anim d4" onclick={s.act}>{s.cta}</button>
     </div>
    </article>
    {/if}{/key}
    {#if slides.length>1}
    <button class="k-arrow prev" aria-label="Promoción anterior" onclick={()=>goSlide(carr-1)}>
     <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="m14.5 5-7 7 7 7"/></svg></button>
    <button class="k-arrow next" aria-label="Promoción siguiente" onclick={()=>goSlide(carr+1)}>
     <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="m9.5 5 7 7-7 7"/></svg></button>
    {#key carr}<div class="k-dots" class:paused>
     {#each slides as _,i}<button class="k-dot" class:on={i===carr} aria-label="Ir a la promoción {i+1}" onclick={()=>goSlide(i)}>{#if i===carr}<i></i>{/if}</button>{/each}
    </div>{/key}
    {/if}
   </div>
   {#if recoPool.length}<div class="k-reco" aria-label="Productos recomendados">
    {#each recoPool as item (item.id)}<KCard {item} {onopen} {onbuy} small/>{/each}
   </div>{/if}
  </div>
 </div>
</div>
<div class="ticker" aria-hidden="true"><div class="ticker-track">
 {#each [...cinta,...cinta] as t}<span>{t}<b> · </b></span>{/each}
</div></div>

<div class="k-home">
 {#if destacados.length}<section class="k-block k-reveal" use:reveal>
  <div class="k-sec-head">
   <h2>Destacados <span class="hl">de la tienda</span></h2>
   <p>Lo que más se vende en Vessel Games</p>
   <div class="k-chips" role="group" aria-label="Filtrar destacados">
    <button class="k-chip" class:on={destFilter==='all'} onclick={()=>destFilter='all'}>Todos</button>
    <button class="k-chip" class:on={destFilter==='cuentas'} onclick={()=>destFilter='cuentas'}>Xbox Cuentas</button>
    <button class="k-chip" class:on={destFilter==='streaming'} onclick={()=>destFilter='streaming'}>Streaming</button>
   </div>
  </div>
  <div class="k-grid">
   {#each destacadosVis as item (item.id)}<KCard {item} {onopen} {onbuy} dense/>{/each}
  </div>
  {#if !destacadosVis.length}<div class="k-noresults">No encontramos productos en esta categoría.</div>{/if}
 </section>{/if}

 {#if ofertas.length}<section class="k-block k-reveal" use:reveal>
  <div class="k-sec-head">
   <h2>Ofertas <span class="hl">destacadas</span></h2>
   <p>juegos en código baratos · hasta $300 · 12 nuevos cada día</p>
   <button class="k-more" onclick={()=>go('xbox')}>Ver todos los códigos</button>
  </div>
  <div class="k-grid">
   {#each ofertas as item (item.id)}<KCard {item} {onopen} {onbuy} dense/>{/each}
  </div>
 </section>{/if}

 {#if cuentas.length}<section class="k-block k-reveal" use:reveal>
  <div class="k-sec-head">
   <h2>Xbox Cuentas <span class="hl">selección de hoy</span></h2>
   <p>{cuentasTotal?cuentasTotal.toLocaleString('es-MX')+' juegos en cuenta nueva':''} · compra mínima de $200 en la sección</p>
   <button class="k-more" onclick={()=>go('cuentas')}>Ver Xbox Cuentas</button>
  </div>
  <div class="k-rows">
   {#each cuentas.slice(0,4) as item (item.id)}
   <article class="k-row">
    <button class="k-row-img" onclick={()=>onopen(item)} aria-label={item.title}><img loading="lazy" src={img(item.image,320)} alt={item.title} onerror={e=>{e.currentTarget.src='/logo-vessel.webp'}}></button>
    <div class="k-row-info"><h4>{item.title} — Cuenta nueva</h4>
     <div class="k-tags"><span class="k-tag cuenta">Cuenta nueva</span>{#if item.desc}<span class="k-tag">{item.desc}</span>{/if}</div></div>
    <div class="k-row-price"><div class="from">Desde{#key cur}<b>{money(item.price)}</b>{/key}</div>
     {#if item.list&&item.list>item.price}<span class="k-disc">-{Math.round((1-item.price/item.list)*100)}%</span>{/if}
     <button class="k-row-add" onclick={()=>addRow(item)}>{addedRow===item.id?'✓ Agregado':'Agregar'}</button></div>
   </article>
   {/each}
  </div>
 </section>{/if}

 {#if gp.length}<section class="k-block k-reveal" id="k-gamepass" use:reveal>
  <div class="k-sec-head">
   <h2>Game Pass <span class="hl">Ultimate</span></h2>
   <p>en código · precios vigentes de la tienda</p>
  </div>
  <div class="k-grid gp">
   {#each gp as item (item.id)}<KCard {item} {onopen} {onbuy}/>{/each}
  </div>
 </section>{/if}

 {#if streaming.length}<section class="k-block k-reveal" use:reveal>
  <div class="k-sec-head">
   <h2>Streaming <span class="hl">al mejor precio</span></h2>
   <p>Netflix, Disney+, MAX, Prime Video, Crunchyroll y más</p>
   <button class="k-more" onclick={()=>go('streaming')}>Ver Streaming</button>
  </div>
  <div class="k-stream-grid">
   {#each streaming.slice(0,4) as item (item.id)}
   <article class="k-stream">
    <img loading="lazy" src={item.image} alt={item.title} onerror={e=>{e.currentTarget.src=item.fallbackImage||'/logo-vessel.webp'}}>
    <div class="k-sc-txt">
     <div><p class="k-sc-line">{item.soldout?'Agotado':(item.tags?.[0]?item.tags[0]+' · activación rápida':'Activación rápida')}</p></div>
     {#key cur}<div class="k-sc-price">{#if item.from}<small>Desde</small>{/if}{money(item.price)}</div>{/key}
    </div>
    <button class="k-stream-hit" onclick={()=>!item.soldout&&onopen(item)} disabled={item.soldout} aria-label="Ver {item.title}"></button>
   </article>
   {/each}
  </div>
 </section>{/if}

 <section class="k-block k-reveal" use:reveal>
  <div class="k-sec-head"><h2>Explora <span class="hl">por categoría</span></h2></div>
  <div class="k-tiles">
   {#each tiles as [id,color,t,p,cta]}
   <button class="k-tile" style="--tc:{color}" onclick={()=>go(id)}><h4>{t}</h4><p>{p}</p><span class="go">{cta}</span></button>
   {/each}
  </div>
  <div class="k-trust">
   <div>
    <span class="tic"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5L13 2z"/></svg></span>
    <div><h4>Entrega rápida</h4><p>Entrega estimada de 20 minutos a 2 horas según el flujo de pedidos, directo a tu cuenta o correo.</p></div>
   </div>
   <div>
    <span class="tic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z"/><path d="m9 12 2 2 4-4.5"/></svg></span>
    <div><h4>Precios en MXN</h4><p>Sin sorpresas: precio final en pesos antes de pagar, y en Xbox Cuentas nunca pagas más que el precio oficial de México.</p></div>
   </div>
   <div>
    <span class="tic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-4.4-7.7L21 3l-1 4.4c.6 1.4 1 3 1 4.6z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/></svg></span>
    <div><h4>Atención personal</h4><p>Tu pedido se confirma en el chat de tu cuenta antes de procesarse, y te atendemos por WhatsApp y Facebook.</p></div>
   </div>
  </div>
 </section>
</div>

<section class="home-block">
 <h2 class="sec">Todo Vessel <small>todas las secciones de la tienda</small></h2>
 <div class="todo-grid">
  {#each todoVessel as [id,icon,label,count]}
   <button class="todo-tile" onclick={()=>go(id)}><span class="todo-icon" aria-hidden="true">{icon}</span>
    <b>{label}</b><small>{count}</small></button>
  {/each}
 </div>
</section>

<section class="home-block tk-block">
 <div class="tk-copy">
  <span class="tk-badge">🎁 REGALOS PARA CLIENTES</span>
  <h2>Tokens Vessel</h2>
  <p>Es el programa de recompensas de Vessel Games: ganas tokens con tus compras, invitando amigos con tu link y dejando reseñas, y los cambias por juegos, saldos y servicios del catálogo de tokens. Cada regalo muestra su costo en tokens antes de canjear y el canje se confirma en el chat de tu cuenta. No se cambian por dinero ni bajan el precio de otros productos.</p>
  <button class="add buy tk-cta" onclick={()=>go('cuenta')}>Ver mis tokens y regalos</button>
  <small class="tk-note">Entra y revisa tu saldo al instante</small>
 </div>
 <div class="tk-earn">
  <h3>¿Cómo se ganan?</h3>
  <div class="earn-row"><span class="earn-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.4 11.2A2 2 0 0 0 9.4 17h7.9a2 2 0 0 0 2-1.6L20.5 8H6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="20.4" r="1.6" fill="currentColor"/><circle cx="17.5" cy="20.4" r="1.6" fill="currentColor"/></svg></span><span><b>Con tus compras</b><small>Cada compra en la tienda suma tokens a tu saldo.</small></span></div>
  <div class="earn-row"><span class="earn-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 19.5c.9-3 3-4.5 5.5-4.5s4.6 1.5 5.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M16 5.5a3.4 3.4 0 0 1 0 6.3M17.5 15.3c1.6.7 2.6 2 3.1 4.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span><span><b>Invita y gana</b><small>Comparte tu link de referido y gana tokens cuando tus amigos compren.</small></span></div>
  <div class="earn-row"><span class="earn-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 4 2.3 4.9 5.2.7-3.8 3.6 1 5.2-4.7-2.6-4.7 2.6 1-5.2L4.5 9.6l5.2-.7Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></span><span><b>Deja reseñas</b><small>Tus reseñas de compras también suman tokens.</small></span></div>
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

<style>
.k-home{--ks:#16161f;--ks2:#20202c;--kline:#262633;--kp:#8b5cf6;--kp2:#7c3aed;--kps:#a78bfa;--kmut:#9d9dab;--kamber:#f59e0b;
 font-family:"Nunito",Inter,system-ui,sans-serif}
.k-home h2,.k-home h3,.k-home h4{font-family:"Nunito",Inter,system-ui,sans-serif}
/* Zona hero */
.k-hero-zone{padding:6px 0 2px}
.k-hero-labels{display:grid;grid-template-columns:230px 1fr 330px;gap:18px;margin-bottom:10px}
.k-hero-labels.no-ff{grid-template-columns:1fr 330px}
.k-hero-labels.no-ff .lbl-left{display:none}
.k-hero-labels.no-reco{grid-template-columns:230px 1fr}
.k-hero-labels.no-reco h2.hot{display:none}
.k-hero-labels h2{margin:0;font-size:14px;font-weight:900;letter-spacing:.06em;text-transform:uppercase;color:#8a8a96}
.k-hero-labels h2.hot{color:var(--kps)}
.k-hero-grid{display:grid;grid-template-columns:230px 1fr 330px;gap:18px;align-items:stretch}
.k-hero-grid.no-ff{grid-template-columns:1fr 330px}
.k-hero-grid.no-reco{grid-template-columns:230px 1fr}
.k-hero-grid.no-ff.no-reco{grid-template-columns:1fr}
/* Banner lateral */
.k-side{position:relative;border-radius:14px;overflow:hidden;background:#0b3d66;color:#fff;display:flex;flex-direction:column;min-height:100%}
.k-side img.bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:100% 50%}
.k-side::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(4,20,40,.05) 40%,rgba(3,16,34,.88))}
.k-side .shine{position:absolute;inset:0;z-index:2;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.35) 48%,transparent 62%);transform:translateX(-120%);animation:kshine 4.5s ease-in-out infinite;pointer-events:none}
@keyframes kshine{0%,55%{transform:translateX(-120%)}85%,100%{transform:translateX(120%)}}
.k-side-txt{position:relative;z-index:3;margin-top:auto;padding:18px}
.k-side-txt .big{font-size:27px;font-weight:900;font-style:italic;line-height:1.02;text-transform:uppercase}
.k-side-txt p{margin:8px 0 10px;font-size:13.5px;font-weight:700;color:#cfe6ff}
.k-side-price{font-size:24px;font-weight:900;margin-bottom:14px}
.k-side-price span{display:block;font-size:10.5px;letter-spacing:.12em;color:#cfe6ff;font-weight:900}
.k-btn-white{display:inline-block;background:var(--kp);color:#fff;border:0;border-radius:999px;font-weight:900;font-size:13px;text-transform:uppercase;padding:12px 22px;transition:transform .2s,background .2s;cursor:pointer}
.k-btn-white:hover{background:var(--kp2);transform:scale(1.05)}
/* Carrusel */
.k-carousel{position:relative;border-radius:14px;overflow:hidden;background:#111;min-height:430px;box-shadow:0 2px 10px rgba(0,0,0,.35)}
.k-slide{position:absolute;inset:0}
.k-bgimg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;animation:kkenburns 7s ease forwards}
@keyframes kkenburns{from{transform:scale(1.12)}to{transform:scale(1)}}
.k-slide::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(8,8,20,.82) 0%,rgba(8,8,20,.45) 46%,rgba(8,8,20,0) 75%)}
.k-slide-txt{position:absolute;z-index:3;left:0;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;padding:34px;max-width:520px;color:#fff}
/* Lámina «bare» (Office, frente v13): la imagen G ya trae el título
   impreso; el texto de la lámina se reduce a precio + CTA anclados
   abajo, con un velo inferior más fuerte para que se lean sin
   encimarse con el arte. La imagen también trae impreso su pie
   «Entrega digital · Precio final en MXN» en la franja inferior
   (~10% del alto, pegado al borde): el bloque de precio + CTA sube
   con padding-bottom mayor (76px en vez de 34px) para terminar
   siempre por encima de ese pie y de los puntos de navegación,
   sin taparlo ni encimarse con él. Solo aplica a láminas bare. */
.k-slide.bare::after{background:linear-gradient(0deg,rgba(8,8,20,.6) 0%,rgba(8,8,20,.38) 30%,rgba(8,8,20,0) 55%)}
/* La lámina bare trae el texto IMPRESO en la imagen: el zoom Ken Burns
   (7s) nunca se asienta porque el carrusel rota a los 5.6s, así que
   la imagen vivía ampliada y el zoom recortaba las primeras letras
   («ntrega digital», «ffice 365»). Sin animación en láminas bare. */
.k-slide.bare .k-bgimg{animation:none}
.k-slide.bare .k-slide-txt{justify-content:flex-end;max-width:100%;padding-bottom:76px}
/* Mientras la lámina bare está activa, los puntos de navegación
   NO se muestran: el pie impreso de la imagen escala con la altura
   renderizada, así que ningún bottom fijo garantiza despeje (el
   intento de subirlos a 54px seguía cruzándolo en vivo). Las
   flechas y el autoplay siguen funcionando; en las demás láminas
   los puntos se ven como siempre. */
.k-carousel:has(.k-slide.bare) .k-dots{display:none}
.k-kick{display:inline-flex;align-self:flex-start;background:var(--mint);color:#191900;font-weight:900;font-size:12px;letter-spacing:.08em;text-transform:uppercase;border-radius:6px;padding:6px 12px;margin-bottom:14px}
.k-slide-txt h3{margin:0;font-size:clamp(30px,4.4vw,50px);font-weight:900;font-style:italic;line-height:.98;text-transform:uppercase}
.k-slide-txt h3 :global(.hl){color:var(--mint)}
.k-slide-txt p{margin:14px 0 16px;font-size:16px;font-weight:600;color:#e8e8f2;max-width:42ch}
.k-slide-price{display:flex;align-items:baseline;gap:12px;margin-bottom:20px;flex-wrap:wrap}
.k-slide-price .amt{font-size:34px;font-weight:900;color:#fff;white-space:nowrap}
.k-slide-price s{color:#b9b9c9;font-size:19px;font-weight:700;white-space:nowrap}
.k-cta{align-self:flex-start;background:var(--kp);color:#fff;border:0;border-radius:999px;font-weight:900;font-size:14px;text-transform:uppercase;padding:14px 28px;transition:transform .2s,background .2s;box-shadow:0 8px 20px rgba(139,92,246,.45);cursor:pointer}
.k-cta:hover{background:var(--kp2);transform:scale(1.05)}
.k-slide-txt .anim{animation:krise .7s cubic-bezier(.2,.8,.25,1) both}
.k-slide-txt .anim.d1{animation-delay:.08s}.k-slide-txt .anim.d2{animation-delay:.18s}
.k-slide-txt .anim.d3{animation-delay:.28s}.k-slide-txt .anim.d4{animation-delay:.38s}
@keyframes krise{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}
.k-arrow{position:absolute;z-index:5;bottom:16px;width:44px;height:44px;border-radius:50%;border:0;background:rgba(255,255,255,.92);color:#191922;display:grid;place-items:center;box-shadow:0 2px 10px rgba(0,0,0,.35);transition:transform .2s,background .2s;cursor:pointer}
.k-arrow:hover{background:var(--mint);transform:scale(1.1)}
.k-arrow.prev{right:70px}.k-arrow.next{right:16px}
.k-dots{position:absolute;z-index:5;left:34px;bottom:18px;display:flex;gap:8px}
.k-dot{width:44px;height:6px;border-radius:99px;border:0;background:rgba(255,255,255,.35);padding:0;overflow:hidden;position:relative;cursor:pointer}
.k-dot i{position:absolute;inset:0;background:var(--mint);transform-origin:left;transform:scaleX(0);display:block}
.k-dot.on i{animation:kdotfill 5.6s linear forwards}
.k-dots.paused .k-dot.on i{animation-play-state:paused}
@keyframes kdotfill{from{transform:scaleX(0)}to{transform:scaleX(1)}}
/* Recomendados 2×2 */
.k-reco{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-content:start}
/* Cinta */
.ticker-track span b{color:var(--mint)}
/* Bloques */
.k-block{padding:34px 0 6px}
.k-reveal{opacity:1}
.k-reveal:global(.k-armed){opacity:0;transform:translateY(24px);transition:opacity .65s cubic-bezier(.2,.8,.25,1),transform .65s cubic-bezier(.2,.8,.25,1)}
.k-reveal:global(.k-armed.in){opacity:1;transform:none}
.k-sec-head{display:flex;align-items:baseline;gap:14px;margin-bottom:16px;flex-wrap:wrap}
.k-sec-head h2{margin:0;font-size:clamp(21px,3vw,27px);font-weight:900;font-style:italic;text-transform:uppercase;color:var(--txt)}
.k-sec-head h2 .hl{color:var(--kps)}
.k-sec-head p{margin:0;color:var(--kmut);font-weight:700;font-size:14px}
.k-more{margin-left:auto;background:none;border:1px solid var(--kline);border-radius:999px;color:#fff;font-weight:900;font-size:13px;padding:10px 18px;cursor:pointer;transition:all .2s}
.k-more:hover{color:var(--kps);border-color:var(--kp)}
.k-chips{display:flex;gap:8px;flex-wrap:wrap;margin-left:auto}
.k-chip{border:2px solid transparent;background:var(--ks);border-radius:999px;font-weight:900;font-size:13px;padding:10px 18px;color:#b9b9c6;box-shadow:0 2px 10px rgba(0,0,0,.35);transition:all .2s;cursor:pointer}
.k-chip:hover{color:var(--kps)}
.k-chip.on{color:var(--kps);border-color:var(--kp);background:rgba(139,92,246,.12)}
/* Frente v13: rejillas de juegos a 6 por fila en PC (tarjetas más
   chicas, como pidió Miguel); 4 entre 1081 y 1280px, y los cortes
   de 1080/760 de abajo siguen igual. Game Pass conserva su rejilla
   propia de 4 con tarjetas a doble ancho (2 por fila). */
.k-grid{display:grid;grid-template-columns:repeat(6,1fr);gap:16px}
.k-grid.gp{grid-template-columns:repeat(4,1fr)}
/* Los hijos son componentes KCard: sin :global() Svelte poda la
   regla y el span nunca aplicaba (auditoría v19). */
.k-grid.gp>:global(*){grid-column:span 2}
@media(min-width:1081px) and (max-width:1280px){
 .k-grid{grid-template-columns:repeat(4,1fr)}
}
.k-noresults{background:var(--ks);border-radius:14px;padding:26px;text-align:center;font-weight:800;color:var(--kmut)}
/* Filas Xbox Cuentas */
.k-rows{display:flex;flex-direction:column;gap:12px}
.k-row{background:var(--ks);border-radius:14px;box-shadow:0 2px 10px rgba(0,0,0,.35);display:flex;align-items:center;gap:16px;padding:12px 16px 12px 12px;transition:transform .2s,box-shadow .2s}
.k-row:hover{transform:translateX(5px);box-shadow:0 14px 34px rgba(0,0,0,.55)}
.k-row-img{width:118px;height:74px;flex:none;border:0;padding:0;border-radius:9px;background:#1b1e30;display:grid;place-items:center;overflow:hidden;cursor:pointer}
.k-row-img img{max-width:100%;max-height:100%;object-fit:contain;display:block}
.k-row-info{flex:1;min-width:0}
.k-row-info h4{margin:0 0 7px;font-size:15.5px;font-weight:800;color:var(--txt)}
.k-tags{display:flex;gap:6px;flex-wrap:wrap}
.k-tag{border:1.5px solid var(--kline);border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;padding:4px 10px;color:var(--kmut)}
.k-tag.cuenta{border-color:var(--mint);color:var(--mint)}
.k-row-price{display:flex;align-items:center;gap:10px;flex:none}
.k-row-price .from{font-size:11px;color:var(--kmut);font-weight:700;text-align:right}
.k-row-price .from b{display:block;font-size:19px;color:var(--txt)}
.k-disc{background:var(--kamber);color:#241a00;font-weight:900;font-size:13px;border-radius:8px;padding:9px 11px}
.k-row-add{border:2px solid var(--kp);background:transparent;color:var(--kps);border-radius:999px;font-weight:900;font-size:13px;padding:11px 18px;transition:all .2s;cursor:pointer}
.k-row-add:hover{background:var(--kp);color:#fff}
/* Streaming */
.k-stream-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.k-stream{position:relative;border-radius:14px;overflow:hidden;min-height:190px;display:flex;align-items:flex-end;color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.35);transition:transform .25s;cursor:pointer}
.k-stream:hover{transform:translateY(-4px)}
.k-stream img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .5s}
.k-stream:hover img{transform:scale(1.06)}
.k-stream-hit{position:absolute;inset:0;z-index:3;background:none;border:0;padding:0;cursor:pointer}
.k-stream-hit:disabled{cursor:default}
.k-sc-txt{position:relative;z-index:2;width:100%;padding:18px;display:flex;align-items:flex-end;justify-content:space-between;gap:12px;background:linear-gradient(0deg,rgba(0,0,0,.72),transparent)}
.k-sc-txt p{margin:3px 0 0;font-size:13.5px;font-weight:700;color:#e8e8f2}
.k-sc-line{text-shadow:0 1px 8px rgba(0,0,0,.6)}
.k-sc-price{background:var(--ks);color:var(--txt);border-radius:10px;padding:9px 14px;font-weight:900;font-size:17px;white-space:nowrap}
.k-sc-price small{display:block;font-size:10.5px;color:var(--kmut);font-weight:800;letter-spacing:.05em;text-transform:uppercase}
/* Categorías */
.k-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.k-tile{background:var(--ks);border:0;border-radius:14px;box-shadow:0 2px 10px rgba(0,0,0,.35);padding:20px;text-align:left;display:flex;flex-direction:column;gap:4px;transition:transform .22s,box-shadow .22s;position:relative;overflow:hidden;color:var(--txt);cursor:pointer;font:inherit}
.k-tile::before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;background:var(--tc,#ccc)}
.k-tile:hover{transform:translateY(-4px);box-shadow:0 14px 34px rgba(0,0,0,.55)}
.k-tile h4{margin:0;font-size:17px;font-weight:900;text-transform:uppercase}
.k-tile p{margin:0;color:var(--kmut);font-weight:700;font-size:13.5px}
.k-tile .go{margin-top:10px;color:var(--kps);font-weight:900;font-size:13px;text-transform:uppercase;letter-spacing:.04em}
/* Confianza */
.k-trust{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin:22px 0 8px}
.k-trust>div{background:var(--ks);border-radius:14px;box-shadow:0 2px 10px rgba(0,0,0,.35);padding:18px;display:flex;gap:13px;align-items:flex-start}
.k-trust .tic{flex:none;width:44px;height:44px;border-radius:12px;background:rgba(139,92,246,.15);color:var(--kps);display:grid;place-items:center}
.k-trust h4{margin:0 0 3px;font-size:15px;font-weight:900}
.k-trust p{margin:0;font-size:13.5px;color:var(--kmut);font-weight:600;line-height:1.45}
/* Responsive (mismos cortes que la muestra) */
@media(max-width:1080px){
 .k-hero-labels{grid-template-columns:1fr 1fr}
 .k-hero-labels .lbl-left{display:none}
 .k-hero-grid{grid-template-columns:1fr 300px}
 .k-hero-grid.no-ff,.k-hero-grid.no-reco{grid-template-columns:1fr}
 .k-side{display:none}
 .k-grid{grid-template-columns:repeat(3,1fr)}
 .k-grid.gp{grid-template-columns:repeat(2,1fr)}
 .k-grid.gp>:global(*){grid-column:auto}
}
@media(max-width:760px){
 .k-hero-labels{display:block}
 .k-hero-labels h2{margin-bottom:8px}
 .k-hero-labels h2.hot{display:none}
 .k-hero-grid{grid-template-columns:1fr}
 .k-carousel{min-height:380px}
 /* En el teléfono el carrusel es casi cuadrado y el arte bare (1.6:1)
    con cover perdía ~40% a los lados: el título impreso salía a la
    mitad. Con contain el arte se ve completo, sin recortes. */
 .k-slide.bare .k-bgimg{object-fit:contain}
 .k-slide::after{background:linear-gradient(90deg,rgba(8,8,20,.9) 0%,rgba(8,8,20,.62) 55%,rgba(8,8,20,.25) 100%)}
 .k-slide-txt{padding:24px 24px 68px;max-width:100%}
 .k-slide-price .amt{font-size:29px}
 .k-slide-price s{font-size:16px}
 .k-dots{left:24px}
 .k-reco{grid-template-columns:1fr 1fr}
 .k-grid{grid-template-columns:repeat(2,1fr)}
 .k-grid.gp{grid-template-columns:repeat(2,1fr)}
 .k-stream-grid,.k-tiles,.k-trust{grid-template-columns:1fr}
 .k-row{flex-wrap:wrap}
 .k-row-img{width:100%;height:110px}
 .k-more{margin-left:0}
}
@media(prefers-reduced-motion:reduce){
 .k-home *, .k-home *::before, .k-home *::after{animation-duration:.01ms !important;animation-iteration-count:1 !important;transition-duration:.01ms !important}
 .k-reveal:global(.k-armed){opacity:1;transform:none;transition:none}
}
/* Móvil v12: hero en proporciones de app (texto y controles menos
   grandes; flechas oscuras translúcidas en vez de blanco sólido).
   El padding inferior de .k-slide-txt ya era 68px a ≤760, suficiente
   para que el texto no toque los dots (bottom:18px). */
@media(max-width:760px){
 .k-slide-txt h3{font-size:26px;line-height:1.08}
 .k-slide-txt p{font-size:15px}
 .k-slide-price .amt{font-size:27px}
 .k-arrow{width:42px;height:42px;background:#0d0f18cc;border:1px solid var(--line);color:#fff}
 .k-cta{padding:11px 22px;font-size:14.5px}
}
/* Tokens v9 (pedido de Miguel 2026-12-24): fuera el banner morado con
   brillo animado y el texto que lo nombraba a él; ahora es una tarjeta
   más del Inicio, en el mismo lenguaje que .gp-block/.stats-grid
   (degradado #17102b→#0d0f18, borde #8b5cf655, radio 18), con las 3
   formas reales de ganar tokens reusando las filas .earn-row del
   panel del cliente. Sin Vesselito: el bloque se explica solo. */
.tk-block{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,430px);gap:26px;align-items:center;background:linear-gradient(180deg,#17102b,#0d0f18);border:1px solid #8b5cf655;border-radius:18px;padding:24px;margin-top:36px}
.tk-badge{display:inline-block;background:linear-gradient(90deg,#7c3aed,#0d9488);color:#fff;font-size:11px;font-weight:950;letter-spacing:.16em;padding:6px 13px;border-radius:99px;margin-bottom:10px}
.tk-block h2{margin:0 0 8px;font-size:clamp(26px,2.6vw,34px)}
.tk-block p{color:#dfe5f8;margin:0 0 16px;line-height:1.55;max-width:560px}
.tk-cta{font-size:16px;padding:14px 22px}
.tk-note{display:block;color:var(--mut);font-weight:750;margin-top:9px}
.tk-earn{display:flex;flex-direction:column;gap:10px;min-width:0}
.tk-earn h3{margin:0 0 2px;font-size:16px}
@media(max-width:760px){
 .tk-block{grid-template-columns:1fr;padding:20px 16px;gap:18px}
 .tk-cta{width:100%}
}
</style>
