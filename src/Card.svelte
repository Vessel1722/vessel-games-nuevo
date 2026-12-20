<script>import {money,img,isFav,toggleFav,addCart} from './data.js';import {onMount} from 'svelte';let {item,onopen,onbuy,list=false,compact=false}= $props();
let fav=$state(isFav(item.id)),cur=$state(0),added=$state(false);let addedT;
/* Xbox Cuentas (regla v14, Miguel 2026-12-20): la tarjeta SÍ trae
   «Agregar al carrito» directo (antes solo existía dentro de la
   ficha) y la compra directa se libera SOLO si el juego por sí solo
   completa la compra mínima: precio >= $200 MXN. Los de menos se
   arman en combo por el carrito, como siempre. */
let canDirect=$derived(!item.cuenta||+item.price>=200);
function addToCart(){addCart({...item,title});added=true;clearTimeout(addedT);addedT=setTimeout(()=>added=false,1800)}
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
let copied=$state(false);
function copyLink(){const url=location.origin+location.pathname+'#'+(item.sec||location.hash.slice(1)||'inicio');
 (navigator.clipboard?.writeText(url)||Promise.reject()).then(()=>{copied=true;setTimeout(()=>copied=false,1800)}).catch(()=>prompt('Copia este enlace:',url))}</script>
<article class="card" class:list class:compact class:service class:soldout={item.soldout}>
 <div class="coverwrap">
  <button class="cover" class:contain={item.fit==='contain'} onclick={()=>onopen?.({...item,title})} aria-label={title}>
   {#if item.image}<img class="cover-img" loading="lazy" decoding="async" width={service?1200:640} height={service?750:640} src={img(item.image,640)} alt={title} onerror={e=>{e.currentTarget.src=item.fallbackImage||'/logo-vessel.webp'}}>{:else}<span class="noimg">VESSEL<br>GAMES</span>{/if}
  </button>
  {#if badge}<span class="badge" class:ok={/disponible|refill/i.test(badge)}>{badge}</span>{:else if showDisc}<span class="disc">-{disc}%</span>{/if}
  {#if item.soldout}<span class="soldout-tag">AGOTADO</span>{/if}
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
  <button class="add buy" disabled={item.soldout} onclick={()=>onopen?.({...item,title})}>{cta}</button>
  {#if item.cuenta&&!item.soldout}<button class="add addcart" onclick={addToCart}>{added?'✓ Agregado al carrito':'+ Agregar al carrito'}</button>{/if}
  {#if onbuy&&!item.soldout&&canDirect&&!item.options?.length}<button class="add buynow" onclick={()=>onbuy?.({...item,title})}>⚡ Compra directa</button>{/if}
  {#if item.copyLink}<button class="card-copy" onclick={copyLink}>{copied?'✓ Enlace copiado':'Copiar enlace'}</button>{/if}
 </div>
</article>
