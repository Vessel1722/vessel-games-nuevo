<script>
import {cart,removeCart,money,img,addCart,supa,currency,setCurrency,favs,setCart,setFavs,toggleFav,cartTs,favsTs,cartGone,favsGone,cartState,favsState,mergeSynced,warmSearchIndex,searchIndexReady,searchIndex,runSearch,queryPlan,matchSearch,searchPrep,customQtyCtx,customQtyCalc} from './data.js';
import {hashParts,legacySection} from './urlstate.js';
import {dyn,isChunkError,reloadOnce} from './chunkreload.js';
import {track} from './analytics.js';
import Inicio from './sections/Inicio.svelte';
const secs=[['inicio','TODOS','⌂'],['coins','COINS','🪙'],['fortnite','FORTNITE','🎯'],['xbox','XBOX ONE / SERIES','🎮'],['cuentas','XBOX CUENTAS','👤'],['streaming','STREAMING','🍿'],['software','SOFTWARE','💻'],['actas','ACTAS GOB','📄'],['redes','REDES','📱']];
const valid=new Set([...secs.map(x=>x[0]),'cuenta','panel','buscar']);
const savedUser=(()=>{try{return JSON.parse(localStorage.getItem('vg_nuevo_user')||'null')}catch{return null}})();
let sec=$state(valid.has(hashParts().sec)?hashParts().sec:(legacySection(location.search)||'inicio')),Comp=$state(Inicio),showCart=$state(false),showFavs=$state(false),detail=$state(null),items=$state([...cart]),selOpt=$state(null),showAuth=$state(false),showAccount=$state(false),showCheckout=$state(false),showAdmin=$state(false),auth=$state(savedUser?.id?{user:{id:savedUser.id,email:savedUser.email||''},profile:{name:savedUser.name||''},admin:!!savedUser.admin,ready:false}:{user:null,profile:null,admin:false,ready:false}),AuthModal=$state(null),Account=$state(null),Checkout=$state(null),Admin=$state(null),cur=$state(currency()),favCount=$state(favs.length),toast=$state(''),appError=$state(''),searchEl,authPromise=null;
/* Compra directa (frente v13): cuando trae productos, el checkout
   corre SOLO con ellos y el carrito guardado del cliente no se toca
   (Checkout recibe buynow y no llama clearCart). null = checkout
   normal desde el carrito. */
let buyItems=$state(null);
/* Vista por defecto del ADMIN (pedido de Miguel, 2026-12-21): su
   cuenta abre en el PANEL ADMIN, que es lo que verifica siempre; el
   panel de cliente queda como opción para revisiones. cuentaVista es
   el pase de UNA sola vez que usa el botón «Ver panel de cliente»
   del panel admin para que openAccount sí abra su cuenta de cliente
   esa vez; al siguiente «Mi cuenta» vuelve a caer en el panel. */
let cuentaVista=$state(false);
/* ¿El pedido de ESTA apertura del checkout sí se creó? Lo enciende
   el ondone del Checkout (paso 4). El onclose compartido lo usa para
   decidir: si el cliente cierra SIN comprar, se queda en su sección;
   solo tras un pedido creado el cierre lo lleva a Mi cuenta (es lo
   que promete el botón «Ver mi cuenta» de la pantalla de éxito).
   Antes el onclose hacía load('cuenta') siempre que hubiera sesión,
   y cerrar el checkout sin comprar mandaba al cliente a su cuenta
   desde cualquier sección (bug grabado por Miguel, 2026-12-20). */
let checkoutDone=$state(false);
/* El cliente solo ve el mensaje limpio en español; el detalle técnico
   va a la consola. Antes se pegaba e.message crudo al aviso y al entrar
   a la cuenta salía «…(Failed to fetch dynamically imported module:
   https://…/assets/Account-….js)» (reporte de Miguel, auditoría v8). */
function showError(e,fallback){console.error(e);appError=fallback;setTimeout(()=>appError='',9000)}
/* Token de navegación: solo la ÚLTIMA load() puede confirmar el
   cambio de sección (ver el commit atómico más abajo). */
let loadSeq=0;
async function load(s){
 if(!valid.has(s))s='inicio';
 detail=null;
 if(s==='cuenta'||s==='panel'){
  loadSeq++;
  sec=s;Comp=Inicio;
  if(hashParts().sec!==s)location.hash=s;
  window.scrollTo({top:0});track('page_view',{section:s});
  try{if(s==='cuenta')await openAccount();else await openAdmin()}
  catch(e){showError(e,s==='cuenta'?'No se pudo abrir tu cuenta. Intenta de nuevo.':'No se pudo abrir el panel. Intenta de nuevo.')}
  return;
 }
 showAuth=false;showAccount=false;showAdmin=false;
 /* Commit ATÓMICO de sec+Comp tras cargar el chunk (auditoría v9,
    bug «0 de 0 productos»): antes sec se asignaba ANTES del import y
    {#key sec} montaba una instancia NUEVA de la clase VIEJA bajo la
    key nueva; esa instancia zombi de Xbox/Cuentas corría su load()
    inicial → syncUrl() y reescribía el hash a su propia sección con
    replaceState (#cuentas/#xbox). El hashchange resultante hacía
    volver a la sección anterior y los imports se resolvían fuera de
    orden: ganaba Comp=Productos con sec en la sección previa, así
    que Productos montaba con las props de otra sección (cat
    undefined) y quedaba en «0 de 0 productos» permanente. Ahora la
    sección vieja sigue montada mientras el chunk carga y sec, Comp
    y el hash limpio se confirman juntos; si otra navegación llegó
    en el inter, este resultado se descarta (loadSeq). */
 const my=++loadSeq;
 let NewComp;
 /* dyn(): si el chunk de la sección ya no existe tras un despliegue,
    se recarga una vez en vez de quedarse la pantalla congelada con un
    rechazo sin manejar (antes load() no tenía catch para secciones). */
 try{
  if(s==='inicio')NewComp=Inicio;
  else if(s==='coins')NewComp=(await dyn(import('./sections/Coins.svelte'))).default;
  else if(s==='xbox')NewComp=(await dyn(import('./sections/Xbox.svelte'))).default;
  else if(s==='cuentas')NewComp=(await dyn(import('./sections/Cuentas.svelte'))).default;
  else if(s==='actas')NewComp=(await dyn(import('./sections/Actas.svelte'))).default;
  else if(s==='fortnite')NewComp=(await dyn(import('./sections/Fortnite.svelte'))).default;
  /* Redes tiene su propio componente desde el diseño G «Panel con
     filtros» (v15); Productos.svelte queda para Streaming/Software. */
  else if(s==='redes')NewComp=(await dyn(import('./sections/Redes.svelte'))).default;
  else if(s==='buscar')NewComp=(await dyn(import('./sections/Busqueda.svelte'))).default;
  else NewComp=(await dyn(import('./sections/Productos.svelte'))).default;
 }catch(e){if(my!==loadSeq)return;if(isChunkError(e)&&reloadOnce())return;showError(e,'No se pudo cargar la sección. Intenta de nuevo.');return}
 if(my!==loadSeq)return;
 sec=s;Comp=NewComp;
 if(hashParts().sec!==s)location.hash=s;
 window.scrollTo({top:0});track('page_view',{section:s});
}
/* Link viejo ?seccion=...: se limpia de la barra (queda el hash nuevo)
   sin tocar otros parámetros como ?ref= de referidos. */
if(legacySection(location.search)){const q=new URLSearchParams(location.search);q.delete('seccion');const qs=q.toString();history.replaceState(null,'',location.pathname+(qs?'?'+qs:'')+'#'+sec)}
load(sec);
async function ensureAuth(){const m=await import('./auth.js');if(!authPromise){authPromise=(async()=>{m.onAuth(async st=>{auth=st;if(st.user){const meta=st.user.user_metadata||{};
/* Fusión v25 POR ARTÍCULO con lápidas (data.js mergeSynced): la de
   v24 —copia completa con el ts mayor— falló en producción porque un
   dispositivo con la copia vieja la re-sellaba entera al agregar
   cualquier cosa y «ganaba», reviviendo lo quitado en el otro. Ahora
   cada baja deja lápida y ningún re-sello la deshace; la unión por
   artículo es segura porque las lápidas filtran lo quitado. OJO: el
   user_metadata de la sesión puede venir viejo (se refresca con la
   renovación del token); la reconciliación fuerte contra el servidor
   ocurre en cada subida (flushSync relee con getUser). */
const mc=mergeSynced(cartState(),m.parseSynced(meta.vg_cart));setCart(mc.items,mc.ts,mc.gone);
const mf=mergeSynced(favsState(),m.parseSynced(meta.vg_favorites));setFavs(mf.items,mf.ts,mf.gone);
m.syncUserData(cart,favs,cartTs,favsTs,cartGone,favsGone)}});await m.initAuth()})().catch(e=>{authPromise=null;throw e})}await authPromise;return m}
const needsAuthNow=sec==='cuenta'||sec==='panel'||!!savedUser?.id||(()=>{try{return sessionStorage.getItem('vg_auth_callback_pending')==='1'||!!localStorage.getItem('vg_sb_auth')}catch{return false}})();
if(needsAuthNow)ensureAuth().catch(e=>showError(e,'No se pudo completar el acceso. Entra con tu correo y contraseña.'));
else if('requestIdleCallback'in window)requestIdleCallback(()=>ensureAuth().catch(e=>console.error('Auth init',e)),{timeout:3500});
else setTimeout(()=>ensureAuth().catch(e=>console.error('Auth init',e)),1800);
async function openAuth(){try{AuthModal=(await dyn(import('./AuthModal.svelte'))).default;showAuth=true}catch(e){showError(e,'No se pudo abrir el acceso. Recarga la página e intenta de nuevo.');throw e}}
async function openAccount(){try{await ensureAuth()}catch(e){showError(e,'No se pudo verificar tu sesión, pero puedes intentar entrar.')}if(!auth.user){await openAuth();return}
 /* Admin: su vista por defecto es el panel admin, no su cuenta de
    cliente. Solo cuando él pide el panel de cliente DESDE el panel
    (cuentaVista, pase de una vez) se abre su cuenta, para revisar
    cómo ve el cliente; la bandera se consume al usarla. */
 if(auth.admin&&!cuentaVista){await openAdmin();sec='panel';try{history.replaceState(null,'',location.pathname+location.search+'#panel')}catch{}return}
 cuentaVista=false;
 try{Account=(await dyn(import('./Account.svelte'))).default;showAdmin=false;showAccount=true}catch(e){showError(e,'No se pudo abrir tu cuenta. Intenta de nuevo.');throw e}}
async function openCheckout(buy=null){try{await ensureAuth()}catch(e){showError(e,'No se pudo verificar tu sesión. Puedes entrar desde el checkout.')}try{Checkout=(await dyn(import('./Checkout.svelte'))).default;buyItems=buy;checkoutDone=false;showCart=false;showCheckout=true;track('checkout_open',{section:sec})}catch(e){showError(e,'No se pudo abrir el pago. Tu carrito sigue guardado; intenta de nuevo.');throw e}}
/* Compra directa desde una tarjeta: compra inmediata de UN producto
   ya definido (sin variantes por elegir). Las tarjetas con opciones
   pasan por el modal, que tiene su propio «Comprar». Xbox Cuentas
   (regla FINAL de Miguel, 2026-12-20, corrige a la v14): NUNCA entra
   a compra directa, ni siquiera con juegos de $200 o más; la cuenta
   solo se puede hacer completando los $200 en el carrito. */
function buyNow(item){if(!item||item.soldout||item.options?.length)return;if(item.cuenta)return;openCheckout([item])}
function buySelected(){
 if(!detail||detail.soldout||customBad)return;
 if(detail.cuenta)return;
 if(detail.options?.length){if(!effOpt)return;const it={...detail,slug:detail.slug||String(detail.id).replace(/^(cod|cta)-/,''),id:detail.id+'-'+effOpt.name,price:effOpt.price,title:modalTitle,desc:modalDesc,refill:modalRefill};detail=null;openCheckout([it])}
 else{const it=detail;detail=null;openCheckout([it])}
}
async function openAdmin(){try{await ensureAuth()}catch(e){showError(e,'No se pudo verificar tu sesión, pero puedes intentar entrar.')}if(!auth.user){await openAuth();return}if(!auth.admin){appError='Tu cuenta no tiene acceso al panel admin.';setTimeout(()=>appError='',6000);await load('cuenta');return}try{Admin=(await dyn(import('./Admin.svelte'))).default;showAccount=false;showAdmin=true}catch(e){showError(e,'No se pudo abrir el panel. Intenta de nuevo.');throw e}}
addEventListener('cart',async()=>{if(auth.user){const m=await import('./auth.js');m.syncUserData(cart,favs,cartTs,favsTs,cartGone,favsGone)}});
addEventListener('favs',async()=>{if(auth.user){const m=await import('./auth.js');m.syncUserData(cart,favs,cartTs,favsTs,cartGone,favsGone)}});
addEventListener('hashchange',()=>{const s=hashParts().sec;if(valid.has(s)&&(s!==sec||s==='cuenta'||s==='panel'))load(s)});
addEventListener('cart',()=>items=[...cart]);
addEventListener('favs',()=>favCount=favs.length);
addEventListener('currency',e=>cur=e.detail);
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();searchEl?.focus();searchEl?.select()}});
let showTop=$state(false);
addEventListener('scroll',()=>{showTop=scrollY>600},{passive:true});
const props={
streaming:{cat:'streaming',sec:'streaming',pill:'STREAMING',icon:'🍿',title:'Streaming',sub:'Perfiles y cuentas completas de entretenimiento, en la misma ficha y con entrega rápida.',line:'Netflix · MAX · Disney+ · Prime Video · Spotify · Crunchyroll · Apple TV · YouTube Premium',benefits:['Entrega inmediata','Garantía del servicio'],color:'#ef4444',img:'/pose-streaming-luz.webp'},
software:{cat:'software',sec:'software',pill:'SOFTWARE',icon:'💻',title:'Software',sub:'Office, IA, VPN, edición y herramientas digitales.',line:'Office 365 · ChatGPT · Canva · Adobe · CCleaner',benefits:['Entrega inmediata','Activación guiada'],color:'#60a5fa',img:'/pose-software.webp'},
redes:{cat:'redes',sec:'redes',pill:'REDES',icon:'📱',title:'Redes',sub:'Seguidores, likes, vistas y comentarios para hacer crecer tus cuentas.',line:'Instagram · TikTok · Facebook · YouTube · X · Spotify',benefits:['Entrega automática','Refill 10 días'],color:'#ec4899',img:'/pose-redes.webp'}};
let overlayOpen=$derived(showAdmin||showAccount||showAuth||showCheckout||showCart||showFavs||!!detail);
$effect(()=>{document.documentElement.classList.toggle('modal-open',overlayOpen);document.body.classList.toggle('modal-open',overlayOpen);return()=>{document.documentElement.classList.remove('modal-open');document.body.classList.remove('modal-open')}});
let cuentaTotal=$derived(items.filter(x=>x.cuenta).reduce((a,x)=>a+x.price,0));
let total=$derived(items.reduce((a,x)=>a+x.price,0));
/* Cantidad personalizada de REDES (v41, pedido de Miguel
   2026-12-21): en la ficha el cliente escribe la cantidad que
   quiera dentro del rango [mínimo, tope] del grupo de la variante
   elegida (mínimo = paquete más chico; tope = el máximo que
   SMMTurk permite en ese servicio, leído de los datos del
   producto). La regla vive SOLO en data.js (customQtyCtx /
   customQtyCalc) y el checkout la recomputa igual, aceptando el
   precio solo si coincide. Con una cantidad válida, la opción
   efectiva (effOpt) pasa a ser la personalizada y viaja como una
   variante más («Personalizada · 1,500»); al elegir una variante
   de la lista, el campo se limpia. Fuera de rango, los botones
   de compra no proceden (customBad). */
let customQty=$state('');
let customCtx=$derived(detail?.categoryLabel==='Redes'&&detail.options?.length?customQtyCtx(detail.options,modalGroups.length>1?(selOpt?.variant||''):null):null);
let customCalc=$derived(customCtx&&customQty!==''?customQtyCalc(customCtx,+customQty):null);
let customOpt=$derived(customCalc?{name:(customCtx.group?customCtx.group+' · ':'')+'Personalizada · '+(+customQty).toLocaleString('es-MX'),price:customCalc.price,variant:customCtx.group,refill:selOpt?.refill||'',description:selOpt?.description||''}:null);
let customBad=$derived(!!customCtx&&customQty!==''&&!customCalc);
let effOpt=$derived(customOpt||selOpt);
let modalTitle=$derived(detail?(effOpt?detail.title+' — '+effOpt.name:detail.title):'');
let modalDesc=$derived(detail?String(effOpt?.description||detail.desc||'').replace(/\s*·\s*/g,' · '):'');
let modalRefill=$derived(effOpt?.refill||detail?.refill||'');
let modalPrice=$derived(effOpt?.price??detail?.price??0);
/* Diseño B: precio de lista tachado junto al precio final de la
   izquierda (old_price de la variante elegida o list del producto). */
let modalList=$derived(detail?.options?.length?((effOpt?.old_price??0)>(effOpt?.price??0)?effOpt.old_price:null):((detail?.list??0)>(detail?.price??0)?detail.list:null));
let varLabel=$derived(detail?.categoryLabel==='Redes'?'Elige la cantidad':'Elige tu opción');
/* Variantes AGRUPADAS en la ficha: solo cuando las opciones traen
   «variant» con 2+ valores distintos (Redes fusionadas: Estándar /
   Refill 10 días / Económico…). Sin grupos, un solo bloque sin
   encabezado, como siempre. Cada grupo va en su PROPIO contenedor
   (.pm-vgroup): el encabezado sticky solo se empuja al terminar
   su grupo si su bloque contenedor termina ahí — con todos los
   encabezados como hijos directos de la lista se pegaban uno
   ENCIMA de otro al hacer scroll (el defecto del panel K1 de
   Redes, auditoría 2026-12-21; la lista completa vive ahora en
   esta ficha y el arreglo se aplicó aquí). */
let modalGroups=$derived.by(()=>{
 const opts=detail?.options||[];
 const vars=[...new Set(opts.map(o=>o.variant||''))];
 if(vars.length<2)return[{name:'',opts}];
 const out=[];for(const o of opts){const g=out.find(x=>x.name===(o.variant||''));
  if(g)g.opts.push(o);else out.push({name:o.variant||'',opts:[o]})}
 return out});
/* Nombre de la variante dentro de su grupo: sin el prefijo
   «Estándar · » (ya va en el encabezado del grupo). */
const varName=(o,g)=>{let n=String(o.name||'');if(g&&n.startsWith(g+' · '))n=n.slice(g.length+3);return n};
function open(x){detail=x;customQty='';selOpt=(x.options||[]).find(o=>o.price===x.price)||x.options?.[0]||null}
let toastT;function confirmAdd(item){addCart(item);detail=null;toast='✓ Agregado al carrito: '+item.title;clearTimeout(toastT);toastT=setTimeout(()=>toast='',3200)}
/* Diseño B: el botón fijo de la izquierda (y la barra móvil) agrega la
   variante ELEGIDA; el + de cada tarjeta de variante agrega ESA
   variante directo, con el mismo armado de item que ya usaba el modal. */
function addSelected(){
 if(!detail||detail.soldout||customBad)return;
 if(detail.options?.length){if(!effOpt)return;confirmAdd({...detail,slug:detail.slug||String(detail.id).replace(/^(cod|cta)-/,''),id:detail.id+'-'+effOpt.name,price:effOpt.price,title:modalTitle,desc:modalDesc,refill:modalRefill})}
 else confirmAdd(detail);
}
function addOption(o){
 if(!detail||detail.soldout)return;
 selOpt=o;customQty='';
 confirmAdd({...detail,slug:detail.slug||String(detail.id).replace(/^(cod|cta)-/,''),id:detail.id+'-'+o.name,price:o.price,title:detail.title+' — '+o.name,desc:String(o.description||detail.desc||'').replace(/\s*·\s*/g,' · '),refill:o.refill||detail.refill||''});
}
let q=$state(''),res=$state(null),t,bseq=0;
function buscar(){clearTimeout(t);if(q.trim().length<2){res=null;return}
 /* v38: el desplegable usa el índice local del catálogo completo
    (data.js) — por palabras, sin acentos ni puntuación, con alias
    («gta v» sí encuentra GTA V). El índice baja en segundo plano al
    primer uso; mientras no está listo se responde con las consultas
    ilike de antes y el resultado se refresca solo al terminar la
    descarga, sin que el cliente tenga que teclear de nuevo. */
 warmSearchIndex();
 t=setTimeout(async()=>{const my=++bseq,s=q.trim();
  const actP=import('./actas-data.js').then(m=>{const plan=queryPlan(s);
   return m.ACTAS_GRUPOS.flatMap(gr=>gr.items.map(x=>x.n)).filter(n=>matchSearch(searchPrep(n),plan)).slice(0,6)}).catch(()=>[]);
  if(searchIndexReady()){
   const idx=await searchIndex().catch(()=>null);
   if(my!==bseq||!idx)return;
   const r=runSearch(idx,s),act=await actP;
   if(my!==bseq)return;
   res={cod:r.cod.slice(0,6),cta:r.cta.slice(0,6),prod:r.prod.slice(0,6),actas:act};
   return;
  }
  const enc=encodeURIComponent(s);
  const [cod,cta,prod,act]=await Promise.allSettled([
   supa('vg_xbox_games',`select=slug,title,price,precio_lista,image,platform&status=eq.active&title=ilike.*${enc}*&order=price.asc&limit=6`),
   supa('vg_xbox_tr',`select=slug,title,venta_mxn,image,platform&status=eq.active&title=ilike.*${enc}*&order=venta_mxn.asc&limit=6`),
   supa('products',`select=id,title,category,image,options&active=eq.true&title=ilike.*${enc}*&limit=6`),
   /* Actas Gob no vive en products (lista local de 127 trámites):
      sin esto, buscar «curp» en el encabezado daba «Sin resultados»
      aunque el trámite existe. Import dinámico: el chunk solo baja
      cuando el cliente busca. Sin precio en el desplegable (el precio
      editable del panel manda y aquí no se lee); la ficha de la vista
      completa sí lo trae. */
   actP]);
  if(my!==bseq)return;
  /* v43: esta rama es el RESPALDO mientras el índice local baja.
     El ilike exige la frase exacta, así que puede volver vacío
     aunque el juego exista («gta v» justo tras una recarga forzada
     decía «Sin resultados» y luego saltaban los resultados — lo
     que reportó Miguel). Mientras el índice no esté listo el
     resultado va marcado pending: el desplegable muestra
     «Buscando en el catálogo…» y NUNCA «Sin resultados»; al bajar
     el índice, la búsqueda se repite sola y pinta lo real. */
  res={cod:cod.status==='fulfilled'?cod.value:[],cta:cta.status==='fulfilled'?cta.value:[],prod:prod.status==='fulfilled'?prod.value:[],actas:act.status==='fulfilled'?act.value:[],pending:true};
  searchIndex().then(()=>{if(my===bseq&&res&&q.trim()===s)buscar()}).catch(()=>{});
 },300)}
/* «Ver todos» del buscador (pedido de Miguel, 2026-12-21): el
   desplegable solo dejaba elegir UN resultado; esta acción abre
   la vista completa (#buscar?q=...) con todas las coincidencias
   y precios. Enter sin elegir un resultado hace lo mismo. Si ya
   se está en la vista con otra búsqueda, el cambio de hash la
   re-aplica (la vista escucha su propio hashchange). */
function verTodos(){const s=q.trim();if(s.length<2)return;res=null;searchEl?.blur();location.hash='buscar?q='+encodeURIComponent(s)}
const year=new Date().getFullYear();
function openConditions(){const d=document.getElementById('condiciones-servicio');if(d){d.open=true;d.scrollIntoView({behavior:'smooth'})}}
</script>
<header>
 <button class="logo" onclick={()=>load('inicio')} aria-label="Vessel Games inicio">
  <img class="logo-mark" src="/logo-vessel.webp" alt="Vesselito rompiendo el marco">
  <span class="logo-txt"><span class="name">VESSEL <b>GAMES</b></span><small>TU PRÓXIMA PARTIDA EMPIEZA AQUÍ</small></span>
 </button>
 <div class="search"><svg class="search-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="m20 20-3.8-3.8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
  <input bind:this={searchEl} placeholder="Buscar juegos, cuentas, software, monedas..." bind:value={q} oninput={buscar} onfocus={buscar} onkeydown={e=>{if(e.key==='Enter'){e.preventDefault();verTodos()}}}>
  <kbd>Ctrl K</kbd>
  {#if res}<div class="results">
   {#if res.cod.length}<h4>XBOX ONE / SERIES — CÓDIGO</h4>{#each res.cod as x}<button onclick={()=>{res=null;open({id:'cod-'+x.slug,title:x.title,price:x.price,list:x.precio_lista,image:x.image,tag:'Xbox',categoryLabel:'Xbox',delivery:'Se entrega en código',region:x.platform,desc:x.platform})}}><span>{x.title}</span><b>{money(x.price)}</b></button>{/each}{/if}
   {#if res.cta.length}<h4>XBOX CUENTAS — CUENTA NUEVA</h4>{#each res.cta as x}<button onclick={()=>{res=null;open({id:'cta-'+x.slug,title:x.title,price:x.venta_mxn,from:true,image:x.image,tag:'Xbox Cuentas',categoryLabel:'Xbox Cuentas',delivery:'Se entrega en cuenta nueva',region:x.platform,desc:x.platform,cuenta:true})}}><span>{x.title}</span><b>DESDE {money(x.venta_mxn)}</b></button>{/each}{/if}
   {#if res.prod.length}<h4>PRODUCTOS</h4>{#each res.prod as x}<button onclick={()=>{res=null;load(x.category==='gaming'?'coins':x.category)}}><span>{x.title}</span><b>Ver</b></button>{/each}{/if}
   {#if res.actas?.length}<h4>ACTAS GOB</h4>{#each res.actas as x}<button onclick={()=>{res=null;location.hash='actas?q='+encodeURIComponent(x)}}><span>{x}</span><b>Ver</b></button>{/each}{/if}
   {#if res.cod.length||res.cta.length||res.prod.length||res.actas?.length}<button class="ver-todos" onclick={verTodos}><span>Ver todos los resultados para “{q}”</span><b>→</b></button>{:else if res.pending}<p class="no-results">Buscando en el catálogo…</p>{:else}<p class="no-results">Sin resultados para “{q}”</p>{/if}
  </div>{/if}
 </div>
 <div class="head-actions">
  <nav class="social-circles" aria-label="Redes sociales">
   <a href="https://www.facebook.com/vesselgamesmx" target="_blank" rel="noopener" aria-label="Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14 8h2.5V4.5H14A4.5 4.5 0 0 0 9.5 9v2H7v3.5h2.5V21H13v-6.5h2.6l.4-3.5h-3V9c0-.6.4-1 1-1Z"/></svg></a>
   <a href="https://www.instagram.com/vesselgamesmx" target="_blank" rel="noopener" aria-label="Instagram"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.2" cy="6.8" r="1.3" fill="currentColor"/></svg></a>
   <a href="https://www.tiktok.com/@vesselgamesmx" target="_blank" rel="noopener" aria-label="TikTok"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.5 3c.4 2.3 1.9 3.8 4.5 4v3c-1.7 0-3.2-.5-4.5-1.4v6.6a6.1 6.1 0 1 1-6.1-6.1c.3 0 .7 0 1 .1v3.2a2.9 2.9 0 1 0 2 2.8V3h3.1Z"/></svg></a>
  </nav>
  <div class="currency" role="group" aria-label="Cambiar moneda">
   <button class:on={cur==='MXN'} onclick={()=>setCurrency('MXN')}>MXN</button>
   <button class:on={cur==='USD'} onclick={()=>setCurrency('USD')}>USD</button>
  </div>
  <button class="head-link" title={auth.user?(auth.profile?.name||auth.user.email):'Entrar'} onclick={()=>load('cuenta')}><svg class="hico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4.5 20c1.4-3.4 4.2-5 7.5-5s6.1 1.6 7.5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>{auth.user?(auth.admin?'Panel admin':'Mi cuenta'):'Entrar'}</button>
  <button class="head-link fav-link" onclick={()=>showFavs=true}><svg class="hico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5S4 15.5 4 9.8A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>Favoritos{#if favCount}<em>{favCount}</em>{/if}</button>
  <button class="cartbtn" onclick={()=>showCart=true}><svg class="hico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.4 11.2A2 2 0 0 0 9.4 17h7.9a2 2 0 0 0 2-1.6L20.5 8H6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="20.4" r="1.6" fill="currentColor"/><circle cx="17.5" cy="20.4" r="1.6" fill="currentColor"/></svg>Carrito{#if items.length}<em>{items.length}</em>{/if}</button>
 </div>
</header>
<nav class="chips nav-pill" aria-label="Secciones">{#each secs as [id,label,icon]}<button class:on={sec===id} onclick={()=>load(id)}><span aria-hidden="true">{icon}</span>{label}</button>{/each}</nav>
{#if appError}<div class="app-error" role="alert"><span>{appError}</span><button onclick={()=>appError=''} aria-label="Cerrar aviso">×</button></div>{/if}
<main>{#if Comp}{#key sec}<Comp {...(props[sec]||{})} onopen={open} onbuy={buyNow} go={load}/>{/key}{:else}<div class="grid g6" aria-busy="true">{#each Array(6) as _}<div class="card skeleton"><div class="cover"></div><div class="body"><span class="sk-line"></span><span class="sk-line short"></span></div></div>{/each}</div>{/if}</main>
<details class="conditions" id="condiciones-servicio">
 <summary class="conditions-head"><span><span class="conditions-title">Condiciones del servicio</span>
 <span class="conditions-sub">Información clara para comprar sin confusiones. Revisa estos puntos antes de realizar tu pago.</span></span>
 <span class="conditions-badge">Compra informada</span></summary>
 <div class="conditions-grid">
  <article><b>Precios y disponibilidad</b><p>Los precios y la disponibilidad pueden cambiar sin previo aviso, especialmente en servicios digitales o productos bajo stock limitado.</p></article>
  <article><b>Validación del pago</b><p>El pedido se procesa después de confirmar el comprobante. Envía la captura del comprobante al confirmar tu pedido y te avisamos por el chat de entrega.</p></article>
  <article><b>Tiempo estimado</b><p>La entrega estimada es de 20 minutos a 2 horas, dependiendo del flujo de pedidos y disponibilidad del servicio.</p></article>
  <article><b>Productos digitales</b><p>Una vez entregado el producto digital, no aplica devolución si el servicio fue usado, activado o modificado por el cliente.</p></article>
  <article><b>Cuentas y accesos</b><p>En productos de cuenta, revisa las instrucciones antes de cambiar contraseña, correo, número o datos de recuperación.</p></article>
  <article><b>Pedidos especiales</b><p>Si buscas algo que no aparece en el catálogo, pide tu cotización desde el chat de tu cuenta y te respondemos ahí mismo.</p></article>
 </div>
 <p class="conditions-note">Nota: Todo pedido se confirma en el chat de tu cuenta antes de procesarse para evitar errores en producto, opción, precio o método de pago.</p>
</details>
<footer>
 <div class="footer-main">
  <div class="footer-brand">
   <button class="logo" onclick={()=>load('inicio')}><img class="logo-mark" src="/logo-vessel.webp" alt="Vesselito rompiendo el marco"><span class="logo-txt"><span class="name">VESSEL <b>GAMES</b></span><small>TU PRÓXIMA PARTIDA EMPIEZA AQUÍ</small></span></button>
   <p>Atención por chat en el sitio · Entrega estimada de 20 minutos a 2 horas según flujo de pedidos.</p>
  </div>
  <div class="footer-pay"><b>Métodos de pago aceptados</b>
   <div><span>BBVA</span><span>Spin by OXXO</span><span>Binance Pay</span></div></div>
  <nav class="footer-links" aria-label="Enlaces del sitio">
   <button onclick={()=>load('inicio')}>Catálogo</button>
   <button onclick={()=>load('xbox')}>Xbox One / Series</button>
   <button onclick={()=>load('cuentas')}>Xbox Cuentas</button>
   <a href="#condiciones-servicio" onclick={openConditions}>Condiciones del servicio</a>
   <a href="#condiciones-servicio" onclick={openConditions}>Términos y privacidad</a>
   <a href="https://www.facebook.com/vesselgamesmx" target="_blank" rel="noopener">Facebook</a>
   <a href="https://www.instagram.com/vesselgamesmx" target="_blank" rel="noopener">Instagram</a>
   <a href="https://www.tiktok.com/@vesselgamesmx" target="_blank" rel="noopener">TikTok</a>
   <button onclick={()=>window.scrollTo({top:0,behavior:'smooth'})}>↑ Volver arriba</button>
  </nav>
 </div>
 <div class="footer-bottom"><span>© {year} Vessel Games. Todos los derechos reservados.</span><span>·</span>
 <span>Productos digitales · Sin devoluciones una vez entregados y activados.</span></div>
</footer>
{#if showTop && sec!=='redes'}<button class="to-top" onclick={()=>window.scrollTo({top:0,behavior:'smooth'})} aria-label="Volver arriba" title="Volver arriba">↑</button>{/if}
<nav class="bottomnav">
 <button class:on={sec==='inicio'} onclick={()=>load('inicio')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.5 9.8V20h13V9.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>Inicio</button>
 <button class:on={sec==='xbox'} onclick={()=>load('xbox')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 8h11A4.5 4.5 0 0 1 22 12.5v2A3.5 3.5 0 0 1 18.5 18c-1 0-1.9-.4-2.6-1.1L14.5 15.5h-5L8.1 16.9A3.5 3.5 0 0 1 5.5 18 3.5 3.5 0 0 1 2 14.5v-2A4.5 4.5 0 0 1 6.5 8Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M7.5 11v4M5.5 13h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="11.5" r="1.1" fill="currentColor"/><circle cx="18" cy="14" r="1.1" fill="currentColor"/></svg>Xbox</button>
 <button class:on={sec==='cuentas'} onclick={()=>load('cuentas')}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4.5 20c1.4-3.4 4.2-5 7.5-5s6.1 1.6 7.5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>Cuentas</button>
 <button onclick={()=>showCart=true}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.4 11.2A2 2 0 0 0 9.4 17h7.9a2 2 0 0 0 2-1.6L20.5 8H6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="20.4" r="1.6" fill="currentColor"/><circle cx="17.5" cy="20.4" r="1.6" fill="currentColor"/></svg>Carrito{#if items.length}<em>{items.length}</em>{/if}</button>
 <button class:on={sec==='cuenta'} onclick={()=>load('cuenta')}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6.6 18.4c1.2-2.2 3-3.3 5.4-3.3s4.2 1.1 5.4 3.3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>{auth.user?(auth.admin?'Panel':'Mi cuenta'):'Entrar'}</button>
</nav>
{#if showFavs}<div class="overlay" style="place-items:stretch"><aside class="drawer"><button class="x" onclick={()=>showFavs=false}>×</button><h2>Favoritos</h2>
{#each favs as f}<div class="row fav-row">{#if f.image}<img src={img(f.image,120)} alt="">{/if}<span>{f.title}<br>{#if f.price}<b>{money(f.price)}</b>{/if}</span><span><button onclick={()=>{showFavs=false;open(f)}}>Ver</button><button onclick={()=>toggleFav(f)}>Quitar</button></span></div>
{:else}<p class="desc">Todavía no tienes favoritos. Toca el corazón de una tarjeta para guardarla aquí y en tu cuenta.</p>{/each}
<button class="add buy" onclick={()=>showFavs=false}>Seguir viendo</button></aside></div>{/if}
{#if detail}<div class="overlay" role="dialog" aria-label={modalTitle}><div class="pmodal" class:modal-redes={detail.categoryLabel==='Redes'}><button class="x" onclick={()=>detail=null} aria-label="Cerrar">×</button>
<aside class="pm-left">
{#if detail.image}<div class="pm-img" class:service={detail.watermark} class:game={!detail.watermark}><img src={img(detail.image,640)} alt={modalTitle}></div>{:else}<div class="pm-img noimg">VESSEL<br>GAMES</div>{/if}
<div class="pm-pricebox"><span class="pm-pk">Precio final</span><span class="pm-price">{money(modalPrice)}</span>{#if modalList}<s class="pm-list">{money(modalList)}</s>{/if}</div>
<button class="add buy pm-add" disabled={detail.soldout||(detail.options?.length&&!effOpt)||customBad} onclick={addSelected}>{detail.soldout?'Sin existencia':'+ Agregar al carrito'}</button>
{#if !detail.cuenta}<button class="add buynow pm-buy" disabled={detail.soldout||(detail.options?.length&&!effOpt)||customBad} onclick={buySelected}>⚡ Comprar</button>{/if}
{#if detail.soldout}<p class="note">Sin existencia por el momento.</p>{/if}
<p class="pm-pay"><b>Pago seguro</b> · BBVA · Spin by OXXO · Binance Pay<br>Precio final en MXN, sin cargos escondidos.</p>
</aside>
<div class="pm-right"><small>{detail.tag||''}</small><h2>{modalTitle}</h2>
{#if modalDesc}<p class="desc">{modalDesc}</p>{/if}
<div class="modal-meta">
 <span><b>Entrega</b>{detail.delivery||(detail.cuenta?'Se entrega en cuenta nueva':detail.options?.length?'Elige tu opción':'Entrega digital')}</span>
 <span><b>Región</b>{detail.region||detail.edition||'México / global según producto'}</span>
 {#if modalRefill}<span><b>Refill</b>{modalRefill}</span>{/if}
</div>
{#if detail.options?.length}<p class="pm-vlabel">{varLabel}</p>
<div class="pm-vars">{#each modalGroups as g}<div class="pm-vgroup">
{#if g.name}<div class="pm-vghead">{g.name}</div>{/if}
{#each g.opts as o}<div class="pm-var" class:on={!customOpt&&selOpt===o} role="button" tabindex="0" aria-pressed={!customOpt&&selOpt===o} onclick={()=>{selOpt=o;customQty=''}} onkeydown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selOpt=o;customQty=''}}}>
 <span class="pm-var-txt"><span class="pm-var-name">{varName(o,g.name)}</span>{#if o.refill}<span class="pm-var-sub">{o.refill}</span>{/if}</span>
 <span class="pm-var-price">{money(o.price)}</span>
 <span class="pm-plus" role="button" aria-label="Agregar {o.name} al carrito" onclick={e=>{e.stopPropagation();addOption(o)}}>{selOpt===o?'✓':'+'}</span>
</div>{/each}</div>{/each}</div>
{#if customCtx}<div class="pm-custom" class:on={!!customOpt} class:bad={customBad}>
 <label class="pm-custom-label" for="pm-cq">Cantidad personalizada</label>
 <div class="pm-custom-row">
  <input id="pm-cq" type="text" inputmode="numeric" autocomplete="off" placeholder="Ej. {customCtx.min.toLocaleString('es-MX')}" value={customQty} oninput={e=>customQty=e.currentTarget.value.replace(/[^\d]/g,'')}>
  <div class="pm-custom-total">{#if customCalc}<b>{money(customCalc.price)}</b><span>total</span>{:else}<span class="pm-custom-hint">{customBad?'Fuera de rango':'Tu total en vivo'}</span>{/if}</div>
 </div>
 <p class="pm-custom-range">Entre {customCtx.min.toLocaleString('es-MX')} y {customCtx.max>=2147483647?'sin límite práctico':customCtx.max.toLocaleString('es-MX')}{customCtx.group?' · '+customCtx.group:''} · El precio se calcula con la tarifa por unidad del paquete más chico.</p>
 {#if customBad}<p class="pm-custom-err">Escribe una cantidad entre {customCtx.min.toLocaleString('es-MX')} y {customCtx.max.toLocaleString('es-MX')} para poder comprar.</p>{/if}
</div>{/if}
{/if}
{#if detail.cuenta}<p class="note">Compra mínima $200 MXN en juegos en cuenta nueva: agrégalo al carrito y completa los $200 con otros juegos de esta sección. Se entrega en cuenta nueva, solo para ti.</p>{/if}
<div class="pm-trust"><span><b>✓</b> Compra protegida</span><span><b>✓</b> Precio final en MXN</span><span><b>✓</b> Soporte por chat</span></div>
</div>
<div class="pm-bar"><div class="pm-bar-price"><span>Precio final</span><b>{money(modalPrice)}</b></div><button class="add buy" disabled={detail.soldout||(detail.options?.length&&!effOpt)||customBad} onclick={addSelected}>{detail.soldout?'Sin existencia':'+ Agregar al carrito'}</button>{#if !detail.cuenta}<button class="add buynow" disabled={detail.soldout||(detail.options?.length&&!effOpt)||customBad} onclick={buySelected}>⚡ Comprar</button>{/if}</div>
</div></div>{/if}
{#if toast}<button class="toast" onclick={()=>{toast='';showCart=true}}>{toast} · Ver carrito</button>{/if}
{#if showCart}<div class="overlay" style="place-items:stretch"><aside class="drawer"><button class="x" onclick={()=>showCart=false}>×</button><h2>Tu carrito</h2>
{#each items as x}<div class="row"><span>{x.title}<br><b>{money(x.price)}</b></span><button onclick={()=>removeCart(x.id)}>Quitar</button></div>{:else}<p>Tu carrito está vacío.</p>{/each}
{#if cuentaTotal>0}<div class="cta-progress">
 <div class="cta-progress-head"><span>🖥️ Cuenta nueva: llevas <b>{money(cuentaTotal)}</b> de {money(200)}</span>{#if cuentaTotal>=200}<span class="cta-ok">✓ Mínimo completado</span>{/if}</div>
 <div class="cta-bar" role="progressbar" aria-valuemin="0" aria-valuemax="200" aria-valuenow={Math.min(200,cuentaTotal)} aria-label="Progreso de la compra mínima de cuenta nueva"><i style="width:{Math.min(100,cuentaTotal/2)}%"></i></div>
 {#if cuentaTotal<200}<p class="note">Te faltan {money(200-cuentaTotal)} en juegos de cuenta nueva para liberar esa parte de la compra. El mínimo de $200 aplica solo a los juegos en cuenta nueva, no a todo el carrito.</p>{/if}
</div>{/if}
<p style="font-size:19px">Total <b>{money(total)}</b></p><button class="add buy" disabled={!items.length||(cuentaTotal>0&&cuentaTotal<200)} onclick={()=>openCheckout()}>Ir a pagar</button></aside></div>{/if}

{#if showAuth&&AuthModal}<AuthModal next={sec==='panel'?'panel':'cuenta'} onclose={()=>{showAuth=false;buyItems=null;if(!auth.user&&(sec==='cuenta'||sec==='panel'))load('inicio')}} ondone={async()=>{showAuth=false;try{await ensureAuth()}catch(e){console.error('Post-login',e)}if(auth.user){if(buyItems)openCheckout(buyItems);else load(sec==='panel'?'panel':'cuenta')}else{appError='La sesión no se confirmó. Intenta entrar de nuevo.';setTimeout(()=>appError='',6000)}}}/>{/if}
{#if showAccount&&Account}<Account user={auth.user} profile={auth.profile} admin={auth.admin} onclose={()=>load('inicio')} onopen={x=>{showAccount=false;open(x)}} onadmin={()=>load('panel')} onlogin={openAuth} recovery={auth.recovery}/>{/if}
{#if showCheckout&&Checkout}<Checkout items={buyItems||items} buynow={!!buyItems} user={auth.user} profile={auth.profile} onclose={()=>{const done=checkoutDone;showCheckout=false;buyItems=null;checkoutDone=false;if(done&&auth.user)load('cuenta')}} onlogin={async()=>{showCheckout=false;await openAuth()}} ondone={()=>{checkoutDone=true;track('order_created',{section:sec})}}/>{/if}
{#if showAdmin&&Admin}<Admin user={auth.user} profile={auth.profile} onclose={()=>load('inicio')} oncuenta={()=>{cuentaVista=true;load('cuenta')}}/>{/if}
<!-- v4: sin botón flotante de admin (tapaba tarjetas/precios); el acceso
     al panel queda solo en Mi cuenta (Account: «Panel admin»). -->
