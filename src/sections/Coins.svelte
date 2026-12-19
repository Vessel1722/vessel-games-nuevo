<script>
import {products,supa,money,addCart} from '../data.js';import Banner from '../Banner.svelte';
let {onopen}= $props();let items=$state([]),seasons=$state({}),sel=$state({}),added=$state(''),cur=$state(0),err=$state('');
addEventListener('currency',()=>cur++);
/* Las 7 monedas, en el orden de la tienda actual. Fuera Juegos Retro,
   Game Pass (no es moneda). */
const ORDER=[
 ['free fire','free_fire','Diamantes Free Fire','Recarga por ID','¡Diamantes al mejor precio, directo a tu ID!','RECARGAR','EVENTO'],
 ['codpoints','warzone','CODPoints Warzone','Recarga por ID · Xbox','¡Equipa tu arsenal y domina Warzone!','EQUIPAR',''],
 ['pavos','fortnite','Pavos Fortnite','Regalo a tu cuenta de Epic','¡Pavos para tu próxima skin y pase!','EQUIPAR',''],
 ['halo','halo','Créditos Halo Infinite','Código Xbox','¡Créditos para tu armadura Spartan!','EQUIPAR',''],
 ['robux','roblox','Robux para Roblox','Recarga vía Game Pass','¡Robux para crear y jugar sin límites!','RECARGAR',''],
 ['mobile legends','mlbb','Diamantes Mobile Legends','Recarga por ID + servidor','¡Diamantes para tu héroe favorito!','RECARGAR',''],
 ['fc points','fc','FC Points FC 27','Código Xbox','¡Arma tu equipo Ultimate Team!','EQUIPAR','']];
products('gaming').then(d=>{
 items=ORDER.map(([key,season,label,sub,marketing,cta,eventBadge])=>{
  const p=d.find(x=>x.title.toLowerCase().includes(key));if(!p)return null;
  const opts=(p.options||[]).filter(o=>o.price>0);
  return{id:'coin-'+p.id,title:label,sub,marketing,cta,eventBadge,image:p.image,options:opts,season,desc:p.description,tag:'COINS',soldout:p.soldout};
 }).filter(Boolean);
 for(const it of items){/* Recomendado: 4,136 en Free Fire; en el resto el segundo paquete. */
  const rec=it.options.findIndex(o=>/4,?136/.test(o.name));it.rec=rec>=0?rec:Math.min(1,it.options.length-1);sel[it.id]=it.rec}
}).catch(e=>err='No se pudo cargar COINS: '+e.message);
supa('vg_coins_temporadas','select=juego,etiqueta,imagen&activo=eq.true').then(d=>{for(const s of d)seasons[s.juego]=s}).catch(()=>{});
function recargar(it){const o=it.options[sel[it.id]??0];addCart({id:it.id+'-'+o.name,title:it.title+' — '+o.name,price:o.price,image:it.image,tag:'COINS'});added=it.id;setTimeout(()=>added='',1800)}
</script>
<Banner title="Coins" icon="🪙" sub="Diamantes, CODPoints, pavos, créditos y Robux. Recargas para tus juegos favoritos." line="Free Fire · Warzone · Fortnite · Halo · Roblox · Mobile Legends · FC 27" benefits={["Recarga por ID","Entrega inmediata"]} color="#facc15" img="/pose-coins.webp" sec="coins" count={items.length?items.length+' monedas':''} covers={items.slice(0,3).map(x=>x.image)}/>
{#if err}<p class="err">{err}</p>{:else if !items.length}<div class="coins" aria-busy="true">{#each Array(3) as _}<div class="coin-banner skeleton"><div class="coin-main"><span class="sk-line"></span><span class="sk-line short"></span></div></div>{/each}</div>{/if}
<div class="coins">
{#each items as it (it.id)}
 <section class="coin-banner">
  <div class="coin-bg">{#if seasons[it.season]?.imagen}<img src={seasons[it.season].imagen} alt="" loading="lazy">{:else if it.image}<img src={it.image} alt="" loading="lazy">{/if}<span class="coin-veil"></span></div>
  <div class="coin-main">
   <div class="coin-head">{#if it.image}<img class="coin-thumb" src={it.image} alt={it.title} loading="lazy">{/if}
    <div>{#if it.eventBadge}<span class="event-badge">{it.eventBadge}</span>{/if}
     <h2>{it.marketing}</h2><p><b>{it.title}</b> · {it.sub}{#if seasons[it.season]} · {seasons[it.season].etiqueta}{/if}</p></div>
    {#key cur}<div class="coin-from"><small>DESDE</small><b>{money(Math.min(...it.options.map(o=>o.price)))}</b></div>{/key}
   </div>
   <div class="coin-packs">
    {#each it.options as o,i}
     <button class="pack" class:on={sel[it.id]===i} class:rec={i===it.rec} onclick={()=>sel[it.id]=i}>
      {#if i===it.rec}<span class="rec-tag">★ RECOMENDADO</span>{/if}
      <span>{o.name}</span>{#key cur}<b>{money(o.price)}</b>{/key}
     </button>
    {/each}
   </div>
   <button class="recargar" disabled={it.soldout} onclick={()=>recargar(it)}>{it.soldout?'AGOTADO':added===it.id?'✓ AGREGADO AL CARRITO':it.cta}</button>
  </div>
 </section>
{/each}
</div>
