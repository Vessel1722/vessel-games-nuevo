<script>
import {products,supa,money,addCart} from '../data.js';import Banner from '../Banner.svelte';
let {onopen}= $props();let items=$state([]),seasons=$state({}),sel=$state({}),added=$state(''),cur=$state(0),err=$state(''),activeCoin=$state(''),preset=$state(0),sort=$state('rec'),min=$state(''),max=$state('');
addEventListener('currency',()=>cur++);
/* Las 7 monedas, en el orden de la tienda actual. Fuera Juegos Retro,
   Game Pass (no es moneda). */
const ORDER=[
 ['free fire','free_fire','Diamantes Free Fire','Recarga por ID','¡Diamantes al mejor precio, directo a tu ID!','RECARGAR','EVENTO','💎','4,136'],
 ['codpoints','warzone','CODPoints Warzone','Recarga por ID · Xbox','¡Equipa tu arsenal y domina Warzone!','EQUIPAR','','🎖️','7,200'],
 ['pavos','fortnite','Pavos Fortnite','Cuenta nueva cargada · regalo a tu cuenta de Epic','¡Pavos para tu próxima skin y pase!','EQUIPAR','CUENTA NUEVA CARGADA','⛏️','2,400'],
 ['halo','halo','Créditos Halo Infinite','Código Xbox','¡Créditos para tu armadura Spartan!','EQUIPAR','','🪖','2,200'],
 ['robux','roblox','Robux para Roblox','Recarga vía Game Pass','¡Robux para crear y jugar sin límites!','RECARGAR','','🧱','3,000'],
 ['mobile legends','mlbb','Diamantes Mobile Legends','Recarga por ID + servidor','¡Diamantes para tu héroe favorito!','RECARGAR','','⚔️','2,195'],
 ['fc points','fc','FC Points FC 27','Código Xbox','¡Arma tu equipo Ultimate Team!','EQUIPAR','','⚽','12,000']];
products('gaming').then(d=>{
 items=ORDER.map(([key,season,label,sub,marketing,cta,eventBadge,icon,hot])=>{
  const p=d.find(x=>x.title.toLowerCase().includes(key));if(!p)return null;
  const opts=(p.options||[]).filter(o=>o.price>0);
  return{id:'coin-'+p.id,title:label,sub,marketing,cta,eventBadge,icon,hot,image:'/servicios/coins-'+season+'.webp',fallbackImage:'/servicios/coins-'+season+'.webp',watermark:true,options:opts,season,desc:p.description,tag:'COINS',soldout:p.soldout,badge:p.badge||'Disponible',minPrice:Math.min(...opts.map(o=>o.price))};
 }).filter(Boolean);
 for(const it of items){/* Destacado como la tienda actual por moneda. */
  const rec=it.options.findIndex(o=>o.name.replace(/\s/g,'').includes(it.hot));it.rec=rec>=0?rec:Math.min(1,it.options.length-1);sel[it.id]=it.rec}
}).catch(e=>err='No se pudo cargar COINS: '+e.message);
supa('vg_coins_temporadas','select=juego,etiqueta,imagen&activo=eq.true').then(d=>{for(const s of d)seasons[s.juego]=s}).catch(()=>{});
let view=$derived(items.filter(it=>(!preset||it.minPrice<=preset)&&(!min||it.minPrice>=+min)&&(!max||it.minPrice<=+max))
 .sort((a,b)=>sort==='menor'?a.minPrice-b.minPrice:sort==='mayor'?b.minPrice-a.minPrice:sort==='nombre'?a.title.localeCompare(b.title):items.indexOf(a)-items.indexOf(b)));
function limpiar(){preset=0;sort='rec';min='';max='';activeCoin=''}
function recargar(it,i){if(i!=null)sel[it.id]=i;const o=it.options[sel[it.id]??0];addCart({id:it.id+'-'+o.name,title:it.title+' — '+o.name,price:o.price,image:it.image,tag:'COINS'});added=it.id;setTimeout(()=>added='',1800)}
</script>
<div class="layout section-layout coins-layout">
 <aside class="side coins-side">
  <h3>Monedas</h3>
  <button class:on={!activeCoin} onclick={()=>{activeCoin='';window.scrollTo({top:0,behavior:'smooth'})}}><span>🪙 Todas</span>{#if items.length}<em>{items.length}</em>{/if}</button>
  {#each items as it}<button class:on={activeCoin===it.id} onclick={()=>{activeCoin=it.id;document.getElementById(it.id)?.scrollIntoView({behavior:'smooth',block:'start'})}}><span>{it.icon} {it.title}</span></button>{/each}
  <h3>Precio desde</h3>
  {#each [[0,'Todos'],[100,'Hasta $100'],[200,'Hasta $200'],[300,'Hasta $300'],[500,'Hasta $500']] as [v,l]}
   <button class:on={preset===v} onclick={()=>preset=v}><span>{l}</span>{#if items.length}<em>{v?items.filter(x=>x.minPrice<=v).length:items.length}</em>{/if}</button>{/each}
  <details class="range-details"><summary>Rango de precio</summary>
   <div class="range"><label>Desde $<input type="number" min="0" placeholder="0" bind:value={min}></label>
   <label>Hasta $<input type="number" min="0" placeholder="Sin límite" bind:value={max}></label></div>
  </details>
  <h3>Orden</h3>
  {#each [['rec','Recomendado'],['menor','Precio menor'],['mayor','Precio mayor'],['nombre','Nombre A-Z']] as [v,l]}
   <button class:on={sort===v} onclick={()=>sort=v}><span>{l}</span></button>{/each}
  <button class="clear" onclick={limpiar}>Limpiar filtros</button>
  <h3>Confianza</h3>
  <div class="trust-badges"><span>⚡ Entrega rápida</span><span>🛡️ Precio final en MXN</span><span>💬 Seguimiento por chat</span><span>🎮 Recarga por ID o código</span></div>
 </aside>
 <div class="section-main">
<Banner title="Coins" icon="🪙" sub="Diamantes, CODPoints, pavos, créditos y Robux. Recargas para tus juegos favoritos." line="Free Fire · Warzone · Fortnite · Halo · Roblox · Mobile Legends · FC 27" benefits={["Recarga por ID","Entrega inmediata"]} color="#facc15" img="/pose-coins.webp" sec="coins" count={items.length?view.length+' de '+items.length+' monedas':''} covers={items.slice(0,3).map(x=>x.image)}/>
{#if err}<p class="err">{err}</p>{:else if !items.length}<div class="coins" aria-busy="true">{#each Array(3) as _}<div class="coin-banner skeleton"><div class="coin-main"><span class="sk-line"></span><span class="sk-line short"></span></div></div>{/each}</div>{/if}
<div class="coins">
{#each view as it (it.id)}
 <section class="coin-banner" id={it.id}><img class="watermark coin-watermark" src="/vesselito.webp" alt="" aria-hidden="true">
  <div class="coin-bg">{#if seasons[it.season]?.imagen}<img src={seasons[it.season].imagen} alt="" loading="lazy">{:else if it.image}<img src={it.image} alt="" loading="lazy">{/if}<span class="coin-veil"></span></div>
  <div class="coin-main">
   <div class="coin-head">{#if it.image}<img class="coin-thumb" src={it.image} alt={it.title} loading="lazy">{/if}
    <div>{#if it.eventBadge}<span class="event-badge">{it.eventBadge}</span>{/if}{#if it.badge}<span class="coin-badge">{it.badge}</span>{/if}
     <h2>{it.icon} {it.marketing}</h2><p><b>{it.title}</b> · {it.sub}{#if seasons[it.season]} · {seasons[it.season].etiqueta}{/if}</p></div>
    {#key cur}<div class="coin-from"><small>DESDE</small><b>{money(Math.min(...it.options.map(o=>o.price)))}</b></div>{/key}
   </div>
   <div class="coin-packs">
    {#each it.options as o,i}
     <button class="pack" class:on={sel[it.id]===i} class:rec={i===it.rec} onclick={()=>recargar(it,i)}>
      {#if i===it.rec}<span class="rec-tag">★ RECOMENDADO</span>{/if}
      <span>{o.name}</span>{#key cur}<b>{money(o.price)}</b>{/key}
      <span class="pack-cta">{added===it.id&&sel[it.id]===i?'✓ AGREGADO':it.cta}</span>
     </button>
    {/each}
   </div>
   <button class="recargar" disabled={it.soldout} onclick={()=>recargar(it)}>{it.soldout?'AGOTADO':added===it.id?'✓ AGREGADO AL CARRITO':it.cta}</button>
  </div>
 </section>
{/each}
{#if items.length&&!view.length}<div class="empty"><p>Ninguna moneda entra en ese rango.</p><button class="cta" onclick={limpiar}>Limpiar filtros</button></div>{/if}
</div>
 </div>
</div>
