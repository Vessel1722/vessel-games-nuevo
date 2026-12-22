<script>
import {products,supa,money,addCart,minPrice} from '../data.js';
import {serviceImage,serviceFallback} from '../service-images.js';
import {hashParts} from '../urlstate.js';
import Banner from '../Banner.svelte';
import {onMount} from 'svelte';
let {onopen,onbuy,title='Redes',sub='',line='',benefits=[],color='#ec4899',img:bannerImg='/pose-redes.webp',sec='redes',icon='📱',pill='REDES'}= $props();
/* Sección Redes — diseño M «tarjetas anchas» FIEL AL MOCKUP
   (v37, 2026-12-21: Miguel eligió el diseño M por el mockup
   «Opción M», pero la v35 dejó las fotos estilo G y la paleta
   K-B y la rechazó en vivo — «no veo las mismas imagenes y el
   diseño y el color tambien cambiaron». La v37 rehace la tarjeta
   como el mockup: foto cálida por plataforma a todo el alto,
   etiqueta «PLATAFORMA · TIPO», columna de precio separada,
   «Comprar» con degradado morado y dorado suave en destacados.)
   REEMPLAZA al K «neón gaming» + K1 «tarjeta
   expandible» del mismo día: ya en producción, el K no le gustó
   cómo se ve). Tarjetas horizontales ANCHAS, 2 por fila en PC y 1
   en móvil, con FORMATO FIJO idéntico para todo servicio:
   foto cálida por plataforma a la izquierda; al centro etiqueta,
   título, línea meta
   (refill/entrega reales) y UNA fila de píldoras de cantidad con
   MÁXIMO 4 cantidades + píldora final «+N más» si hay más; a la
   derecha el bloque de precio (se actualiza al elegir píldora)
   con «Comprar» y «Agregar al carrito».
   Condición de Miguel: la tarjeta NUNCA se deforma — nada de
   panel expandible ni scroll interno en la tarjeta; traiga el
   servicio 2 o 20 variantes, la altura y el aspecto son los
   mismos. La lista COMPLETA de variantes (con sus grupos
   ESTÁNDAR / REFILL) vive en la FICHA del producto: la píldora
   «+N más» y el clic en foto/título la abren.
   Filtros en píldoras arriba (plataformas, y tipos en un segundo
   renglón), contando TARJETAS; sustituyen a la barra lateral.
   Paleta v37 (la del mockup): tarjeta oscura cálida, foto limpia
   sin tinte, dorado suave en la píldora destacada sobre la foto
   y morado en botones y en la píldora elegida.
   Los datos son los mismos de la tienda: products('redes') con
   su fusión real (46 tarjetas / 52 servicios). Comprar/Agregar
   actúan sobre la variante elegida en las píldoras (la más
   barata por defecto), con el mismo item resuelto de siempre
   (compatible con la bandeja de comentarios personalizados). */
let items=$state([]),err=$state(''),loaded=$state(false),cur=$state(0);
/* Búsqueda aplicada al llegar con link (#redes?q=seguidores): la
   vista «Ver todos» del buscador general enlaza con la q en la
   URL, como en Xbox y Cuentas (v31). */
const qParam=(()=>{const h=hashParts();return h.sec==='redes'?(h.params.get('q')||''):''})();
let q=$state(qParam),svcCounts=$state({});
let plat=$state(''),tipo=$state('');
let addedKey=$state('');let addedT;
let selMap=$state({});
onMount(()=>{const f=()=>cur++;addEventListener('currency',f);return()=>removeEventListener('currency',f)});
const PLAT_COLOR={Instagram:'#e1306c',TikTok:'#fe2c55',Facebook:'#1877f2',YouTube:'#ff0033',Spotify:'#1db954',X:'#f7f5ff',Twitch:'#a970ff',Telegram:'#229ed9',Kick:'#53fc18'};
/* Acentos por plataforma con el tratamiento K-B «Plataforma
   suave»: el color queda SOLO en el borde fino, el chip y los
   precios; el brillo (glow) va tenue (.14–.16) y la foto va
   limpia, sin velo de color. */
const PLAT_STYLE={
 Instagram:{ac:'#e1306c',ac2:'#f77737',gl:'rgba(225,48,108,.16)'},
 TikTok:{ac:'#25f4ee',ac2:'#fe2c55',gl:'rgba(37,244,238,.14)'},
 YouTube:{ac:'#ff0033',ac2:'#ff5e3a',gl:'rgba(255,0,51,.16)'},
 Facebook:{ac:'#1877f2',ac2:'#00c6ff',gl:'rgba(24,119,242,.16)'},
 Spotify:{ac:'#1db954',ac2:'#a6ff00',gl:'rgba(29,185,84,.15)'},
 Twitch:{ac:'#a970ff',ac2:'#6441a5',gl:'rgba(169,112,255,.16)'},
 Telegram:{ac:'#229ed9',ac2:'#54c8f0',gl:'rgba(34,158,217,.16)'},
 Kick:{ac:'#53fc18',ac2:'#a8ff3e',gl:'rgba(83,252,24,.15)'},
 X:{ac:'#e8eaf6',ac2:'#8b93b8',gl:'rgba(232,234,246,.14)'}};
const styleOf=p=>PLAT_STYLE[p]||{ac:'#8b5cf6',ac2:'#22d3ee',gl:'rgba(139,92,246,.16)'};
const PLAT_ICON={
 Instagram:'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zm5 5.5A4.5 4.5 0 1 0 12 16.5 4.5 4.5 0 0 0 12 7.5zm5.2-.9a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2z',
 TikTok:'M16.6 3c.4 2.1 1.8 3.6 4 3.9v3c-1.6 0-3-.5-4-1.3v6.6a5.9 5.9 0 1 1-5.9-5.9c.3 0 .7 0 1 .1v3.1a2.8 2.8 0 1 0 1.9 2.7V3h3z',
 Facebook:'M14 8.5V6.8c0-.8.2-1.3 1.4-1.3H17V2.5h-2.9C11.2 2.5 10 4.2 10 6.5v2H7.5V12H10v9.5h4V12h2.7l.4-3.5H14z',
 YouTube:'M22 12s0-3.3-.4-4.8a2.5 2.5 0 0 0-1.8-1.8C18.3 5 12 5 12 5s-6.3 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.7 2 12 2 12s0 3.3.4 4.8a2.5 2.5 0 0 0 1.8 1.8c1.5.4 7.8.4 7.8.4s6.3 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.5.4-4.8.4-4.8zM10 15.5v-7l6 3.5-6 3.5z',
 Spotify:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.5 14.4a.9.9 0 0 1-1.2.3c-3.4-2.1-7.6-2.5-12.6-1.4a.9.9 0 1 1-.4-1.8c5.5-1.3 10.1-.8 13.9 1.5.4.2.5.8.3 1.2zm1.5-3.2a1.1 1.1 0 0 1-1.6.3c-3.9-2.4-9.8-3.1-14.4-1.7a1.1 1.1 0 0 1-.7-2.1c5.3-1.6 11.8-.8 16.3 2 .5.3.6 1 .4 1.5zm.1-3.3C13.5 7.1 5.9 6.9 3 8.7a1.3 1.3 0 1 1-1.3-2.2c3.4-2.1 11.7-2.2 16.9.9a1.3 1.3 0 0 1-1.5 2.5z',
 Twitch:'M4.3 1L1.5 5.7v15.8h5.6V24h2.9l2.5-2.5h3.9L21.9 16V1H4.3zm15.7 13.6l-3 3h-4.8l-2.5 2.5v-2.5H5.3V3h14.7v11.6zM16.9 6.9v5.6h-2V6.9h2zm-5.3 0v5.6h-2V6.9h2z',
 Telegram:'M21.9 4.4l-3.1 14.7c-.2 1-.8 1.3-1.7.8l-4.7-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-5L18.6 6.9c.4-.4-.1-.6-.6-.2L6.6 13.9 2.1 12.5c-1-.3-1-1 .2-1.4l17.6-6.8c.8-.3 1.5.2 2 .7z',
 X:'M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.4 22H3.3l7.3-8.3L2.8 2h6.4l4.4 5.9L18.9 2zm-1.1 18.1h1.7L8.1 3.8H6.3l11.5 16.3z'};
/* Fotos NUEVAS estilo mockup M (v37, 2026-12-21): Miguel aprobó
   el diseño M por el MOCKUP, pero la v35 dejó las fotos estilo G
   y la paleta K-B y lo rechazó en vivo («no veo las mismas
   imagenes y el diseño y el color tambien cambiaron»). Ahora cada
   tarjeta usa una foto cálida por PLATAFORMA — mano sosteniendo
   un teléfono que muestra la app, luz dorada sobre fondo oscuro,
   como las del mockup — generadas en public/redes-m/. Nada de
   fotos estilo G con texto impreso en las tarjetas (esas quedan
   solo como portadas del banner de sección). */
const PLAT_PHOTO={Instagram:'/redes-m/instagram.webp',TikTok:'/redes-m/tiktok.webp',Facebook:'/redes-m/facebook.webp',YouTube:'/redes-m/youtube.webp',Spotify:'/redes-m/spotify.webp',X:'/redes-m/x.webp',Twitch:'/redes-m/twitch.webp',Telegram:'/redes-m/telegram.webp',Kick:'/redes-m/kick.webp'};
const photoOf=p=>PLAT_PHOTO[p]||'/redes-m/instagram.webp';
/* Misma lectura de plataforma que data.js: «IG …» cuenta como
   Instagram y el resto manda por la primera palabra del título. */
const platformOf=t=>/^ig\b/i.test(String(t||''))?'Instagram':(String(t||'').trim().split(/\s+/)[0]||'Redes');
const typeOf=t=>{const s=String(t||'').toLowerCase();
 if(/seguidores|suscriptores|miembros|followers/.test(s))return 'Seguidores';
 if(/comentarios|comments/.test(s))return 'Comentarios';
 if(/likes|me gusta/.test(s))return 'Likes';
 if(/vistas|views|reproducciones|visualizaciones|espectadores/.test(s))return 'Vistas';
 return 'Guardados y más'};
$effect(()=>{loaded=false;items=[];err='';selMap={};
 products('redes').then(d=>{
  items=d.map((p,i)=>{const opts=(p.options||[]).filter(o=>o.price>0);
   return{id:'redes-'+p.id,title:p.title,platform:platformOf(p.title),type:typeOf(p.title),
    photo:photoOf(platformOf(p.title)),
    image:serviceImage('redes',p.title),fallbackImage:serviceFallback('redes'),watermark:true,
    price:minPrice(p),from:opts.length>1,tag:'Redes',categoryLabel:'Redes',options:opts,
    desc:p.description,refill:p.refill||'',delivery:'Entrega a tu usuario o enlace',region:'Global',
    badge:p.soldout?'Agotado':(p.badge||'Disponible'),soldout:p.soldout,order:i}});
  loaded=true}).catch(e=>{console.error(e);err='No se pudo cargar la sección. Revisa tu conexión e intenta de nuevo.';loaded=true})});
/* Conteo total de SERVICIOS (52), con el mismo criterio que aplica
   data.js para Redes: filas vigentes de products (activas, id>=224),
   antes de la fusión en 46 tarjetas. Solo vive en el encabezado de
   la sección («46 paquetes · 52 servicios»). */
supa('products','select=id,title,active&category=eq.redes&limit=300').then(rows=>{
 const m={};for(const p of rows||[]){if(p.active===false||!(Number(p.id)>=224))continue;
  const pl=platformOf(p.title);m[pl]=(m[pl]||0)+1}
 svcCounts=m}).catch(()=>{});
let totalSvc=$derived(Object.values(svcCounts).reduce((a,b)=>a+b,0));
/* Conteos de los FILTROS en píldoras: por TARJETA (las 46 que se
   ven), derivados de items — la barra lateral vieja contaba
   servicios sueltos (52) y no cuadraba con el encabezado
   (auditoría de producción 2026-12-21). */
let cardCounts=$derived.by(()=>{const m={},tm={};
 for(const it of items){m[it.platform]=(m[it.platform]||0)+1;tm[it.type]=(tm[it.type]||0)+1}
 return{m,tm}});
/* Orden de los filtros: primero las plataformas/tipos conocidos
   en su orden de tienda; cualquier otro que traigan los datos va
   después, tal cual. Solo se listan los que tienen tarjetas. */
const PLAT_ORDER=['Instagram','TikTok','Facebook','YouTube','Spotify','X','Twitch','Telegram','Kick'];
const TYPE_ORDER=['Seguidores','Likes','Vistas','Comentarios','Guardados y más'];
let platList=$derived([...PLAT_ORDER.filter(p=>cardCounts.m[p]),...Object.keys(cardCounts.m).filter(p=>!PLAT_ORDER.includes(p))]);
let typeList=$derived([...TYPE_ORDER.filter(t=>cardCounts.tm[t]),...Object.keys(cardCounts.tm).filter(t=>!TYPE_ORDER.includes(t))]);
let view=$derived(items.filter(x=>(!plat||x.platform===plat)&&(!tipo||x.type===tipo)&&(!q||(x.title+' '+x.platform+' '+(x.desc||'')).toLowerCase().includes(q.toLowerCase()))));
/* Portadas del banner (v30): una por plataforma — Instagram, TikTok
   y Facebook (o YouTube) — tomadas de servicios reales de cada una.
   Antes salían las 3 primeras tarjetas tal cual y las 3 eran de
   Instagram: el banner no enseñaba la variedad de redes que hay. */
const COVER_PLATS=['Instagram','TikTok','Facebook','YouTube'];
let bannerCovers=$derived.by(()=>{const picked=[];
 for(const p of COVER_PLATS){const it=items.find(x=>x.platform===p);
  if(it&&!picked.includes(it.image))picked.push(it.image);
  if(picked.length>=3)break}
 for(const x of items){if(picked.length>=3)break;
  if(x.image&&!picked.includes(x.image))picked.push(x.image)}
 return picked});
function limpiar(){q='';plat='';tipo=''}
/* --- Píldoras de cantidad y variante elegida -------------------- */
/* La fila de píldoras muestra como máximo las primeras 4
   cantidades del servicio; el resto vive en la ficha («+N más»).
   La variante elegida por defecto es la más barata (el «desde»)
   si está entre las visibles; si no, la primera visible. */
const shownOpts=item=>(item.options||[]).slice(0,4);
function selOpt(item){const shown=shownOpts(item);if(!shown.length)return null;
 const n=selMap[item.id];
 const picked=n?shown.find(o=>o.name===n):null;
 return picked||shown.find(o=>o.price===item.price)||shown[0]}
function pick(item,o){selMap[item.id]=o.name}
/* Precio partido como en el mockup M: monto grande y moneda
   chica al lado, siempre partido desde money() (una sola fuente:
   un solo «MXN», sin sufijos a mano). */
const moneyParts=v=>{const p=money(v).split(' ');return{n:p[0],c:p.slice(1).join(' ')}};
/* Descuento REAL de la variante elegida, para la píldora sobre
   la foto (el «-15%» del mockup): solo aparece si los datos
   traen precio anterior mayor; no se inventa ningún porcentaje. */
const discOf=o=>o&&+o.old_price>+o.price?Math.round((1-o.price/+o.old_price)*100):0;
/* Etiqueta de la píldora: SOLO la cantidad, como en el mockup
   («100», «500», «1,000», «5,000»). Se quita el prefijo de grupo
   en fusionadas («Estándar · 500» → «500», el grupo va como
   encabezado en la ficha) y la unidad cuando repite la del
   servicio («1,000 Seguidores» → «1,000»: el título de la tarjeta
   ya dice el servicio). Si el nombre no es una cantidad con
   unidad del servicio («15 min en vivo»), se muestra tal cual.
   Las píldoras compactas mantienen la fila en un solo renglón y
   la tarjeta con el mismo alto traiga 2 o 20 variantes. */
function unitOf(item){return item.title.startsWith(item.platform+' ')?item.title.slice(item.platform.length+1):item.title}
function rowLabel(item,o){let n=String(o.name||'');
 if(o.variant&&n.startsWith(o.variant+' · '))n=n.slice(o.variant.length+3);
 n=n.trim();
 const unit=unitOf(item);
 if(unit&&n.endsWith(' '+unit))n=n.slice(0,-(unit.length+1)).trim();
 return n}
/* Píldora dorada sobre la foto (el destacado del mockup): solo
   con un dato real que valga la pena — el refill del servicio.
   «Disponible» (el badge por defecto) y «Refill no indicado» no
   se muestran: serían ruido, no un destacado. */
const badgeOf=item=>/^Refill/.test(item.badge||'')&&!/no indicado/i.test(item.badge)?item.badge:'';
/* Línea meta de la tarjeta: refill real del servicio; en
   fusionadas, «Refill disponible» si alguna variante lo trae. */
function refillLine(item){const r=String(item.refill||'');
 if(r&&!/no indicado/i.test(r))return r;
 return (item.options||[]).some(o=>/^Refill/.test(String(o.refill||'')))?'Refill disponible':'Sin refill'}
/* Item resuelto SIN options, con el mismo armado que la ficha al
   comprar una variante (App.buyNow solo acepta artículos ya
   resueltos; con options el «Comprar» no tendría efecto). El
   título conserva el nombre del servicio («… — Comentarios
   personalizados …»), así la bandeja de comentarios del checkout
   lo sigue detectando igual que con el diseño K1. */
function resolved(item,o){return {...item,options:undefined,
 id:item.id+'-'+o.name,price:o.price,title:item.title+' — '+o.name,
 desc:String(o.description||item.desc||'').replace(/\s*·\s*/g,' · '),
 refill:o.refill||item.refill||''}}
function buyOpt(item,o){if(o&&!item.soldout)onbuy?.(resolved(item,o))}
function addOpt(item,o){if(!o||item.soldout)return;
 const r=resolved(item,o);addCart(r);addedKey=r.id;clearTimeout(addedT);
 addedT=setTimeout(()=>addedKey='',1800)}
/* Abrir la ficha con TODAS las variantes: se pasa el precio de la
   variante elegida en las píldoras para que la ficha la abra
   preseleccionada (App.open elige la opción que coincide con el
   precio del item). */
function openFicha(item){const o=selOpt(item);onopen?.(o?{...item,price:o.price}:item)}
</script>
<div class="rm-wrap">
 <Banner {title} {sub} {line} {benefits} {color} img={bannerImg} {sec} {icon} {pill} wide covers={bannerCovers} />
 <!-- Aviso de términos (v30): el mismo aviso de la tienda anterior,
      redactado más claro y mejor presentado, SIN cambiar ninguna
      regla. Va bajo el banner y antes de la rejilla, para que el
      cliente lo lea antes de comprar. -->
 <section class="rm-terms" aria-label="Términos y condiciones de servicios de redes">
  <div class="rm-terms-head">
   <span class="rm-terms-ico" aria-hidden="true">⚠</span>
   <h2>Términos y condiciones de servicios de redes</h2>
  </div>
  <p class="rm-terms-intro">Antes de comprar servicios para redes sociales, revisa las condiciones de esta sección.</p>
  <div class="rm-terms-box">
   <h3>Condiciones principales</h3>
   <ul>
    <li><b>Garantía de 25 días:</b> aplica solo si se caen <b>todos</b> los seguidores de tu pedido.</li>
    <li>Los servicios con bots pueden tener caídas y <b>no entran en la garantía</b>.</li>
    <li><b>Sin reembolsos:</b> una vez que el servicio fue solicitado o ya inició, no se hacen reembolsos.</li>
    <li>Si tu cuenta está <b>mal configurada</b> (privada o con datos incorrectos), el servicio puede detenerse y queda <b>sin garantía</b>.</li>
    <li>El tiempo de entrega puede ser de <b>hasta 7 días</b>.</li>
    <li>Todo uso de estos servicios es bajo <b>responsabilidad del comprador</b>.</li>
    <li>Al comprar, <b>aceptas todos los términos y condiciones</b>.</li>
   </ul>
  </div>
 </section>
 <div class="tools results-head">
  <span class="count">{#if loaded}<b>{items.length}</b> paquetes{#if totalSvc} · <b>{totalSvc}</b> servicios{/if}{#if view.length!==items.length} · <b>{view.length}</b> en pantalla{/if}{:else}Redes{/if}</span>
  <input placeholder="Buscar en Redes…" bind:value={q} aria-label="Buscar servicio en Redes">
 </div>
 <!-- Filtros en píldoras (diseño M): plataformas en el primer
      renglón y tipos en el segundo, contando TARJETAS. Sustituyen
      a la barra lateral del diseño K. -->
 <div class="rm-filters">
  <div class="rm-frow" role="group" aria-label="Filtrar por plataforma">
   <button class="rm-fpill" class:on={!plat} onclick={()=>plat=''}>Todas{#if loaded}<em>{items.length}</em>{/if}</button>
   {#each platList as p}<button class="rm-fpill" class:on={plat===p} onclick={()=>plat=p}>{p}<em>{cardCounts.m[p]||0}</em></button>{/each}
  </div>
  <div class="rm-frow" role="group" aria-label="Filtrar por tipo de servicio">
   <button class="rm-fpill" class:on={!tipo} onclick={()=>tipo=''}>Todos{#if loaded}<em>{items.length}</em>{/if}</button>
   {#each typeList as t}<button class="rm-fpill" class:on={tipo===t} onclick={()=>tipo=t}>{t}<em>{cardCounts.tm[t]||0}</em></button>{/each}
  </div>
 </div>
 {#if err}<p class="err">{err}</p>
 {:else if !loaded}<div class="rm-grid" aria-busy="true" aria-label="Cargando servicios">{#each Array(4) as _}<div class="rm-card rm-sk"><div class="rm-sk-img"></div><div class="rm-sk-main"><div class="rm-sk-line"></div><div class="rm-sk-line short"></div><div class="rm-sk-line"></div></div></div>{/each}</div>
 {:else if !view.length}<div class="empty"><p>No encontré servicios con esos filtros.</p><button class="cta" onclick={limpiar}>Limpiar filtros</button></div>
 {:else}
 <div class="rm-grid">
  {#each view as item (item.id)}
  {@const sel=selOpt(item)}
  {@const shown=shownOpts(item)}
  <article class="rm-card" class:soldout={item.soldout}>
   <button class="rm-img" onclick={()=>openFicha(item)} aria-label="Ver {item.title}">
    <img loading="lazy" decoding="async" width="880" height="495" src={item.photo} alt={item.title} onerror={e=>{e.currentTarget.src=item.image||item.fallbackImage||'/logo-vessel.webp'}}>
    {#if item.soldout}<span class="rm-agotado">AGOTADO</span>
    {:else if discOf(sel)}<span class="rm-badge disc">-{discOf(sel)}%</span>
    {:else if badgeOf(item)}<span class="rm-badge">{badgeOf(item)}</span>{/if}
    <span class="rm-chip">{#if PLAT_ICON[item.platform]}<svg viewBox="0 0 24 24" width="14" height="14" fill={PLAT_COLOR[item.platform]||'#8b5cf6'} aria-hidden="true"><path d={PLAT_ICON[item.platform]}/></svg>{:else}<span class="rm-dot" style="background:{PLAT_COLOR[item.platform]||'#8b5cf6'}"></span>{/if}{item.platform}</span>
   </button>
   <div class="rm-main">
    <p class="rm-kicker">{#if PLAT_ICON[item.platform]}<svg viewBox="0 0 24 24" width="15" height="15" fill={PLAT_COLOR[item.platform]||'#8b5cf6'} aria-hidden="true"><path d={PLAT_ICON[item.platform]}/></svg>{/if}<span>{item.platform} · {item.type}</span></p>
    <h3><button class="rm-title" onclick={()=>openFicha(item)}>{item.title}</button></h3>
    <p class="rm-meta"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg><span>{refillLine(item)}</span></p>
    {#if shown.length}
    <div class="rm-pills">
     {#each shown as o}<button type="button" class="rm-pill" class:on={sel===o} aria-pressed={sel===o} onclick={()=>pick(item,o)}>{rowLabel(item,o)}</button>{/each}
     {#if item.options.length>shown.length}<button type="button" class="rm-pill more" onclick={()=>openFicha(item)}>+{item.options.length-shown.length} más</button>{/if}
    </div>
    {/if}
    <p class="rm-del"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>{item.delivery}</span></p>
   </div>
   <div class="rm-buy">
    <span class="rm-desde">{sel&&sel.price===item.price?'Desde':'Precio'}</span>
    {#key cur}{@const mp=moneyParts(sel?.price??item.price)}<span class="rm-price">{mp.n}{#if mp.c}<small>{mp.c}</small>{/if}</span>{/key}
    {#if sel}<span class="rm-varname">{rowLabel(item,sel)}</span>{/if}
    {#if sel?.old_price&&sel.old_price>sel.price}<s class="rm-old">{money(sel.old_price)}</s>{/if}
    <button type="button" class="rm-buybtn" disabled={item.soldout} onclick={()=>buyOpt(item,sel)}>{item.soldout?'Sin existencia':'Comprar'} {#if !item.soldout}<span aria-hidden="true">→</span>{/if}</button>
    <button type="button" class="rm-addbtn" disabled={item.soldout} onclick={()=>addOpt(item,sel)}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1.4"/><circle cx="19" cy="21" r="1.4"/><path d="M2.5 3h2l2.6 12.4a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.6L21.5 7H6"/></svg>{sel&&addedKey===item.id+'-'+sel.name?'✓ Agregado':'Agregar al carrito'}</button>
    <span class="rm-safe"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>Compra protegida</span>
   </div>
  </article>
  {/each}
 </div>
 {/if}
</div>
<style>
/* Diseño M «tarjetas anchas» FIEL AL MOCKUP (v37, 2026-12-21):
   tarjetas horizontales de formato fijo, 2 por fila en PC y 1 en
   móvil. Foto cálida por plataforma a todo el alto a la
   izquierda, etiqueta + título + meta + píldoras de cantidad
   (máx. 4 + «+N más») al centro, columna de precio separada a la
   derecha. Sin panel expandible ni scroll interno: la tarjeta no
   se deforma traiga el servicio 2 o 20 variantes. Paleta del
   mockup: tarjeta oscura cálida, dorado suave en destacados y
   morado en botones y píldora elegida; foto limpia sin tinte. */
/* Aviso de términos (v30), sin cambios de texto ni de reglas. */
.rm-terms{margin:18px 0 2px;border:1px solid rgba(245,184,61,.45);background:linear-gradient(180deg,rgba(245,184,61,.07),rgba(245,184,61,.02));border-radius:18px;padding:18px 20px 16px}
.rm-terms-head{display:flex;align-items:center;gap:11px}
.rm-terms-ico{flex:none;width:34px;height:34px;display:grid;place-items:center;border-radius:50%;background:rgba(245,184,61,.16);border:1px solid rgba(245,184,61,.55);font-size:17px;line-height:1}
.rm-terms-head h2{margin:0;font-size:19.5px;font-weight:800;line-height:1.25;color:#fff}
.rm-terms-intro{margin:9px 0 13px;color:#c3cbdf;font-size:14.5px;line-height:1.5}
.rm-terms-box{background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.09);border-radius:14px;padding:14px 17px 13px}
.rm-terms-box h3{margin:0 0 9px;font-size:14px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:#ffc95e}
.rm-terms-box ul{list-style:none;margin:0;padding:0}
.rm-terms-box li{position:relative;padding:4.5px 0 4.5px 22px;font-size:14.5px;line-height:1.55;color:#dfe5f8}
.rm-terms-box li::before{content:"◆";position:absolute;left:2px;top:5px;font-size:10px;color:#f5b83d}
.rm-terms-box li b{color:#fff}
@media(max-width:760px){
 .rm-terms{padding:15px 14px 13px;border-radius:16px}
 .rm-terms-head h2{font-size:16.5px}
 .rm-terms-box{padding:12px 13px 10px}
 .rm-terms-box li{font-size:13.8px}
}
/* Filtros en píldoras */
.rm-filters{display:flex;flex-direction:column;gap:9px;margin:14px 0 18px}
.rm-frow{display:flex;flex-wrap:wrap;gap:8px}
.rm-fpill{display:inline-flex;align-items:center;gap:7px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.16);color:#dfe5f8;font-family:inherit;font-weight:800;font-size:13.5px;padding:8px 14px;border-radius:999px;cursor:pointer}
.rm-fpill em{font-style:normal;background:rgba(255,255,255,.09);border-radius:999px;padding:1px 8px;font-size:12px;color:#a8b3cf}
.rm-fpill:hover{border-color:rgba(255,255,255,.4)}
.rm-fpill.on{border-color:#a855f7;color:#fff;background:rgba(147,51,234,.16)}
.rm-fpill.on em{background:rgba(147,51,234,.3);color:#e9d5ff}
/* Rejilla y tarjeta ancha — v37 FIEL AL MOCKUP M: tarjeta oscura
   cálida sin padding (la foto cálida por plataforma sangra a todo
   el alto a la izquierda), centro con etiqueta «PLATAFORMA ·
   TIPO» en versalitas, título grande, meta real y píldoras
   rectangulares (la elegida con degradado morado), y columna de
   precio a la derecha separada por una línea vertical, con
   «Comprar» en degradado morado, «Agregar al carrito» oscuro con
   borde y la nota «Compra protegida». Dorado suave solo en la
   píldora destacada sobre la foto. Formato fijo: la tarjeta no se
   deforma traiga el servicio 2 o 20 variantes. */
.rm-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px;align-items:stretch}
@media(max-width:1150px){.rm-grid{grid-template-columns:1fr}}
.rm-card{display:flex;background:linear-gradient(180deg,#181221,#120d1a);border:1px solid rgba(245,197,107,.16);border-radius:16px;overflow:hidden;box-shadow:0 12px 32px rgba(0,0,0,.38)}
.rm-card.soldout{opacity:.75}
.rm-img{position:relative;flex:none;width:224px;align-self:stretch;border:0;padding:0;overflow:hidden;background:#0b0d16;cursor:pointer;display:block}
.rm-img img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.rm-badge{position:absolute;top:10px;left:10px;background:linear-gradient(135deg,#f5c56b,#e8a33d);color:#2a1a02;font-size:11px;font-weight:800;letter-spacing:.5px;padding:4px 10px;border-radius:999px;box-shadow:0 4px 12px rgba(0,0,0,.35)}
.rm-badge.disc{background:linear-gradient(135deg,#7c3aed,#a855f7);color:#fff}
.rm-chip{position:absolute;left:10px;bottom:10px;display:inline-flex;align-items:center;gap:6px;background:rgba(8,6,14,.8);border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:4px 11px;font-size:12.5px;font-weight:800;color:#f7f5ff}
.rm-dot{width:8px;height:8px;border-radius:50%;flex:none;display:inline-block}
.rm-agotado{position:absolute;top:10px;left:10px;background:#e5484d;color:#fff;font-size:11px;font-weight:800;letter-spacing:1px;padding:4px 9px;border-radius:8px}
.rm-main{flex:1;min-width:0;display:flex;flex-direction:column;padding:16px 18px}
.rm-kicker{display:flex;align-items:center;gap:7px;margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:1.8px;text-transform:uppercase;color:#a89ec2}
.rm-kicker svg{flex:none}
.rm-main h3{margin:0;font-size:23px;font-weight:800;line-height:1.2}
.rm-title{background:none;border:0;padding:0;color:inherit;font:inherit;text-align:left;cursor:pointer;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.rm-title:hover{color:#fff;text-decoration:underline}
.rm-meta{display:flex;align-items:center;gap:7px;color:#b3abcc;font-size:13.5px;margin:7px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rm-meta svg{flex:none;color:#a855f7}
.rm-meta span{overflow:hidden;text-overflow:ellipsis}
.rm-pills{display:flex;flex-wrap:wrap;gap:8px;margin-top:auto;padding-top:14px}
.rm-pill{background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.15);color:#eae6f7;font-family:inherit;font-weight:700;font-size:13.5px;padding:8px 15px;border-radius:9px;cursor:pointer;white-space:nowrap}
.rm-pill:hover{border-color:rgba(255,255,255,.45)}
.rm-pill.on{background:linear-gradient(135deg,#7c3aed,#a855f7);border-color:transparent;color:#fff;box-shadow:0 4px 14px rgba(147,51,234,.35)}
.rm-pill.more{border-style:dashed;color:#cfd6f2}
.rm-del{display:flex;align-items:center;gap:6px;color:#8f89a3;font-size:12.5px;margin:11px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rm-del svg{flex:none}
.rm-buy{flex:none;width:206px;display:flex;flex-direction:column;justify-content:center;gap:7px;border-left:1px solid rgba(255,255,255,.08);padding:16px 18px;text-align:center}
.rm-desde{font-size:12.5px;color:#9a93ad;font-weight:600}
/* Precio partido desde money(): monto grande + moneda chica, en
   UNA línea y con UN solo «MXN» (nada de sufijos a mano). */
.rm-price{font-size:29px;font-weight:800;color:#fff;line-height:1.05;white-space:nowrap}
.rm-price small{font-size:15px;font-weight:700;color:#c9c3da;margin-left:5px}
.rm-varname{font-size:12px;color:#8f89a3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rm-old{color:#8f89a3;font-size:13px;font-weight:400}
.rm-buybtn{background:linear-gradient(135deg,#7c3aed,#a855f7);color:#fff;font-family:inherit;font-weight:700;font-size:15px;padding:12px;border:0;border-radius:10px;cursor:pointer;box-shadow:0 6px 18px rgba(147,51,234,.3)}
.rm-buybtn:hover:not(:disabled){filter:brightness(1.12)}
.rm-buybtn:disabled{background:#2a2f47;color:#8b93b8;cursor:default;box-shadow:none}
.rm-addbtn{display:flex;align-items:center;justify-content:center;gap:8px;background:rgba(255,255,255,.04);color:#f2eefc;font-family:inherit;font-weight:700;font-size:13.5px;padding:11px 10px;border:1px solid rgba(255,255,255,.2);border-radius:10px;cursor:pointer}
.rm-addbtn:hover:not(:disabled){border-color:rgba(255,255,255,.45)}
.rm-addbtn:disabled{opacity:.55;cursor:default}
.rm-safe{display:flex;align-items:center;justify-content:center;gap:6px;font-size:12px;color:#8f89a3}
.rm-sk{pointer-events:none;min-height:196px}
.rm-sk-img{flex:none;width:224px;background:#171a2c}
.rm-sk-main{flex:1;padding:16px 18px}
.rm-sk-line{height:13px;border-radius:6px;background:#171a2c;margin:12px 0 0}
.rm-sk-line.short{width:45%}
@media(max-width:760px){
 .rm-card{flex-direction:column}
 .rm-img{width:100%;height:172px;align-self:auto}
 .rm-main{padding:14px 15px}
 .rm-main h3{font-size:20px}
 .rm-buy{width:auto;border-left:0;border-top:1px solid rgba(255,255,255,.08);padding:13px 15px 15px;flex-direction:row;align-items:center;flex-wrap:wrap;text-align:left;justify-content:flex-start}
 .rm-desde{width:100%}
 .rm-price{margin-right:auto}
 .rm-varname,.rm-old{width:100%}
 .rm-buybtn,.rm-addbtn{flex:1}
 .rm-safe{width:100%}
 .rm-sk-img{width:100%;height:120px}
}
</style>
