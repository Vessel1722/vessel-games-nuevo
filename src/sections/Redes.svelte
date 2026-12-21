<script>
import {products,supa,money,img,addCart} from '../data.js';
import {serviceImage,serviceFallback} from '../service-images.js';
import {hashParts} from '../urlstate.js';
import Banner from '../Banner.svelte';
import {onMount} from 'svelte';
let {onopen,onbuy,title='Redes',sub='',line='',benefits=[],color='#ec4899',img:bannerImg='/pose-redes.webp',sec='redes',icon='📱',pill='REDES'}= $props();
/* Sección Redes — diseño K «Neón gaming» con despliegue K1 «tarjeta
   expandible» (elegidos por Miguel el 2026-12-20; mockups en
   redes-disenos-3/propuesta-k y propuesta-k1). Rejilla de tarjetas
   de cristal oscuro; con el tratamiento K-B «Plataforma suave»
   el color va solo en el borde fino, el chip y los precios, la
   foto va limpia sin velo y el precio
   «desde» en neón del color de cada plataforma.
   Botones con la regla final vigente: «Comprar» (directa) y
   «Agregar al carrito» en la tarjeta, actuando sobre la variante
   «desde» (la más barata). «Ver opciones» expande la tarjeta EN EL
   SITIO (solo una abierta a la vez) con un panel conector del color
   de la plataforma: variantes en filas con su propio Comprar y
   agregar, agrupadas por tipo en las fusionadas (Estándar /
   Refill 10 días / Económico…). Condición de Miguel: el panel
   trae su propia barra para bajar — altura máxima 340px con
   scroll interno y barra visible (10px, del color de la
   plataforma), para que un servicio de 15-20 variantes no haga
   una sección de opciones larguísima.
   Los datos son los mismos de la tienda: products('redes') con su
   fusión real (46 tarjetas / 52 servicios); Streaming y Software
   siguen en Productos.svelte.
   v21: la sección ya trae las dos piezas que le faltaban contra el
   resto de la tienda — el Banner de sección con Vesselito (las
   props ya las mandaba App y aquí no se pintaban) y, dentro del
   panel K1, el bloque de información del servicio (descripción
   real + qué incluye: entrega, región y refill) con el Vesselito,
   como la tarjeta estándar muestra su descripción y la ficha su
   información. El bloque va dentro de la lista con scroll para
   que el panel conserve su tope de 340px. */
let items=$state([]),err=$state(''),loaded=$state(false),cur=$state(0);
/* Búsqueda aplicada al llegar con link (#redes?q=seguidores): la
   vista «Ver todos» del buscador general enlaza con la q en la
   URL, como en Xbox y Cuentas (v31). */
const qParam=(()=>{const h=hashParts();return h.sec==='redes'?(h.params.get('q')||''):''})();
let q=$state(qParam),svcCounts=$state({}),typeCounts=$state({});
/* Barra lateral de filtros (pedido de Miguel, v29): plataformas y
   tipos de servicio con conteos reales de SERVICIOS, con el mismo
   patrón de las demás secciones (.layout + aside.side + toggle
   «Filtros» plegable en móvil). Se combinan entre sí y con el
   buscador. */
let plat=$state(''),tipo=$state(''),fOpen=$state(false);
let fAct=$derived((plat?1:0)+(tipo?1:0));
let openId=$state(''),addedKey=$state('');let addedT;
onMount(()=>{const f=()=>cur++;addEventListener('currency',f);return()=>removeEventListener('currency',f)});
const PLAT_COLOR={Instagram:'#e1306c',TikTok:'#fe2c55',Facebook:'#1877f2',YouTube:'#ff0033',Spotify:'#1db954',X:'#f7f5ff',Twitch:'#a970ff',Telegram:'#229ed9',Kick:'#53fc18'};
/* Acentos por plataforma con el tratamiento K-B «Plataforma
   suave» (elegido por Miguel tras el K original): el color queda
   SOLO en el borde fino, el chip y los precios; el brillo (glow)
   va tenue (.14–.16) y la foto va limpia, sin velo de color. */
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
/* Misma lectura de plataforma que data.js: «IG …» cuenta como
   Instagram y el resto manda por la primera palabra del título. */
const platformOf=t=>/^ig\b/i.test(String(t||''))?'Instagram':(String(t||'').trim().split(/\s+/)[0]||'Redes');
const typeOf=t=>{const s=String(t||'').toLowerCase();
 if(/seguidores|suscriptores|miembros|followers/.test(s))return 'Seguidores';
 if(/comentarios|comments/.test(s))return 'Comentarios';
 if(/likes|me gusta/.test(s))return 'Likes';
 if(/vistas|views|reproducciones|visualizaciones|espectadores/.test(s))return 'Vistas';
 return 'Guardados y más'};
$effect(()=>{loaded=false;items=[];err='';openId='';
 products('redes').then(d=>{
  items=d.map((p,i)=>{const opts=(p.options||[]).filter(o=>o.price>0);
   const minOpt=opts.reduce((a,o)=>!a||o.price<a.price?o:a,null);
   return{id:'redes-'+p.id,title:p.title,platform:platformOf(p.title),type:typeOf(p.title),
    image:serviceImage('redes',p.title),fallbackImage:serviceFallback('redes'),watermark:true,
    price:minOpt?.price||0,from:opts.length>1,tag:'Redes',categoryLabel:'Redes',options:opts,
    desc:p.description,refill:p.refill||'',delivery:'Entrega a tu usuario o enlace',region:'Global',
    badge:p.soldout?'Agotado':(p.badge||'Disponible'),soldout:p.soldout,order:i}});
  loaded=true}).catch(e=>{console.error(e);err='No se pudo cargar la sección. Revisa tu conexión e intenta de nuevo.';loaded=true})});
/* Conteo total de SERVICIOS (52), con el mismo criterio que aplica
   data.js para Redes: filas vigentes de products (activas, id>=224),
   antes de la fusión en 46 tarjetas. */
supa('products','select=id,title,active&category=eq.redes&limit=300').then(rows=>{
 const m={},tm={};for(const p of rows||[]){if(p.active===false||!(Number(p.id)>=224))continue;
  const pl=platformOf(p.title);m[pl]=(m[pl]||0)+1;
  const tp=typeOf(p.title);tm[tp]=(tm[tp]||0)+1}
 svcCounts=m;typeCounts=tm}).catch(()=>{});
let totalSvc=$derived(Object.values(svcCounts).reduce((a,b)=>a+b,0));
/* Orden de la barra: primero las plataformas/tipos conocidos en su
   orden de tienda; cualquier otro que traigan los datos va después,
   tal cual. Solo se listan los que tienen servicios. */
const PLAT_ORDER=['Instagram','TikTok','Facebook','YouTube','Spotify','X','Twitch','Telegram','Kick'];
const TYPE_ORDER=['Seguidores','Likes','Vistas','Comentarios','Guardados y más'];
let platList=$derived([...PLAT_ORDER.filter(p=>svcCounts[p]),...Object.keys(svcCounts).filter(p=>!PLAT_ORDER.includes(p))]);
let typeList=$derived([...TYPE_ORDER.filter(t=>typeCounts[t]),...Object.keys(typeCounts).filter(t=>!TYPE_ORDER.includes(t))]);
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
/* --- Variante «desde» y grupos ----------------------------------- */
/* Los botones de la tarjeta actúan sobre la variante del precio
   «desde» (la más barata), como en la Card de la tienda. */
function fromOpt(item){const i=(item.options||[]).findIndex(o=>o.price===item.price);return item.options?.[i<0?0:i]||null}
/* En tarjetas fusionadas las variantes del panel se agrupan por
   tipo (Estándar / Refill 10 días / Económico…): se agrupa solo
   cuando la tarjeta trae más de un tipo distinto; si no, lista
   plana. */
function groupsOf(item){const opts=item.options||[];
 const vars=[...new Set(opts.map(o=>o.variant||''))];
 if(vars.length<2)return[{name:'',opts}];
 const out=[];for(const o of opts){const g=out.find(x=>x.name===(o.variant||''));
  if(g)g.opts.push(o);else out.push({name:o.variant||'',opts:[o]})}
 return out}
/* Etiqueta de la fila: cantidad + unidad del servicio («5,000
   Guardados»). En fusionadas el nombre de la variante ya trae el
   tipo («Estándar · 500»): se quita el tipo (va en el encabezado
   del grupo) y queda la cantidad. Si el nombre no es una cantidad
   pura, se muestra tal cual. */
function unitOf(item){return item.title.startsWith(item.platform+' ')?item.title.slice(item.platform.length+1):item.title}
function rowLabel(item,o){let n=String(o.name||'');
 if(o.variant&&n.startsWith(o.variant+' · '))n=n.slice(o.variant.length+3);
 n=n.trim();
 return /^[\d][\d.,\s]*(k|mil)?$/i.test(n)?n+' '+unitOf(item):n}
/* Línea de refill bajo el título, como en el mockup: sale del
   refill de la tarjeta; en fusionadas, «Refill disponible» si
   alguna variante lo trae. */
function refillLine(item){const r=String(item.refill||'');
 if(r&&!/no indicado/i.test(r))return r;
 return (item.options||[]).some(o=>/^Refill/.test(String(o.refill||'')))?'Refill disponible':'Sin refill'}
/* Descripción del servicio para el bloque de información del panel:
   la real que ya trae el producto (data.js la arma limpia para el
   cliente: «Seguidores para tu cuenta · Refill 10 días»; en las
   fusionadas, «Elige cantidad y tipo · refill según la variante
   elegida»). Si un servicio no trajera texto, se construye con el
   mismo formato desde sus campos reales (servicio + refill), nunca
   con la descripción interna del proveedor. */
function infoDesc(item){const d=String(item.desc||'').trim();
 return d||unitOf(item)+' para tu cuenta · '+refillLine(item)}
/* Item resuelto SIN options, con el mismo armado que la ficha al
   comprar una variante (App.buyNow solo acepta artículos ya
   resueltos; con options el «Comprar» no tendría efecto). */
function resolved(item,o){return {...item,options:undefined,
 id:item.id+'-'+o.name,price:o.price,title:item.title+' — '+o.name,
 desc:String(o.description||item.desc||'').replace(/\s*·\s*/g,' · '),
 refill:o.refill||item.refill||''}}
function buyOpt(item,o){if(o&&!item.soldout)onbuy?.(resolved(item,o))}
function addOpt(item,o){if(!o||item.soldout)return;
 const r=resolved(item,o);addCart(r);addedKey=r.id;clearTimeout(addedT);
 addedT=setTimeout(()=>addedKey='',1800)}
function toggle(item){openId=openId===item.id?'':item.id}
</script>
<div class="rk-wrap">
 <div class="layout section-layout">
  <button class="side-toggle" aria-expanded={fOpen} onclick={()=>fOpen=!fOpen}><span>🔎 Filtros{#if fAct}<em>{fAct}</em>{/if}</span><span class="st-chev">{fOpen?'▴':'▾'}</span></button>
  <aside class="side rk-side" class:open={fOpen}>
   <h3>Plataforma</h3>
   <button class:on={!plat} onclick={()=>plat=''}><span>Todas</span>{#if totalSvc}<em>{totalSvc}</em>{/if}</button>
   {#each platList as p}<button class:on={plat===p} onclick={()=>plat=p}><span>{p}</span><em>{svcCounts[p]||0}</em></button>{/each}
   <h3>Tipo de servicio</h3>
   <button class:on={!tipo} onclick={()=>tipo=''}><span>Todos</span>{#if totalSvc}<em>{totalSvc}</em>{/if}</button>
   {#each typeList as t}<button class:on={tipo===t} onclick={()=>tipo=t}><span>{t}</span><em>{typeCounts[t]||0}</em></button>{/each}
   <button class="clear" onclick={limpiar}>Limpiar filtros</button>
   <button class="side-done" onclick={()=>fOpen=false}>Ver resultados</button>
  </aside>
  <div class="section-main">
 <Banner {title} {sub} {line} {benefits} {color} img={bannerImg} {sec} {icon} {pill} wide covers={bannerCovers} />
 <!-- Aviso de términos (v30): el mismo aviso de la tienda anterior,
      redactado más claro y mejor presentado, SIN cambiar ninguna
      regla. Va bajo el banner y antes de la rejilla, para que el
      cliente lo lea antes de comprar. -->
 <section class="rk-terms" aria-label="Términos y condiciones de servicios de redes">
  <div class="rk-terms-head">
   <span class="rk-terms-ico" aria-hidden="true">⚠</span>
   <h2>Términos y condiciones de servicios de redes</h2>
  </div>
  <p class="rk-terms-intro">Antes de comprar servicios para redes sociales, revisa las condiciones de esta sección.</p>
  <div class="rk-terms-box">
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
 {#if err}<p class="err">{err}</p>
 {:else if !loaded}<div class="rk-grid" aria-busy="true" aria-label="Cargando servicios">{#each Array(8) as _}<div class="rk-card rk-sk"><div class="rk-sk-img"></div><div class="rk-sk-line"></div><div class="rk-sk-line short"></div><div class="rk-sk-line"></div></div>{/each}</div>
 {:else if !view.length}<div class="empty"><p>No encontré servicios con esos filtros.</p><button class="cta" onclick={limpiar}>Limpiar filtros</button></div>
 {:else}
 <div class="rk-grid">
  {#each view as item (item.id)}
  {@const st=styleOf(item.platform)}
  {@const fo=fromOpt(item)}
  {@const open=openId===item.id}
  <article class="rk-card" class:soldout={item.soldout} class:open style="--ac:{st.ac};--ac2:{st.ac2};--gl:{st.gl}">
   <div class="rk-cover">
    <button class="rk-coverbtn" onclick={()=>onopen?.(item)} aria-label={item.title}>
     <img loading="lazy" decoding="async" width="1200" height="750" src={img(item.image,640)} alt={item.title} onerror={e=>{e.currentTarget.src=item.fallbackImage||'/logo-vessel.webp'}}>
    </button>
    <div class="rk-veil"></div>
    <div class="rk-shade"></div>
    <span class="rk-chip">{#if PLAT_ICON[item.platform]}<svg viewBox="0 0 24 24" width="15" height="15" fill={PLAT_COLOR[item.platform]||'#8b5cf6'} aria-hidden="true"><path d={PLAT_ICON[item.platform]}/></svg>{:else}<span class="rk-dot" style="background:{PLAT_COLOR[item.platform]||'#8b5cf6'}"></span>{/if}{item.platform}</span>
    <span class="rk-tag">{item.type}</span>
    {#if item.soldout}<span class="rk-agotado">AGOTADO</span>{/if}
   </div>
   <div class="rk-body">
    <h3><button class="rk-title" onclick={()=>onopen?.(item)}>{item.title}</button></h3>
    <div class="rk-refill">{refillLine(item)}{#if fo} · desde {rowLabel(item,fo)}{/if}</div>
    <div class="rk-pricerow">
     <span class="rk-price"><span class="rk-lab">DESDE</span>{#key cur}<b>{money(item.price)}</b>{/key} <small>MXN</small></span>
     {#if item.options?.length>1}<button type="button" class="rk-toggle" aria-expanded={open} onclick={()=>toggle(item)}>{open?'Ocultar opciones ▴':'Ver opciones ▾'}</button>{/if}
    </div>
    {#if item.options?.length}
    <div class="rk-actions">
     <button type="button" class="rk-buy" disabled={item.soldout} onclick={()=>buyOpt(item,fo)}>{item.soldout?'Sin existencia':'Comprar'}</button>
     <button type="button" class="rk-add" disabled={item.soldout} onclick={()=>addOpt(item,fo)}>{fo&&addedKey===item.id+'-'+fo.name?'✓ Agregado':'+ Agregar al carrito'}</button>
    </div>
    {/if}
    {#if open&&item.options?.length}
    <div class="rk-panel">
     <div class="rk-phead">
      <span class="rk-ptitle">Elige tu paquete</span>
      <span class="rk-pcount">{item.options.length} opciones</span>
      <button type="button" class="rk-pclose" onclick={()=>toggle(item)} aria-label="Cerrar opciones de {item.title}">✕</button>
     </div>
     <div class="rk-list" tabindex="0" aria-label="Opciones de {item.title}">
      <div class="rk-info">
       <img class="rk-info-vess" src="/vesselito-control.webp" alt="Vesselito" loading="lazy" width="72" height="80">
       <span class="rk-info-lab">Información</span>
       <p class="rk-info-desc">{infoDesc(item)}</p>
       <div class="rk-info-meta">
        <span><b>Entrega</b>{item.delivery}</span>
        <span><b>Región</b>{item.region}</span>
        <span><b>Refill</b>{refillLine(item)}</span>
       </div>
      </div>
      {#each groupsOf(item) as g}
       {#if g.name}<div class="rk-ghead">{g.name}</div>{/if}
       {#each g.opts as o}
       <div class="rk-vrow">
        <span class="rk-vq">{rowLabel(item,o)}</span>
        <span class="rk-vpr">{#key cur}{#if o.old_price&&o.old_price>o.price}<s>{money(o.old_price)}</s>{/if}<b>{money(o.price)}</b>{/key}</span>
        <span class="rk-vbtns">
         <button type="button" class="rk-vbuy" disabled={item.soldout} onclick={()=>buyOpt(item,o)}>Comprar</button>
         <button type="button" class="rk-vadd" disabled={item.soldout} onclick={()=>addOpt(item,o)} aria-label="Agregar {rowLabel(item,o)} al carrito">{addedKey===item.id+'-'+o.name?'✓':'+'}</button>
        </span>
       </div>
       {/each}
      {/each}
     </div>
     <div class="rk-pfoot">{refillLine(item)} · Entrega digital · Precio final en MXN</div>
    </div>
    {/if}
   </div>
  </article>
  {/each}
 </div>
 {/if}
  </div>
 </div>
</div>
<style>
/* Diseño K «Neón gaming» + K1 «tarjeta expandible» con el
   tratamiento de color K-B «Plataforma suave»: foto limpia (sin
   velo de color), color de plataforma solo en el borde fino, el
   chip y los precios; botones neutros oscuros y brillo apenas
   perceptible. Panel de opciones con tope de alto y scroll propio. */
/* v28: 4 servicios por línea en PC (pedido de Miguel: con 3 las
   tarjetas se veían muy grandes). La rejilla baja de columnas por
   escalones para que la tarjeta nunca se aplaste: 4 en PC ancha
   (desde 1500px, donde la tarjeta queda de ~340px o más), 3 en
   pantallas medianas, 2 en tablet y 1 en móvil (como ya estaba). */
/* Barra lateral de filtros con el patrón de la tienda (app.css:
   .layout/.side/.side-toggle); el acento activo se tiñe con el rosa
   de la sección Redes (K-B) vía la variable --pur local. */
.rk-side{--pur:#ec4899}
/* Aviso de términos (v30): caja de aviso bajo el banner, con el
   acento ámbar clásico de advertencia sobre el tema oscuro de la
   tienda y un sub-panel interior con las condiciones en lista.
   Presentación mejorada contra la tienda anterior (título con
   icono, intro de una línea y viñetas ◆ ámbar); el contenido es
   el mismo, sin agregar ni quitar reglas. */
.rk-terms{margin:18px 0 2px;border:1px solid rgba(245,184,61,.45);background:linear-gradient(180deg,rgba(245,184,61,.07),rgba(245,184,61,.02));border-radius:18px;padding:18px 20px 16px}
.rk-terms-head{display:flex;align-items:center;gap:11px}
.rk-terms-ico{flex:none;width:34px;height:34px;display:grid;place-items:center;border-radius:50%;background:rgba(245,184,61,.16);border:1px solid rgba(245,184,61,.55);font-size:17px;line-height:1}
.rk-terms-head h2{margin:0;font-size:19.5px;font-weight:800;line-height:1.25;color:#fff}
.rk-terms-intro{margin:9px 0 13px;color:#c3cbdf;font-size:14.5px;line-height:1.5}
.rk-terms-box{background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.09);border-radius:14px;padding:14px 17px 13px}
.rk-terms-box h3{margin:0 0 9px;font-size:14px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:#ffc95e}
.rk-terms-box ul{list-style:none;margin:0;padding:0}
.rk-terms-box li{position:relative;padding:4.5px 0 4.5px 22px;font-size:14.5px;line-height:1.55;color:#dfe5f8}
.rk-terms-box li::before{content:"◆";position:absolute;left:2px;top:5px;font-size:10px;color:#f5b83d}
.rk-terms-box li b{color:#fff}
@media(max-width:760px){
 .rk-terms{padding:15px 14px 13px;border-radius:16px}
 .rk-terms-head h2{font-size:16.5px}
 .rk-terms-box{padding:12px 13px 10px}
 .rk-terms-box li{font-size:13.8px}
}
.rk-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:22px;align-items:start}
@media(max-width:1499px){.rk-grid{grid-template-columns:repeat(3,1fr)}}
@media(max-width:1144px){.rk-grid{grid-template-columns:repeat(2,1fr)}}
.rk-card{position:relative;background:rgba(255,255,255,.028);border:1px solid var(--ac);border-radius:20px;overflow:hidden;box-shadow:0 0 12px var(--gl)}
.rk-card.open{box-shadow:0 0 18px var(--gl)}
.rk-card.soldout{opacity:.75}
.rk-cover{position:relative;height:168px;overflow:hidden;background:#0b0d16}
.rk-coverbtn{display:block;width:100%;height:100%;padding:0;border:0;background:none;cursor:pointer}
.rk-coverbtn img{width:100%;height:100%;object-fit:cover;display:block}
/* K-B: la foto va LIMPIA — el velo de color (multiply) se apaga. */
.rk-veil{display:none}
.rk-shade{position:absolute;inset:0;background:linear-gradient(180deg,transparent 30%,rgba(4,4,10,.88));pointer-events:none}
.rk-chip{position:absolute;left:12px;top:12px;display:inline-flex;align-items:center;gap:7px;background:rgba(4,4,10,.72);border:1px solid var(--ac);border-radius:999px;padding:5px 12px;font-size:13px;font-weight:800;color:#f7f5ff}
.rk-dot{width:9px;height:9px;border-radius:50%;flex:none;display:inline-block}
.rk-tag{position:absolute;right:12px;bottom:12px;color:#e8e6f5;font-size:12px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;text-shadow:0 1px 8px rgba(0,0,0,.8)}
.rk-agotado{position:absolute;top:12px;right:12px;background:#e5484d;color:#fff;font-size:11.5px;font-weight:800;letter-spacing:1px;padding:5px 10px;border-radius:8px}
.rk-body{padding:16px 18px 18px}
.rk-body h3{margin:0;font-size:20.5px;font-weight:800;line-height:1.2}
.rk-title{background:none;border:0;padding:0;color:inherit;font:inherit;text-align:left;cursor:pointer}
.rk-title:hover{color:#fff;text-decoration:underline}
.rk-refill{color:#a8b3cf;font-size:13px;margin-top:3px}
.rk-pricerow{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;margin-top:12px}
.rk-price{font-size:26px;font-weight:800;color:var(--ac);line-height:1}
.rk-price .rk-lab{display:block;font-size:11px;color:#77809e;letter-spacing:1.5px;font-weight:700;text-shadow:none;margin-bottom:3px}
.rk-price small{font-size:12.5px;color:#a8b3cf;font-weight:600;text-shadow:none}
.rk-toggle{flex:none;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.25);color:#f7f5ff;font-weight:800;font-size:14px;padding:10px 16px;border-radius:11px;cursor:pointer;font-family:inherit}
.rk-toggle:hover{border-color:rgba(255,255,255,.45)}
.rk-actions{display:flex;gap:10px;margin-top:14px}
.rk-buy{flex:1.15;background:rgba(255,255,255,.06);color:#f7f5ff;font-weight:800;font-size:15.5px;padding:12px 14px;border:1px solid rgba(255,255,255,.25);border-radius:12px;cursor:pointer}
.rk-buy:hover:not(:disabled){border-color:rgba(255,255,255,.45)}
.rk-buy:disabled{background:#2a2f47;color:#8b93b8;cursor:default;box-shadow:none;border-color:transparent}
.rk-add{flex:1;background:rgba(4,4,10,.45);color:#f7f5ff;font-weight:700;font-size:14.5px;padding:12px 12px;border:1px solid #343a55;border-radius:12px;cursor:pointer}
.rk-add:hover:not(:disabled){border-color:rgba(255,255,255,.45)}
.rk-add:disabled{opacity:.55;cursor:default}
/* Panel K1: conector del color de la plataforma, con tope de alto
   (340px en total) y scroll INTERNO con barra visible de 10px en
   el color de la plataforma — condición de Miguel para servicios
   con muchas variantes. */
.rk-panel{position:relative;display:flex;flex-direction:column;box-sizing:border-box;max-height:340px;margin-top:16px;background:#0d0a16;border:1px solid var(--ac);border-radius:16px;box-shadow:0 0 14px var(--gl);padding:12px 14px 8px}
.rk-panel::before{content:"";position:absolute;top:-8px;left:50%;width:14px;height:14px;margin-left:-7px;background:#0d0a16;border-left:1px solid var(--ac);border-top:1px solid var(--ac);transform:rotate(45deg)}
.rk-phead{display:flex;align-items:center;gap:10px;flex:none;padding-bottom:6px}
.rk-ptitle{font-size:15.5px;font-weight:800}
.rk-pcount{font-size:12px;font-weight:700;color:#a8b3cf;letter-spacing:.6px;text-transform:uppercase}
.rk-pclose{margin-left:auto;background:#20243c;border:1px solid #ffffff30;color:#fff;width:36px;height:36px;border-radius:50%;font-size:14px;font-weight:800;cursor:pointer;flex:none;line-height:1;display:grid;place-items:center;box-shadow:0 8px 20px #0008}
.rk-pclose:hover{background:#2e3352;border-color:var(--pur,#8b5cf6)}
.rk-list{overflow-y:auto;overflow-x:clip;min-height:0;flex:1;padding-right:6px;scrollbar-width:thin;scrollbar-color:var(--ac) rgba(255,255,255,.07)}
.rk-list::-webkit-scrollbar{width:10px}
.rk-list::-webkit-scrollbar-track{background:rgba(255,255,255,.05);border-radius:8px}
.rk-list::-webkit-scrollbar-thumb{background:var(--ac);border-radius:8px;border:2px solid rgba(4,4,10,.55)}
/* Bloque de información del servicio dentro del panel: la pieza que
   Redes no traía (las demás secciones muestran descripción y qué
   incluye en su tarjeta/ficha). Va al inicio de la lista con scroll,
   así el panel conserva su tope de 340px. Estilo K-B: fondo neutro,
   sin tinte de plataforma; Vesselito pequeño y discreto junto al
   texto, sin caja, como la marca de agua aprobada. */
.rk-info{position:relative;border:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.03);border-radius:12px;padding:11px 13px 12px;margin:2px 0 10px;overflow:hidden}
.rk-info-vess{float:right;width:56px;height:62px;object-fit:contain;margin:0 0 4px 10px;filter:drop-shadow(0 8px 12px rgba(0,0,0,.55))}
.rk-info-lab{display:block;font-size:11px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:#77809e;margin-bottom:4px}
.rk-info-desc{margin:0;font-size:14px;line-height:1.5;color:#dfe5f8}
.rk-info-meta{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:9px;clear:both}
.rk-info-meta span{font-size:12.5px;color:#dfe5f8}
.rk-info-meta b{color:#a8b3cf;font-size:10.5px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;margin-right:6px}
.rk-ghead{position:sticky;top:0;z-index:1;padding:7px 4px 5px;font-size:11.5px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#a8b3cf;background:#0d0a16}
/* v29: la fila de variante va en flex con WRAP y sin posiciones que
   puedan colisionar. La cantidad tiene una base mínima real (8em) y
   crece; precios y botones NO se encogen (flex:none, nowrap). Si el
   ancho no alcanza para todo en un renglón, los botones bajan a su
   propio renglón (alineados a la derecha) ANTES de que algo se
   encime, y la cantidad parte en dos líneas dentro de su caja —
   jamás se pinta encima del precio. Antes la fila era de un solo
   renglón sin wrap: la cantidad se quedaba sin ancho, su palabra más
   larga se pintaba sobre el precio, los botones se salían del panel
   y la lista ganaba scroll horizontal (captura de Miguel). */
.rk-vrow{display:flex;flex-wrap:wrap;align-items:center;gap:7px 10px;padding:9px 4px;border-bottom:1px solid rgba(255,255,255,.08)}
.rk-vrow:last-child{border-bottom:none}
.rk-vq{flex:1 1 8em;min-width:0;font-size:15px;font-weight:700;color:#f7f5ff;line-height:1.3;overflow-wrap:anywhere}
.rk-vpr{display:inline-flex;align-items:baseline;gap:7px;flex:none;white-space:nowrap}
.rk-vpr s{color:#77809e;font-size:12.5px;font-weight:400}
.rk-vpr b{font-size:16.5px;font-weight:800;color:var(--ac)}
.rk-vbtns{display:inline-flex;gap:7px;flex:none;margin-left:auto}
.rk-vbuy{background:rgba(255,255,255,.06);color:#f7f5ff;font-weight:800;font-size:13.5px;padding:7px 15px;border:1px solid rgba(255,255,255,.25);border-radius:10px;cursor:pointer}
.rk-vbuy:hover:not(:disabled){border-color:rgba(255,255,255,.45)}
.rk-vbuy:disabled{background:#2a2f47;color:#8b93b8;cursor:default;box-shadow:none;border-color:transparent}
.rk-vadd{width:32px;height:32px;background:rgba(4,4,10,.5);color:#f7f5ff;font-weight:800;font-size:16px;border:1px solid #343a55;border-radius:10px;cursor:pointer;line-height:1}
.rk-vadd:hover:not(:disabled){border-color:rgba(255,255,255,.45)}
.rk-vadd:disabled{opacity:.55;cursor:default}
.rk-pfoot{flex:none;color:#77809e;font-size:12.5px;padding-top:7px}
/* v28: filas del panel compactas cuando la tarjeta es angosta
   (la rejilla de 4 en PC, o 2 columnas en pantallas chicas): los
   botones y la letra bajan un punto, como ya pasaba en móvil,
   para que la cantidad se lea completa sin que la palabra más
   larga se salga de su fila. */
@media(max-width:800px),(min-width:1500px){
 .rk-vrow{gap:6px 8px}
 .rk-vq{font-size:14px}
 .rk-vbuy{padding:8px 11px;font-size:13px}
 .rk-vadd{width:30px;height:30px}
}
.rk-sk{padding:0;border-color:#262b40;box-shadow:none}
.rk-sk-img{height:168px;background:#171a2c}
.rk-sk-line{height:13px;border-radius:6px;background:#171a2c;margin:14px 18px 0}
.rk-sk-line.short{width:45%}
.rk-sk-line:last-child{margin-bottom:18px}
@media(max-width:760px){
 .rk-grid{grid-template-columns:1fr}
 .rk-cover{height:150px}
 .rk-body{padding:14px 14px 16px}
 .rk-body h3{font-size:18.5px}
 .rk-price{font-size:23px}
 .rk-actions{flex-direction:column}
 .rk-vq{font-size:14px}
 .rk-vbuy{padding:8px 11px;font-size:13px}
 .rk-panel{max-height:320px}
}
</style>
