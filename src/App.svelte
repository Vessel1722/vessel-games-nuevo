<script>
import {cart,removeCart,money,img,addCart,supa,currency,setCurrency,favs,setCart,setFavs,toggleFav,cartTs,favsTs,cartGone,favsGone,cartState,favsState,mergeSynced,warmSearchIndex,searchIndexReady,searchIndex,warmCuentasIndex,cuentasIndexReady,searchIndexFull,runSearch,queryPlan,matchSearch,searchPrep,customQtyCtx,customQtyCalc,optQty,siteConfig} from './data.js';
import {hashParts,legacySection} from './urlstate.js';
import {fetchActasCamposDb,specActaDe} from './actas-data.js';
/* Campos de Actas editados en el panel (vg_site_config, clave
   «actas_campos»): la ficha avisa los datos que se pedirán al
   pagar con la spec EFECTIVA (la del panel si hay cambios, la de
   fábrica de actas-data.js si no). Sin respuesta de la base,
   actasDb queda null y el aviso es el de siempre. */
let actasDb=$state(null);
fetchActasCamposDb().then(m=>{if(m)actasDb=m}).catch(()=>{});
/* ===== Interruptor de tienda / mantenimiento (Lote 5, punto 36) =====
   El panel guarda el estado en vg_site_config, clave «tienda_estado»
   ({mantenimiento, mensaje}), y la tienda lo lee al cargar con el
   mismo siteConfig() del Lote 4. Con mantenimiento activo, el
   visitante ve SOLO el letrero; la sesión ADMIN nunca se bloquea
   (ve la tienda y el panel normales, con una franja que avisa).
   Respaldo seguro: sin clave, valor inválido o base caída,
   mantCfg queda null y la tienda abre exactamente como hoy. */
let mantCfg=$state(null);
siteConfig('tienda_estado').then(v=>{if(v&&typeof v==='object')mantCfg=v}).catch(()=>{});
let mantActivo=$derived(!!mantCfg?.mantenimiento&&!auth.admin);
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
function showError(e,fallback){console.error(e);appError=fallback}
/* Token de navegación: solo la ÚLTIMA load() puede confirmar el
   cambio de sección (ver el commit atómico más abajo). */
let loadSeq=0;
/* Reintento de carga de sección (2026-12-22): Miguel confirmó que la
   píldora fugaz era «No se pudo cargar la sección. Intenta de nuevo.»
   — el import del chunk de la sección fallaba de forma intermitente
   (tropiezo transitorio de red o preload de CSS) y el error salía a
   la primera, sin reintentar. Ahora load() reintenta solo 2 veces
   con espera corta antes de mostrar el error, y cada fallo que sí
   llega al aviso queda registrado (últimos 5, con el error técnico)
   en localStorage «vg_load_errors» para poder diagnosticarlo. */
let loadRetries=0;
function logLoadError(s,e){try{const k='vg_load_errors';const arr=JSON.parse(localStorage.getItem(k)||'[]');arr.push({t:new Date().toISOString(),sec:s,err:String(e?.message||e||'').slice(0,300)});localStorage.setItem(k,JSON.stringify(arr.slice(-5)))}catch{}}
async function load(s,retry=false){
 if(!valid.has(s))s='inicio';
 if(!retry)loadRetries=0;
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
 }catch(e){if(my!==loadSeq)return;if(isChunkError(e)&&reloadOnce())return;
  if(loadRetries<2){loadRetries++;await new Promise(r=>setTimeout(r,700*loadRetries));if(my!==loadSeq)return;return load(s,true)}
  logLoadError(s,e);showError(e,'No se pudo cargar la sección. Intenta de nuevo.');return}
 if(my!==loadSeq)return;
 loadRetries=0;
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
 if(!detail||detail.soldout||customBad||rdGate)return;
 if(detail.cuenta)return;
 if(detail.options?.length){if(!effOpt)return;const it=withRd({...detail,slug:detail.slug||String(detail.id).replace(/^(cod|cta)-/,''),id:detail.id+'-'+effOpt.name,price:effOpt.price,title:modalTitle,desc:modalDesc,refill:modalRefill});detail=null;openCheckout([it])}
 else{const it=withRd(detail);detail=null;openCheckout([it])}
}
async function openAdmin(){try{await ensureAuth()}catch(e){showError(e,'No se pudo verificar tu sesión, pero puedes intentar entrar.')}if(!auth.user){await openAuth();return}if(!auth.admin){appError='Tu cuenta no tiene acceso al panel admin.';await load('cuenta');return}try{Admin=(await dyn(import('./Admin.svelte'))).default;showAccount=false;showAdmin=true}catch(e){showError(e,'No se pudo abrir el panel. Intenta de nuevo.');throw e}}
addEventListener('cart',async()=>{if(auth.user){const m=await import('./auth.js');m.syncUserData(cart,favs,cartTs,favsTs,cartGone,favsGone)}});
addEventListener('favs',async()=>{if(auth.user){const m=await import('./auth.js');m.syncUserData(cart,favs,cartTs,favsTs,cartGone,favsGone)}});
addEventListener('hashchange',()=>{const s=hashParts().sec;if(valid.has(s)&&(s!==sec||s==='cuenta'||s==='panel'))load(s)});
addEventListener('cart',()=>items=[...cart]);
addEventListener('favs',()=>{favCount=favs.length;checkFavDrops()});
/* Aviso de baja de precio en Favoritos (v45): el favorito guarda
   el precio del día que se marcó (slim.price); aquí se compara
   contra el precio ACTUAL del catálogo (códigos y cuentas, los
   que mueve el repaso ESA) y se avisa solo si BAJÓ. Al tocar
   «Ver» se marca como visto para no repetir el aviso. */
let favNow=$state({});
let favDropSeen=(()=>{try{return JSON.parse(localStorage.getItem('vg_favs_drop_seen')||'{}')}catch{return{}}})();
async function checkFavDrops(){
 try{
  const cod=favs.filter(f=>String(f.id).startsWith('cod-')&&f.slug&&+f.price>0);
  const cta=favs.filter(f=>String(f.id).startsWith('cta-')&&f.slug&&+f.price>0);
  const now={};
  if(cod.length){const rows=await supa('vg_xbox_games','select=slug,price&status=eq.active&slug=in.('+cod.map(f=>encodeURIComponent(f.slug)).join(',')+')');for(const r of rows||[])now['cod-'+r.slug]=+r.price}
  if(cta.length){const rows=await supa('vg_xbox_tr','select=slug,venta_mxn&status=eq.active&slug=in.('+cta.map(f=>encodeURIComponent(f.slug)).join(',')+')');for(const r of rows||[])now['cta-'+r.slug]=+r.venta_mxn}
  favNow=now;
 }catch{}
}
const favDrop=f=>{const n=favNow[f.id];return n&&+f.price&&n<+f.price&&favDropSeen[f.id]!==n?n:null};
let favDropCount=$derived(favs.filter(f=>favDrop(f)).length);
function verFav(f){const n=favDrop(f);if(n){favDropSeen={...favDropSeen,[f.id]:n};try{localStorage.setItem('vg_favs_drop_seen',JSON.stringify(favDropSeen))}catch{}}showFavs=false;open(f)}
checkFavDrops();
addEventListener('currency',e=>cur=e.detail);
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();searchEl?.focus();searchEl?.select()}});
let showTop=$state(false);
addEventListener('scroll',()=>{showTop=scrollY>600},{passive:true});
/* Encabezados de sección: los valores de fábrica son los de
   siempre; el panel puede cambiar título, subtítulo, línea de
   marcas y beneficios guardándolos en vg_site_config (clave
   «secciones_encabezados») y aquí se aplican encima en cuanto la
   base responde. Si no hay cambios guardados o la base no
   responde, cada sección se encabeza exactamente como hoy. El
   color, el icono y la imagen de cada sección NO se editan. */
let props=$state({
streaming:{cat:'streaming',sec:'streaming',pill:'STREAMING',icon:'🍿',title:'Streaming',sub:'Perfiles y cuentas completas de entretenimiento, en la misma ficha y con entrega rápida.',line:'Netflix · MAX · Disney+ · Prime Video · Spotify · Crunchyroll · Apple TV · YouTube Premium',benefits:['Entrega inmediata','Garantía del servicio'],color:'#ef4444',img:'/pose-streaming-atuendo.webp'},
software:{cat:'software',sec:'software',pill:'SOFTWARE',icon:'💻',title:'Software',sub:'Office, IA, VPN, edición y herramientas digitales.',line:'Office 365 · ChatGPT · Canva · Adobe · CCleaner',benefits:['Entrega inmediata','Activación guiada'],color:'#60a5fa',img:'/pose-software.webp'},
redes:{cat:'redes',sec:'redes',pill:'REDES',icon:'📱',title:'Redes',sub:'Seguidores, likes, vistas y comentarios para hacer crecer tus cuentas.',line:'Instagram · TikTok · Facebook · YouTube · X · Spotify',benefits:['Entrega automática','Refill 10 días'],color:'#ec4899',img:'/pose-redes.webp'}});
siteConfig('secciones_encabezados').then(cfg=>{
 if(!cfg||typeof cfg!=='object')return;
 for(const k of ['streaming','software','redes']){
  const o=cfg[k];if(!o||typeof o!=='object')continue;
  if(o.title)props[k].title=String(o.title);
  if(o.sub)props[k].sub=String(o.sub);
  if(o.line)props[k].line=String(o.line);
  if(Array.isArray(o.benefits)&&o.benefits.length)props[k].benefits=o.benefits.map(String);
 }
}).catch(()=>{});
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
/* v44: con la ventana C «Por pasos», el grupo de la personalizada
   es el de la PÍLDORA DE GRUPO activa (rdGroupName), no el de la
   variante que quedó seleccionada: al cambiar de grupo, la
   personalizada usa la tarifa y el rango de ESE grupo. */
let customCtx=$derived(detail?.categoryLabel==='Redes'&&detail.options?.length?customQtyCtx(detail.options,modalGroups.length>1?rdGroupName:null):null);
let customCalc=$derived(customCtx&&customQty!==''?customQtyCalc(customCtx,+customQty):null);
let customOpt=$derived(customCalc?{name:(customCtx.group?customCtx.group+' · ':'')+'Personalizada · '+(+customQty).toLocaleString('es-MX'),price:customCalc.price,variant:customCtx.group,refill:selOpt?.refill||'',description:selOpt?.description||''}:null);
let customBad=$derived(!!customCtx&&customQty!==''&&!customCalc);
let effOpt=$derived(customOpt||selOpt);
let modalTitle=$derived(detail?(effOpt?detail.title+' — '+effOpt.name:detail.title):'');
/* Actas Gob: si el servicio tiene spec de datos de CyberDocs
   (actas-data.js), la ficha avisa qué se pedirá al pagar, igual que
   el modal de CyberDocs lo muestra al elegir el servicio. */
const actaSpecOf=x=>{if(!x||!String(x.id||'').startsWith('acta-'))return null;return specActaDe(actasDb,x.title)};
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
/* ===== Ventana de Redes — diseño C «Por pasos» (v44, 2026-12-21) =====
   Miguel eligió el diseño C y aclaró que es el MODO ÚNICO de la
   ventana para TODAS las fichas de Redes: misma estructura y
   aspecto en todos los servicios, en PC y en móvil (hoja a ancho
   completo), y la ventana se AJUSTA a lo que cada servicio trae
   sin cambiar de diseño: píldoras de grupo si el servicio tiene
   grupos, SOLO los 4 paquetes principales del grupo activo,
   cantidad personalizada integrada con la regla vigente de
   data.js, bandeja de textos en el paso 2 para comentarios
   personalizados y servicios por minutos sin personalizada.
   El paso 2 captura el dato de entrega EN la ventana y viaja CON
   el ítem — el enlace/usuario en item.delivery y los textos de
   comentarios en item.region, los dos campos de texto que el
   slim() del carrito (data.js) conserva tal cual — para que el
   checkout lo traiga ya puesto y NO lo vuelva a pedir, igual en
   compra directa (precarga en Checkout.svelte). */
let rdGroup=$state('');
let rdLink=$state('');
let rdTexts=$state('');
let rdTerms=$state(false);
/* Grupo activo de la ventana: el elegido con las píldoras; si
   aún no hay elección, el de la variante preseleccionada. */
let rdGroupName=$derived.by(()=>{const gs=modalGroups;
 if(gs.length<2)return '';
 if(gs.some(g=>g.name===rdGroup))return rdGroup;
 const sv=selOpt?.variant||'';return gs.some(g=>g.name===sv)?sv:gs[0].name});
let rdGroupObj=$derived(modalGroups.find(g=>g.name===rdGroupName)||modalGroups[0]||{name:'',opts:[]});
/* SOLO los 4 paquetes principales del grupo activo (si el grupo
   tiene 4 o menos, todos). El resto de paquetes NO sale en la
   ventana: para cantidades mayores está la personalizada. */
let rdShown=$derived((rdGroupObj.opts||[]).slice(0,4));
function pickGroup(g){rdGroup=g.name;if(!(g.opts||[]).includes(selOpt))selOpt=g.opts?.[0]||null}
/* Plataforma/tipo e iconos de la ventana: las tarjetas de Redes
   ya los traen; si la ficha se abre desde Favoritos, el slim()
   no los conserva y se derivan del título con el mismo criterio
   de Redes.svelte (platformOf/typeOf). */
const RC_PLAT_COLOR={Instagram:'#e1306c',TikTok:'#fe2c55',Facebook:'#1877f2',YouTube:'#ff0033',Spotify:'#1db954',X:'#f7f5ff',Twitch:'#a970ff',Telegram:'#229ed9',Kick:'#53fc18'};
const RC_PLAT_LOGO={
 Instagram:{bg:'linear-gradient(45deg,#f09433 0%,#e6683c 25%,#dc2743 50%,#cc2366 75%,#bc1888 100%)',fg:'#ffffff'},
 TikTok:{bg:'#000000',fg:'#ffffff'},Facebook:{bg:'#1877f2',fg:'#ffffff'},YouTube:{bg:'#ff0033',fg:'#ffffff'},
 Spotify:{bg:'#0f2417',fg:'#1db954'},X:{bg:'#000000',fg:'#ffffff'},Twitch:{bg:'#9146ff',fg:'#ffffff'},
 Telegram:{bg:'#229ed9',fg:'#ffffff'},Kick:{bg:'#0a0f0a',fg:'#53fc18'}};
const RC_PLAT_ICON={
 Instagram:'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zm5 5.5A4.5 4.5 0 1 0 12 16.5 4.5 4.5 0 1 0 12 7.5zm5.2-.9a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2z',
 TikTok:'M16.6 3c.4 2.1 1.8 3.6 4 3.9v3c-1.6 0-3-.5-4-1.3v6.6a5.9 5.9 0 1 1-5.9-5.9c.3 0 .7 0 1 .1v3.1a2.8 2.8 0 1 0 1.9 2.7V3h3z',
 Facebook:'M14 8.5V6.8c0-.8.2-1.3 1.4-1.3H17V2.5h-2.9C11.2 2.5 10 4.2 10 6.5v2H7.5V12H10v9.5h4V12h2.7l.4-3.5H14z',
 YouTube:'M22 12s0-3.3-.4-4.8a2.5 2.5 0 0 0-1.8-1.8C18.3 5 12 5 12 5s-6.3 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.7 2 12 2 12s0 3.3.4 4.8a2.5 2.5 0 0 0 1.8 1.8c1.5.4 7.8.4 7.8.4s6.3 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.5.4-4.8.4-4.8zM10 15.5v-7l6 3.5-6 3.5z',
 Spotify:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.5 14.4a.9.9 0 0 1-1.2.3c-3.4-2.1-7.6-2.5-12.6-1.4a.9.9 0 1 1-.4-1.8c5.5-1.3 10.1-.8 13.9 1.5.4.2.5.8.3 1.2zm1.5-3.2a1.1 1.1 0 0 1-1.6.3c-3.9-2.4-9.8-3.1-14.4-1.7a1.1 1.1 0 0 1-.7-2.1c5.3-1.6 11.8-.8 16.3 2 .5.3.6 1 .4 1.5zm.1-3.3C13.5 7.1 5.9 6.9 3 8.7a1.3 1.3 0 1 1-1.3-2.2c3.4-2.1 11.7-2.2 16.9.9a1.3 1.3 0 1 1-1.5 2.5z',
 Twitch:'M4.3 1L1.5 5.7v15.8h5.6V24h2.9l2.5-2.5h3.9L21.9 16V1H4.3zm15.7 13.6l-3 3h-4.8l-2.5 2.5v-2.5H5.3V3h14.7v11.6zM16.9 6.9v5.6h-2V6.9h2zm-5.3 0v5.6h-2V6.9h2z',
 Telegram:'M21.9 4.4l-3.1 14.7c-.2 1-.8 1.3-1.7.8l-4.7-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-5L18.6 6.9c.4-.4-.1-.6-.6-.2L6.6 13.9 2.1 12.5c-1-.3-1-1 .2-1.4l17.6-6.8c.8-.3 1.5.2 2 .7z',
 X:'M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.4 22H3.3l7.3-8.3L2.8 2h6.4l4.4 5.9L18.9 2zm-1.1 18.1h1.7L8.1 3.8H6.3l11.5 16.3z'};
let rdPlat=$derived.by(()=>{const t=String(detail?.title||'');return detail?.platform||(/^ig\b/i.test(t)?'Instagram':(t.trim().split(/\s+/)[0]||'Redes'))});
let rdType=$derived.by(()=>{if(detail?.type)return detail.type;const s=String(detail?.title||'').toLowerCase();
 if(/seguidores|suscriptores|miembros|followers/.test(s))return 'Seguidores';
 if(/comentarios|comments/.test(s))return 'Comentarios';
 if(/likes|me gusta/.test(s))return 'Likes';
 if(/vistas|views|reproducciones|visualizaciones|espectadores/.test(s))return 'Vistas';
 return 'Guardados y más'});
/* El mismo criterio de comentarios personalizados que usan la
   tarjeta y el checkout: el título del servicio lo dice. */
let rdIsComments=$derived(detail?.categoryLabel==='Redes'&&/comentarios\s+personalizados/i.test(String(detail?.title||'')));
/* Cantidad que manda en la bandeja: la de la opción efectiva
   (paquete o personalizada), con el optQty de data.js. */
let rdNeed=$derived(!effOpt?null:(customOpt?(Math.floor(+customQty)||null):optQty(effOpt)));
let rdLines=$derived(rdTexts.split('\n').map(s=>s.trim()).filter(Boolean));
/* La bandeja exige EXACTAMENTE N textos: ni faltantes ni de más
   (el servicio publica justo los de la cantidad comprada). */
let rdTrayOk=$derived(!rdIsComments||(rdNeed?rdLines.length===rdNeed:rdLines.length>=1));
/* Candado de los botones de la ventana C: además de la selección
   válida del paso 1 (y la personalizada en rango), la bandeja
   completa cuando el servicio es de comentarios. */
let rdGate=$derived(rdIsComments&&!rdTrayOk);
let rdStep2Done=$derived(rdIsComments?rdTrayOk:!!rdLink.trim());
let rdStep=$derived((!effOpt||customBad)?1:(rdStep2Done?3:2));
let rdRefill=$derived.by(()=>{const r=String(modalRefill||'');return r&&!/no indicado/i.test(r)?r:''});
const rcQtyLabel=o=>{const q=optQty(o);return q!=null?q.toLocaleString('es-MX'):varName(o,rdGroupName)};
const rcUnit=o=>{const n=varName(o,rdGroupName);return optQty(o)!=null?n.replace(/^[\d.,]+\s*/,'').trim():''};
const rcMoneyParts=v=>{const p=money(v).split(' ');return{n:p[0],c:p.slice(1).join(' ')}};
/* Línea bajo el total de la barra final: «750 Seguidores ·
   Estándar» (cantidad, unidad y grupo) como en la maqueta. */
let rdTq=$derived.by(()=>{if(!effOpt)return 'Elige la cantidad';
 if(customOpt){const u=customCalc?.base?.opt?rcUnit(customCalc.base.opt):'';return `${(+customQty).toLocaleString('es-MX')}${u?' '+u:''} · Personalizada${rdGroupName?' · '+rdGroupName:''}`}
 const u=rcUnit(effOpt);return `${rcQtyLabel(effOpt)}${u?' '+u:''}${rdGroupName?' · '+rdGroupName:''}`});
let rdRate=$derived(customCtx?customCtx.packs[0].price/customCtx.packs[0].qty:0);
/* Lo capturado en el paso 2 viaja CON el ítem (ver el encabezado
   de este bloque): enlace/usuario en delivery y textos de
   comentarios en region. Solo se pisa el valor si el cliente
   escribió algo; si no, el ítem conserva lo de siempre y el
   checkout lo pide como antes. */
function withRd(it){
 if(detail?.categoryLabel!=='Redes'||!it)return it;
 if(rdLink.trim())it.delivery=rdLink.trim();
 if(rdIsComments){const ls=rdTexts.split('\n').map(s=>s.trim()).filter(Boolean);if(ls.length)it.region=ls.join('\n')}
 return it}
function open(x){detail=x;customQty='';rdGroup='';rdLink='';rdTexts='';rdTerms=false;selOpt=(x.options||[]).find(o=>o.price===x.price)||x.options?.[0]||null;
 /* Analítica (2026-12-30): vista de producto para el bloque «Productos vistos» y el embudo del panel (antes ningún evento traía producto). */track('product_view',{product_id:x.id||x.slug||null,product_name:x.title||'',section:x.cuenta?'cuentas':sec});
 /* Apertura desde la píldora «Personalizado» de la tarjeta: el cliente
    cae directo en la caja de cantidad personalizada (visible, con el
    campo enfocado y un pulso dorado breve que la resalta). */
 if(x?.focusCustom)setTimeout(()=>{const i=document.querySelector('#rc-cq');if(!i)return;i.scrollIntoView({block:'nearest'});i.focus({preventScroll:true});const b=i.closest('.rc-custom');if(b)b.animate([{boxShadow:'0 0 0 3px rgba(238,194,122,.9),0 4px 16px rgba(147,51,234,.3)'},{boxShadow:'0 0 0 0 rgba(238,194,122,0),0 4px 16px rgba(147,51,234,.3)'}],{duration:1100,easing:'ease-out'})},90)}
let toastT;function confirmAdd(item){addCart(item);detail=null;toast='✓ Agregado al carrito: '+item.title;clearTimeout(toastT);toastT=setTimeout(()=>toast='',6500)}
/* Diseño B: el botón fijo de la izquierda (y la barra móvil) agrega la
   variante ELEGIDA; el + de cada tarjeta de variante agrega ESA
   variante directo, con el mismo armado de item que ya usaba el modal. */
function addSelected(){
 if(!detail||detail.soldout||customBad||rdGate)return;
 if(detail.options?.length){if(!effOpt)return;confirmAdd(withRd({...detail,slug:detail.slug||String(detail.id).replace(/^(cod|cta)-/,''),id:detail.id+'-'+effOpt.name,price:effOpt.price,title:modalTitle,desc:modalDesc,refill:modalRefill}))}
 else confirmAdd(withRd(detail));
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
 /* El buscador global sí necesita Cuentas: su índice (2.6 MB) se
    pide apenas el cliente empieza a buscar aquí, no antes. */
 warmCuentasIndex();
 t=setTimeout(async()=>{const my=++bseq,s=q.trim();
  const actP=import('./actas-data.js').then(m=>{const plan=queryPlan(s);
   return m.ACTAS_GRUPOS.flatMap(gr=>gr.items.map(x=>x.n)).filter(n=>matchSearch(searchPrep(n),plan)).slice(0,6)}).catch(()=>[]);
  if(searchIndexReady()&&cuentasIndexReady()){
   const idx=await searchIndexFull().catch(()=>null);
   if(my!==bseq||!idx)return;
   const r=runSearch(idx,s),act=await actP;
   if(my!==bseq)return;
   res={cod:r.cod.slice(0,6),cta:r.cta.slice(0,6),prod:r.prod.slice(0,6),actas:act};
   /* Analítica (2026-12-30): registrar la búsqueda ya resuelta (texto y cuántos resultados dio) para «Búsquedas» y «Búsquedas sin resultados» del panel. Solo en la rama con índice listo: la rama de respaldo re-ejecuta buscar() y terminaría contando dos veces o marcando un falso «sin resultados». */track('search',{section:'busqueda',metadata:{q:s,n:(r.cod?.length||0)+(r.cta?.length||0)+(r.prod?.length||0)+(act?.length||0)}});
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
  searchIndexFull().then(()=>{if(my===bseq&&res&&q.trim()===s)buscar()}).catch(()=>{});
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
{#if mantActivo}
<div class="mant-wrap">
 <img class="mant-logo" src="/logo-vessel.webp" alt="Vessel Games">
 <h1>Estamos haciendo mejoras</h1>
 <p>Volvemos pronto. La tienda está en mantenimiento un momento; tus pedidos y tu cuenta están seguros.</p>
 {#if mantCfg.mensaje}<p class="mant-msg">{mantCfg.mensaje}</p>{/if}
 <a class="mant-wa" href="https://wa.me/526611078412" target="_blank" rel="noopener">Escríbenos por WhatsApp</a>
 <button class="mant-admin" onclick={openAuth}>Acceso administrador</button>
</div>
{:else}
{#if mantCfg?.mantenimiento&&auth.admin}<div class="mant-bar">🟠 La tienda está en MANTENIMIENTO: los clientes solo ven el letrero. Tú la ves abierta porque eres admin. Se apaga en el panel → Mando → Estado de la tienda.</div>{/if}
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
  <button class="head-link fav-link" onclick={()=>{showFavs=true;checkFavDrops()}}><svg class="hico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5S4 15.5 4 9.8A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>Favoritos{#if favCount}<em class:drop={favDropCount>0}>{favCount}{#if favDropCount} · {favDropCount}↓{/if}</em>{/if}</button>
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
{#each favs as f}<div class="row fav-row">{#if f.image}<img src={img(f.image,120)} alt="">{/if}<span>{f.title}<br>{#if favDrop(f)}<s class="old-p">{money(f.price)}</s> <b class="new-p">{money(favNow[f.id])}</b> <span class="drop-badge">↓ Bajó {money(f.price-favNow[f.id])}</span>{:else if f.price}<b>{money(f.price)}</b>{/if}</span><span><button onclick={()=>verFav(f)}>Ver</button><button onclick={()=>toggleFav(f)}>Quitar</button></span></div>
{:else}<p class="desc">Todavía no tienes favoritos. Toca el corazón de una tarjeta para guardarla aquí y en tu cuenta.</p>{/each}
<button class="add buy" onclick={()=>showFavs=false}>Seguir viendo</button></aside></div>{/if}
{#if detail}
{#if detail.categoryLabel==='Redes'}
<!-- Ventana de Redes — diseño C «Por pasos» (v44): MODO ÚNICO para
     todas las fichas de Redes, misma estructura en PC y en móvil
     (hoja a ancho completo). Se ajusta a cada servicio: grupos,
     4 paquetes principales, personalizada, bandeja de textos y
     paso 2 con el dato de entrega que viaja con el ítem. -->
<div class="overlay rc-overlay" role="dialog" aria-label={modalTitle}>
 <div class="rc-modal">
  <button class="x" onclick={()=>detail=null} aria-label="Cerrar">×</button>
  <div class="rc-head">
   <span class="rc-avatar" style="background:{(RC_PLAT_LOGO[rdPlat]||{bg:'#241a3a'}).bg}">
    {#if RC_PLAT_ICON[rdPlat]}<svg viewBox="0 0 24 24" fill={(RC_PLAT_LOGO[rdPlat]||{}).fg||'#fff'} aria-hidden="true"><path d={RC_PLAT_ICON[rdPlat]}/></svg>{:else}<span class="rc-avatar-txt" style="color:{(RC_PLAT_LOGO[rdPlat]||{}).fg||'#fff'}">{rdPlat==='Kick'?'KICK':rdPlat.slice(0,1)}</span>{/if}
   </span>
   <div class="rc-head-txt">
    <p class="rc-kicker"><span style="color:{RC_PLAT_COLOR[rdPlat]||'#a855f7'}">{rdPlat}</span><span class="rc-ksep">·</span><span class="rc-ktipo">{rdType}</span></p>
    <h2>{detail.title}</h2>
    <p class="rc-meta">⚡ {detail.delivery||'Entrega a tu usuario o enlace'}{#if rdRefill} · <span class="rc-g">✓</span> {rdRefill}{/if}</p>
   </div>
  </div>
  <div class="rc-steps" aria-hidden="true">
   <div class="rc-step" class:on={rdStep===1}><span class="rc-n">1</span><span class="rc-t">Cantidad</span></div><div class="rc-line"></div>
   <div class="rc-step" class:on={rdStep===2}><span class="rc-n">2</span><span class="rc-t">Tu cuenta</span></div><div class="rc-line"></div>
   <div class="rc-step" class:on={rdStep===3}><span class="rc-n">3</span><span class="rc-t">Pagar</span></div>
  </div>
  <div class="rc-body">
   <p class="rc-lbl">Paso 1 · Elige la cantidad</p>
   {#if modalGroups.length>1}
   <div class="rc-groups" role="group" aria-label="Tipo de servicio">
    {#each modalGroups as g}<button type="button" class="rc-gpill" class:on={rdGroupName===g.name} aria-pressed={rdGroupName===g.name} onclick={()=>pickGroup(g)}>{g.name}</button>{/each}
   </div>
   {/if}
   {#if rdShown.length}
   <div class="rc-pills">
    {#each rdShown as o}<button type="button" class="rc-pill" class:on={!customOpt&&selOpt===o} aria-pressed={!customOpt&&selOpt===o} onclick={()=>{selOpt=o;customQty=''}}><span class="rc-q">{rcQtyLabel(o)}</span><span class="rc-p">{money(o.price)}</span></button>{/each}
   </div>
   {/if}
   {#if customCtx}
   <div class="rc-or">O escribe tu cantidad</div>
   <div class="rc-custom" class:on={!!customOpt} class:bad={customBad}>
    <div class="rc-cr">Entre {customCtx.min.toLocaleString('es-MX')} y {customCtx.max>=2147483647?'sin límite práctico':customCtx.max.toLocaleString('es-MX')} · ${rdRate.toFixed(2)} c/u</div>
    <div class="rc-crow">
     <div class="rc-field"><input id="rc-cq" type="text" inputmode="numeric" autocomplete="off" aria-label="Cantidad personalizada" placeholder={customCtx.min.toLocaleString('es-MX')} value={customQty} oninput={e=>customQty=e.currentTarget.value.replace(/[^\d]/g,'')}><span>{customCtx.packs[0].opt?rcUnit(customCtx.packs[0].opt):''}</span></div>
     <span class="rc-cp">{#if customCalc}{money(customCalc.price)}{:else if customBad}Fuera de rango{:else}Tu total en vivo{/if}</span>
    </div>
   </div>
   {#if customBad}<p class="rc-err">Escribe una cantidad entre {customCtx.min.toLocaleString('es-MX')} y {customCtx.max.toLocaleString('es-MX')} para poder comprar.</p>{/if}
   {/if}
   <!-- Términos de Redes (v30) DENTRO de la ventana: la misma tira
        de una línea de la sección y el texto ÍNTEGRO, palabra por
        palabra, desplegable igual que en la página. -->
   <button type="button" class="rc-strip" class:open={rdTerms} onclick={()=>rdTerms=!rdTerms} aria-expanded={rdTerms}>
    <svg class="rc-strip-ico" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10z"/><path d="m9 11.5 2 2 4-4.5"/></svg>
    <span class="rc-strip-txt">Servicios con garantía de <b>25 días</b> · Sin reembolsos · Entrega hasta <b>7 días</b></span>
    <span class="rc-strip-link">Ver todas las condiciones <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></span>
   </button>
   {#if rdTerms}
   <section class="rc-terms" aria-label="Términos y condiciones de servicios de redes">
    <div class="rc-terms-head">
     <span class="rc-terms-ico" aria-hidden="true">⚠</span>
     <h2>Términos y condiciones de servicios de redes</h2>
    </div>
    <p class="rc-terms-intro">Antes de comprar servicios para redes sociales, revisa las condiciones de esta sección.</p>
    <div class="rc-terms-box">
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
   {/if}
   <div class="rc-step2">
    <div class="rc-s2t">Paso 2 · Tu cuenta{#if rdStep===1}<span class="rc-tag">Siguiente</span>{:else if rdStep2Done}<span class="rc-tag ok">✓ Listo</span>{/if}</div>
    <label class="rc-flabel" for="rc-link">{rdIsComments?'Enlace de la publicación o tu usuario':'Tu usuario o enlace'}</label>
    <input id="rc-link" class="rc-input" type="text" autocomplete="off" placeholder="@tu_usuario o enlace de tu perfil" bind:value={rdLink}>
    {#if rdIsComments}
    <label class="rc-flabel" for="rc-texts">Tus comentarios <span class="rc-fhint">(uno por línea{#if rdNeed} · deben ser exactamente {rdNeed.toLocaleString('es-MX')}{/if})</span></label>
    <textarea id="rc-texts" class="rc-input rc-texts" rows="6" placeholder={'Comentario 1\nComentario 2\nComentario 3…'} bind:value={rdTexts}></textarea>
    <p class="rc-count" class:ok={rdTrayOk}>Llevas <b>{rdLines.length}</b>{#if rdNeed} de <b>{rdNeed.toLocaleString('es-MX')}</b>{/if} comentarios.{#if rdNeed}{#if rdLines.length<rdNeed} Te faltan {rdNeed-rdLines.length}.{:else if rdLines.length>rdNeed} Te pasaste por {rdLines.length-rdNeed}: el servicio publica exactamente {rdNeed.toLocaleString('es-MX')}.{:else} ✓ Completos.{/if}{/if}</p>
    {/if}
   </div>
  </div>
  <div class="rc-final">
   <div class="rc-tot"><div class="rc-tl">Total</div>
    {#key cur}{@const mp=rcMoneyParts(modalPrice)}<div class="rc-tp">{mp.n}{#if mp.c}<small>{mp.c}</small>{/if}</div>{/key}
    <div class="rc-tq">{rdTq}</div></div>
   <div class="rc-fbtns">
    <button type="button" class="rc-buy" disabled={detail.soldout||!effOpt||customBad||rdGate} onclick={buySelected}>{detail.soldout?'Sin existencia':'Comprar →'}</button>
    <button type="button" class="rc-add" disabled={detail.soldout||!effOpt||customBad||rdGate} onclick={addSelected}>Agregar al carrito</button>
   </div>
  </div>
 </div>
</div>
{:else}
<div class="overlay" role="dialog" aria-label={modalTitle}><div class="pmodal" class:modal-redes={detail.categoryLabel==='Redes'}><button class="x" onclick={()=>detail=null} aria-label="Cerrar">×</button>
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
{#if actaSpecOf(detail)}{@const aspec=actaSpecOf(detail)}<p class="desc" style="border:1px solid rgba(56,189,248,.45);background:rgba(56,189,248,.06);border-radius:10px;padding:8px 10px">📋 <b>Datos que se te pedirán al pagar:</b> {aspec.c.map(f=>typeof f==='string'?f:f.s).join(' · ')}{#if aspec.f} · Archivo para el proveedor (opcional){/if}</p>{#if aspec.nota}<p class="desc" style="border:1px solid rgba(52,211,153,.45);background:rgba(52,211,153,.07);border-radius:10px;padding:8px 10px">💬 {aspec.nota}</p>{/if}{/if}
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
<div class="modal-meta">
 <span><b>Entrega</b>{detail.delivery||(detail.cuenta?'Se entrega en cuenta nueva':detail.options?.length?'Elige tu opción':'Entrega digital')}</span>
 <span><b>Región</b>{detail.region||detail.edition||'México / global según producto'}</span>
 {#if modalRefill}<span><b>Refill</b>{modalRefill}</span>{/if}
</div>
{#if detail.cuenta}<p class="note">Compra mínima $200 MXN en juegos en cuenta nueva: agrégalo al carrito y completa los $200 con otros juegos de esta sección. Se entrega en cuenta nueva, solo para ti.</p>{/if}
<div class="pm-trust"><span><b>✓</b> Compra protegida</span><span><b>✓</b> Precio final en MXN</span><span><b>✓</b> Soporte por chat</span></div>
</div>
<div class="pm-bar"><div class="pm-bar-price"><span>Precio final</span><b>{money(modalPrice)}</b></div><button class="add buy" disabled={detail.soldout||(detail.options?.length&&!effOpt)||customBad} onclick={addSelected}>{detail.soldout?'Sin existencia':'+ Agregar al carrito'}</button>{#if !detail.cuenta}<button class="add buynow" disabled={detail.soldout||(detail.options?.length&&!effOpt)||customBad} onclick={buySelected}>⚡ Comprar</button>{/if}</div>
</div></div>
{/if}
{/if}
{#if toast}<button class="toast" onclick={()=>{toast='';showCart=true}}>{toast} · Ver carrito</button>{/if}
{#if showCart}<div class="overlay" style="place-items:stretch"><aside class="drawer"><button class="x" onclick={()=>showCart=false}>×</button><h2>Tu carrito</h2>
{#each items as x}<div class="row"><span>{x.title}<br><b>{money(x.price)}</b></span><button onclick={()=>removeCart(x.id)}>Quitar</button></div>{:else}<p>Tu carrito está vacío.</p>{/each}
{#if cuentaTotal>0}<div class="cta-progress">
 <div class="cta-progress-head"><span>🖥️ Cuenta nueva: llevas <b>{money(cuentaTotal)}</b> de {money(200)}</span>{#if cuentaTotal>=200}<span class="cta-ok">✓ Mínimo completado</span>{/if}</div>
 <div class="cta-bar" role="progressbar" aria-valuemin="0" aria-valuemax="200" aria-valuenow={Math.min(200,cuentaTotal)} aria-label="Progreso de la compra mínima de cuenta nueva"><i style="width:{Math.min(100,cuentaTotal/2)}%"></i></div>
 {#if cuentaTotal<200}<p class="note">Te faltan {money(200-cuentaTotal)} en juegos de cuenta nueva para liberar esa parte de la compra. El mínimo de $200 aplica solo a los juegos en cuenta nueva, no a todo el carrito.</p>{/if}
</div>{/if}
<p style="font-size:19px">Total <b>{money(total)}</b></p><button class="add buy" disabled={!items.length||(cuentaTotal>0&&cuentaTotal<200)} onclick={()=>openCheckout()}>Ir a pagar</button></aside></div>{/if}

{/if}
{#if showAuth&&AuthModal}<AuthModal next={sec==='panel'?'panel':'cuenta'} onclose={()=>{showAuth=false;buyItems=null;if(!auth.user&&(sec==='cuenta'||sec==='panel'))load('inicio')}} ondone={async()=>{showAuth=false;try{await ensureAuth()}catch(e){console.error('Post-login',e)}if(auth.user){if(buyItems)openCheckout(buyItems);else load(sec==='panel'?'panel':'cuenta')}else{appError='La sesión no se confirmó. Intenta entrar de nuevo.'}}}/>{/if}
{#if showAccount&&Account}<Account user={auth.user} profile={auth.profile} admin={auth.admin} onclose={()=>load('inicio')} onopen={x=>{showAccount=false;open(x)}} onadmin={()=>load('panel')} onlogin={openAuth} recovery={auth.recovery}/>{/if}
{#if showCheckout&&Checkout}<Checkout items={buyItems||items} buynow={!!buyItems} user={auth.user} profile={auth.profile} onclose={()=>{const done=checkoutDone;showCheckout=false;buyItems=null;checkoutDone=false;if(done&&auth.user)load('cuenta')}} onlogin={async()=>{showCheckout=false;await openAuth()}} ondone={()=>{checkoutDone=true;const its=(buyItems||items||[]);track('order_created',{section:sec,product_name:its.map(i=>i.title).filter(Boolean).slice(0,3).join(' + ')||null,metadata:{n:its.length}})}}/>{/if}
{#if showAdmin&&Admin}<Admin user={auth.user} profile={auth.profile} onclose={()=>load('inicio')} oncuenta={()=>{cuentaVista=true;load('cuenta')}}/>{/if}
<!-- v4: sin botón flotante de admin (tapaba tarjetas/precios); el acceso
     al panel queda solo en Mi cuenta (Account: «Panel admin»). -->
