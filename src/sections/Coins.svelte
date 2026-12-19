<script>
import {products,supa,money,addCart} from '../data.js';import Banner from '../Banner.svelte';
let {onopen}= $props();let items=$state([]),seasons=$state({}),sel=$state({}),added=$state(''),cur=$state(0),err=$state('');
addEventListener('currency',()=>cur++);
/* Las 7 monedas, en el orden de la tienda actual. Fuera Juegos Retro,
   Game Pass y Cotizar (no son monedas). */
const ORDER=[['free fire','free_fire','Diamantes Free Fire','Recarga por ID'],['codpoints','warzone','CODPoints Warzone','Recarga por ID · Xbox'],['pavos','fortnite','Pavos Fortnite','Regalo a tu cuenta de Epic'],['halo','halo','Créditos Halo Infinite','Código Xbox'],['robux','roblox','Robux para Roblox','Recarga vía Game Pass'],['mobile legends','mlbb','Diamantes Mobile Legends','Recarga por ID + servidor'],['fc points','fc','FC Points FC 27','Código Xbox']];
products('gaming').then(d=>{
 items=ORDER.map(([key,season,label,sub])=>{
  const p=d.find(x=>x.title.toLowerCase().includes(key));if(!p)return null;
  const opts=(p.options||[]).filter(o=>o.price>0);
  return{id:'coin-'+p.id,title:label,sub,image:p.image,options:opts,season,desc:p.description,tag:'COINS',soldout:p.soldout};
 }).filter(Boolean);
 for(const it of items)sel[it.id]=Math.min(1,it.options.length-1);
}).catch(e=>err='No se pudo cargar COINS: '+e.message);
supa('vg_coins_temporadas','select=juego,etiqueta,imagen&activo=eq.true').then(d=>{for(const s of d)seasons[s.juego]=s}).catch(()=>{});
function recargar(it){const o=it.options[sel[it.id]??0];addCart({id:it.id+'-'+o.name,title:it.title+' — '+o.name,price:o.price,image:it.image,tag:'COINS'});added=it.id;setTimeout(()=>added='',1800)}
</script>
<Banner title="COINS" sub="Diamantes, CODPoints, pavos, créditos y Robux. Recargas para tus juegos favoritos." line="Free Fire · Warzone · Fortnite · Halo · Roblox · Mobile Legends · FC 27" benefits={["Recarga por ID","Entrega inmediata"]} color="#facc15" img="/pose-coins.webp" sec="coins" count={items.length?items.length+' monedas':''} covers={items.slice(0,3).map(x=>x.image)}/>
{#if err}<p class="err">{err}</p>{:else if !items.length}<p>Cargando…</p>{/if}
<div class="coins">
{#each items as it (it.id)}
 <section class="coin-banner">
  <div class="coin-bg">{#if seasons[it.season]?.imagen}<img src={seasons[it.season].imagen} alt="" loading="lazy">{:else if it.image}<img src={it.image} alt="" loading="lazy">{/if}<span class="coin-veil"></span></div>
  <div class="coin-main">
   <div class="coin-head">{#if it.image}<img class="coin-thumb" src={it.image} alt={it.title} loading="lazy">{/if}
    <div><h2>{it.title}</h2><p>{it.sub}{#if seasons[it.season]} · {seasons[it.season].etiqueta}{/if}</p></div>
    {#key cur}<div class="coin-from"><small>DESDE</small><b>{money(Math.min(...it.options.map(o=>o.price)))}</b></div>{/key}
   </div>
   <div class="coin-packs">
    {#each it.options as o,i}
     <button class="pack" class:on={sel[it.id]===i} class:rec={i===1} onclick={()=>sel[it.id]=i}>
      {#if i===1}<span class="rec-tag">RECOMENDADO</span>{/if}
      <span>{o.name}</span>{#key cur}<b>{money(o.price)}</b>{/key}
     </button>
    {/each}
   </div>
   <button class="recargar" disabled={it.soldout} onclick={()=>recargar(it)}>{it.soldout?'AGOTADO':added===it.id?'✓ AGREGADO AL CARRITO':'RECARGAR'}</button>
  </div>
 </section>
{/each}
</div>
