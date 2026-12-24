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
 ['codpoints','warzone','Warzone','CODPoints Warzone','CODPoints','Código Xbox','¡Equipa tu arsenal y domina Warzone!','EQUIPAR','🎖️','7,200'],
 ['pavos','fortnite','Fortnite','Pavos Fortnite','Pavos','Cuenta nueva con los Pavos cargados','¡Pavos para tu próxima skin y pase!','EQUIPAR','⛏️','2,400'],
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
/* Selector móvil (Idea D, elegida por Miguel 2026-12-21): en el
   teléfono los paquetes se eligen en una rejilla y se compra desde
   la barra inferior; sel guarda el índice elegido por moneda y por
   defecto arranca en el recomendado. */
let sel=$state({});
/* Ver más (pedido de Miguel 2026-12-21): Free Fire tiene 16 paquetes y
   su bloque se veía más grande que las demás monedas; se muestran los
   primeros 5 y el resto tras una píldora «+ VER MÁS» del mismo estilo. */
let verMas=$state(false);
function selIdx(it){const v=sel[it.id];return (v!=null&&it.options[v])?v:(it.rec>=0?it.rec:0)}
/* Píldoras legendarias por moneda: TODAS usan el MISMO marco, el de
   Fortnite aprobado por Miguel (1500×425, misma geometría); solo cambia
   el icono de cada moneda, compuesto sobre ese marco. tx = izquierda del
   texto, bl/bw = izquierda/ancho del botón dorado, ar = proporción. */
const LEG={'free_fire':{img:'marco-legendario',tag:'marco-legendario-tag',tx:25,bl:68.3,bw:21.8,ar:'1500/425',tt:21.2},
'warzone':{img:'marco-warzone',tag:'marco-warzone-tag',tx:25,bl:68.3,bw:21.8,ar:'1500/425',tt:21.2},
'fortnite':{img:'marco-fortnite',tag:'marco-fortnite-tag',tx:25,bl:68.3,bw:21.8,ar:'1500/425',tt:21.2},
'halo':{img:'marco-halo',tag:'marco-halo-tag',tx:25,bl:68.3,bw:21.8,ar:'1500/425',tt:21.2},
'roblox':{img:'marco-robux',tag:'marco-robux-tag',tx:25,bl:68.3,bw:21.8,ar:'1500/425',tt:21.2},
'mlbb':{img:'marco-ml',tag:'marco-ml-tag',tx:25,bl:68.3,bw:21.8,ar:'1500/425',tt:21.2},
'fc':{img:'marco-fc',tag:'marco-fc-tag',tx:25,bl:68.3,bw:21.8,ar:'1500/425',tt:21.2}};
/* El encabezado de la sección se arma con las monedas VIVAS: si una
   moneda se pausa en la base (active=false, p. ej. CODPoints el
   2026-12-24 por falta de proveedor barato), el banner deja de
   anunciarla sin tocar código, y al reactivarla vuelve sola. */
const COIN_NAMES={'free_fire':'Free Fire','warzone':'Warzone','fortnite':'Fortnite','halo':'Halo','roblox':'Roblox','mlbb':'Mobile Legends','fc':'FC 27'};
let bannerLine=$derived(items.length?items.map(i=>COIN_NAMES[i.season]||i.short).join(' · '):'Free Fire · Warzone · Fortnite · Halo · Roblox · Mobile Legends · FC 27');
let bannerSub=$derived(!items.length||items.some(i=>i.season==='warzone')?'Recargas y monedas para tus juegos: diamantes, CODPoints, Pavos y más, por ID o en código.':'Recargas y monedas para tus juegos: diamantes, Pavos y más, por ID o en código.');
</script>
<div class="coins-g">
 <!-- v36: COINS abre con el MISMO Banner de las demás secciones (antes
      era un encabezado de texto plano y era la única sección sin su
      Vesselito). Debajo quedan intactos: píldoras de monedas, banner
      de evento por moneda y paquetes. -->
 <Banner title="COINS" icon="🪙" sub={bannerSub} line={bannerLine} benefits={["Entrega inmediata","Precio final en MXN"]} color="#fbbf24" img="/pose-coins.webp" sec="coins" pill="COINS"/>
 {#if err}<div class="err-block"><p class="err">{err}</p><button class="cta" onclick={cargar}>Reintentar</button></div>
 {:else if !items.length}<div class="g-banner skeleton" aria-busy="true"><div class="g-main"><span class="sk-line"></span><span class="sk-line short"></span><span class="sk-line"></span></div></div>
 {:else}
 <div class="coin-chips" role="tablist" aria-label="Monedas">
  {#each items as it (it.id)}
   <button class="coin-chip" class:on={active?.id===it.id} role="tab" aria-selected={active?.id===it.id} onclick={()=>{activeId=it.id;verMas=false}}>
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
    {#each (LEG[active.season]&&!verMas?active.options.slice(0,5):active.options) as o,i}
     {#if LEG[active.season]}
     <!-- Píldora LEGENDARIA de Free Fire (aprobada por Miguel 2026-12-21):
          marco dorado generado como imagen SIN texto; cantidad, precio,
          placa y botón van en vivo encima, así los precios se siguen
          leyendo de la base y editando en el panel. El marco con placa
          va solo en el paquete recomendado. -->
     <div class="ff-pack" style="--bg:url('/pildoras/{i===active.rec&&LEG[active.season].tag?LEG[active.season].tag:LEG[active.season].img}.webp');--tx:{LEG[active.season].tx}%;--bl:{LEG[active.season].bl}%;--bw:{LEG[active.season].bw}%;--ar:{LEG[active.season].ar};--tt:{LEG[active.season].tt||24.3}%">
      <button class="ff-main" disabled={active.soldout} onclick={()=>buyPack(active,i)} title="Comprar" aria-label="Comprar: {o.name}">
       <span class="ff-txt">{o.name} <span class="ff-sep">•</span> {#key cur}<b>{money(o.price).replace(/ (MXN|USD)$/,'')}</b>{/key}</span>
       <span class="ff-cta">{active.cta}</span>
       {#if i===active.rec&&LEG[active.season].tag}<span class="ff-tag">LEGENDARIO</span>{/if}
      </button>
     </div>
     {:else}
     <div class="g-pack" class:rec={i===active.rec}>
      {#if i===active.rec}<span class="rec-tag">RECOMENDADO</span>{/if}
      <button class="g-pack-main" disabled={active.soldout} onclick={()=>recargar(active,i)} title="Agregar al carrito" aria-label="Agregar al carrito: {o.name}">
       <span class="g-pack-ico" aria-hidden="true">{active.icon}</span>
       <span class="g-pack-txt">{o.name} • {#key cur}<b>{money(o.price)}</b>{/key}</span>
       <span class="g-pack-btn" class:gold={i===active.rec}>{addedKey===active.id+':'+i?'✓ AGREGADO':active.cta}</span>
      </button>
      {#if onbuy}<button class="g-pack-buy" disabled={active.soldout} onclick={()=>buyPack(active,i)} aria-label="Comprar {o.name}" title="Comprar">⚡</button>{/if}
     </div>
     {/if}
    {/each}
    {#if LEG[active.season]&&active.options.length>6}
     <div class="ff-pack" style="--bg:url('/pildoras/{LEG[active.season].img}.webp');--ar:{LEG[active.season].ar}">
      <button class="ff-main" onclick={()=>verMas=!verMas} title={verMas?'Ver menos paquetes':'Ver más paquetes'} aria-label={verMas?'Ver menos paquetes':'Ver más paquetes'}>
       {#if !verMas}<span class="ff-txt">{active.options.length-5} paquetes más</span>{/if}
       <span class="ff-cta">{verMas?'− VER MENOS':'+ VER MÁS'}</span>
      </button>
     </div>
    {/if}
   </div>
   <!-- Selector móvil Idea D: solo se ve en el teléfono (CSS en
        app.css); en PC se quedan las píldoras de siempre. -->
   <div class="g-sel">
    <div class="g-denoms">
     {#each active.options as o,i}
      <button class="g-den" class:on={i===selIdx(active)} disabled={active.soldout} onclick={()=>sel[active.id]=i} aria-pressed={i===selIdx(active)}>
       {#if i===active.rec}<span class="g-den-rec">POPULAR</span>{/if}
       <b>{active.icon} {o.name}</b>
       {#key cur}<span class="g-den-pr">{money(o.price)}</span>{/key}
      </button>
     {/each}
    </div>
    <div class="g-buybar">
     <div class="g-sum"><small>Paquete elegido</small><b>{active.options[selIdx(active)]?.name}</b> {#key cur}<span class="g-sum-pr">· {money(active.options[selIdx(active)]?.price||0)}</span>{/key}</div>
     <button class="g-go" disabled={active.soldout} onclick={()=>recargar(active,selIdx(active))}>{addedKey===active.id+':'+selIdx(active)?'✓ AGREGADO':active.cta}</button>
     {#if onbuy}<button class="g-selfast" disabled={active.soldout} onclick={()=>buyPack(active,selIdx(active))} aria-label="Comprar ahora" title="Comprar ahora">⚡</button>{/if}
    </div>
   </div>
   <p class="g-note">Precio final en MXN · Sin cargos escondidos · Tu pedido se confirma en el chat de tu cuenta</p>
  </div>
 </section>
 {/if}
 {/if}
</div>
<style>
/* Píldora legendaria: el marco es imagen (1500×425, el de Fortnite
   para todas las monedas) y el texto se acomoda por porcentaje con
   unidades de contenedor (cqw) para que se escale igual que en la
   vista aprobada por Miguel. */
.ff-pack{position:relative;aspect-ratio:var(--ar,1500/434);background:var(--bg) center/100% 100% no-repeat;container-type:inline-size}
.ff-main{position:absolute;inset:0;background:none;border:0;padding:0;cursor:pointer;color:#fff;font:inherit}
.ff-main:disabled{opacity:.55;cursor:not-allowed}
.ff-txt{position:absolute;left:var(--tx,25%);top:53.5%;transform:translateY(-50%);font-weight:800;font-size:2.95cqw;white-space:nowrap;text-shadow:0 2px 8px rgba(0,0,0,.85);letter-spacing:0}
.ff-txt .ff-sep{opacity:.75}
.ff-txt b{color:#ffcd3c;font-size:1.15em}
.ff-cta{position:absolute;left:var(--bl,68.3%);width:var(--bw,21.8%);top:54.6%;transform:translateY(-50%);text-align:center;font-weight:900;font-size:2.6cqw;color:#231600;letter-spacing:0;white-space:nowrap}
.ff-tag{position:absolute;left:49.3%;top:var(--tt,24.3%);transform:translate(-50%,-50%);font-weight:900;font-size:2.6cqw;color:#231600;letter-spacing:.05em;white-space:nowrap}
</style>
