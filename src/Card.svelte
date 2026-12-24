<script>import {money,img,isFav,toggleFav,addCart} from './data.js';import {onMount} from 'svelte';let {item,onopen,onbuy,list=false,compact=false}= $props();
let fav=$state(isFav(item.id)),cur=$state(0),added=$state(false);let addedT;
/* Regla FINAL de botones (Miguel, 2026-12-20, tras la v14):
   - Xbox Cuentas: SOLO «Agregar al carrito». Sin compra directa en
     ningún juego de la sección, ni siquiera los de $200 o más: la
     cuenta solo se puede hacer completando los $200 en el carrito.
   - Todas las demás secciones: dos botones claros y sin duplicados,
     «Comprar» (compra directa, checkout solo con eso) y «Agregar al
     carrito». La ficha se abre tocando la portada o el título, ya no
     con un tercer botón que parecía otra compra. */
/* Variante que la tarjeta vende por defecto: la que coincide con el
   precio mostrado (en servicios, la opción principal; en Redes, la
   menor), igual que la selección inicial del modal. Comprar/Agregar
   de la tarjeta actúan sobre ESA variante, con el mismo armado de
   item que hace el modal al elegirla. El item resuelto se entrega
   SIN el arreglo options: el buyNow de App solo acepta artículos ya
   resueltos (como los que arma la ficha), y con options el «Comprar»
   de la tarjeta no tenía efecto en productos con variantes. Es la
   misma corrección que Redes F aplicó en su wrapper buyCard; aquí
   queda en el camino compartido para todas las secciones. */
let mainOpt=$derived(item.options?.length?(item.options.find(o=>o.price===item.price)||item.options[0]):null);
function selItem(){if(!mainOpt)return {...item,title};
 return {...item,options:undefined,id:item.id+'-'+mainOpt.name,price:mainOpt.price,title:title+' — '+mainOpt.name,
  desc:String(mainOpt.description||item.desc||'').replace(/\s*·\s*/g,' · '),refill:mainOpt.refill||item.refill||''}}
function addToCart(){addCart(selItem());added=true;clearTimeout(addedT);addedT=setTimeout(()=>added=false,1800)}
function buySel(){if(!item.soldout)onbuy?.(selItem())}
/* Listeners con limpieza: antes cada tarjeta (50 por página) dejaba 2
   listeners globales vivos para siempre al cambiar de página/sección. */
onMount(()=>{const c=()=>cur++,f=()=>fav=isFav(item.id);
 addEventListener('currency',c);addEventListener('favs',f);
 return()=>{removeEventListener('currency',c);removeEventListener('favs',f)}});
/* Título sin edición repetida: "DOOM — Deluxe Edition" si el título ya
   trae la edición, y fuera el sufijo Standard. */
function cleanTitle(t){let x=String(t||'').replace(/\s*[—-]\s*Standard( Edition)?$/i,'').trim();
 const m=x.match(/^(.*?)\s*[—-]\s*(.+)$/);
 if(m&&m[1].toLowerCase().includes(m[2].toLowerCase().replace(/ edition$/i,'')))x=m[1].trim();
 return x.replace(/\b(\w+(?: \w+)?) \1\b/i,'$1')}
let title=$derived(cleanTitle(item.title));
let disc=$derived(item.list&&item.list>item.price?Math.round((1-item.price/item.list)*100):0);
/* Descuentos chicos no se muestran (ni badge ni tachado). */
let showDisc=$derived(disc>=1);
let category=$derived(item.categoryLabel||String(item.tag||'').split('·')[0].trim()||'Vessel Games');
let delivery=$derived(item.delivery||(/CUENTA NUEVA/i.test(item.tag||'')||item.cuenta?'Se entrega en cuenta nueva':/CÓDIGO/i.test(item.tag||'')?'Se entrega en código':item.options?.length?'Elige tu opción en la ficha':'Entrega digital'));
let desc=$derived(item.desc||item.description||item.generos||'');
let badge=$derived(item.badge||'');
let service=$derived(!!item.watermark||/streaming|software|redes|actas|coins/i.test(category+' '+(item.tag||'')));
let cta=$derived(item.cta||(item.options?.length?'Ver opciones':'Comprar'));
let optsLabel=$derived(/streaming/i.test(category)?'Ver planes':'Ver opciones');
let copied=$state(false);
function copyLink(){const url=location.origin+location.pathname+'#'+(item.sec||location.hash.slice(1)||'inicio');
 (navigator.clipboard?.writeText(url)||Promise.reject()).then(()=>{copied=true;setTimeout(()=>copied=false,1800)}).catch(()=>prompt('Copia este enlace:',url))}</script>
<article class="card" class:list class:compact class:service class:soldout={item.soldout}>
 <div class="coverwrap">
  <button class="cover" class:contain={item.fit==='contain'} onclick={()=>onopen?.({...item,title})} aria-label={title}>
   {#if item.image}<img class="cover-img" loading="lazy" decoding="async" width={service?1200:640} height={service?750:640} src={img(item.image,640)} alt={title} onerror={e=>{e.currentTarget.src=item.fallbackImage||'/logo-vessel.webp'}}>{:else}<span class="noimg">VESSEL<br>GAMES</span>{/if}
  </button>
  {#if badge}<span class="badge" class:ok={/disponible|refill/i.test(badge)}>{badge}</span>{:else if showDisc}<span class="disc">-{disc}%</span>{/if}
  {#if item.soldout && !/agotado/i.test(badge)}<span class="soldout-tag">AGOTADO</span>{/if}
  <button class="heart" class:on={fav} aria-label="Favorito" onclick={()=>fav=toggleFav(item)}>{fav?'♥':'♡'}</button>
 </div>
 <div class="body">
  <small>{category}</small>
  <h3><button class="title-link" onclick={()=>onopen?.({...item,title})}>{title}</button></h3>
  {#if item.edition}<p class="edition">{item.edition}</p>{/if}
  {#if desc}<p class="card-desc">{desc}</p>{/if}
  <p class="delivery">{delivery}</p>
  {#if item.tags?.length}<div class="card-tags">{#each item.tags as t}<span>{t}</span>{/each}</div>{/if}
  {#key cur}<div class="price">{#if item.from}<span class="from">DESDE</span>{/if}<span class="amt">{money(item.price)}</span>{#if showDisc}<s>{money(item.list)}</s>{/if}</div>{/key}
  <!-- Aviso VISIBLE de que hay más opciones (pedido de Miguel 2026-12-24):
       antes la ficha solo se abría picando la portada o el título y el
       cliente no tenía forma de saber que había más planes/paquetes;
       el «Comprar» de la tarjeta compra la variante principal sin
       mostrar las demás. Este botón es de consulta (abre la ficha),
       con estilo de enlace para que no parezca otra compra. -->
  {#if item.options?.length>1&&!item.cuenta&&!item.soldout}<button class="ver-opts" onclick={()=>onopen?.({...item,title})}>{optsLabel}<span aria-hidden="true"> →</span></button>{/if}
  {#if item.soldout}<button class="add buy" disabled>{cta}</button>
  {:else if item.cuenta}<button class="add addcart solo" onclick={addToCart}>{added?'✓ Agregado al carrito':'+ Agregar al carrito'}</button>
  {:else}
   {#if onbuy}<button class="add buy buynow" onclick={buySel}>Comprar</button>{/if}
   <button class="add addcart" onclick={addToCart}>{added?'✓ Agregado al carrito':'+ Agregar al carrito'}</button>
  {/if}
  {#if item.copyLink}<button class="card-copy" onclick={copyLink}>{copied?'✓ Enlace copiado':'Copiar enlace'}</button>{/if}
 </div>
</article>
