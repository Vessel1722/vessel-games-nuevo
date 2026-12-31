import {SUPA,ANON} from './config.js';
import {serviceImage,productImage} from './service-images.js';
export const currency=()=>localStorage.getItem('vg_currency')||'MXN';
export function setCurrency(c){localStorage.setItem('vg_currency',c);dispatchEvent(new CustomEvent('currency',{detail:c}))}
export const money=n=>currency()==='USD'?'$'+(Number(n||0)/17).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' USD':'$'+Number(n||0).toLocaleString('es-MX')+' MXN';
export const mxn=money;
export const img=(u,w=320)=>!u?'':u.includes('store-images')?u.split('?')[0]+`?w=${w}&h=${w}&format=jpg`:u;
const cache=new Map(),pending=new Map();
export function getJSON(url,opts){
 if(cache.has(url))return Promise.resolve(cache.get(url));
 if(pending.has(url))return pending.get(url);
 const job=(async()=>{const r=await fetch(url,opts);if(!r.ok)throw new Error(r.status);
  const d=await r.json();cache.set(url,d);return d})();
 pending.set(url,job);
 return job.finally(()=>pending.delete(url));
}
export const supa=(t,q='')=>getJSON(`${SUPA}/rest/v1/${t}?${q}`,{headers:{apikey:ANON,Authorization:'Bearer '+ANON}});
/* ===== Configuración editable del panel (vg_site_config, Lote 4) =====
   La tabla vg_site_config (clave/valor) guarda los cambios que
   Miguel hace en el panel sobre contenido que antes vivía quemado
   en el código: oferta hero, textos del frente, encabezados de
   sección, alias del buscador, campos de Actas y control de la
   fila de ofertas. siteConfig(clave) devuelve el JSON parseado o
   null si la clave no existe, el valor no es JSON o la base no
   responde: CADA consumidor cae entonces a sus valores actuales
   en código (los de inicio-contenido.js o los de este archivo),
   así que un fallo de la base nunca cambia ni rompe la tienda. */
export async function siteConfig(clave){
 try{
  const d=await supa('vg_site_config',`select=valor&clave=eq.${encodeURIComponent(clave)}`);
  const v=d?.[0]?.valor;
  if(v==null||v==='')return null;
  try{const o=JSON.parse(v);return o==null?null:o}catch{return null}
 }catch{return null}
}
/* Un reintento automático (600 ms) para la llamada principal de
   products(): la red puede fallar de forma intermitente y la sección
   quedaba en error aunque el segundo intento sí pasaba. Si el
   reintento también falla, rechaza igual que antes. */
async function supaRetry(t,q){try{return await supa(t,q)}catch(e){await new Promise(r=>setTimeout(r,600));return supa(t,q)}}
export const minPrice=p=>{const a=(p.options||[]).map(o=>+o.price).filter(x=>x>0);return a.length?Math.min(...a):0};
/* Cantidad personalizada de REDES (v41, pedido de Miguel 2026-12-21):
   el cliente escribe la cantidad que quiera en la ficha y el precio
   se calcula en vivo. LA REGLA VIVE SOLO AQUÍ: la ficha (App.svelte)
   la usa para mostrar el total y el checkout (Checkout.svelte) la
   usa para RECOMPUTAR el precio personalizado desde las variantes
   guardadas y aceptarlo solo si coincide (falla cerrada).
   · RANGO válido [mínimo, tope] (corrección de Miguel): el mínimo
     es el paquete más chico del servicio (del grupo activo si la
     ficha trae grupos) y el TOPE es la cantidad máxima que
     SMMTurk permite en ESE servicio. El tope NO va hardcodeado:
     viaja en los datos del producto (token «smm_max N» en la
     descripción interna de products, junto al «SMMTURK: service
     N» que ya trae el mapeo) y enrich() lo pasa a cada opción como
     smmMax. Sin token (mapeo no poblado/no verificable), el tope
     es el paquete más grande del grupo.
   · Cantidad de una opción: su campo qty de la base; si falta, el
     número inicial de su nombre ya fusionado («Estándar · 1,000
     Likes» → 1000). Los servicios por tiempo («15 min en vivo»)
     NO son cantidad cargable → null.
   · Precio (regla final de Miguel, 2026-12-21): SIEMPRE la tasa
     unitaria del paquete MÁS CHICO del servicio/grupo activo:
     precio = cantidad × (precio del paquete chico ÷ cantidad del
     paquete chico), redondeo hacia arriba a pesos enteros. Sin
     atajo de paquete exacto: una cantidad igual a un paquete
     grande cuesta a la tasa del chico (los paquetes quedan como
     la mejor oferta). El piso es el precio del paquete chico y
     se cumple solo, porque al mínimo la fórmula da ese precio. */
export function optQty(o){
 let n=String(o?.name||'');
 if(o?.variant&&n.startsWith(o.variant+' · '))n=n.slice(o.variant.length+3);
 const m=n.match(/^(\d[\d.,]*)\s*(.*)$/);
 if(!m||/^min\b/i.test(m[2]||''))return null;
 if(+o?.qty>0)return Math.floor(+o.qty);
 const raw=m[1];
 const v=/^\d{1,3}([.,]\d{3})+$/.test(raw)?parseInt(raw.replace(/[.,]/g,''),10):parseInt(raw.split(/[.,]/)[0],10);
 return Number.isFinite(v)&&v>0?v:null}
export function customQtyCtx(options,group=null){
 const opts=(options||[]).filter(o=>o&&+o.price>0);
 const sel=group==null?opts:opts.filter(o=>(o.variant||'')===group);
 if(sel.length<2)return null;
 const packs=[];
 for(const o of sel){const q=optQty(o);if(!q)return null;
  if(!packs.some(p=>p.qty===q))packs.push({qty:q,price:+o.price,opt:o})}
 packs.sort((a,b)=>a.qty-b.qty);
 if(packs.length<2)return null;
 for(let i=1;i<packs.length;i++)if(packs[i].qty<=packs[i-1].qty)return null;
 /* Tope: solo si TODAS las opciones del grupo traen smmMax
    verificado manda SMMTurk (el menor, por si un grupo fusionado
    mezclara servicios); si falta en alguna, manda el paquete más
    grande. Si el tope quedara bajo el mínimo, no hay rango válido
    y la ficha no ofrece cantidad personalizada. */
 const caps=sel.map(o=>+o.smmMax>0?+o.smmMax:null);
 const max=caps.every(c=>c)?Math.min(...caps):packs[packs.length-1].qty;
 if(max<packs[0].qty)return null;
 return{group:group||'',min:packs[0].qty,max,packs}}
export function customQtyCalc(ctx,qty){
 const packs=ctx?.packs;
 const n=Math.floor(+qty);
 if(!packs?.length||!Number.isFinite(n)||n<packs[0].qty||n>ctx.max)return null;
 /* Regla final: manda SIEMPRE la tasa del paquete más chico. */
 const base=packs[0];
 return{price:Math.max(Math.ceil(base.price/base.qty*n),base.price),base}}
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const soldoutStock=s=>/soldout|sin existencia|agotado/i.test(String(s||''))||String(s).trim()==='0';
const isSoldout=p=>soldoutStock(p.stock)||/agotado/i.test(String(p.badge||''));
const EXTRAS={
 gaming:[
  {id:'mlbb',title:'Diamantes Mobile Legends',category:'gaming',image:'/servicios/coins-mlbb.webp',description:'Recarga por ID + servidor',options:[{name:'706 diamantes',price:225},{name:'2,195 diamantes',price:660},{name:'9,288 diamantes',price:2750}],active:true,sort_order:90},
  {id:'fc27',title:'FC Points FC 27 (Xbox)',category:'gaming',image:'/servicios/coins-fc.webp',description:'Código Xbox, canjeas tú mismo en redeem.microsoft.com o en tu consola',options:[{name:'1,050 FC Points',price:185},{name:'2,800 FC Points',price:460},{name:'5,900 FC Points',price:920},{name:'12,000 FC Points',price:1850},{name:'18,500 FC Points',price:2750}],active:true,sort_order:91}],
};
/* Misma fuente que la tienda actual: products (precios vigentes) +
   products_admin (stock/agotados y filas que solo viven ahí) + extras. */
export async function products(cat){
 const adminCats={streaming:['Streaming','Cuentas'],software:['Software'],gaming:['Gaming'],redes:['Redes']}[cat]||[];
 const [db,admin]=await Promise.all([
  supaRetry('products',`select=id,title,category,image,options,badge,description,stock,active,sort_order&category=eq.${cat}&order=sort_order.asc,id.asc&limit=300`),
  adminCats.length?supa('products_admin',`select=product_id,title,category,image,options,badge,stock&category=in.(${adminCats.join(',')})&limit=300`).catch(()=>[]):[]]);
 const byTitle=new Map(db.map(p=>[norm(p.title),p]));
 for(const a of admin){const p=byTitle.get(norm(a.title))||db.find(x=>norm(a.title).includes(norm(x.title))||norm(x.title).includes(norm(a.title)));
  if(p){if(soldoutStock(a.stock))p.soldout=true;if(a.badge&&!p.badge)p.badge=a.badge}}
 for(const p of db)if(isSoldout(p))p.soldout=true;
 let out=db;
 if(cat==='streaming'){
  /* Actual: 16 productos agrupados. Las variantes viven en options de
     cada ficha; las filas inactive (Netflix Nueva, MAX Platino, etc.)
     son variantes internas y NO se pintan como tarjetas (antes 57/63). */
  out=db.filter(p=>p.active!==false);
  for(const p of out){
   if(norm(p.title)==='telelatino'){p.soldout=false;p.badge='Disponible'}
   const opts=(p.options||[]).filter(o=>o.price>0);
   if(opts.length)p.description=opts.slice(0,3).map(o=>`${o.name} $${Number(o.price).toLocaleString('es-MX')} MXN`).join(' · ');
  }
 }else if(cat==='software'){
  /* Actual: 16 productos. Nord VPN está active=false en products pero
     badge Disponible y sí se vende; TARJETA TURCA no es de esta sección
     y Google IA Pro no va (serían 17). Orden = sort_order de la base. */
  out=db.filter(p=>norm(p.title)!=='tarjeta turca'&&(p.active!==false||norm(p.title)==='nord vpn'));
  for(const p of out){
   if(norm(p.title)==='nord vpn'){p.soldout=false;p.badge=p.badge||'Disponible'}
   const opts=(p.options||[]).filter(o=>o.price>0);
   if(opts.length)p.description=opts.slice(0,3).map(o=>`${o.name} $${Number(o.price).toLocaleString('es-MX')} MXN`).join(' · ');
  }
  const ORDEN_SOFTWARE=['google ia plus','office 365','chatgpt','canva','servicio de sms','capcut','adobe','duolingo','express vpn','nord vpn','elevenlabs','kaspersky','ccleaner','solidworks','surfshark','tripo'];
  out.sort((a,b)=>{const ia=ORDEN_SOFTWARE.findIndex(k=>norm(a.title).includes(k)),ib=ORDEN_SOFTWARE.findIndex(k=>norm(b.title).includes(k));return (ia<0?99:ia)-(ib<0?99:ib)});
 }else if(cat==='redes'){
  /* Catálogo vigente: 52 servicios SMM + filas viejas duplicadas en la
     misma tabla. Se descartan las viejas (id<224) y se unifican las
     variantes de Instagram y Facebook Likes: 46 tarjetas. Nunca se
     expone la descripción interna (proveedor, rate, status, panel). */
  const platformOf=t=>/^ig\b/i.test(t)?'Instagram':t.split(' ')[0];
  /* El refill que ve el cliente sale del título vendido
     ("refill 10 días"), no del dato interno del proveedor
     (365d/30d), para que tarjeta, descripción y modal coincidan. */
  const refillOf=p=>{
   if(/refill\s*10\s*d[ií]as/i.test(p.title))return 'Refill 10 días';
   const m=String(p.description||'').match(/Refill:\s*([^·]+)/i);
   const raw=m?m[1].trim():'';
   if(/^lifetime$/i.test(raw))return 'Refill de por vida';
   const days=raw.match(/^(\d+)d$/i);
   if(days)return 'Refill '+days[1]+' días';
   if(/^no$/i.test(raw))return 'Sin refill';
   return 'Refill no indicado';
  };
  const serviceOf=p=>p.title.replace(/^\S+\s+/,'')
   .replace(/\s+(refill\s*10\s*d[ií]as|barato|task)$/i,'').trim();
  const cleanDesc=p=>serviceOf(p)+' para tu cuenta · '+refillOf(p);
  /* Mapeo SMMTurk del servicio, en la descripción interna de la
     fila («SMMTURK: service N · rate …»): es el mapeo que la
     tienda ya trae. El TOPE de la cantidad personalizada (v41)
     viaja en la misma descripción como «smm_max N» (la cantidad
     máxima que SMMTurk permite en ese servicio, verificada
     contra su API) y pasa a cada opción como smmMax; sin token,
     la opción queda sin tope verificado y manda el paquete más
     grande (ver customQtyCtx en data.js). */
  const smmOf=p=>{const d=String(p.description||'');
   return{id:+((d.match(/SMMTURK:\s*service\s+(\d+)/i)||[])[1])||null,
    max:+((d.match(/smm_max\s+(\d+)/i)||[])[1])||null}};
  const enrich=(p,variant='')=>{
   const refill=p.refill||refillOf(p);
   const smm=smmOf(p);
   return (p.options||[]).filter(o=>o.price>0).map(o=>{
    const base=o.name.replace(/\s+refill\s*10\s*d[ií]as$/i,'')
     .replace(/\s+(barato|task)$/i,'');
    return {...o,name:variant?variant+' · '+base:base,
     variant:variant||serviceOf(p),refill,smmId:smm.id,smmMax:smm.max,
     description:base+' · '+refill};
   });
  };
  const current=db.filter(p=>p.active!==false&&Number(p.id)>=224)
   .map(p=>{const own=String(p.image||'').trim();
    /* Foto propia (products.image, la del panel) con precedencia
       sobre el patrón por título; ownImage conserva la cruda para
       que la sección Redes la distinga del patrón ya resuelto y
       la use también en su foto de tarjeta. */
    return {...p,description:cleanDesc(p),refill:refillOf(p),
     ownImage:own,
     image:productImage('redes',p.title,own),
     options:enrich(p),
     badge:/^Refill/.test(refillOf(p))?refillOf(p):''}});
  const groups=[
   {title:'Instagram Seguidores',match:t=>/^instagram seguidores/i.test(t),variant:t=>/refill/i.test(t)?'Refill 10 días':/barato/i.test(t)?'Económico':'Estándar'},
   {title:'Instagram Likes',match:t=>/^instagram (auto )?likes/i.test(t)&&!/comentario/i.test(t),variant:t=>/refill/i.test(t)?'Refill 10 días':/task/i.test(t)?'Task':/auto/i.test(t)?'Auto Likes':'Estándar'},
   {title:'Facebook Likes',match:t=>/^facebook likes/i.test(t),variant:()=>'Estándar'}];
  out=[];
  for(const p of current){
   const g=groups.find(x=>x.match(p.title));
   if(!g){out.push(p);continue}
   let card=out.find(x=>x.title===g.title);
   if(!card){card={...p,title:g.title,options:[],
    description:'Elige cantidad y tipo · refill según la variante elegida',refill:''};out.push(card)}
   const variant=g.variant(p.title);
   /* Se enriquece desde la fila CRUDA de la base (db), no desde
      la tarjeta ya mapeada: la mapeada trae la descripción
      LIMPIA para el cliente y enrich perdería el mapeo SMMTurk
      (smmId/smmMax del tope v41) que vive en la interna. */
   const raw=db.find(x=>x.id===p.id)||p;
   for(const o of enrich(raw,variant)){
    if(!card.options.some(x=>x.name===o.name&&x.price===o.price))card.options.push(o);
   }
   card.badge=card.options.some(o=>/^Refill/.test(o.refill))?'Refill disponible':'';
  }
  out.sort((a,b)=>(a.sort_order??99)-(b.sort_order??99)||a.id-b.id);
 }else{
  out=db.filter(p=>p.active!==false);
  for(const e of EXTRAS[cat]||[])if(!byTitle.has(norm(e.title)))out.push(e);
 }
 return cat==='software'?out:out.sort((a,b)=>(a.sort_order??99)-(b.sort_order??99)||a.id-b.id);
}
const slim=x=>({id:x.id,slug:x.slug||(/^(cod|cta)-/.test(x.id)?x.id.replace(/^(cod|cta)-/,''):''),title:x.title,price:+x.price||0,list:x.list||null,image:x.image||'',tag:x.tag||'',categoryLabel:x.categoryLabel||'',delivery:x.delivery||'',region:x.region||'',desc:x.desc||'',cuenta:!!x.cuenta,from:!!x.from,fit:x.fit||'',watermark:!!x.watermark,fallbackImage:x.fallbackImage||'',options:x.options||undefined,_a:+x._a||0});
/* JSON de localStorage con red: si el carrito/favoritos guardados se
   corrompen, antes el JSON.parse tronaba el módulo entero y la tienda
   no cargaba (pantalla en blanco). Ahora se arranca vacío. */
const safeParse=(raw,fallback)=>{try{const v=JSON.parse(raw);return v??fallback}catch{return fallback}};
export let cart=safeParse(localStorage.getItem('vg_nuevo_cart'),[]);
/* Sincronización v25 (reintento del bug v24, contra el backend real).
   La v24 comparaba COPIAS completas por sello (ts) y ganaba la más
   nueva, pero en producción falló igual: un dispositivo con la copia
   vieja (el teléfono) re-subía su copia SIN leer la del servidor
   —incluso al alternar un favorito— y al agregar algo la re-sellaba
   con ts nuevo: la copia vieja «ganaba» y lo quitado en el otro
   dispositivo revivía al refrescarse la sesión. Ahora la fusión es
   POR ARTÍCULO: cada artículo trae su propio sello (_a = cuándo entró
   a esa copia) y cada baja deja una LÁPIDA (gone: id → ts de la baja)
   que viaja con la copia. Una baja ya no la deshace ningún re-sello:
   el artículo solo vuelve si se re-agrega DESPUÉS de la lápida.
   Además flushSync (auth.js) relee el servidor antes de escribir y
   reconcilia, así un dispositivo viejo se cura en vez de pisar. */
export let cartTs=+(localStorage.getItem('vg_nuevo_cart_ts')||0)||0;
const asObj=v=>(v&&typeof v==='object'&&!Array.isArray(v))?v:{};
const pruneGone=g=>{const cut=Date.now()-180*24*3600*1000;const ks=Object.keys(g||{}).filter(k=>+g[k]>cut).sort((a,b)=>g[b]-g[a]).slice(0,300);const o={};for(const k of ks)o[k]=+g[k];return o};
export let cartGone=asObj(safeParse(localStorage.getItem('vg_nuevo_cart_gone'),null));
/* Copia «legada» = viene de antes de v25 (sin lápidas guardadas): sus
   artículos reciben como _a el sello de la copia, la mejor estimación
   posible, y la fusión aplica la regla de recencia para ese lado. */
export let cartLegacy=localStorage.getItem('vg_nuevo_cart_gone')===null;
if(cartLegacy)for(const x of cart)if(x&&x.id&&!x._a)x._a=cartTs;
const persistCart=()=>{try{localStorage.setItem('vg_nuevo_cart',JSON.stringify(cart));localStorage.setItem('vg_nuevo_cart_ts',String(cartTs));localStorage.setItem('vg_nuevo_cart_gone',JSON.stringify(cartGone))}catch{}};
export const saveCart=()=>{cartTs=Date.now();cartGone=pruneGone(cartGone);persistCart();dispatchEvent(new CustomEvent('cart'))};
export function addCart(item){if(item.soldout)return;if(!cart.find(x=>x.id===item.id)){const it=slim(item);it._a=Date.now();cart.push(it);/* Analítica (2026-12-30): registrar el agregado al carrito para el embudo del panel; import dinámico para no crear ciclo con analytics.js y fallo silencioso si algo va mal. */import('./analytics.js').then(m=>m.track('add_to_cart',{product_id:item.id||null,product_name:item.title||'',section:item.cuenta?'cuentas':(item.tag||item.categoryLabel||null)})).catch(()=>{})}delete cartGone[item.id];saveCart()}
export function removeCart(id){cartGone[id]=Date.now();cart=cart.filter(x=>x.id!==id);saveCart()}
export function clearCart(){const t=Date.now();for(const x of cart)cartGone[x.id]=t;cart=[];saveCart()}
/* setCart con ts = restaurar una copia SIN re-sellarla como nueva;
   sin ts = mutación local (se sella con Date.now()). Con gone, la
   copia ya es formato v25 y deja de contar como legada. */
export function setCart(items,ts,gone){const seen=new Set();cart=(items||[]).filter(x=>x&&x.id&&!seen.has(x.id)&&seen.add(x.id)).map(slim);cartTs=ts!=null?(+ts||0):Date.now();if(gone!=null){cartGone=asObj(gone);cartLegacy=false}cartGone=pruneGone(cartGone);persistCart();dispatchEvent(new CustomEvent('cart'))}
export let favs=safeParse(localStorage.getItem('vg_nuevo_favs'),[]).map(x=>typeof x==='string'?{id:x,title:x}:slim(x));
export let favsTs=+(localStorage.getItem('vg_nuevo_favs_ts')||0)||0;
export let favsGone=asObj(safeParse(localStorage.getItem('vg_nuevo_favs_gone'),null));
export let favsLegacy=localStorage.getItem('vg_nuevo_favs_gone')===null;
if(favsLegacy)for(const x of favs)if(x&&x.id&&!x._a)x._a=favsTs;
const persistFavs=()=>{try{localStorage.setItem('vg_nuevo_favs',JSON.stringify(favs));localStorage.setItem('vg_nuevo_favs_ts',String(favsTs));localStorage.setItem('vg_nuevo_favs_gone',JSON.stringify(favsGone))}catch{}};
export const isFav=id=>favs.some(x=>x.id===id);
export function toggleFav(item){const id=typeof item==='string'?item:item.id;if(isFav(id)){favsGone[id]=Date.now();favs=favs.filter(x=>x.id!==id)}else{const it=typeof item==='string'?{id,title:id,_a:Date.now()}:slim(item);it._a=Date.now();favs=[...favs,it];delete favsGone[id]}favsTs=Date.now();favsGone=pruneGone(favsGone);persistFavs();dispatchEvent(new CustomEvent('favs'));return isFav(id)}
export function setFavs(items,ts,gone){const seen=new Set();favs=(items||[]).filter(x=>x&&x.id&&!seen.has(x.id)&&seen.add(x.id)).map(x=>typeof x==='string'?{id:x,title:x}:slim(x));favsTs=ts!=null?(+ts||0):Date.now();if(gone!=null){favsGone=asObj(gone);favsLegacy=false}favsGone=pruneGone(favsGone);persistFavs();dispatchEvent(new CustomEvent('favs'))}
export const cartState=()=>({items:cart,ts:cartTs,gone:cartGone,legacy:cartLegacy});
export const favsState=()=>({items:favs,ts:favsTs,gone:favsGone,legacy:favsLegacy});
/* Fusión de dos copias (local y servidor) POR ARTÍCULO:
   - Las lápidas se unen por id con el ts mayor.
   - Si AMBAS copias son legadas (mundo previo a v25, sin lápidas ni
     _a confiables) se mantiene la regla v24: gana la copia completa
     con ts mayor; un lado vacío adopta al otro.
   - Por artículo gana la entrada con _a mayor; se descarta si su _a
     no supera la lápida de su id (la baja manda), o si viene de una
     copia legada y la otra copia —ya v25 y con ts mayor que su _a—
     ya no lo trae (esa copia lo quitó deliberadamente). */
export function mergeSynced(a,b){
 /* Local legado SIN sello (ts 0) pero con artículos: es el estado
    vivo de ESTE dispositivo (el caso exacto de Miguel al llegar el
    arreglo: ya había quitado el Warzone con la tienda vieja y su
    copia local no traía ts). Se sella como el más nuevo al primer
    contacto, como hacía la v24; si no, la relectura de flushSync lo
    fusionaría por artículo contra la copia vieja del servidor y lo
    quitado reviviría. Un local VACÍO no se sella: adopta la del
    servidor (dispositivo nuevo). Esto SOLO aplica al lado local. */
 if(a.legacy&&!a.ts&&a.items.length){const now=Date.now();a={...a,ts:now,items:a.items.map(x=>(+x._a||0)?x:{...x,_a:now})}}
 const gone={};
 for(const s of [a,b])for(const k in (s.gone||{}))gone[k]=Math.max(gone[k]||0,+(s.gone[k]||0)||0);
 if(a.legacy&&b.legacy){
  const win=!a.items.length?b:!b.items.length?a:(b.ts>a.ts?b:a);
  return {items:win.items.slice(),ts:Math.max(a.ts||0,b.ts||0),gone};
 }
 const byId=new Map();
 const consider=(side,other)=>{for(const it of (side.items||[])){if(!it||!it.id)continue;const prev=byId.get(it.id);if(!prev||(+it._a||0)>(+prev.it._a||0))byId.set(it.id,{it,from:side,other})}};
 consider(a,b);consider(b,a);
 const out=[];
 for(const [id,rec] of byId){
  const g=gone[id]||0;
  if(g&&(+rec.it._a||0)<=g)continue;
  if(rec.from.legacy&&!rec.other.legacy&&(rec.other.ts||0)>(+rec.it._a||0)&&!(rec.other.items||[]).some(x=>x.id===id))continue;
  out.push(rec.it);
 }
 return {items:out,ts:Math.max(a.ts||0,b.ts||0),gone};
}
/* Reconcilia el estado LOCAL contra la copia ACTUAL del servidor
   (recién leída con getUser) y devuelve el payload ya curado para
   subir: es la pieza que impide que un dispositivo viejo pise el
   servidor con su copia (auth.js la llama antes de cada subida). */
export function reconcileLocalWith(rc,rf){
 const mc=mergeSynced(cartState(),rc);setCart(mc.items,mc.ts,mc.gone);
 const mf=mergeSynced(favsState(),rf);setFavs(mf.items,mf.ts,mf.gone);
 return {vg_cart:{ts:cartTs,items:cart.slice(),gone:cartGone},vg_favorites:{ts:favsTs,items:favs.slice(),gone:favsGone}};
}
export async function supaCount(t,q){const r=await fetch(`${SUPA}/rest/v1/${t}?${q}`,{headers:{apikey:ANON,Authorization:'Bearer '+ANON,Prefer:'count=exact'}});const total=+((r.headers.get('content-range')||'').split('/')[1]||0);return{rows:await r.json(),total}}
export async function countOnly(t,q){try{const r=await fetch(`${SUPA}/rest/v1/${t}?select=slug&limit=1&${q}`,{headers:{apikey:ANON,Authorization:'Bearer '+ANON,Prefer:'count=exact'}});return +((r.headers.get('content-range')||'').split('/')[1]||0)}catch{return 0}}
/* ===== Buscador general v38: índice local del catálogo completo =====
   Antes el buscador preguntaba al servidor con ilike '%texto%', que
   exige la frase EXACTA y contigua tal como está guardada: con sus
   acentos («piñata»), su puntuación («assassin's creed», «8-bit»,
   «ace combat 7:») y en el mismo orden. Teclear el nombre como lo
   escribe un cliente no encontraba el 41-43% de los juegos, y «gta v»
   no encontraba GTA V (auditoría v38 con datos reales). Ahora el
   índice baja UNA vez por sesión los catálogos activos completos,
   paginando de 1,000 en 1,000 (9,510 cuentas = 10 páginas), y la
   coincidencia es local: sin acentos ni puntuación, por palabras en
   cualquier orden, con numerales romanos/arábigos equivalentes
   (V = 5) y alias de franquicia (gta, cod, rdr, fifa). La descarga es
   perezosa: arranca cuando el cliente enfoca o usa el buscador, y
   mientras tanto el desplegable responde con las consultas de antes. */
const ROMAN={i:'1',ii:'2',iii:'3',iv:'4',v:'5',vi:'6',vii:'7',viii:'8',ix:'9',x:'10'};
const STOPW=new Set(['de','la','el','los','las','un','una','unos','unas','y','e','o','u','en','del','al','of','the','an','a','for','para','con','sin','por']);
/* Abreviaturas de jugador (pedido de Miguel, v38): la forma corta
   suma su expansión como ALTERNATIVA de esa palabra; el resto de
   palabras de la búsqueda sigue filtrando igual, así que «gta v
   premium» no devuelve todo GTA, solo lo que además diga premium.
   Las expansiones van ya normalizadas (minúsculas, sin acentos,
   numerales en dígitos, la «s» posesiva pegada: «assassins»).
   Para agregar un alias nuevo: una línea aquí, forma corta →
   palabras del título canónico. «ac» quedó FUERA a propósito:
   casaría con Ace Combat, ACA NEOGEO y decenas de títulos con
   palabras que empiezan «ac…» (ruido). «gow» va a Gears of War
   porque God of War no existe en Xbox; si un día entra al
   catálogo, hay que revisar ese alias. */
const ALIAS_FABRICA={gta:['grand','theft','auto'],gtav:['grand','theft','auto','5'],gta5:['grand','theft','auto','5'],
 gtavi:['grand','theft','auto','6'],gta6:['grand','theft','auto','6'],gtaonline:['grand','theft','auto','online'],
 cod:['call','duty'],bo6:['black','ops','6'],bo7:['black','ops','7'],mw2:['modern','warfare','2'],mw3:['modern','warfare','3'],
 coldwar:['cold','war'],rdr:['red','dead','redemption'],rdr2:['red','dead','redemption','2'],
 fifa:['fc'],fc24:['fc','24'],fc25:['fc','25'],fc26:['fc','26'],fc27:['fc','27'],
 fifa24:['fc','24'],fifa25:['fc','25'],fifa26:['fc','26'],fifa27:['fc','27'],
 gow:['gears','war'],mk1:['mortal','kombat','1'],mk11:['mortal','kombat','11'],sf6:['street','fighter','6'],
 dbz:['dragon','ball','z'],nfs:['need','for','speed'],bf:['battlefield'],
 re2:['resident','evil','2'],re3:['resident','evil','3'],re4:['resident','evil','4'],
 re7:['resident','evil','7'],re8:['resident','evil','village'],
 d4:['diablo','4'],d2:['destiny','2'],fo4:['fallout','4'],fo76:['fallout','76'],ow2:['overwatch','2']};
export {ALIAS_FABRICA};
/* ALIAS efectivos: arrancan como los de fábrica y se ajustan con
   los cambios guardados en el panel (vg_site_config, clave
   «buscador_alias»): cada clave presente MANDA sobre la de fábrica
   (su expansión la sustituye) y una clave guardada con la lista
   VACÍA borra ese alias de fábrica. Si la base no responde, quedan
   los de fábrica y el buscador funciona como siempre. La carga se
   dispara al calentar el índice de búsqueda (warmSearchIndex),
   que es cuando el cliente empieza a buscar. */
let ALIAS={...ALIAS_FABRICA};
let aliasDbPromise=null;
export function cargarAliasDb(){
 if(aliasDbPromise)return aliasDbPromise;
 aliasDbPromise=siteConfig('buscador_alias').then(cfg=>{
  if(!cfg||typeof cfg!=='object'||Array.isArray(cfg))return;
  const ef={...ALIAS_FABRICA};
  for(const [k,v] of Object.entries(cfg)){
   const key=norm(k);if(!key)continue;
   if(!Array.isArray(v)||!v.length){delete ef[key];continue}
   const words=v.flatMap(w=>norm(w).split(' ')).filter(Boolean);
   if(words.length)ef[key]=words;else delete ef[key];
  }
  ALIAS=ef;
 }).catch(()=>{});
 return aliasDbPromise;
}
export function searchPrep(s){const raw=norm(s);const toks=[];
 for(const t of (raw?raw.split(' '):[])){
  /* El apóstrofo posesivo («Assassin's», «Let's») parte la palabra
     en dos tokens («assassin» + «s»), pero el cliente la teclea
     pegada («assassins», «lets»): se re-pega la «s» suelta al token
     anterior para que ambas formas sean la misma. */
  if(t==='s'&&toks.length)toks[toks.length-1]+='s';
  else toks.push(Object.hasOwn(ROMAN,t)?ROMAN[t]:t);
 }
 return{_n:toks.join(' '),_t:toks}}
/* La consulta se convierte en un plan: grupos de alternativas por
   palabra (cada palabra debe casar; los alias agregan su expansión
   como alternativa) y el conjunto de palabras de ALIAS, que casan
   EXACTAS — si «battlefield» casara por prefijo, «bf» devolvería
   también los «Battlefields» de otros juegos. Las palabras vacías
   («de», «la», «of»…) solo cuentan si no queda otra. */
export function queryPlan(q){
 let toks=searchPrep(q)._t;
 const content=toks.filter(t=>!STOPW.has(t));
 if(content.length)toks=content;
 const exact=new Set();
 const groups=toks.map(t=>{const g=[[t]];if(Object.hasOwn(ALIAS,t)){g.push(ALIAS[t]);for(const x of ALIAS[t])exact.add(x)}return g});
 return{groups,exact};
}
function tokenHit(qt,prep,exact){
 /* Los números y las palabras de alias casan EXACTOS, nunca por
    prefijo: si «1» casara como prefijo de «11», «mk1» devolvería
    Mortal Kombat 11. */
 if(exact||/^\d+$/.test(qt))return prep._t.includes(qt);
 for(const t of prep._t)if(t.startsWith(qt))return true;
 if(qt.length<4)return false;
 /* Subcadena solo si la palabra TERMINA ahí («craft» en
    «minecraft» sí; «battlefield» en «battlefields» no). */
 let i=prep._n.indexOf(qt);
 while(i>=0){const after=prep._n[i+qt.length];if(!after||after<'a'||after>'z')return true;i=prep._n.indexOf(qt,i+1)}
 return false;
}
export function matchSearch(prep,plan){
 if(!plan.groups.length)return false;
 return plan.groups.every(alts=>alts.some(alt=>alt.every(qt=>tokenHit(qt,prep,plan.exact.has(qt)))));
}
let idxPromise=null,idxDone=false;
const IDX_PAGE=1000;
async function fetchAllIdx(t,select,extra){
 const out=[];let off=0;
 for(;;){
  const batch=await Promise.all([0,1,2,3].map(i=>supa(t,`${select}&${extra}&order=slug.asc&limit=${IDX_PAGE}&offset=${off+i*IDX_PAGE}`)));
  let full=true;
  for(const rows of batch){out.push(...rows);if(rows.length<IDX_PAGE)full=false}
  if(!full)return out;
  off+=4*IDX_PAGE;
 }
}
const prepIdx=r=>({...r,...searchPrep(r.title)});
export function warmSearchIndex(){
 if(idxPromise)return idxPromise;
 /* Los alias editados en el panel se cargan en paralelo a la
    descarga del índice: cuando el cliente teclea, queryPlan ya
    lee los efectivos (o los de fábrica si la base no respondió). */
 cargarAliasDb();
 idxPromise=(async()=>{
  const [cod,prod]=await Promise.all([
   fetchAllIdx('vg_xbox_games','select=slug,title,edicion,platform,price,precio_lista,image,generos','status=eq.active'),
   supa('products','select=id,title,category,image,options&active=eq.true&limit=1000').catch(()=>[])]);
  const idx={cod:cod.map(prepIdx),cta:ctaRows,prod:prod.map(prepIdx)};
  idxDone=true;
  return idx;
 })();
 idxPromise.catch(()=>{idxPromise=null});
 return idxPromise;
}
export const searchIndexReady=()=>idxDone;
export function searchIndex(){return warmSearchIndex()}
/* Índice de Xbox Cuentas APARTE (2026-12-29, opción 1 de Miguel
   contra el egress): sus ~9,500 filas (2.6 MB) ya NO bajan con el
   índice general. Se descargan solo cuando el cliente usa el
   buscador global (encabezado o vista de resultados) o entra a la
   sección Xbox Cuentas. Quien espera este índice muestra su estado
   de carga de siempre: nunca un «sin resultados» en falso. */
let ctaPromise=null,ctaDone=false,ctaRows=[];
export function warmCuentasIndex(){
 if(ctaPromise)return ctaPromise;
 ctaPromise=(async()=>{
  const cta=await fetchAllIdx('vg_xbox_tr','select=slug,title,image,venta_mxn,mx,platform','status=eq.active');
  ctaRows=cta.map(prepIdx);
  ctaDone=true;
  return ctaRows;
 })();
 ctaPromise.catch(()=>{ctaPromise=null});
 return ctaPromise;
}
export const cuentasIndexReady=()=>ctaDone;
export function cuentasIndex(){return warmCuentasIndex()}
/* Índice completo (códigos + productos + cuentas ya descargadas)
   para el buscador global: espera a que Cuentas baje también. */
export async function searchIndexFull(){
 const idx=await warmSearchIndex();
 await warmCuentasIndex();
 return {...idx,cta:ctaRows};
}
/* Coincidencias del índice ya ordenadas como las mostraban las
   consultas al servidor: por precio y luego por slug. Único cambio:
   el título EXACTO a la consulta (ya normalizado) va primero — con
   9,510 cuentas, un nombre genérico corto («to a T») quedaba fuera
   de las 200 tarjetas de la vista por puro precio. */
export function runSearch(idx,q){
 const plan=queryPlan(q),qn=searchPrep(q)._n;
 if(!plan.groups.length)return{cod:[],cta:[],prod:[]};
 const hit=r=>matchSearch(r,plan);
 const byPrice=k=>(a,b)=>((a._n===qn?0:1)-(b._n===qn?0:1))||(a[k]-b[k])||(a.slug<b.slug?-1:1);
 return{cod:idx.cod.filter(hit).sort(byPrice('price')),
  cta:idx.cta.filter(hit).sort(byPrice('venta_mxn')),
  prod:idx.prod.filter(hit).sort((a,b)=>(a._n===qn?0:1)-(b._n===qn?0:1))};
}
