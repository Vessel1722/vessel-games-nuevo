import {SUPA,ANON} from './config.js';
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
export const minPrice=p=>{const a=(p.options||[]).map(o=>+o.price).filter(x=>x>0);return a.length?Math.min(...a):0};
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const soldoutStock=s=>/soldout|sin existencia|agotado/i.test(String(s||''))||String(s).trim()==='0';
const isSoldout=p=>soldoutStock(p.stock)||/agotado/i.test(String(p.badge||''));
const EXTRAS={
 gaming:[
  {id:'mlbb',title:'Diamantes Mobile Legends',category:'gaming',image:'https://file.topuplist.com/2026/07/1784711720_OkyjmGwIWQ.png',description:'Recarga por ID + servidor',options:[{name:'706 diamantes',price:225},{name:'2,195 diamantes',price:660},{name:'9,288 diamantes',price:2750}],active:true,sort_order:90},
  {id:'fc27',title:'FC Points FC 27 (Xbox)',category:'gaming',image:'https://drop-assets.ea.com/images/15VqAXZo2fThrwnnfx5cX7/5e8f03989e7dd09e7a150cb0ce784bec/fc-27-ultimate-plus-key-art-16x9.jpg?im=AspectCrop=(16,9),xPosition=0.4354166666666667,yPosition=0.4356481481481482',description:'Código Xbox, canjeas tú mismo en redeem.microsoft.com o en tu consola',options:[{name:'1,050 FC Points',price:185},{name:'2,800 FC Points',price:460},{name:'5,900 FC Points',price:920},{name:'12,000 FC Points',price:1850},{name:'18,500 FC Points',price:2750}],active:true,sort_order:91}],
};
/* Misma fuente que la tienda actual: products (precios vigentes) +
   products_admin (stock/agotados y filas que solo viven ahí) + extras. */
export async function products(cat){
 const adminCats={streaming:['Streaming','Cuentas'],software:['Software'],gaming:['Gaming'],redes:['Redes']}[cat]||[];
 const [db,admin]=await Promise.all([
  supa('products',`select=id,title,category,image,options,badge,description,stock,active,sort_order&category=eq.${cat}&order=sort_order.asc,id.asc&limit=300`),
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
  const enrich=(p,variant='')=>{
   const refill=p.refill||refillOf(p);
   return (p.options||[]).filter(o=>o.price>0).map(o=>{
    const base=o.name.replace(/\s+refill\s*10\s*d[ií]as$/i,'')
     .replace(/\s+(barato|task)$/i,'');
    return {...o,name:variant?variant+' · '+base:base,
     variant:variant||serviceOf(p),refill,
     description:base+' · '+refill};
   });
  };
  const imgByPlatform={};
  for(const p of db)if(p.image&&!imgByPlatform[platformOf(p.title)])imgByPlatform[platformOf(p.title)]=p.image;
  const current=db.filter(p=>p.active!==false&&Number(p.id)>=224)
   .map(p=>({...p,description:cleanDesc(p),refill:refillOf(p),
     image:p.image||imgByPlatform[platformOf(p.title)]||'/pose-redes.webp',
     options:enrich(p),
     badge:/^Refill/.test(refillOf(p))?refillOf(p):''}));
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
   for(const o of enrich(p,variant)){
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
const slim=x=>({id:x.id,slug:x.slug||(/^(cod|cta)-/.test(x.id)?x.id.replace(/^(cod|cta)-/,''):''),title:x.title,price:+x.price||0,list:x.list||null,image:x.image||'',tag:x.tag||'',categoryLabel:x.categoryLabel||'',delivery:x.delivery||'',region:x.region||'',desc:x.desc||'',cuenta:!!x.cuenta,from:!!x.from,fit:x.fit||'',watermark:!!x.watermark,fallbackImage:x.fallbackImage||'',options:x.options||undefined});
export let cart=JSON.parse(localStorage.getItem('vg_nuevo_cart')||'[]');
export const saveCart=()=>{localStorage.setItem('vg_nuevo_cart',JSON.stringify(cart));dispatchEvent(new CustomEvent('cart'))};
export function addCart(item){if(item.soldout)return;if(!cart.find(x=>x.id===item.id))cart.push(slim(item));saveCart()}
export function removeCart(id){cart=cart.filter(x=>x.id!==id);saveCart()}
export function clearCart(){cart=[];saveCart()}
export function setCart(items){const seen=new Set();cart=(items||[]).filter(x=>x&&x.id&&!seen.has(x.id)&&seen.add(x.id)).map(slim);saveCart()}
export let favs=JSON.parse(localStorage.getItem('vg_nuevo_favs')||'[]').map(x=>typeof x==='string'?{id:x,title:x}:slim(x));
export const isFav=id=>favs.some(x=>x.id===id);
export function toggleFav(item){const id=typeof item==='string'?item:item.id;favs=isFav(id)?favs.filter(x=>x.id!==id):[...favs,typeof item==='string'?{id,title:id}:slim(item)];localStorage.setItem('vg_nuevo_favs',JSON.stringify(favs));dispatchEvent(new CustomEvent('favs'));return isFav(id)}
export function setFavs(items){const seen=new Set();favs=(items||[]).filter(x=>x&&x.id&&!seen.has(x.id)&&seen.add(x.id)).map(x=>typeof x==='string'?{id:x,title:x}:slim(x));localStorage.setItem('vg_nuevo_favs',JSON.stringify(favs));dispatchEvent(new CustomEvent('favs'))}
export async function supaCount(t,q){const r=await fetch(`${SUPA}/rest/v1/${t}?${q}`,{headers:{apikey:ANON,Authorization:'Bearer '+ANON,Prefer:'count=exact'}});const total=+((r.headers.get('content-range')||'').split('/')[1]||0);return{rows:await r.json(),total}}
export async function countOnly(t,q){try{const r=await fetch(`${SUPA}/rest/v1/${t}?select=slug&limit=1&${q}`,{headers:{apikey:ANON,Authorization:'Bearer '+ANON,Prefer:'count=exact'}});return +((r.headers.get('content-range')||'').split('/')[1]||0)}catch{return 0}}
