<script>
import {products,supa,money,addCart,minPrice,searchPrep,queryPlan,matchSearch} from '../data.js';
import {serviceImage,serviceFallback,productImage} from '../service-images.js';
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
/* v39 (2026-12-21): Miguel revisó la v37 en vivo y pidió ideas
   para filtros, términos y fotos; eligió de los mockups de
   ~/workspace/redes-filtros-ideas/: PC = idea B (logos redondos)
   y MÓVIL = idea C (tarjetas con logo deslizables), «que queden
   como me las estas mostrando». Cambios SOLO de presentación:
   · PC: plataformas como LOGOS REDONDOS en una sola fila (círculo
     con el logo y su conteo de paquetes debajo; la elegida con
     ARO DORADO) y, a la derecha de la misma barra, el control
     SEGMENTADO de tipos (clic en el tipo activo lo quita).
   · La caja grande de términos se reemplaza por UNA TIRA ÁMBAR
     de una línea («Servicios con garantía de 25 días · Sin
     reembolsos · Entrega hasta 7 días» + «Ver todas las
     condiciones»); el texto ÍNTEGRO de términos se conserva tal
     cual y vive desplegable bajo la tira, siempre en la página.
   · FOTO COMPLETA sin recorte en PC y móvil: las fotos redes-m
     son panorámicas (880×418, Spotify 880×377) y con cover en la
     columna se cortaban (queja de Miguel: «salen cortadas»). Ahora
     van con object-fit:contain sobre un fondo difuminado de la
     misma foto, y la columna de foto es MÁS ANCHA que en v37
     (224 → 272px).
   · MÓVIL (idea C): plataformas en TARJETAS con logo que se
     deslizan de lado (la elegida en degradado morado), una fila
     deslizable de píldoras de tipo (la activa en dorado), la tira
     dorada de condiciones en una línea y la tarjeta VERTICAL:
     foto arriba a todo el ancho completa, etiqueta y título,
     píldoras en una fila deslizable y fila de precio grande +
     Comprar + Agregar.
   · SIN estrellas ni reseñas: el mockup B las trae pero son
     decoración del ejemplo (avisado a Miguel); aquí solo datos
     reales, como en v37. */
/* v40 (2026-12-21): PALETA APROBADA por Miguel sobre el layout
   v39, sin tocar funciones ni estructura. Miguel corrigió dos
   veces el color de las maquetas generadas y aprobó la vista
   previa en código real de ~/workspace/proactivity/redes-paleta-
   real/preview.html, con los valores CSS EXACTOS medidos de su
   captura (image-000132b7): fondo de sección negro violáceo
   #0e0d13, superficies #17131d→#100e15, borde de tarjeta dorado
   fino rgba(201,147,63,.38), tipo activo en degradado DORADO
   METÁLICO (#eec27a→#d9a84e→#c9933f, texto #241703), tira de
   condiciones con la misma familia dorada (#eec27a), etiqueta
   «PLATAFORMA · TIPO» con la plataforma en su color y el TIPO en
   dorado #d9a84e, píldora de cantidad elegida en degradado
   morado #4a1d7a→#6d28d9 con borde #c026d3, y «Comprar» en
   degradado #8b1cb8→#6224e5. Además las tarjetas de COMENTARIOS
   PERSONALIZADOS van DESTACADAS: listón «TÚ ESCRIBES EL TEXTO»,
   globos de chat de ejemplo sobre la foto, título completo sin
   truncar y subtítulo explicativo (en el preview, la tarjeta
   ancha de comentarios). La ficha modal NO se toca: su rediseño
   sigue sin decidirse. */
let items=$state([]),err=$state(''),loaded=$state(false),cur=$state(0);
/* Búsqueda aplicada al llegar con link (#redes?q=seguidores): la
   vista «Ver todos» del buscador general enlaza con la q en la
   URL, como en Xbox y Cuentas (v31). */
const qParam=(()=>{const h=hashParts();return h.sec==='redes'?(h.params.get('q')||''):''})();
let q=$state(qParam),svcCounts=$state({});
let plat=$state(''),tipo=$state('');
let termsOpen=$state(false);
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
/* Logos redondos de los filtros (v39, idea B en PC e idea C en
   móvil): fondo de marca y glifo encima, como los logos de las
   apps en los mockups. Instagram lleva su degradado con la
   cámara en blanco; Spotify va como su logo real (disco verde
   con las ondas oscuras del fondo); Kick no tiene glifo: va su
   nombre en verde, como su logo de texto. */
const PLAT_LOGO={
 Instagram:{bg:'linear-gradient(45deg,#f09433 0%,#e6683c 25%,#dc2743 50%,#cc2366 75%,#bc1888 100%)',fg:'#ffffff'},
 TikTok:{bg:'#000000',fg:'#ffffff'},
 Facebook:{bg:'#1877f2',fg:'#ffffff'},
 YouTube:{bg:'#ff0033',fg:'#ffffff'},
 Spotify:{bg:'#0f2417',fg:'#1db954'},
 X:{bg:'#000000',fg:'#ffffff'},
 Twitch:{bg:'#9146ff',fg:'#ffffff'},
 Telegram:{bg:'#229ed9',fg:'#ffffff'},
 Kick:{bg:'#0a0f0a',fg:'#53fc18'}};
const logoOf=p=>PLAT_LOGO[p]||{bg:'#241a3a',fg:'#a855f7'};
/* Icono de rejilla para el filtro «Todas» (el de la tarjeta
   «Todas» del mockup C). */
const GRID_ICON='M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z';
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
   return{id:'redes-'+p.id,title:p.title,_sp:searchPrep(p.title+' '+platformOf(p.title)+' '+(p.description||'')),platform:platformOf(p.title),type:typeOf(p.title),
    photo:p.ownImage||photoOf(platformOf(p.title)),
    image:productImage('redes',p.title,p.ownImage),fallbackImage:serviceFallback('redes'),watermark:true,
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
/* Conteos de los FILTROS: por TARJETA (las 46 que se ven),
   derivados de items — la barra lateral vieja contaba servicios
   sueltos (52) y no cuadraba con el encabezado (auditoría de
   producción 2026-12-21). Los logos redondos de la v39 muestran
   este mismo conteo, con la palabra «paquetes» del encabezado. */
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
/* Búsqueda v43: mismo sistema del buscador general (data.js) —
   por palabras en cualquier orden, sin acentos ni puntuación —
   sobre título, plataforma y descripción ya cargados en local.
   Antes era un includes() de la frase contigua tal cual. */
let plan=$derived(q?queryPlan(q):null);
let view=$derived(items.filter(x=>(!plat||x.platform===plat)&&(!tipo||x.type===tipo)&&(!plan||!plan.groups.length||matchSearch(x._sp,plan))));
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
/* Tarjetas DESTACADAS de comentarios personalizados (v40): el
   mismo criterio que usa el checkout para su bandeja de
   comentarios (Checkout.svelte: /comentarios\s+personalizados/i
   sobre el título). Aplica a cualquier plataforma. Los globos
   son textos de EJEMPLO genéricos, como los del preview
   aprobado: enseñan que el cliente escribe el texto. */
const isComentarios=item=>/comentarios\s+personalizados/i.test(item.title||'');
const COMENT_BUBBLES=['¡Me encanta este video!','El mejor contenido 👏','Lo escribí yo ✨'];
const COMENT_SUB='Comentarios con el texto que tú quieras, uno por línea';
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
function openFicha(item,custom=false){const o=selOpt(item);onopen?.(o?{...item,price:o.price,focusCustom:custom}:{...item,focusCustom:custom})}
</script>
{#snippet platLogo(p)}
 <span class="rm-logo" style="background:{logoOf(p).bg}">
  {#if PLAT_ICON[p]}<svg viewBox="0 0 24 24" fill={logoOf(p).fg} aria-hidden="true"><path d={PLAT_ICON[p]}/></svg>
  {:else}<span class="rm-logotxt" style="color:{logoOf(p).fg}">{p==='Kick'?'KICK':p.slice(0,1)}</span>{/if}
 </span>
{/snippet}
<div class="rm-wrap">
 <Banner {title} {sub} {line} {benefits} {color} img={bannerImg} {sec} {icon} {pill} wide covers={bannerCovers} />
 <div class="tools results-head">
  <span class="count">{#if loaded}<b>{items.length}</b> paquetes{#if totalSvc} · <b>{totalSvc}</b> servicios{/if}{#if view.length!==items.length} · <b>{view.length}</b> en pantalla{/if}{:else}Redes{/if}</span>
  <input placeholder="Buscar en Redes…" bind:value={q} aria-label="Buscar servicio en Redes">
 </div>
 <!-- Filtros PC (v39, idea B): plataformas como logos redondos en
      una sola fila, con su conteo de paquetes debajo y ARO DORADO
      en la elegida; a la derecha de la misma barra, el control
      segmentado de tipos (clic en el activo lo quita). -->
 <div class="rm-fbar">
  <div class="rm-plats" role="group" aria-label="Filtrar por plataforma">
   <button type="button" class="rm-plat" class:on={!plat} aria-pressed={!plat} onclick={()=>plat=''}>
    <span class="rm-logo rm-logo-all"><svg viewBox="0 0 24 24" fill="#c4b5fd" aria-hidden="true"><path d={GRID_ICON}/></svg></span>
    <span class="rm-pname">Todas</span>
    {#if loaded}<span class="rm-pcount">{items.length} paquetes</span>{/if}
   </button>
   {#each platList as p}
   <button type="button" class="rm-plat" class:on={plat===p} aria-pressed={plat===p} onclick={()=>plat=p}>
    {@render platLogo(p)}
    <span class="rm-pname">{p}</span>
    <span class="rm-pcount">{cardCounts.m[p]||0} paquetes</span>
   </button>
   {/each}
  </div>
  <div class="rm-seg" role="group" aria-label="Filtrar por tipo de servicio">
   {#each typeList as t}<button type="button" class="rm-segbtn" class:on={tipo===t} aria-pressed={tipo===t} onclick={()=>tipo=tipo===t?'':t}>{t}</button>{/each}
  </div>
 </div>
 <!-- Filtros MÓVIL (v39, idea C): plataformas en tarjetas con logo
      que se deslizan de lado (la elegida en degradado morado) y
      una sola fila deslizable de píldoras de tipo (la activa en
      dorado, como el «Todos» del mockup). -->
 <div class="rm-mfilters">
  <div class="rm-mplats" role="group" aria-label="Filtrar por plataforma">
   <button type="button" class="rm-mtile" class:on={!plat} aria-pressed={!plat} onclick={()=>plat=''}>
    <span class="rm-logo rm-logo-all"><svg viewBox="0 0 24 24" fill="#c4b5fd" aria-hidden="true"><path d={GRID_ICON}/></svg></span>
    <span class="rm-pname">Todas</span>
   </button>
   {#each platList as p}
   <button type="button" class="rm-mtile" class:on={plat===p} aria-pressed={plat===p} onclick={()=>plat=p}>
    {@render platLogo(p)}
    <span class="rm-pname">{p}</span>
   </button>
   {/each}
  </div>
  <div class="rm-mtypes" role="group" aria-label="Filtrar por tipo de servicio">
   <button type="button" class="rm-mtype" class:on={!tipo} aria-pressed={!tipo} onclick={()=>tipo=''}>Todos</button>
   {#each typeList as t}<button type="button" class="rm-mtype" class:on={tipo===t} aria-pressed={tipo===t} onclick={()=>tipo=t}>{t}</button>{/each}
  </div>
 </div>
 <!-- Términos (v39): la caja grande de la v30/v37 se reemplaza por
      la TIRA ÁMBAR de una línea de la idea B (en móvil, la tira
      dorada de la idea C). El texto ÍNTEGRO de términos es el
      mismo de siempre, sin cambiar ninguna regla: vive bajo la
      tira y se despliega con «Ver todas las condiciones»; queda
      siempre en el DOM de la página. -->
 <div class="rm-stripwrap">
  <button type="button" class="rm-strip" class:open={termsOpen} onclick={()=>termsOpen=!termsOpen} aria-expanded={termsOpen} aria-controls="rm-terms-full">
   <svg class="rm-strip-ico" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
   <svg class="rm-strip-icom" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10z"/><path d="m9 11.5 2 2 4-4.5"/></svg>
   <span class="rm-strip-txt">Servicios con garantía de <b>25 días</b> · Sin reembolsos · Entrega hasta <b>7 días</b></span>
   <span class="rm-strip-txtm">Condiciones de la sección</span>
   <span class="rm-strip-link">Ver todas las condiciones <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></span>
   <span class="rm-strip-ver">Ver <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></span>
  </button>
  <div class="rm-termsfull" class:open={termsOpen} id="rm-terms-full">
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
  <article class="rm-card" class:soldout={item.soldout} class:coment={isComentarios(item)}>
   <button class="rm-img" onclick={()=>openFicha(item)} aria-label="Ver {item.title}">
    <img class="rm-imgbg" loading="lazy" decoding="async" alt="" aria-hidden="true" src={item.photo} onerror={e=>{e.currentTarget.src=item.image||item.fallbackImage||'/logo-vessel.webp'}}>
    <img class="rm-imgfg" loading="lazy" decoding="async" width="880" height="495" src={item.photo} alt={item.title} onerror={e=>{e.currentTarget.src=item.image||item.fallbackImage||'/logo-vessel.webp'}}>
    {#if item.soldout}<span class="rm-agotado">AGOTADO</span>
    {:else if discOf(sel)}<span class="rm-badge disc">-{discOf(sel)}%</span>
    {:else if badgeOf(item)}<span class="rm-badge">{badgeOf(item)}</span>{/if}
    {#if isComentarios(item)}<span class="rm-ribbon">TÚ ESCRIBES EL TEXTO</span><span class="rm-bubbles" aria-hidden="true">{#each COMENT_BUBBLES as b}<span class="rm-bubble">{b}</span>{/each}</span>{/if}
    <span class="rm-chip">{#if PLAT_ICON[item.platform]}<svg viewBox="0 0 24 24" width="14" height="14" fill={PLAT_COLOR[item.platform]||'#8b5cf6'} aria-hidden="true"><path d={PLAT_ICON[item.platform]}/></svg>{:else}<span class="rm-dot" style="background:{PLAT_COLOR[item.platform]||'#8b5cf6'}"></span>{/if}{item.platform}</span>
   </button>
   <div class="rm-main">
    <p class="rm-kicker">{#if PLAT_ICON[item.platform]}<svg viewBox="0 0 24 24" width="15" height="15" fill={PLAT_COLOR[item.platform]||'#8b5cf6'} aria-hidden="true"><path d={PLAT_ICON[item.platform]}/></svg>{/if}<span class="rm-kplat" style="color:{PLAT_COLOR[item.platform]||'#8b5cf6'}">{item.platform}</span><span class="rm-ksep" aria-hidden="true">·</span><span class="rm-ktipo">{item.type}</span></p>
    <h3><button class="rm-title" onclick={()=>openFicha(item)}>{item.title}</button></h3>
    {#if isComentarios(item)}<p class="rm-sub">{COMENT_SUB}</p>{/if}
    <p class="rm-meta"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg><span>{refillLine(item)}</span></p>
    {#if shown.length}
    <div class="rm-pills">
     {#each shown as o}<button type="button" class="rm-pill" class:on={sel===o} aria-pressed={sel===o} onclick={()=>pick(item,o)}>{rowLabel(item,o)}</button>{/each}
     {#if item.options.length>shown.length}<button type="button" class="rm-pill more" onclick={()=>openFicha(item,true)}>Personalizado</button>{/if}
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
/* v39 (2026-12-21): filtros, términos y fotos según los mockups
   elegidos por Miguel — PC idea B (logos redondos + segmentado +
   tira ámbar) y móvil idea C (tarjetas con logo deslizables +
   tarjeta vertical). La foto va COMPLETA (contain) sobre fondo
   difuminado de sí misma: ya no se corta. */
/* v40 (2026-12-21): SOLO PALETA sobre el layout v39, con los
   valores exactos del preview aprobado (preview.html medido de
   la captura de Miguel): fondo #0e0d13, tarjeta #17131d→#100e15
   con borde rgba(201,147,63,.38), dorado metálico #eec27a→
   #d9a84e→#c9933f (texto #241703) en tipo activo/plataforma,
   morado #4a1d7a→#6d28d9 (borde #c026d3) en la cantidad elegida
   y #8b1cb8→#6224e5 en «Comprar». Más el destacado de las
   tarjetas de comentarios personalizados (.rm-card.coment). */
.rm-wrap{background:#0e0d13}
/* --- Tira de términos (v39) y texto íntegro desplegable --- */
.rm-stripwrap{margin:2px 0 18px}
.rm-strip{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:linear-gradient(90deg,rgba(217,168,78,.13),rgba(217,168,78,.04));border:1px solid rgba(201,147,63,.55);border-radius:13px;padding:12px 18px;color:#f3e3bb;font-family:inherit;font-size:14.5px;line-height:1.35;cursor:pointer}
.rm-strip:hover{border-color:rgba(201,147,63,.85)}
.rm-strip-ico{flex:none;color:#eec27a}
.rm-strip-icom{display:none;flex:none;color:#eec27a}
.rm-strip-txt b{color:#eec27a}
.rm-strip-txtm{display:none}
.rm-strip-link{margin-left:auto;flex:none;display:inline-flex;align-items:center;gap:5px;color:#eec27a;font-weight:700;white-space:nowrap}
.rm-strip-ver{display:none}
.rm-strip.open .rm-strip-link svg{transform:rotate(90deg)}
.rm-termsfull{display:none;margin-top:10px}
.rm-termsfull.open{display:block}
/* Texto íntegro de términos (v30), sin cambios de texto ni de
   reglas; ahora vive dentro del desplegable de la tira. */
.rm-terms{border:1px solid rgba(201,147,63,.45);background:linear-gradient(180deg,rgba(217,168,78,.07),rgba(217,168,78,.02));border-radius:18px;padding:18px 20px 16px}
.rm-terms-head{display:flex;align-items:center;gap:11px}
.rm-terms-ico{flex:none;width:34px;height:34px;display:grid;place-items:center;border-radius:50%;background:rgba(217,168,78,.16);border:1px solid rgba(201,147,63,.55);font-size:17px;line-height:1}
.rm-terms-head h2{margin:0;font-size:19.5px;font-weight:800;line-height:1.25;color:#fff}
.rm-terms-intro{margin:9px 0 13px;color:#c3cbdf;font-size:14.5px;line-height:1.5}
.rm-terms-box{background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.09);border-radius:14px;padding:14px 17px 13px}
.rm-terms-box h3{margin:0 0 9px;font-size:14px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:#eec27a}
.rm-terms-box ul{list-style:none;margin:0;padding:0}
.rm-terms-box li{position:relative;padding:4.5px 0 4.5px 22px;font-size:14.5px;line-height:1.55;color:#dfe5f8}
.rm-terms-box li::before{content:"◆";position:absolute;left:2px;top:5px;font-size:10px;color:#d9a84e}
.rm-terms-box li b{color:#fff}
/* --- Filtros PC (v39, idea B): logos redondos + segmentado --- */
.rm-fbar{display:flex;align-items:center;gap:20px;flex-wrap:wrap;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.09);border-radius:18px;padding:14px 18px 12px;margin:14px 0 16px}
.rm-plats{display:flex;flex-wrap:wrap;gap:8px 13px;flex:1 1 auto;min-width:270px}
.rm-plat{display:flex;flex-direction:column;align-items:center;gap:5px;background:none;border:0;padding:4px 2px;cursor:pointer;font-family:inherit;min-width:72px}
.rm-logo{width:58px;height:58px;border-radius:50%;display:grid;place-items:center;border:1px solid rgba(255,255,255,.16);flex:none;overflow:hidden}
.rm-logo svg{width:30px;height:30px;display:block}
.rm-logo-all{background:#241a3a}
.rm-logotxt{font-size:12px;font-weight:900;font-style:italic;letter-spacing:.3px;line-height:1}
.rm-pname{font-size:13px;font-weight:700;color:#dfe5f8;line-height:1.1}
.rm-pcount{font-size:11px;color:#8f89a3;line-height:1.1}
.rm-plat:hover .rm-logo{border-color:rgba(255,255,255,.45)}
.rm-plat.on .rm-logo{box-shadow:0 0 0 2px #eec27a,0 0 18px rgba(217,168,78,.5);border-color:transparent}
.rm-plat.on .rm-pname{color:#fff}
.rm-plat.on .rm-pcount{color:#eec27a}
.rm-seg{display:flex;flex-wrap:wrap;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.13);border-radius:999px;padding:4px;gap:2px;flex:none;margin-left:auto}
.rm-segbtn{border:0;background:transparent;color:#cfd6f2;font-family:inherit;font-weight:700;font-size:13.5px;padding:8px 15px;border-radius:999px;cursor:pointer;white-space:nowrap}
.rm-segbtn:hover{color:#fff}
.rm-segbtn.on{background:linear-gradient(180deg,#eec27a,#d9a84e 55%,#c9933f);color:#241703;box-shadow:0 4px 12px rgba(217,168,78,.35)}
/* --- Filtros MÓVIL (v39, idea C): solo visibles ≤760px --- */
.rm-mfilters{display:none}
/* Rejilla y tarjeta ancha — v37 FIEL AL MOCKUP M: tarjeta oscura
   cálida sin padding (la foto cálida por plataforma sangra a todo
   el alto a la izquierda), centro con etiqueta «PLATAFORMA ·
   TIPO» en versalitas, título grande, meta real y píldoras
   rectangulares (la elegida con degradado morado), y columna de
   precio a la derecha separada por una línea vertical, con
   «Comprar» en degradado morado, «Agregar al carrito» oscuro con
   borde y la nota «Compra protegida». Dorado suave solo en la
   píldora destacada sobre la foto. Formato fijo: la tarjeta no se
   deforma traiga el servicio 2 o 20 variantes. v39: la foto va
   COMPLETA con contain sobre su propio fondo difuminado y la
   columna es más ancha (272px). */
.rm-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px;align-items:stretch}
@media(max-width:1150px){.rm-grid{grid-template-columns:1fr}}
.rm-card{display:flex;background:linear-gradient(180deg,#17131d,#100e15);border:1px solid rgba(201,147,63,.38);border-radius:16px;overflow:hidden;box-shadow:0 12px 32px rgba(0,0,0,.38)}
.rm-card.soldout{opacity:.75}
.rm-img{position:relative;flex:none;width:272px;align-self:stretch;border:0;padding:0;overflow:hidden;background:#0b0d16;cursor:pointer;display:block}
.rm-imgbg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:blur(22px) brightness(.62) saturate(1.25);transform:scale(1.25);display:block}
.rm-imgfg{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block}
.rm-img::after{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(180deg,rgba(11,13,22,.16),transparent 30%,transparent 70%,rgba(11,13,22,.26));pointer-events:none}
.rm-badge{position:absolute;z-index:2;top:10px;left:10px;background:linear-gradient(180deg,#eec27a,#c9933f);color:#241703;font-size:11px;font-weight:800;letter-spacing:.5px;padding:4px 10px;border-radius:999px;box-shadow:0 4px 12px rgba(0,0,0,.35)}
.rm-badge.disc{background:linear-gradient(135deg,#4a1d7a,#6d28d9);color:#fff}
.rm-chip{position:absolute;z-index:2;left:10px;bottom:10px;display:inline-flex;align-items:center;gap:6px;background:rgba(8,6,14,.8);border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:4px 11px;font-size:12.5px;font-weight:800;color:#f7f5ff}
.rm-dot{width:8px;height:8px;border-radius:50%;flex:none;display:inline-block}
.rm-agotado{position:absolute;z-index:2;top:10px;left:10px;background:#e5484d;color:#fff;font-size:11px;font-weight:800;letter-spacing:1px;padding:4px 9px;border-radius:8px}
/* Destacado de COMENTARIOS PERSONALIZADOS (v40, del preview
   aprobado): listón dorado «TÚ ESCRIBES EL TEXTO» arriba a la
   izquierda de la foto (la píldora de descuento/refill o el
   AGOTADO bajan para no encimarse), globos de chat de ejemplo
   sobre la foto (encima del chip de plataforma), título
   COMPLETO sin truncar y subtítulo en tono arena que explica
   el servicio. Solo presentación: la tarjeta es la misma. */
.rm-ribbon{position:absolute;z-index:2;top:10px;left:10px;background:linear-gradient(180deg,#eec27a,#c9933f);color:#241703;font-size:11px;font-weight:900;letter-spacing:.6px;padding:5px 11px;border-radius:999px;box-shadow:0 4px 12px rgba(0,0,0,.4);white-space:nowrap}
.rm-card.coment .rm-badge,.rm-card.coment .rm-agotado{top:44px}
.rm-bubbles{position:absolute;z-index:2;left:10px;bottom:48px;display:flex;flex-direction:column;align-items:flex-start;gap:6px;pointer-events:none}
.rm-bubble{background:rgba(10,8,16,.88);border:1px solid rgba(201,147,63,.5);color:#f3e3bb;font-size:12px;font-weight:600;line-height:1.25;padding:6px 11px;border-radius:12px 12px 12px 3px;white-space:nowrap;box-shadow:0 4px 10px rgba(0,0,0,.35)}
.rm-sub{color:#d9c9a3;font-size:14px;line-height:1.4;margin:5px 0 0}
.rm-card.coment .rm-title{display:block;-webkit-line-clamp:unset;-webkit-box-orient:unset;overflow:visible}
.rm-main{flex:1;min-width:0;display:flex;flex-direction:column;padding:16px 18px}
.rm-kicker{display:flex;align-items:center;gap:7px;margin:0 0 6px;font-size:10.5px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#8f89a3;white-space:nowrap;overflow:hidden}
.rm-kicker svg{flex:none}
.rm-kplat{flex:none}
.rm-ksep{flex:none}
.rm-ktipo{color:#d9a84e;overflow:hidden;text-overflow:ellipsis}
.rm-main h3{margin:0;font-size:23px;font-weight:800;line-height:1.2}
.rm-title{background:none;border:0;padding:0;color:inherit;font:inherit;text-align:left;cursor:pointer;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.rm-title:hover{color:#fff;text-decoration:underline}
.rm-meta{display:flex;align-items:center;gap:7px;color:#b3abcc;font-size:13.5px;margin:7px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rm-meta svg{flex:none;color:#a855f7}
.rm-meta span{overflow:hidden;text-overflow:ellipsis}
.rm-pills{display:flex;flex-wrap:wrap;gap:8px;margin-top:auto;padding-top:14px}
.rm-pill{background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.15);color:#eae6f7;font-family:inherit;font-weight:700;font-size:13.5px;padding:8px 15px;border-radius:9px;cursor:pointer;white-space:nowrap}
.rm-pill:hover{border-color:rgba(255,255,255,.45)}
.rm-pill.on{background:linear-gradient(135deg,#4a1d7a,#6d28d9);border-color:#c026d3;color:#fff;box-shadow:0 4px 14px rgba(147,51,234,.4)}
.rm-pill.more{border-style:dashed;color:#cfd6f2}
.rm-del{display:flex;align-items:center;gap:6px;color:#8f89a3;font-size:12.5px;margin:11px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rm-del svg{flex:none}
.rm-buy{flex:none;width:206px;display:flex;flex-direction:column;justify-content:center;gap:7px;border-left:1px solid rgba(201,147,63,.22);padding:16px 18px;text-align:center}
.rm-desde{font-size:12.5px;color:#9a93ad;font-weight:600}
/* Precio partido desde money(): monto grande + moneda chica, en
   UNA línea y con UN solo «MXN» (nada de sufijos a mano). */
.rm-price{font-size:29px;font-weight:800;color:#fff;line-height:1.05;white-space:nowrap}
.rm-price small{font-size:15px;font-weight:700;color:#c9c3da;margin-left:5px}
.rm-varname{font-size:12px;color:#8f89a3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rm-old{color:#8f89a3;font-size:13px;font-weight:400}
.rm-buybtn{background:linear-gradient(90deg,#8b1cb8,#6224e5);color:#fff;font-family:inherit;font-weight:700;font-size:15px;padding:12px;border:0;border-radius:10px;cursor:pointer;box-shadow:0 6px 18px rgba(124,58,237,.35)}
.rm-buybtn:hover:not(:disabled){filter:brightness(1.12)}
.rm-buybtn:disabled{background:#2a2f47;color:#8b93b8;cursor:default;box-shadow:none}
.rm-addbtn{display:flex;align-items:center;justify-content:center;gap:8px;background:rgba(255,255,255,.04);color:#f2eefc;font-family:inherit;font-weight:700;font-size:13.5px;padding:11px 10px;border:1px solid rgba(255,255,255,.2);border-radius:10px;cursor:pointer}
.rm-addbtn:hover:not(:disabled){border-color:rgba(255,255,255,.45)}
.rm-addbtn:disabled{opacity:.55;cursor:default}
.rm-safe{display:flex;align-items:center;justify-content:center;gap:6px;font-size:12px;color:#8f89a3}
.rm-sk{pointer-events:none;min-height:196px}
.rm-sk-img{flex:none;width:272px;background:#17131d}
.rm-sk-main{flex:1;padding:16px 18px}
.rm-sk-line{height:13px;border-radius:6px;background:#17131d;margin:12px 0 0}
.rm-sk-line.short{width:45%}
@media(max-width:760px){
 /* Tira de términos: versión corta de la idea C */
 .rm-strip{padding:12px 14px;font-size:13.5px;border-radius:12px}
 .rm-strip-ico{display:none}
 .rm-strip-icom{display:block}
 .rm-strip-txt{display:none}
 .rm-strip-txtm{display:inline;color:#f3e3bb;font-weight:600}
 .rm-strip-link{display:none}
 .rm-strip-ver{margin-left:auto;flex:none;display:inline-flex;align-items:center;gap:4px;color:#eec27a;font-weight:700;white-space:nowrap}
 .rm-strip.open .rm-strip-ver svg{transform:rotate(90deg)}
 .rm-terms{padding:15px 14px 13px;border-radius:16px}
 .rm-terms-head h2{font-size:16.5px}
 .rm-terms-box{padding:12px 13px 10px}
 .rm-terms-box li{font-size:13.8px}
 /* Filtros: fuera la barra PC, entran las tarjetas de la idea C */
 .rm-fbar{display:none}
 .rm-mfilters{display:block;margin:12px 0 14px}
 .rm-mplats{display:flex;gap:10px;overflow-x:auto;padding:2px 14px 8px 2px;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 88%,transparent 100%);mask-image:linear-gradient(90deg,#000 88%,transparent 100%)}
 .rm-mplats::-webkit-scrollbar{display:none}
 .rm-mtile{flex:none;width:92px;display:flex;flex-direction:column;align-items:center;gap:7px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.13);border-radius:16px;padding:13px 6px 11px;cursor:pointer;font-family:inherit}
 .rm-mtile .rm-logo{width:42px;height:42px}
 .rm-mtile .rm-logo svg{width:23px;height:23px}
 .rm-mtile .rm-logotxt{font-size:9px}
 .rm-mtile .rm-pname{font-size:12.5px;font-weight:700;color:#dfe5f8;line-height:1.1}
 .rm-mtile.on{background:linear-gradient(180deg,#eec27a,#d9a84e 55%,#c9933f);border-color:transparent;box-shadow:0 6px 18px rgba(217,168,78,.35)}
 .rm-mtile.on .rm-pname{color:#241703}
 .rm-mtypes{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 6px;scrollbar-width:none}
 .rm-mtypes::-webkit-scrollbar{display:none}
 .rm-mtype{flex:none;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.16);color:#dfe5f8;font-family:inherit;font-weight:800;font-size:13px;padding:8px 14px;border-radius:999px;cursor:pointer;white-space:nowrap}
 .rm-mtype.on{background:linear-gradient(180deg,#eec27a,#d9a84e 55%,#c9933f);border-color:transparent;color:#241703}
 /* Tarjeta vertical (idea C): foto arriba completa, precio y
    botones en una fila al pie */
 .rm-card{flex-direction:column}
 /* Comentarios en móvil: globos más chicos y solo 2 (la foto
    vertical es baja; el tercero encimaría el listón) */
 .rm-bubbles{bottom:46px;gap:5px}
 .rm-bubble{font-size:11px;padding:5px 9px}
 .rm-bubble:nth-child(3){display:none}
 .rm-ribbon{font-size:10.5px;padding:5px 10px}
 .rm-img{width:100%;height:auto;aspect-ratio:2.105;align-self:auto}
 .rm-main{padding:14px 15px}
 .rm-main h3{font-size:20px}
 .rm-pills{flex-wrap:nowrap;overflow-x:auto;padding-bottom:6px;scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 90%,transparent 100%);mask-image:linear-gradient(90deg,#000 90%,transparent 100%)}
 .rm-pills::-webkit-scrollbar{display:none}
 .rm-pill{flex:none}
 .rm-buy{width:auto;border-left:0;border-top:1px solid rgba(201,147,63,.22);padding:13px 15px 15px;display:grid;grid-template-columns:minmax(0,auto) 1fr 1fr;grid-template-areas:"desde desde desde" "price buy add" "var buy add" "old buy add" "safe safe safe";align-items:center;column-gap:10px;row-gap:3px;text-align:left}
 .rm-desde{grid-area:desde}
 .rm-price{grid-area:price}
 .rm-varname{grid-area:var}
 .rm-old{grid-area:old}
 .rm-buybtn{grid-area:buy;height:100%;min-height:48px}
 .rm-addbtn{grid-area:add;height:100%;min-height:48px;font-size:12.5px;line-height:1.25;text-align:center;padding:9px 6px}
 .rm-safe{grid-area:safe;justify-content:flex-start;margin-top:4px}
 .rm-sk-img{width:100%;height:120px}
}
</style>
