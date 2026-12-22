<script>
import {products,money,addCart,minPrice} from '../data.js';
import Banner from '../Banner.svelte';
import {SUPA,ANON} from '../config.js';
let {onopen,onbuy}= $props();let items=$state([]),addedKey=$state(''),cur=$state(0),err=$state(''),activeId=$state('');
import {onMount} from 'svelte';
onMount(()=>{const f=()=>cur++;addEventListener('currency',f);return()=>removeEventListener('currency',f)});
/* Diseño G aprobado por Miguel (coins-disenos/coins-g-pc.png):
   chips de las 7 monedas arriba y UN banner de evento por moneda,
   oscuro con marco dorado, arte de la temporada a la derecha,
   píldoras de paquetes con icono, precio real y botón RECARGAR,
   y el recomendado en dorado. Los paquetes y precios salen de la
   base (products/gaming), igual que antes. */
const ORDER=[
 ['free fire','free_fire','Free Fire','Diamantes Free Fire','Diamantes','Recarga por ID','¡Sube de Nivel tus Armas Evolutivas!','RECARGAR','💎','4,136'],
 ['codpoints','warzone','Warzone','CODPoints Warzone','CODPoints','Recarga por ID · Xbox','¡Equipa tu arsenal y domina Warzone!','EQUIPAR','🎖️','7,200'],
 ['pavos','fortnite','Fortnite','Pavos Fortnite','Pavos','Cuenta nueva cargada · regalo a tu cuenta de Epic','¡Pavos para tu próxima skin y pase!','EQUIPAR','⛏️','2,400'],
 ['halo','halo','Halo','Créditos Halo Infinite','Créditos','Código Xbox','¡Créditos para tu armadura Spartan!','EQUIPAR','🪖','2,200'],
 ['robux','roblox','Robux','Robux para Roblox','Robux','Recarga vía Game Pass','¡Robux para crear y jugar sin límites!','RECARGAR','🧱','3,000'],
 ['mobile legends','mlbb','Mobile Leg.','Diamantes Mobile Legends','Diamantes','Recarga por ID + servidor','¡Diamantes para tu héroe favorito!','RECARGAR','⚔️','2,195'],
 ['fc points','fc','FC 27','FC Points FC 27','FC Points','Código Xbox','¡Arma tu equipo Ultimate Team!','EQUIPAR','⚽','12,000']];
async function loadSeasons(){
 /* Arte y etiqueta de la TEMPORADA ACTUAL desde vg_coins_temporadas,
    la misma tabla que edita el panel admin. Sin caché de sesión y con
    no-store: si Miguel cambia la temporada en el panel, la sección la
    lee nueva al volver a entrar. Nada de imagen fija en código: si una
    moneda no tiene temporada vigente, se usa su imagen de servicio
    como respaldo. */
 const map={};
 try{
  const r=await fetch(`${SUPA}/rest/v1/vg_coins_temporadas?select=juego,etiqueta,imagen,inicio,fin&activo=eq.true`,{headers:{apikey:ANON,Authorization:'Bearer '+ANON},cache:'no-store'});
  if(!r.ok)throw new Error(r.status);
  const hoy=new Date().toISOString().slice(0,10);
  for(const row of await r.json()){
   if((!row.inicio||row.inicio<=hoy)&&(!row.fin||row.fin>=hoy))map[row.juego]={etiqueta:row.etiqueta||'',imagen:row.imagen||''};
  }
 }catch{}
 return map;
}
function cargar(){ err='';
products('gaming').then(async d=>{
 const seasons=await loadSeasons();
 items=ORDER.map(([key,season,short,label,shortSub,sub,marketing,cta,icon,hot])=>{
  const p=d.find(x=>x.title.toLowerCase().includes(key));if(!p)return null;
  const opts=(p.options||[]).filter(o=>o.price>0);
  const t=seasons[season];
  return{id:'coin-'+p.id,season,short,title:label,shortSub,sub,marketing,cta,icon,hot,
   serviceImage:'/servicios/coins-'+season.replace('_','-')+'.webp',
   art:t?.imagen||'',seasonLabel:t?.etiqueta||'',hasSeason:!!t?.imagen,
   image:t?.imagen||'/servicios/coins-'+season.replace('_','-')+'.webp',
   options:opts,desc:p.description,tag:'COINS',soldout:p.soldout,badge:p.badge||'Disponible',
   minPrice:minPrice(p)};
 }).filter(Boolean);
 for(const it of items){/* Recomendado como la tienda actual por moneda. */
  const rec=it.options.findIndex(o=>o.name.replace(/\s/g,'').includes(it.hot));it.rec=rec>=0?rec:Math.min(1,it.options.length-1)}
 if(items.length&&!activeId)activeId=items[0].id;
}).catch(e=>{console.error(e);err='No se pudo cargar COINS. Revisa tu conexión e intenta de nuevo.'});
}
cargar();
let active=$derived(items.find(x=>x.id===activeId)||items[0]);
function recargar(it,i){
 const o=it.options[i];if(!o||it.soldout)return;
 addCart({id:it.id+'-'+o.name,title:it.title+' — '+o.name,price:o.price,image:it.serviceImage,tag:'COINS'});
 addedKey=it.id+':'+i;setTimeout(()=>{if(addedKey===it.id+':'+i)addedKey=''},1800);
}
/* Compra directa del paquete (frente v13): mismo armado de item que
   recargar(), pero va al checkout inmediato vía onbuy de App; el
   carrito guardado no se toca. */
function buyPack(it,i){
 const o=it.options[i];if(!o||it.soldout)return;
 onbuy?.({id:it.id+'-'+o.name,title:it.title+' — '+o.name,price:o.price,image:it.serviceImage,tag:'COINS',categoryLabel:'Coins',desc:it.sub});
}
</script>
<div class="coins-g">
 <!-- v36: COINS abre con el MISMO Banner de las demás secciones (antes
      era un encabezado de texto plano y era la única sección sin su
      Vesselito). Debajo quedan intactos: píldoras de monedas, banner
      de evento por moneda y paquetes. -->
 <Banner title="COINS" icon="🪙" sub="Recargas y monedas para tus juegos: diamantes, CODPoints, Pavos y más, por ID o en código." line="Free Fire · Warzone · Fortnite · Halo · Roblox · Mobile Legends · FC 27" benefits={["Entrega inmediata","Precio final en MXN"]} color="#fbbf24" img="/pose-coins.webp" sec="coins" pill="COINS"/>
 {#if err}<div class="err-block"><p class="err">{err}</p><button class="cta" onclick={cargar}>Reintentar</button></div>
 {:else if !items.length}<div class="g-banner skeleton" aria-busy="true"><div class="g-main"><span class="sk-line"></span><span class="sk-line short"></span><span class="sk-line"></span></div></div>
 {:else}
 <div class="coin-chips" role="tablist" aria-label="Monedas">
  {#each items as it (it.id)}
   <button class="coin-chip" class:on={active?.id===it.id} role="tab" aria-selected={active?.id===it.id} onclick={()=>activeId=it.id}>
    <img src={it.serviceImage} alt="" loading="lazy">
    <span class="chip-txt"><b>{it.short}</b><small>{it.shortSub}</small>
    {#key cur}<small class="chip-desde">desde <b>{money(it.minPrice)}</b></small>{/key}</span>
   </button>
  {/each}
 </div>
 {#if active}
 <section class="g-banner" id={active.id} aria-label={active.title}>
  <div class="g-art" aria-hidden="true">
   <img src={active.image} alt="" onerror={e=>{e.currentTarget.src=active.serviceImage}}>
   <span class="g-veil"></span>
  </div>
  <div class="g-main">
   <div class="g-top">
    <span class="g-kicker">{active.seasonLabel?'EVENTO · '+active.seasonLabel:'RECARGA · '+active.sub}</span>
    <span class="g-fast">⚡ ENTREGA RÁPIDA</span>
   </div>
   <h2>{active.icon} {active.marketing}</h2>
   <p class="g-sub"><b>{active.title}</b> · {active.sub} · Seguro y rápido · {#key cur}Desde {money(active.minPrice)}{/key}</p>
   <div class="g-packs">
    {#each active.options as o,i}
     <div class="g-pack" class:rec={i===active.rec}>
      {#if i===active.rec}<span class="rec-tag">RECOMENDADO</span>{/if}
      <button class="g-pack-main" disabled={active.soldout} onclick={()=>recargar(active,i)} title="Agregar al carrito" aria-label="Agregar al carrito: {o.name}">
       <span class="g-pack-ico" aria-hidden="true">{active.icon}</span>
       <span class="g-pack-txt">{o.name} • {#key cur}<b>{money(o.price)}</b>{/key}</span>
       <span class="g-pack-btn" class:gold={i===active.rec}>{addedKey===active.id+':'+i?'✓ AGREGADO':active.cta}</span>
      </button>
      {#if onbuy}<button class="g-pack-buy" disabled={active.soldout} onclick={()=>buyPack(active,i)} aria-label="Comprar {o.name}" title="Comprar">⚡</button>{/if}
     </div>
    {/each}
   </div>
   <p class="g-note">Precio final en MXN · Sin cargos escondidos · Tu pedido se confirma en el chat de tu cuenta</p>
  </div>
 </section>
 {/if}
 {/if}
</div>
