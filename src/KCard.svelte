<script>
/* Tarjeta de producto estilo Kinguin (muestra aprobada por Miguel,
   2026-12-20): portada con fondo difuminado de la misma imagen y la
   portada real en contain (1:1 sin recorte), badge de descuento ámbar,
   distintivo de cuenta nueva en menta, título centrado, línea de
   plataforma/entrega y barra de precio oscura con botón redondo +.
   Solo se usa en Inicio; las demás secciones siguen con Card.svelte. */
import {money,img,addCart} from './data.js';
import {onMount} from 'svelte';
let {item,onopen,onbuy,small=false,dense=false}=$props();
let cur=$state(0),added=$state(false);let addedT;
/* Regla final de botones (Miguel, 2026-12-20): el botón redondo ⚡ es
   «Comprar» (compra directa) y el redondo + es «Agregar al carrito».
   En Xbox Cuentas NO hay ⚡ nunca (solo se compra por el carrito,
   completando los $200); en productos con variantes el + abre la
   ficha para elegir la variante, y ahí están los dos botones. */
function addToCart(){addCart({...item,title});added=true;clearTimeout(addedT);addedT=setTimeout(()=>added=false,1800)}
function plus(){if(item.soldout)return;if(item.options?.length)open();else addToCart()}
onMount(()=>{const c=()=>cur++;addEventListener('currency',c);return()=>removeEventListener('currency',c)});
function cleanTitle(t){let x=String(t||'').replace(/\s*[—-]\s*Standard( Edition)?$/i,'').trim();
 const m=x.match(/^(.*?)\s*[—-]\s*(.+)$/);
 if(m&&m[1].toLowerCase().includes(m[2].toLowerCase().replace(/ edition$/i,'')))x=m[1].trim();
 return x.replace(/\b(\w+(?: \w+)?) \1\b/i,'$1')}
let title=$derived(cleanTitle(item.title));
let disc=$derived(item.list&&item.list>item.price?Math.round((1-item.price/item.list)*100):0);
let plat=$derived.by(()=>{const a=[];
 const p=item.cuenta?String(item.desc||'').split('·')[0].trim():(item.region||String(item.desc||'').split('·')[0].trim());
 if(p)a.push(p);
 if(item.cuenta)a.push('Cuenta nueva');
 else if(/código/i.test(item.delivery||''))a.push('En código');
 else if(item.options?.length)a.push(item.tags?.[0]||'Varias opciones');
 else if(item.delivery)a.push(item.delivery);
 return a.slice(0,2)});
function open(){if(!item.soldout)onopen?.({...item,title})}
</script>
<article class="kcard" class:small class:dense class:soldout={item.soldout}>
 <button class="kcover" onclick={open} aria-label={title} disabled={item.soldout}>
  <span class="kblur" style="--kimg:url('{img(item.image,320)}')"></span>
  {#if item.image}<img loading="lazy" decoding="async" src={img(item.image,640)} alt={title} onerror={e=>{e.currentTarget.src=item.fallbackImage||'/logo-vessel.webp'}}>{:else}<span class="knoimg">VESSEL<br>GAMES</span>{/if}
  {#if disc>=1}<span class="koff">-{disc}%</span>{/if}
  {#if item.soldout}<span class="knew agotado">Agotado</span>{:else if item.cuenta}<span class="knew">Cuenta nueva</span>{/if}
 </button>
 <div class="kbody">
  <h4><button class="ktitle" onclick={open} disabled={item.soldout}>{title}</button></h4>
  {#if plat.length}<div class="kplat">{#each plat as p,i}{#if i}<span class="kdot"></span>{/if}<span>{p}</span>{/each}</div>{/if}
 </div>
 {#key cur}<div class="kprice">
  <span class="kold">{#if disc>=1}<s>{money(item.list)}</s>{/if}</span>
  <span class="know">{#if item.from}<small>desde</small>{/if}{money(item.price)}</span>
  <!-- «Comprar» = compra directa. Xbox Cuentas queda fuera SIEMPRE
       (regla final): ahí solo existe agregar al carrito. -->
  {#if onbuy&&!item.soldout&&!item.cuenta&&!item.options?.length}<button class="kbuy" onclick={()=>onbuy?.({...item,title})} aria-label="Comprar {title}" title="Comprar">
   <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5L13 2z"/></svg>
  </button>{/if}
  <button class="kadd" class:added onclick={plus} disabled={item.soldout} aria-label={item.options?.length?`Ver opciones de ${title}`:`Agregar ${title} al carrito`} title={item.options?.length?'Ver opciones':'Agregar al carrito'}>
   {#if added}<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m4.5 12.5 5 5 10-11"/></svg>
   {:else}<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>{/if}
  </button>
 </div>{/key}
</article>
<style>
.kcard{--ks:#16161f;--kline:#262633;--kprice:#0f0f16;--kamber:#f59e0b;--kp:#8b5cf6;--kp2:#7c3aed;--kmut:#9d9dab;
 background:var(--ks);border-radius:14px;overflow:hidden;box-shadow:0 2px 10px rgba(0,0,0,.35);display:flex;flex-direction:column;position:relative;transition:transform .25s ease,box-shadow .25s ease}
.kcard:hover{transform:translateY(-5px);box-shadow:0 14px 34px rgba(0,0,0,.55)}
.kcover{position:relative;border:0;padding:0;aspect-ratio:4/3.4;overflow:hidden;background:#22232f;display:block;width:100%;cursor:pointer}
.kcover:disabled{cursor:default}
.kblur{position:absolute;inset:-18px;background-image:var(--kimg);background-size:cover;background-position:center;filter:blur(16px) brightness(.75);transform:scale(1.15)}
.kcover img{position:relative;z-index:1;width:100%;height:100%;object-fit:contain;transition:transform .45s ease;display:block}
.kcard:hover .kcover img{transform:scale(1.07)}
.knoimg{position:relative;z-index:1;display:grid;place-items:center;height:100%;color:var(--kp);font-weight:950;letter-spacing:.12em;text-align:center}
.koff{position:absolute;z-index:2;top:0;left:0;background:var(--kamber);color:#241a00;font-weight:900;font-size:12.5px;padding:5px 12px 6px 9px;border-radius:0 0 12px 0}
.knew{position:absolute;z-index:2;top:0;right:0;background:var(--mint);color:#04362c;font-weight:900;font-size:10.5px;letter-spacing:.05em;padding:5px 9px;border-radius:0 0 0 12px;text-transform:uppercase}
.knew.agotado{background:var(--red);color:#fff}
.kcard.soldout .kcover img{filter:grayscale(.75);opacity:.62}
.kbody{padding:12px 14px 10px;display:flex;flex-direction:column;gap:7px;flex:1}
.kbody h4{margin:0;font-size:14.5px;font-weight:800;line-height:1.3;text-align:center}
.ktitle{background:none;border:0;padding:0;color:inherit;font:inherit;cursor:pointer}
.ktitle:disabled{cursor:default}
.kplat{display:flex;justify-content:center;gap:8px;align-items:center;color:#9a9aa6;font-size:11.5px;font-weight:800;letter-spacing:.03em;text-transform:uppercase;margin-top:auto;flex-wrap:wrap;text-align:center}
.kdot{width:4px;height:4px;border-radius:50%;background:#3d3d4f;flex:none}
.kprice{margin-top:auto;background:var(--kprice);color:#fff;border-top:1px solid var(--kline);display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 14px}
.kold{font-size:12.5px;font-weight:700;color:#9a9aa8;min-width:1px}
.know{font-size:19px;font-weight:900;white-space:nowrap}
.know small{font-size:10px;font-weight:900;letter-spacing:.08em;text-transform:uppercase;color:var(--kmut);margin-right:5px}
.kadd{border:0;background:var(--kp);color:#fff;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;transition:background .2s,transform .2s;flex:none;cursor:pointer}
.kadd:hover:not(:disabled){background:var(--kp2);transform:scale(1.12) rotate(90deg)}
.kadd.added,.kadd.added:hover{background:var(--mint);color:#04362c;transform:none}
.kadd:disabled{opacity:.4;cursor:default}
.kbuy{border:1.5px solid var(--mint);background:#0b2f2b;color:var(--mint);width:36px;height:36px;border-radius:50%;display:grid;place-items:center;flex:none;cursor:pointer;transition:transform .2s,background .2s}
.kbuy:hover{background:#11443c;transform:scale(1.12)}
/* Modo «dense» (frente v13): en las rejillas de 6 por fila las
   tarjetas quedan de ~200-230px y la barra lleva 4 elementos (precio
   anterior, precio, ⚡ y +); con el precio anterior visible el texto
   se encimaba. La barra usa el tratamiento compacto: el descuento
   sigue en el badge -% de la portada y el «desde» va apilado. Game
   Pass NO usa dense: sus tarjetas son anchas y conservan el tachado. */
.kcard.dense .kprice{padding:8px 10px}
.kcard.dense .kold{display:none}
.kcard.dense .know{display:flex;flex-direction:column;line-height:1.1}
.kcard.dense .know small{margin:0 0 1px}
.kcard.small .kbody h4{font-size:13px}
.kcard.small .know{font-size:16.5px}
.kcard.small .kcover{aspect-ratio:4/3}
/* Barra de precio compacta: en tarjetas angostas (recomendados 2×2 y
   móvil) el precio anterior se resume en el badge -% y el «desde» va
   apilado sobre el precio; si no, los textos se enciman. */
.kcard.small .kprice{padding:8px 10px}
.kcard.small .kold{display:none}
.kcard.small .know{display:flex;flex-direction:column;line-height:1.1}
.kcard.small .know small{margin:0 0 1px}
@media(max-width:900px){
 .kcard .kprice{padding:8px 10px}
 .kcard .kold{display:none}
 .kcard .know{display:flex;flex-direction:column;line-height:1.1}
 .kcard .know small{margin:0 0 1px}
}
@media(prefers-reduced-motion:reduce){.kcard,.kcover img,.kadd{transition:none}.kcard:hover{transform:none}.kcard:hover .kcover img{transform:none}}
</style>
