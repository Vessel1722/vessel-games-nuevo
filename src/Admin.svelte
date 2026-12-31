<script>
import {money,img,supa,ALIAS_FABRICA} from './data.js';
import {ACTAS_CAMPOS,ACTAS_GRUPOS} from './actas-data.js';
import {HERO_DEF,TXT_DEF,ENCAB_DEF,OFERTAS_DEF} from './inicio-contenido.js';
import {sb,rpc,cleanPhone,signOut} from './auth.js';
import {initNotify,notifyOnce,playTone,isMuted,setMuted} from './notify.js';
import Chat from './Chat.svelte';
import AnalyticsMap from './AnalyticsMap.svelte';
let {user,profile,onclose,oncuenta}=$props();
let tab=$state('mando'),orders=$state([]),messages=$state([]),busy=$state(true),err=$state(''),ok=$state(''),filter=$state('todos'),q=$state(''),selected=$state(null),proof=$state(''),proofBig=$state(false),deliverText=$state(''),deliveryMethod=$state('manual'),odDesign=$state('A'),odTab=$state('resumen'),odAcc=$state({datos:true,smm:true,comp:false,entrega:true,nota:false,corr:false});
let section=$state('inicio'),rows=$state([]),editQ=$state(''),analytics=$state([]),selId=$state(null),confirmPendiente=$state(null);
const when=v=>v?new Date(v).toLocaleString('es-MX',{dateStyle:'short',timeStyle:'short'}):'';
const today=v=>v&&new Date(v).toDateString()===new Date().toDateString();
/* Historial de cambios del panel (v10): registra guardados y borrados en
   vg_admin_log SOLO si la tabla existe. Cualquier fallo (tabla aún no
   creada, RLS) se traga en silencio: el log NUNCA bloquea un guardado.
   SQL para crearla: mejoras-panel-v10/crear-vg-admin-log.sql */
async function logAdmin(accion,tabla,fila,detalle='',seccion=section){
 try{
  const c=await sb();
  const {error}=await c.from('vg_admin_log').insert({seccion,tabla,accion,fila_id:String(fila??''),usuario:user?.email||profile?.name||'',detalle:String(detalle||'').slice(0,300)});
  if(error)throw error;
 }catch{/* silencio a propósito: sin tabla no hay historial, pero el panel sigue */}
}
let logRows=$state([]),logOff=$state(false);
/* Lote 5 (punto 34): buscador y filtros del Historial (por texto,
   sección y usuario) sobre lo cargado; la carga sube de 200 a 500
   registros para que el filtro tenga con qué trabajar. */
let logQ=$state(''),logSeccion=$state('todas'),logUsuario=$state('todos');
let logSecciones=$derived([...new Set(logRows.map(l=>l.seccion).filter(Boolean))].sort());
let logUsuarios=$derived([...new Set(logRows.map(l=>l.usuario).filter(Boolean))].sort());
let logView=$derived.by(()=>{
 let v=logRows;
 if(logSeccion!=='todas')v=v.filter(l=>l.seccion===logSeccion);
 if(logUsuario!=='todos')v=v.filter(l=>l.usuario===logUsuario);
 const s=logQ.trim().toLowerCase();
 if(s)v=v.filter(l=>[l.accion,l.tabla,l.fila_id,l.detalle,l.usuario].some(x=>String(x||'').toLowerCase().includes(s)));
 return v;
});
async function loadLog(){
 logOff=false;logRows=[];
 try{
  const c=await sb();
  const {data,error}=await c.from('vg_admin_log').select('id,created_at,seccion,tabla,accion,fila_id,usuario,detalle').order('created_at',{ascending:false}).limit(500);
  if(error)throw error;
  logRows=data||[];
 }catch{logOff=true}
}
/* ===== Precios Kinguin (2026-12-20) =====
   Por juego: precio Xbox (precio_lista) y tu precio (price) viven en
   vg_xbox_games — eso sí lo lee la web hoy. El COSTO Kinguin y el link
   directo NO están en ninguna tabla: la corrida ESA los calcula
   (esa_repaso.py: costoBase × 1.16 y url kinguin.net/category/<id>) pero
   nunca los guarda. Esta vista los lee de vg_precios_kinguin SOLO si la
   tabla existe (SQL en panel-precios/crear-vg-precios-kinguin.sql);
   sin tabla, avisa y el botón cae a «Buscar en Kinguin» por nombre,
   igual que hacía repaso-auto.html. Nada de costos inventados. */
let pkRows=$state([]),pkOff=$state(false),pkSinDatos=$state(false),pkConCosto=$state(0),pkFecha=$state(''),pkBusy=$state(false),pkCargado=$state(false),pkQ=$state(''),pkSoloBaratos=$state(false),pkSort=$state('ganancia'),pkError=$state('');
/* Lote 5 (puntos 27–29): la pestaña deja de ser de solo lectura.
   · Editar: corregir el precio de venta (vg_xbox_games.price) y el
     costo Kinguin cargado (vg_precios_kinguin.costo_mxn) por juego,
     con confirmación, verificación de la fila devuelta y registro
     en el Historial, igual que el resto del panel.
   · Ocultos: incluir los juegos con status «hidden» para ver la
     ganancia que dejarían si volvieran (precio − costo cargado).
   · Salud del repaso: la base NO guarda historial de corridas ESA;
     lo único real que se sabe es la fecha del costo más reciente
     cargado (actualizado) y cuántos costos se cargaron en las
     últimas 24 h. Eso es lo que se muestra, sin inventar estados. */
let pkIncluirOcultos=$state(false),pkRecientes=$state(0),pkEditSlug=$state(null),pkEditPrice=$state(''),pkEditCosto=$state(''),pkEditBusy=$state(false),pkEditErr=$state('');
let pkSeq=0;
/* Tope de espera por consulta: si el servidor o el cliente con
   sesión no responden, la carga FALLA a la vista (error + botón de
   reintentar) en vez de quedarse en «Cargando…» para siempre. */
const pkTimeout=(p,ms)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error('sin respuesta tras '+Math.round(ms/1000)+' s')),ms))]);
async function loadPrecios(){
 const mySeq=++pkSeq;
 pkBusy=true;pkOff=false;pkSinDatos=false;pkError='';
 try{
  /* Los JUEGOS se leen por la REST pública (anon), igual que la
     tienda: NO pasan por el cliente con sesión de supabase-js.
     En producción (2026-12-21) la pestaña se quedó en «Cargando…»
     con 0 juegos: la carga entera dependía de ese cliente y una
     consulta suya puede quedarse esperando el candado de auth
     (el deadlock documentado en auth.js) sin resolver ni fallar
     nunca, y el estado quedaba en cargando para siempre. La lista
     es pública (la tienda la lee con la misma llave anon), así
     que sale por REST con paginación estable (orden + slug). */
  let games=[];
  const statusQ=pkIncluirOcultos?'':'&status=eq.active';
  for(let from=0;from<10000;from+=1000){
   const rows=await pkTimeout(supa('vg_xbox_games',`select=slug,title,image,price,precio_lista,platform,status${statusQ}&order=orden.asc,slug.asc&limit=1000&offset=${from}`),20000);
   games=games.concat(rows||[]);
   if(!rows||rows.length<1000)break;
  }
  if(mySeq!==pkSeq)return;
  const mapa=new Map();
  try{
   /* Paginado obligatorio: Supabase devuelve máximo 1,000 filas por
      consulta y la tabla trae ~4,683; sin esto solo casaban los
      primeros 1,000 slugs (352 de 1,622 el 2026-12-20). Los costos
      SÍ van por el cliente con sesión (la tabla es solo-admin por
      RLS), pero con tope de espera: si se cuelga, se avisa con
      pkOff y la lista de juegos se muestra igual. */
   const c=await sb();
   for(let from=0;;from+=1000){
    const {data,error}=await pkTimeout(c.from('vg_precios_kinguin').select('slug,costo_mxn,url_kinguin,kinguin_id,region,actualizado').order('slug').range(from,from+999),25000);
    if(error)throw error;
    for(const r of data||[])mapa.set(r.slug,r);
    if(!data||data.length<1000)break;
   }
   if(!mapa.size)pkSinDatos=true;
  }catch{pkOff=true}
  if(mySeq!==pkSeq)return;
  pkConCosto=0;pkFecha='';pkRecientes=0;
  const hace24h=new Date(Date.now()-864e5).toISOString();
  pkRows=games.map(g=>{const k=mapa.get(g.slug);const costo=k&&k.costo_mxn!=null?Number(k.costo_mxn):null;
   if(k){pkConCosto++;if(k.actualizado&&String(k.actualizado)>pkFecha)pkFecha=String(k.actualizado);if(k.actualizado&&String(k.actualizado)>=hace24h)pkRecientes++}
   return {...g,costo,tieneCosto:!!k,kgUrl:k?.url_kinguin||'',kgRegion:k?.region||'',ganancia:costo==null||Number.isNaN(costo)?null:Math.round((+g.price||0)-costo)}});
  pkCargado=true;
 }catch(e){if(mySeq===pkSeq)pkError='No se pudo cargar la lista de juegos ('+(e.message||'error de red')+'). Revisa tu conexión y reintenta.'}
 finally{if(mySeq===pkSeq)pkBusy=false}
}
const kgSearch=t=>'https://www.kinguin.net/listing?phrase='+encodeURIComponent(t||'')+'&platforms=10,20&hideUnavailable=1&active=1';
/* Corrección de precio/costo desde la propia pestaña (punto 27):
   antes había que ir a Secciones para el precio y el costo cargado
   no se podía corregir en ninguna parte. Cada guardado pide
   confirmación, verifica que la fila devuelta traiga el valor
   exacto (0 filas o valor distinto = error real, patrón del panel)
   y queda en el Historial. Corregir el costo NO corre el repaso:
   solo enmienda el dato cargado; la próxima corrida ESA lo vuelve
   a calcular y puede pisar la corrección, y el aviso lo dice. */
function pkOpenEdit(r){pkEditSlug=r.slug;pkEditPrice=r.price??'';pkEditCosto=r.costo??'';pkEditErr=''}
function pkCloseEdit(){pkEditSlug=null;pkEditErr=''}
async function pkSaveEdit(r){
 const nuevoPrecio=Number(pkEditPrice);
 const nuevoCosto=(pkEditCosto===''||pkEditCosto==null)?null:Number(pkEditCosto);
 pkEditErr='';
 if(Number.isNaN(nuevoPrecio)||nuevoPrecio<0){pkEditErr='El precio de venta no es válido.';return}
 if(nuevoCosto!=null&&(Number.isNaN(nuevoCosto)||nuevoCosto<0)){pkEditErr='El costo Kinguin no es válido.';return}
 const cambiaPrecio=nuevoPrecio!==Number(r.price);
 const cambiaCosto=nuevoCosto!==r.costo;
 if(!cambiaPrecio&&!cambiaCosto){pkCloseEdit();return}
 if(!(await panelConfirm('¿Corregir «'+r.title+'»?\n'+(cambiaPrecio?('· Precio de venta: '+money(r.price)+' → '+money(nuevoPrecio)+'\n'):'')+(cambiaCosto?('· Costo Kinguin cargado: '+(r.costo==null?'sin costo':money(r.costo))+' → '+(nuevoCosto==null?'sin costo':money(nuevoCosto))+'\n'):'')+'El precio nuevo se ve en la tienda al momento; el costo corregido puede cambiar en la próxima corrida ESA.','Sí, corregir')))return;
 pkEditBusy=true;err='';ok='';
 try{
  const c=await sb();
  if(cambiaPrecio){
   const {data,error}=await c.from('vg_xbox_games').update({price:nuevoPrecio}).eq('slug',r.slug).select('slug,price');
   if(error)throw error;
   if(!data?.length||Number(data[0].price)!==nuevoPrecio)throw new Error('Supabase no confirmó el precio nuevo en vg_xbox_games (permiso RLS). No se guardó el precio.');
   logAdmin('corregir precio','vg_xbox_games',r.slug,'Precio '+money(r.price)+' → '+money(nuevoPrecio),'precios');
  }
  if(cambiaCosto){
   const ahora=new Date().toISOString();
   let res;
   if(r.tieneCosto)res=await c.from('vg_precios_kinguin').update({costo_mxn:nuevoCosto,actualizado:ahora}).eq('slug',r.slug).select('slug,costo_mxn');
   else res=await c.from('vg_precios_kinguin').insert({slug:r.slug,costo_mxn:nuevoCosto,actualizado:ahora}).select('slug,costo_mxn');
   if(res.error)throw res.error;
   if(!res.data?.length||(res.data[0].costo_mxn==null?null:Number(res.data[0].costo_mxn))!==nuevoCosto)throw new Error('Supabase no confirmó el costo en vg_precios_kinguin (permiso RLS). No se guardó el costo.');
   logAdmin('corregir costo','vg_precios_kinguin',r.slug,'Costo '+(r.costo==null?'sin costo':money(r.costo))+' → '+(nuevoCosto==null?'sin costo':money(nuevoCosto)),'precios');
  }
  pkRows=pkRows.map(x=>x.slug===r.slug?{...x,price:nuevoPrecio,costo:nuevoCosto,tieneCosto:nuevoCosto!=null||x.tieneCosto,ganancia:nuevoCosto==null?null:Math.round(nuevoPrecio-nuevoCosto)}:x);
  ok='«'+r.title+'» corregido desde Precios.';
  pkCloseEdit();
 }catch(e){pkEditErr=e.message||'No se pudo corregir.'}
 pkEditBusy=false;
}
let pkBaratos=$derived(pkRows.filter(r=>r.ganancia!=null&&r.ganancia>0&&+r.price<=300).length);
let pkView=$derived.by(()=>{
 let v=pkRows;
 if(pkQ.trim()){const s=pkQ.trim().toLowerCase();v=v.filter(r=>String(r.title||'').toLowerCase().includes(s))}
 if(pkSoloBaratos)v=v.filter(r=>r.ganancia!=null&&r.ganancia>0&&+r.price<=300);
 if(pkSort==='ganancia')v=[...v].sort((a,b)=>(b.ganancia??-Infinity)-(a.ganancia??-Infinity));
 else if(pkSort==='precio')v=[...v].sort((a,b)=>(+a.price||0)-(+b.price||0));
 else v=[...v].sort((a,b)=>String(a.title).localeCompare(String(b.title)));
 return v;
});
/* Lote 5 (punto 12): los hilos ya no se quedan en los últimos 500
   mensajes: «Cargar más mensajes» sube el tope de 500 en 500 y el
   buscador filtra hilos por cliente, pedido o texto del mensaje. */
let msgLimit=$state(500),msgQ=$state('');
async function refreshMessages(){
 try{const c=await sb();const {data,error}=await c.from('vg_live_chat_messages').select('id,thread_type,thread_ref,sender_role,sender_name,sender_phone,message,read_by_admin,created_at').order('created_at',{ascending:false}).limit(msgLimit);
  if(!error)messages=data||[]}catch{}
}
async function loadMoreMessages(){msgLimit+=500;await refreshMessages()}
/* ===== Bandeja completa (Lote 3, 2026-12-24) =====
   Pedido de Miguel: la Bandeja no debe quedarse en los últimos 300
   pedidos ni ser de solo lectura. Fuentes reales verificadas contra
   la base el 2026-12-24 (sondeo REST con la llave anon: PostgREST
   confirma qué columnas existen aunque RLS no deje ver las filas):
   · orders.payment_method EXISTE como columna, pero el checkout
     actual no la llena (ni el RPC vg_create_order_v10fixed ni el
     respaldo la traen): el método confiable viaja como texto en la
     PRIMERA línea del delivery_data («Método: BBVA» / «Método:
     Spin by OXXO» / «Método: Binance Pay», etiquetas de
     Checkout.svelte). El filtro lee ese texto y usa la columna
     solo como respaldo; sin ninguna de las dos, «Sin identificar».
   · orders.admin_notes EXISTE y ningún código de la tienda (ni el
     panel del cliente, que pide columnas explícitas) la lee: es la
     nota interna del pedido. orders.notes también existe pero no
     se usa aquí: admin_notes es la columna del admin por nombre y
     por uso (ninguno).
   · El chat de pedido SÍ acepta adjuntos: el RPC
     vg_live_chat_send_v10fixed recibe p_attachment_url en todos
     sus llamados, la lectura devuelve attachment_url y Chat.svelte
     ya lo pinta como «Ver adjunto»; solo faltaba subir el archivo
     (bucket «catalogo», carpeta chat/) y pasar la URL. */
const ORDCOLS='id,created_at,status,total,items,product_title,product_option,customer_name,client_name,customer_phone,client_phone,customer_email,delivery_data,unread_admin,source,payment_method,admin_notes';
const ORD_PAGE=300;
let ordTotal=$state(0),ordBusy=$state(false),pfilter=$state('todos');
async function load(){
 busy=true;err='';
 try{const c=await sb();
  const {data,error,count}=await c.from('orders').select(ORDCOLS,{count:'exact'}).order('created_at',{ascending:false}).limit(ORD_PAGE);
  if(error)throw error;orders=data||[];
  if(count!=null)ordTotal=count;
  await refreshMessages();
  absorbKnown();
  loadMando();
  loadSalud();
  loadTiendaEstado();
 }catch(e){err=e.message}
 busy=false;
}
load();
/* Botón «Actualizar» del menú: recarga pedidos, mensajes y datos
   del panel sin recargar la página. Antes no se veía NINGÚN efecto
   (si no había nada nuevo, parecía que no hacía nada); ahora el
   botón dice «Actualizando…» mientras carga y al terminar deja el
   aviso «✓ Panel actualizado» unos segundos arriba del panel. */
let updBusy=$state(false),updT;
async function actualizar(){if(updBusy)return;updBusy=true;try{await load();if(!err){ok='✓ Panel actualizado: pedidos, mensajes y datos recargados.';clearTimeout(updT);updT=setTimeout(()=>{if(ok.startsWith('✓ Panel actualizado'))ok=''},4500)}}finally{updBusy=false}}
/* ===== Avisos al admin: pedido nuevo y mensaje de cliente =====
   Pedido de Miguel (2026-12-21): que le suene un tono y le salga
   notificación cuando entra un pedido nuevo, y también cuando un
   cliente le escribe. El panel no tenía refresco automático: se
   agrega un polling ligero cada 30 s que relee pedidos y mensajes
   y compara contra la línea base de la primera carga (la primera
   carga NUNCA avisa). Las recargas manuales («Actualizar», guardar
   en Bandeja…) solo absorben lo ya visto en la línea base, sin
   avisar. notifyOnce deduplica contra el Chat montado: si el admin
   tiene el hilo abierto, el mismo mensaje no suena dos veces. */
initNotify();
let sndMuted=$state(isMuted());
function toggleSound(){sndMuted=!sndMuted;setMuted(sndMuted);if(!sndMuted){initNotify();playTone('order')}}
let knownOrders=new Set(),knownClientMsgs=new Set(),pollPrimed=false;
function absorbKnown(){
 for(const o of orders)knownOrders.add(o.id);
 for(const m of messages)if(m.sender_role==='client')knownClientMsgs.add(m.id);
 pollPrimed=true;
}
async function pollAdmin(){
 try{
  const c=await sb();
  const {data,error}=await c.from('orders').select(ORDCOLS).order('created_at',{ascending:false}).limit(ORD_PAGE);
  if(error)throw error;
  const fresh=data||[];
  if(pollPrimed){
   const nuevos=fresh.filter(o=>!knownOrders.has(o.id));
   if(nuevos.length){
    const o=nuevos[0];
    notifyOnce('order-'+o.id,{title:'Vessel Games · Pedido nuevo',kind:'order',
     body:'#'+o.id+' · '+(o.product_title||o.items?.[0]?.title||'Pedido')+' · '+money(o.total)+(nuevos.length>1?(' (+'+(nuevos.length-1)+' más)'):'')});
   }
  }
  /* El refresco trae la primera página, pero NO borra las páginas
     extra que Miguel haya cargado con «Cargar más pedidos»: se
     fusiona por id y se reordena por fecha. */
  const freshIds=new Set(fresh.map(o=>o.id));
  orders=[...fresh,...orders.filter(o=>!freshIds.has(o.id))].sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
  if(orders.length>ordTotal)ordTotal=orders.length;
  await refreshMessages();
  if(pollPrimed){
   const nuevosMsg=messages.filter(m=>m.sender_role==='client'&&!knownClientMsgs.has(m.id));
   if(nuevosMsg.length){
    const m=nuevosMsg[0];
    notifyOnce('msg-'+m.id,{title:'Vessel Games',kind:'msg',
     body:'Nuevo mensaje de '+(m.sender_name||'un cliente')+': '+String(m.message||'').slice(0,80)});
   }
  }
  absorbKnown();
 }catch{/* polling en silencio: un fallo de red no debe pintar error sobre el panel */}
}
$effect(()=>{const iv=setInterval(pollAdmin,30000);return()=>clearInterval(iv)});
/* ===== Mensajes: hilos de pedido y directos =====
   Antes esta pestaña era una lista plana de los últimos mensajes de
   TODOS los hilos mezclados, sin forma de abrir ninguno: por eso
   Miguel veía que le llegaban mensajes de clientes y no los podía
   abrir ni responder, y no existía manera de iniciar un directo sin
   pedido. Ahora los mensajes se agrupan por hilo con el mismo
   esquema de vg_live_chat_messages (thread_type + thread_ref:
   'order' = id del pedido, 'direct' = teléfono del cliente), cada
   hilo se abre con el componente Chat y «Mensaje nuevo» elige un
   cliente registrado de vg_users y abre su directo: el primer envío
   del admin crea el hilo, como manda la regla de Miguel (solo el
   admin inicia; el cliente ve el hilo en su cuenta y responde). */
let msgThread=$state(null),msgNew=$state(false),msgUsers=$state([]),msgUsersQ=$state(''),msgUsersBusy=$state(false),msgUsersErr=$state('');
let threads=$derived.by(()=>{
 const map=new Map();
 for(const m of messages){
  const k=m.thread_type+'|'+m.thread_ref;
  let t=map.get(k);
  if(!t){t={type:m.thread_type,ref:String(m.thread_ref),last:m,unread:0,clientName:''};map.set(k,t)}
  if(String(m.created_at)>String(t.last.created_at))t.last=m;
  if(m.sender_role==='client'){if(!t.clientName)t.clientName=m.sender_name||'';if(!m.read_by_admin)t.unread++}
 }
 return [...map.values()].sort((a,b)=>String(b.last.created_at).localeCompare(String(a.last.created_at)));
});
const threadLabel=t=>{
 if(t.type==='order'){const o=orders.find(x=>String(x.id)===t.ref);return 'Pedido #'+t.ref+(o&&((o.customer_name||o.client_name))?(' · '+(o.customer_name||o.client_name)):'')}
 if(t.type==='direct')return (t.clientName||'Cliente')+' · '+t.ref;
 return t.type+' '+t.ref;
};
/* Hilos visibles según el buscador de Mensajes: casa por la etiqueta
   del hilo (cliente o pedido) o por el texto de cualquier mensaje
   cargado de ese hilo. */
let threadsView=$derived.by(()=>{
 const s=msgQ.trim().toLowerCase();
 if(!s)return threads;
 const conTexto=new Set();
 for(const m of messages)if(String(m.message||'').toLowerCase().includes(s))conTexto.add(m.thread_type+'|'+m.thread_ref);
 return threads.filter(t=>threadLabel(t).toLowerCase().includes(s)||conTexto.has(t.type+'|'+t.ref));
});
async function markRead(t){
 try{const c=await sb();await c.from('vg_live_chat_messages').update({read_by_admin:true}).eq('thread_type',t.type).eq('thread_ref',t.ref).eq('sender_role','client').eq('read_by_admin',false)}catch{}
 messages=messages.map(m=>(m.thread_type===t.type&&String(m.thread_ref)===t.ref&&m.sender_role==='client')?{...m,read_by_admin:true}:m);
}
function openThread(t){msgThread=t;msgNew=false;markRead(t)}
async function loadMsgUsers(){
 msgUsersBusy=true;msgUsersErr='';
 try{const c=await sb();const {data,error}=await c.from('vg_users').select('id,name,email,phone,rol').order('name',{ascending:true}).limit(300);
  if(error)throw error;msgUsers=(data||[]).filter(u=>u.id!==user?.id&&u.rol!=='admin')}
 catch(e){msgUsersErr='No se pudo cargar la lista de clientes ('+(e.message||'error')+').'}
 msgUsersBusy=false;
}
function openNewDirect(u){
 if(!u?.phone)return;
 msgThread={type:'direct',ref:cleanPhone(u.phone),last:null,unread:0,clientName:u.name||''};
 msgNew=false;
}
let msgUsersView=$derived.by(()=>{const s=msgUsersQ.trim().toLowerCase();if(!s)return msgUsers;return msgUsers.filter(u=>[u.name,u.email,u.phone].some(v=>String(v||'').toLowerCase().includes(s)))});
/* ===== Usuarios (2026-12-24) =====
   Pestaña nueva pedida por Miguel: lista completa de clientes con
   buscador y paginación (la única lista que había era la de
   «Mensaje nuevo», tope 300 y sin ficha), ficha por cliente con sus
   pedidos, su saldo de tokens y sus referidos, gestión de
   administradores y ajuste de tokens con motivo y registro.
   Fuentes reales verificadas contra la base el 2026-12-24:
   · vg_users: id, name, email, phone, rol, is_admin, referral_code,
     referred_by (uuid de quien lo refirió), total_purchases, tokens,
     created_at. NO hay columna de bloqueo (blocked/status no
     existen) ni nada en el login o la tienda lo revisaría: bloquear
     queda como pendiente de base, sin botón simulado (ver ficha).
   · El saldo de tokens vive en vg_token_wallet.balance — es lo que
     lee el RPC vg_mi_wallet que usa Mi cuenta — y los movimientos
     en vg_token_tx (cantidad, amount, type, description, motivo).
     No existe RPC de ajuste para admin: se escribe directo en las
     tablas verificando las filas devueltas, como el resto del panel.
   · Referidos: vg_users.referred_by y la tabla referrals
     (referrer_user_id, referred_user_id, referral_code).
   · Pedidos: orders trae user_id, pero el checkout no siempre lo
     llena (su respaldo inserta sin user_id), así que la ficha cruza
     por user_id O correo O teléfono, como hace la Bandeja al buscar.
   OJO con el trigger vg_users_protege_rol: revierte EN SILENCIO los
   cambios de rol/is_admin hechos por un no-admin. Por eso dar o
   quitar admin verifica que la fila devuelta traiga los valores
   pedidos; si la base lo revirtió, se muestra el error real. */
const U_PAGE=100;
let uRows=$state([]),uTotal=$state(0),uQ=$state(''),uBusy=$state(false),uErr=$state(''),uLoaded=$state(false),uMore=$state(false);
let uSel=$state(null),uDetailBusy=$state(false),uDetailErr=$state(''),uOrders=$state([]),uWallet=$state(null),uTx=$state([]),uReferrer=$state(null),uReferred=$state([]),uRefRows=$state([]);
let adminCount=$state(0),admBusy=$state(false);
let uSaldos=$state({});
/* Saldos reales de tokens (vg_token_wallet) de los usuarios listados,
   para verlos en la lista sin abrir cada ficha (pedido de Miguel
   2026-12-30: «no se cuantos tienen mis clientes»). */
async function cargarSaldos(rows){
 if(!rows||!rows.length)return;
 try{const c=await sb();const {data:w,error}=await c.from('vg_token_wallet').select('user_id,balance').in('user_id',rows.map(x=>x.id));
  if(!error&&w){const m={...uSaldos};for(const r of w)m[r.user_id]=Number(r.balance||0);uSaldos=m}}catch{/* si falla, la lista muestra 0 y la ficha sigue mandando */}
}
/* Reseñas de clientes (reconstruido 2026-12-30: el sistema no se migró
   a la tienda nueva). Viven en orders con source='recommendation'; el
   cliente las deja con la RPC vg_dejar_resena y aquí se publican
   (status 'validado', como en el panel viejo) o se dejan pendientes /
   no publicadas. La portada lee las validadas con vg_resenas_publicas. */
let rvRows=$state([]),rvBusy=$state(false),rvErr=$state(''),rvLoaded=$state(false),rvBusyId=$state(null);
const rvPend=$derived(rvRows.filter(r=>r.status==='pendiente').length);
const rvItem=r=>(Array.isArray(r.items)&&r.items[0])||{};
/* Publicada = 'validado' o 'entregado': la RPC pública y la lectura de
   respaldo de la tienda vieja cuentan ambos como aprobados (las
   reseñas viejas de Salvador están en 'entregado' y sí salen en la
   portada; verificado 2026-12-30 contra vg_resenas_publicas). */
const rvPublicada=r=>r.status==='validado'||r.status==='entregado';
async function loadResenas(){
 if(rvBusy)return;rvBusy=true;rvErr='';
 try{const c=await sb();const {data,error}=await c.from('orders').select('id,created_at,status,items,total').eq('source','recommendation').order('created_at',{ascending:false}).limit(100);
  if(error)throw error;rvRows=data||[];rvLoaded=true;
 }catch(e){rvErr='No se pudieron cargar las reseñas ('+(e.message||'error')+').'}
 rvBusy=false;
}
async function resenaStatus(r,st){
 if(rvBusyId)return;
 const nombre=rvItem(r).customer||'el cliente';
 if(st==='cancelado'&&!(await panelConfirm('¿No publicar la reseña de '+nombre+'? Queda guardada como cancelada y no sale en la portada.','Sí, no publicar')))return;
 rvBusyId=r.id;rvErr='';
 try{const c=await sb();const {data,error}=await c.from('orders').update({status:st}).eq('id',r.id).select('id,status');
  if(error)throw error;
  if(!data?.length)throw new Error('Supabase no actualizó la reseña (permiso RLS). No se movió nada.');
  rvRows=rvRows.map(x=>x.id===r.id?{...x,status:st}:x);
  logAdmin(st==='validado'?'publicar reseña':st==='cancelado'?'no publicar reseña':'reseña a pendiente','orders',r.id,(rvItem(r).service||'reseña')+' · '+nombre,'resenas');
  ok=st==='validado'?'Reseña publicada: ya sale en la portada.':st==='cancelado'?'Reseña marcada como no publicada.':'Reseña de vuelta en pendientes.';
 }catch(e){rvErr=e.message||'No se pudo cambiar la reseña.'}
 rvBusyId=null;
}
loadResenas();
let tokAmt=$state(''),tokMotivo=$state(''),tokBusy=$state(false);
let blkBusy=$state(false),delBusy=$state(false);
const esAdminU=u=>!!u&&(u.rol==='admin'||u.is_admin===true);
const uName=u=>u?.name||u?.email||'Cliente';
async function loadAdminCount(){
 try{const c=await sb();const {data,error}=await c.from('vg_users').select('id').or('rol.eq.admin,is_admin.eq.true');
  if(!error)adminCount=(data||[]).length}catch{/* si falla, la guarda de último admin usa la lista cargada */}
}
async function loadUsers(reset=false){
 if(uBusy)return;
 uBusy=true;uErr='';
 const from=reset?0:uRows.length;
 try{
  const c=await sb();
  let query=c.from('vg_users').select('id,name,email,phone,rol,is_admin,bloqueado,referral_code,referred_by,total_purchases,tokens,created_at',{count:'exact'}).order('created_at',{ascending:false}).range(from,from+U_PAGE-1);
  const s=uQ.trim().replace(/[%_,()]/g,' ').trim();
  if(s)query=query.or(`name.ilike.%${s}%,email.ilike.%${s}%,phone.ilike.%${s}%`);
  const {data,error,count}=await query;
  if(error)throw error;
  uRows=reset?(data||[]):[...uRows,...(data||[])];
  cargarSaldos(data||[]);
  if(count!=null)uTotal=count;
  uMore=uRows.length<uTotal;
  uLoaded=true;
  loadAdminCount();
 }catch(e){uErr='No se pudo cargar la lista de usuarios ('+(e.message||'error')+').'}
 uBusy=false;
}
async function openUser(u){
 uSel=u;uDetailErr='';uOrders=[];uWallet=null;uTx=[];uReferrer=null;uReferred=[];uRefRows=[];tokAmt='';tokMotivo='';
 uDetailBusy=true;
 try{
  const c=await sb();
  const parts=[`user_id.eq.${u.id}`];
  if(u.email)parts.push(`customer_email.eq.${u.email}`);
  const ph=cleanPhone(u.phone||'');
  if(ph){parts.push(`customer_phone.eq.${ph}`,`client_phone.eq.${ph}`)}
  const [w,t,o,ref,refs,rt]=await Promise.allSettled([
   c.from('vg_token_wallet').select('id,user_id,balance,updated_at').eq('user_id',u.id).maybeSingle(),
   c.from('vg_token_tx').select('id,cantidad,amount,type,description,motivo,created_at').eq('user_id',u.id).order('created_at',{ascending:false}).limit(25),
   c.from('orders').select('id,created_at,status,total,items,product_title,product_option,customer_name,client_name,customer_phone,client_phone,customer_email,delivery_data,unread_admin,source,user_id').or(parts.join(',')).order('created_at',{ascending:false}).limit(100),
   u.referred_by?c.from('vg_users').select('id,name,email').eq('id',u.referred_by).maybeSingle():Promise.resolve({data:null}),
   c.from('vg_users').select('id,name,email,created_at').eq('referred_by',u.id).order('created_at',{ascending:false}).limit(100),
   c.from('referrals').select('id,referral_code,referred_user_id,created_at').eq('referrer_user_id',u.id).order('created_at',{ascending:false}).limit(100)
  ]);
  if(w.status==='fulfilled'&&!w.value.error)uWallet=w.value.data||null;
  if(t.status==='fulfilled'&&!t.value.error)uTx=t.value.data||[];
  if(o.status==='fulfilled'&&!o.value.error)uOrders=o.value.data||[];
  else if(o.status==='fulfilled'&&o.value.error)uDetailErr='Sus pedidos no se pudieron cargar ('+o.value.error.message+').';
  if(ref.status==='fulfilled'&&!ref.value.error)uReferrer=ref.value.data||null;
  if(refs.status==='fulfilled'&&!refs.value.error)uReferred=refs.value.data||[];
  if(rt.status==='fulfilled'&&!rt.value.error)uRefRows=rt.value.data||[];
 }catch(e){uDetailErr='No se pudo cargar la ficha ('+(e.message||'error')+').'}
 uDetailBusy=false;
}
async function setAdmin(u,make){
 if(admBusy)return;
 if(!make&&u.id===user?.id){uDetailErr='No puedes quitarte a ti mismo el acceso de administrador.';return}
 if(!make&&adminCount<=1){uDetailErr='Debe quedar al menos un administrador: primero da acceso a otra persona.';return}
 const quien=uName(u)+(u.email?' ('+u.email+')':'');
 if(!(await panelConfirm(make
  ?'¿Dar acceso de ADMINISTRADOR a '+quien+'?\n\nPodrá entrar al panel, editar precios y secciones, ver pedidos y mensajes. Úsalo solo para personas de tu confianza.'
  :'¿Quitar el acceso de administrador a '+quien+'?\n\nYa no podrá entrar al panel; su cuenta de cliente sigue igual.',make?'Sí, dar acceso':'Sí, quitar acceso')))return;
 admBusy=true;uDetailErr='';err='';ok='';
 try{
  const c=await sb();
  const {data,error}=await c.from('vg_users').update({rol:make?'admin':'cliente',is_admin:make}).eq('id',u.id).select('id,rol,is_admin');
  if(error)throw error;
  /* Verificación contra el trigger que revierte en silencio: la fila
     devuelta debe traer EXACTAMENTE los valores pedidos. */
  const row=(data||[])[0];
  if(!row)throw new Error('Supabase no actualizó ninguna fila (permiso RLS). No se cambió nada.');
  if(esAdminU(row)!==make)throw new Error('La base no aplicó el cambio de administrador (quedó como estaba). No se cambió nada; puede ser el candado anti-promoción de vg_users si tu sesión no fue reconocida como admin.');
  uRows=uRows.map(x=>x.id===u.id?{...x,rol:row.rol,is_admin:row.is_admin}:x);
  if(uSel?.id===u.id)uSel={...uSel,rol:row.rol,is_admin:row.is_admin};
  ok=(make?'Acceso de administrador dado a ':'Acceso de administrador quitado a ')+quien+'.';
  logAdmin(make?'dar admin':'quitar admin','vg_users',u.id,quien,'usuarios');
  loadAdminCount();
 }catch(e){uDetailErr=e.message||'No se pudo cambiar el acceso de administrador.'}
 admBusy=false;
}
async function setBloqueo(u,make){
 if(blkBusy)return;
 if(make&&esAdminU(u)){uDetailErr='Es una cuenta administradora: quítale el acceso de administrador antes de bloquearla.';return}
 const quien=uName(u)+(u.email?' ('+u.email+')':'');
 if(!(await panelConfirm(make
  ?'¿Bloquear a '+quien+'?\n\nNo podrá hacer pedidos (la base los rechaza) y al entrar se le cerrará la sesión con aviso. Sus datos, tokens e historial se conservan y puedes desbloquearla cuando quieras.'
  :'¿Desbloquear a '+quien+'?\n\nVolverá a poder entrar y comprar normalmente.',make?'Sí, bloquear':'Sí, desbloquear')))return;
 blkBusy=true;uDetailErr='';err='';ok='';
 try{
  const c=await sb();
  const {data,error}=await c.from('vg_users').update({bloqueado:make}).eq('id',u.id).select('id,bloqueado');
  if(error)throw error;
  const row=(data||[])[0];
  if(!row)throw new Error('Supabase no actualizó ninguna fila (permiso RLS). No se cambió nada.');
  if(row.bloqueado!==make)throw new Error('La base no aplicó el cambio de bloqueo (quedó como estaba). No se cambió nada.');
  uRows=uRows.map(x=>x.id===u.id?{...x,bloqueado:row.bloqueado}:x);
  if(uSel?.id===u.id)uSel={...uSel,bloqueado:row.bloqueado};
  ok=(make?'Cuenta bloqueada: ':'Cuenta desbloqueada: ')+quien+'.';
  logAdmin(make?'bloquear cuenta':'desbloquear cuenta','vg_users',u.id,quien,'usuarios');
 }catch(e){uDetailErr=e.message||'No se pudo cambiar el bloqueo.'}
 blkBusy=false;
}
async function eliminarUsuario(u){
 if(delBusy)return;
 if(u.id===user?.id){uDetailErr='No puedes eliminar tu propia cuenta.';return}
 const quien=uName(u)+(u.email?' ('+u.email+')':'');
 if(!(await panelConfirm('¿ELIMINAR para siempre a '+quien+'?\n\nSe borra su acceso, su perfil, su billetera de tokens y sus pedidos no entregados. No se puede deshacer.\n\nSi tiene pedidos entregados, la base lo impide y solo podrás bloquearla.','Sí, eliminar')))return;
 delBusy=true;uDetailErr='';err='';ok='';
 try{
  const c=await sb();
  const {data,error}=await c.rpc('vg_admin_eliminar_usuario',{p_user_id:u.id});
  if(error)throw error;
  uRows=uRows.filter(x=>x.id!==u.id);uTotal=Math.max(0,uTotal-1);
  if(uSel?.id===u.id)uSel=null;
  ok='Cuenta eliminada: '+quien+(data?.pedidos_borrados?' · pedidos borrados: '+data.pedidos_borrados:'')+'.';
 }catch(e){uDetailErr=(e.message||'No se pudo eliminar la cuenta.')}
 delBusy=false;
}
async function adjustTokens(dir){
 const u=uSel;if(!u||tokBusy)return;
 const amt=Math.floor(Math.abs(Number(tokAmt)));
 if(!amt||Number.isNaN(amt)){uDetailErr='Escribe cuántos tokens quieres '+(dir>0?'sumar':'restar')+'.';return}
 const motivo=tokMotivo.trim();
 if(motivo.length<3){uDetailErr='Escribe el motivo del ajuste (queda registrado en el historial del cliente y del panel).';return}
 const actual=Number(uWallet?.balance??0);
 const delta=dir>0?amt:-amt;
 const nuevo=actual+delta;
 /* La guarda es contra RESTAR por debajo de cero. Antes miraba solo
    el saldo resultante y bloqueaba también las SUMAS en cuentas con
    saldo ya negativo (la del propio admin, −197,286.25): ni siquiera
    se podía corregir sumando, y el aviso decía «resta» en una suma
    (auditoría 2026-12-29). */
 if(dir<0&&nuevo<0){uDetailErr='Esa resta dejaría el saldo en negativo: el cliente tiene '+actual+' tokens.';return}
 if(!(await panelConfirm((dir>0?'¿Sumar ':'¿Restar ')+amt+' tokens a '+uName(u)+''+(u.email?' ('+u.email+')':'')+'?\n\nMotivo: '+motivo+'\nSaldo: '+actual+' → '+nuevo+' tokens.',dir>0?'Sí, sumar':'Sí, restar')))return;
 tokBusy=true;uDetailErr='';err='';ok='';
 try{
  const c=await sb();
  let walletRow=uWallet;
  if(walletRow){
   const {data,error}=await c.from('vg_token_wallet').update({balance:nuevo}).eq('user_id',u.id).select('id,user_id,balance,updated_at');
   if(error)throw error;
   if(!data?.length)throw new Error('Supabase no actualizó la billetera (permiso RLS). No se movió ningún token.');
   if(Number(data[0].balance)!==nuevo)throw new Error('La billetera devolvió otro saldo ('+data[0].balance+') y no el pedido ('+nuevo+'). Revisa la ficha antes de reintentar.');
   walletRow=data[0];
  }else{
   const {data,error}=await c.from('vg_token_wallet').insert({user_id:u.id,balance:nuevo}).select('id,user_id,balance,updated_at');
   if(error)throw error;
   if(!data?.length)throw new Error('Supabase no creó la billetera (permiso RLS). No se movió ningún token.');
   walletRow=data[0];
  }
  uWallet=walletRow;
  /* El movimiento en vg_token_tx es el historial que ve el cliente
     en su cuenta: si esta escritura falla, el saldo SÍ cambió y se
     avisa tal cual, sin fingir que el movimiento quedó guardado. */
  let txOk=true,txErr='';
  try{
   const {data,error}=await c.from('vg_token_tx').insert({user_id:u.id,cantidad:delta,amount:Math.abs(delta),type:'ajuste_admin',description:motivo,motivo}).select('id');
   if(error)throw error;
   if(!data?.length)throw new Error('sin filas devueltas');
  }catch(e){txOk=false;txErr=e.message||'error'}
  ok='Saldo de '+uName(u)+' actualizado: '+actual+' → '+nuevo+' tokens ('+(delta>0?'+':'')+delta+').'+(txOk?' Movimiento registrado en su historial.':' OJO: el movimiento NO quedó en su historial de tokens ('+txErr+').');
  uSaldos={...uSaldos,[u.id]:nuevo};
  logAdmin(delta>0?'sumar tokens':'restar tokens','vg_token_wallet',u.id,(delta>0?'+':'')+delta+' tokens · '+motivo+' · saldo '+actual+' → '+nuevo,'usuarios');
  tokAmt='';tokMotivo='';
  try{const {data}=await c.from('vg_token_tx').select('id,cantidad,amount,type,description,motivo,created_at').eq('user_id',u.id).order('created_at',{ascending:false}).limit(25);if(data)uTx=data}catch{}
 }catch(e){uDetailErr=e.message||'No se pudo ajustar el saldo.'}
 tokBusy=false;
}
/* Método de entrega de un pedido: vive como marcador dentro de
   delivery_data (smmturk_delivery_method=…); el marcador guardado
   manda siempre. Sin marcador: un pedido de Redes (trae bloque
   SMMTURK del checkout) nace en «smmturk» — el envío automático
   está encendido — y cualquier otro pedido nace «manual». Miguel
   puede pasar un pedido de Redes a Manual con el selector y
   «Guardar método de entrega» ANTES de pasarlo a proceso, y así
   lo entrega él a mano sin que el sistema envíe nada. */
const methodOf=o=>{const m=(String(o.delivery_data||'').match(/smmturk_delivery_method=(\w+)/)||[])[1];if(m)return m;return /SMMTURK:/.test(String(o.delivery_data||''))?'smmturk':'manual'};
const methodLabel={manual:'Manual',kinguin:'API Kinguin',smmturk:'SMMTurk'};
let pedidosHoy=$derived(orders.filter(o=>today(o.created_at)).length);
/* Ingresos de hoy: pedidos de hoy ya pagados (proceso = pago verificado)
   o entregados; pendiente y cancelado no cuentan como ingreso. */
let ingresosHoy=$derived(orders.filter(o=>(o.status==='proceso'||o.status==='entregado')&&today(o.created_at)).reduce((a,o)=>a+ +o.total,0));
let pendientes=$derived(orders.filter(o=>o.status==='pendiente').length);
let sinLeer=$derived(messages.filter(m=>m.sender_role==='client'&&!m.read_by_admin).length);
/* Pendientes por tipo de entrega: lo que falta atender (pendiente o en
   proceso) agrupado por el método guardado en cada pedido. */
let porEntrega=$derived(['manual','kinguin','smmturk'].map(m=>({m,label:methodLabel[m],n:orders.filter(o=>(o.status==='pendiente'||o.status==='proceso')&&methodOf(o)===m).length})));
/* Mini gráfica de Mando: ingresos (proceso + entregado) por día de
   los pedidos cargados, últimos 7 días. Solo presentación. */
let mandoDias=$derived.by(()=>{const out=[];const now=new Date();for(let i=6;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-i);const key=d.toDateString();const v=orders.filter(o=>(o.status==='proceso'||o.status==='entregado')&&new Date(o.created_at).toDateString()===key).reduce((a,o)=>a+(+o.total||0),0);out.push({label:['dom','lun','mar','mié','jue','vie','sáb'][d.getDay()],v})}return out});
let mandoDiasMax=$derived(Math.max(1,...mandoDias.map(x=>x.v)));
/* ===== Mando completo (2026-12-30): día contra ayer, salud de la
   tienda y alertas de acción. Fuentes reales de la base compartida:
   · ESA: el panel no ve el script; su rastro es el lote de
     updated_at en vg_xbox_games (la corrida escribe decenas de
     filas en segundos) + el conteo de activos.
   · Egress de Supabase: la facturación NO vive en la base ni la
     expone su API al panel; se muestra el último dato conocido
     con su fecha (constante a mano, NUNCA un número inventado).
   · Canje pendiente: vg_token_redemptions en estado 'solicitada'.
   · Stock bajo: products.stock SOLO cuando trae un número (hoy
     casi ningún producto lo usa: vacío = disponible); la alerta
     lee ese campo y saldrá el día que se llene en el panel. */
const SALUD_EGRESS={pct:27,fecha:'29 dic'};
let salud=$state(null);
const edadTxt=ts=>{const s=Math.max(0,(Date.now()-new Date(ts).getTime())/1000);if(s<3600)return Math.max(1,Math.floor(s/60))+' min';if(s<86400){const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h+' h'+(m?' '+m+' min':'')}const d=Math.floor(s/86400);return d+(d===1?' día':' días')};
const horaTxt=ts=>new Date(ts).toLocaleString('es-MX',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
async function loadSalud(){
 try{
  const c=await sb();const out={canjes:[],stockBajo:[]};
  const {data:ult}=await c.from('vg_xbox_games').select('updated_at').order('updated_at',{ascending:false}).limit(1);
  if(ult?.[0]?.updated_at){out.esaHora=ult[0].updated_at;const desde=new Date(new Date(ult[0].updated_at).getTime()-15*60000).toISOString();
   const {count:lote}=await c.from('vg_xbox_games').select('slug',{count:'exact',head:true}).gte('updated_at',desde);out.esaLote=lote;
   const {count:act}=await c.from('vg_xbox_games').select('slug',{count:'exact',head:true}).eq('status','active');out.activos=act;}
  const {data:cj}=await c.from('vg_token_redemptions').select('id,reward_nombre,costo,cliente_nombre,created_at').eq('estado','solicitada').order('created_at',{ascending:true}).limit(3);
  out.canjes=cj||[];
  const {data:vp}=await c.from('orders').select('id,created_at,status,total,items,customer_name,client_name,customer_phone,client_phone,customer_email,delivery_data,product_title').in('status',['pendiente','proceso']).order('created_at',{ascending:true}).limit(1);
  out.viejoPedido=vp?.[0]||null;
  const {data:vm}=await c.from('vg_live_chat_messages').select('id,created_at,thread_type,thread_ref,sender_name').eq('sender_role','client').eq('read_by_admin',false).order('created_at',{ascending:true}).limit(1);
  out.viejoMsg=vm?.[0]||null;
  const {data:pr}=await c.from('products').select('id,title,stock,category').eq('active',true).not('stock','is',null).limit(300);
  out.stockBajo=(pr||[]).map(p=>({title:p.title,n:parseInt(String(p.stock).trim(),10)})).filter(p=>p.n===1||p.n===2);
  salud=out;
 }catch{salud={canjes:[],stockBajo:[]}}
}
/* Día contra ayer y lo más vendido hoy (de los pedidos cargados). */
let ingresosAyer=$derived(orders.filter(o=>(o.status==='proceso'||o.status==='entregado')&&new Date(o.created_at).toDateString()===(()=>{const d=new Date();d.setDate(d.getDate()-1);return d.toDateString()})()).reduce((a,o)=>a+(+o.total||0),0));
let deltaHoy=$derived.by(()=>{if(ingresosAyer<=0)return ingresosHoy>0?{t:'▲ ayer no hubo ventas',c:'up'}:null;const p=Math.round((ingresosHoy-ingresosAyer)/ingresosAyer*100);return p===0?{t:'＝ igual que ayer',c:''}:{t:(p>0?'▲ ':'▼ ')+Math.abs(p)+'% vs ayer',c:p>0?'up':'down'}});
let topHoy=$derived.by(()=>{const mp=new Map(),ms=new Map();for(const o of orders){if(!((o.status==='proceso'||o.status==='entregado')&&today(o.created_at)))continue;for(const it of o.items||[]){const k=it.title||'—';mp.set(k,(mp.get(k)||0)+1);const s=secDeItem(it);ms.set(s,(ms.get(s)||0)+1)}}const t1=[...mp.entries()].sort((a,b)=>b[1]-a[1])[0],t2=[...ms.entries()].sort((a,b)=>b[1]-a[1])[0];return t1?{producto:t1[0],np:t1[1],seccion:t2?.[0]||'—'}:null});
/* ===== Lote 2 (2026-12-24): ganancia visible y proveedores =====
   Pedido de Miguel: ver la ganancia, no solo lo que entra, y el
   saldo/seguimiento de SMMTurk sin salir del panel. Fuentes REALES,
   verificadas contra la base el 2026-12-24:
   · El único costo guardado por juego es vg_precios_kinguin.costo_mxn
     (la corrida ESA), la misma tabla que lee la pestaña Precios; es
     solo-admin por RLS y se lee con la sesión (sb()), paginada y con
     tope de espera, igual que loadPrecios. Sin tabla o sin fila para
     el juego, el costo es «sin registro» y la ganancia NO se estima.
   · Un pedido liga a su juego por el id del artículo: el checkout
     guarda items [{id,title,option,price}] y los códigos Xbox van
     con id «cod-<slug>» (así lo revalida el propio Checkout); el
     slug es la llave de vg_precios_kinguin.
   · Saldo/estado/refill/cancel de SMMTurk van por el endpoint que
     ya usa el panel, POST /api/smmturk-order con el JWT de la
     sesión admin (el endpoint verifica is_admin y reenvía la
     respuesta del proveedor tal cual): balance sin parámetros;
     status/refill/cancel con order = id de orden de SMMTurk, que
     vive anotado en el delivery_data del pedido (smmturk_order_id).
   · Saldo Kinguin ESA: NO se construye. La llave ESA no vive en
     ningún endpoint de Vercel (decisión de Miguel: no meterla a
     Vercel; vive solo en el conector de Muse) y el navegador no
     tiene forma segura de consultarla. Queda documentado en el
     reporte del lote con la alternativa (acción nueva reutilizando
     una función existente + la llave puesta por Miguel en Vercel). */
const slugCod=x=>{const id=String(x?.id||'');return id.startsWith('cod-')?id.slice(4):''};
let costoMap=$state(null),costoOff=$state(false),costoBusy=false;
async function loadCostos(){
 if(costoMap||costoBusy)return costoMap;
 costoBusy=true;
 try{
  const c=await sb();const mapa=new Map();
  for(let from=0;;from+=1000){
   const {data,error}=await pkTimeout(c.from('vg_precios_kinguin').select('slug,costo_mxn').order('slug').range(from,from+999),25000);
   if(error)throw error;
   for(const r of data||[])if(r.costo_mxn!=null&&!Number.isNaN(Number(r.costo_mxn)))mapa.set(r.slug,Number(r.costo_mxn));
   if(!data||data.length<1000)break;
  }
  if(!mapa.size)costoOff=true;
  costoMap=mapa;
 }catch{costoOff=true;costoMap=new Map()}
 costoBusy=false;
 return costoMap;
}
/* Ganancia de UN pedido: suma solo los artículos en código con
   costo cargado. venta = lo cobrado por esos artículos; el resto
   del pedido queda fuera y se reporta como sin costo. */
function profitOf(o,mapa){
 let costo=0,venta=0,nCod=0,nCosto=0;
 for(const x of o?.items||[]){
  const s=slugCod(x);if(!s)continue;nCod++;
  const cst=mapa?mapa.get(s):undefined;
  if(cst==null)continue;
  nCosto++;costo+=cst;venta+=+x.price||0;
 }
 return {nCod,nCosto,costo,venta,ganancia:venta-costo};
}
/* Ingresos del periodo: se consultan aparte de la Bandeja (que
   solo carga 300 pedidos) trayendo los pedidos desde el inicio de
   la semana o del mes — lo que empiece antes — y se agregan en el
   cliente. «Pagado» = proceso o entregado, la misma regla que
   ingresosHoy; pendiente y cancelado no cuentan como ingreso. */
let mandoStats=$state(null),mandoBusy=$state(false),mandoErr=$state('');
async function loadMando(){
 if(mandoBusy)return;mandoBusy=true;mandoErr='';
 try{
  const mapa=await loadCostos();
  const c=await sb();
  const now=new Date();
  const iniMes=new Date(now.getFullYear(),now.getMonth(),1);
  const lunes=new Date(now.getFullYear(),now.getMonth(),now.getDate()-((now.getDay()+6)%7));
  const desde=lunes<iniMes?lunes:iniMes;
  const {data,error}=await c.from('orders').select('id,created_at,status,total,items').gte('created_at',desde.toISOString()).order('created_at',{ascending:false}).limit(3000);
  if(error)throw error;
  const pagado=o=>o.status==='proceso'||o.status==='entregado';
  const agg=lim=>{
   let ing=0,gan=0,ventaCod=0,sinCosto=0,nPed=0;
   for(const o of data||[]){
    if(new Date(o.created_at)<lim||!pagado(o))continue;
    nPed++;ing+=+o.total||0;
    const p=profitOf(o,mapa);
    gan+=p.ganancia;ventaCod+=p.venta;sinCosto+=(+o.total||0)-p.venta;
   }
   return {ing,gan,ventaCod,sinCosto,nPed};
  };
  mandoStats={semana:agg(lunes),mes:agg(iniMes)};
 }catch(e){mandoErr='No se pudieron cargar los ingresos del periodo ('+(e.message||'error')+').'}
 mandoBusy=false;
}
/* --- SMMTurk por el endpoint del panel (mismo contrato que
   enviarRedesAuto): POST JSON + Bearer de la sesión; el endpoint
   responde {ok,data} con la respuesta del proveedor o {ok:false,
   error} con el error real, y eso es lo que se muestra. --- */
/* conTiempo: si una promesa no resuelve en ms, se corta con un error
   visible. Sin esto, una sesión atorada o un fetch colgado dejaban la
   tarjeta «Consultando…» para siempre (o el clic parecía no hacer
   nada). Con el corte, SIEMPRE hay saldo o error en pantalla. */
const conTiempo=(p,ms,msg)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error(msg)),ms))]);
async function smmCall(payload){
 const c=await sb();
 const {data:{session}}=await conTiempo(c.auth.getSession(),15000,'La sesión tardó demasiado en leerse (15 s). Vuelve a entrar al panel e inténtalo de nuevo.');
 if(!session?.access_token)throw new Error('sin sesión válida: vuelve a entrar al panel.');
 const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),25000);
 let r,txt;
 try{
  r=await fetch('/api/smmturk-order',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify(payload),signal:ctl.signal});
  txt=await r.text();
 }catch(e){
  throw new Error(e?.name==='AbortError'?'SMMTurk no respondió en 25 s (tiempo agotado). Revisa tu conexión e inténtalo de nuevo.':('No se pudo contactar el endpoint del panel: '+(e.message||e)));
 }finally{clearTimeout(t)}
 let j=null;try{j=JSON.parse(txt)}catch{}
 if(!j)throw new Error('El endpoint /api/smmturk-order respondió HTTP '+r.status+' sin JSON: «'+String(txt||'').slice(0,120)+'». Puede que la función no esté desplegada en este proyecto.');
 if(!r.ok||!j.ok)throw new Error(j.error||('HTTP '+r.status));
 return j.data;
}
let smmSaldo=$state(null),smmSaldoBusy=$state(false),smmSaldoErr=$state('');
async function loadSmmSaldo(){
 if(smmSaldoBusy)return;smmSaldoBusy=true;smmSaldoErr='';
 try{const d=await smmCall({action:'balance'});
  smmSaldo=d&&d.balance!=null?(String(d.balance)+' '+(d.currency||'')).trim():('Respuesta sin saldo: '+JSON.stringify(d).slice(0,140));
 }catch(e){smmSaldoErr=e.message||'No se pudo consultar el saldo.'}
 finally{smmSaldoBusy=false}
}
/* Bloques SMMTURK del delivery_data, con el mismo parseo que hace
   el endpoint: servicio, cantidad, estado anotado y el id de orden
   del proveedor cuando el envío ya ocurrió. */
function smmBlocksOf(o){
 const t=String(o?.delivery_data||'');const out=[];const re=/SMMTURK:\s*service\s+(\d+)\s*·\s*qty\s+(\d+)/g;let m;
 while((m=re.exec(t))){
  const nx=t.indexOf('SMMTURK:',m.index+1);const region=t.slice(m.index,nx===-1?t.length:nx);
  const oid=(/smmturk_order_id=(\d+)/.exec(region)||[])[1];
  const st=(/smmturk_status=(\w+)/.exec(region)||[])[1];
  out.push({service:+m[1],qty:+m[2],oid:oid?+oid:null,estadoLocal:st||''});
 }
 return out;
}
let smmTrack=$state({});
const smmSet=(oid,patch)=>{smmTrack={...smmTrack,[oid]:{...(smmTrack[oid]||{}),...patch}}};
async function smmStatus(b){
 if(!b.oid)return;smmSet(b.oid,{busy:true,err:''});
 try{const d=await smmCall({action:'status',order:b.oid});
  smmSet(b.oid,{busy:false,estado:(d&&d.status)||'(sin estado)',detalle:d?('Cobro del proveedor: '+(d.charge??'—')+' '+(d.currency||'')+' · Empezó en: '+(d.start_count??'—')+' · Restan: '+(d.remains??'—')):'',msg:''});
 }catch(e){smmSet(b.oid,{busy:false,err:e.message||'No se pudo consultar el estado.'})}
}
async function smmAccion(b,accion){
 if(!b.oid)return;
 const esRefill=accion==='refill';
 if(!(await panelConfirm(esRefill
  ?'¿Pedir REFILL a SMMTurk para la orden '+b.oid+' (servicio '+b.service+')?\n\nSMMTurk repone lo caído según su garantía y puede crear una orden de refill nueva. El pedido de Vessel Games no cambia.'
  :'¿CANCELAR la orden '+b.oid+' en SMMTurk (servicio '+b.service+')?\n\nSMMTurk detiene el envío y devuelve lo no entregado según sus reglas. Esto NO cambia el estado del pedido en Vessel Games.',esRefill?'Sí, pedir refill':'Sí, cancelar la orden')))return;
 smmSet(b.oid,{busy:true,err:''});
 try{const d=await smmCall({action:accion,order:b.oid});
  const msg=esRefill
   ?(d&&d.refill?'Refill aceptado por SMMTurk: nueva orden #'+d.refill:'SMMTurk respondió: '+JSON.stringify(d).slice(0,160))
   :(d&&d.success===true?'Cancelación aceptada por SMMTurk.':'SMMTurk respondió: '+JSON.stringify(d).slice(0,160));
  smmSet(b.oid,{busy:false,msg});
  logAdmin(esRefill?'refill SMMTurk':'cancelar SMMTurk','orders',selected?.id,'orden SMMTurk '+b.oid+' · servicio '+b.service,'bandeja');
  if(!esRefill)smmStatus(b);
 }catch(e){smmSet(b.oid,{busy:false,err:e.message||'SMMTurk no respondió.'})}
}
let smmBlocks=$derived(selected?smmBlocksOf(selected):[]);
let selProfit=$derived(selected?profitOf(selected,costoMap):null);
let selCod=$derived((selected?.items||[]).map(x=>({x,slug:slugCod(x)})).filter(y=>y.slug));
/* Datos de entrega del pedido como filas etiqueta: valor (diseño
   E): el delivery_data crudo se parte por saltos de línea o por
   « / » y cada parte por su primer «:» o «=». */
function ddRowsOf(o){const partes=(o?.delivery_data||'').split(/\n|\s\/\s/).map(s=>s.trim()).filter(Boolean);return partes.map(p=>{const idx=[p.indexOf(':'),p.indexOf('=')].filter(x=>x>0);if(!idx.length)return{label:'',value:p};const i=Math.min(...idx);return{label:p.slice(0,i).trim(),value:p.slice(i+1).trim()}})}
let ddRows=$derived(selected?ddRowsOf(selected):[]);
/* Vistas de la Bandeja (2026-12-25): E dos paneles (elegida por
   Miguel) + G tipo correo, H tarjetas completas e I cola de
   trabajo, pensadas para revisar y entregar más rápido. La vista
   se recuerda en este equipo. */
let bjView=$state('M'),aPinOpen=$state(false),aStepManual=$state(null);
/* Diseño del detalle del pedido: variantes para que Miguel elija
   (2026-12-30). '0' = actual, '1' = Columnas, '2' = Pasos, '3' = Chat. */
let detDesign=$state('0'),detStep=$state(1),detMore=$state(false);
detDesign='3';try{localStorage.setItem('vg_det_design','3')}catch{}
function setDetDesign(v){detDesign=v;detStep=1;detMore=false;try{localStorage.setItem('vg_det_design',v)}catch{}}
let aPaso=$derived(aStepManual ?? (selected?.status==='pendiente'?'1':selected?.status==='proceso'?'2':'3'));
try{const v0=localStorage.getItem('vg_bj_view');if(v0==='M'||v0==='E'||v0==='J'||v0==='K'||v0==='L'||v0==='A'||v0==='I')bjView=v0}catch{}
/* En móvil la Bandeja abre SIEMPRE en la vista A · WhatsApp
   (la que eligió Miguel): las demás vistas y sus filas de
   botones son de PC; en el teléfono solo enredaban y no se
   entendía nada (su queja del 2026-12-30). */
try{if(typeof window!=='undefined'&&window.innerWidth<=900)bjView='A'}catch{}
/* Miguel 2026-12-30 (noche): «deja mejora la opcion de chat y consola,
   y quita todo lo demas» — en PC la Bandeja es SOLO Consola y el
   detalle SOLO «3 · Chat»; las demas vistas/variantes ya no salen.
   En movil se respeta la A (linea de arriba). */
try{if(typeof window!=='undefined'&&window.innerWidth>900)bjView='L'}catch{}
function setBjView(v){bjView=v;try{localStorage.setItem('vg_bj_view',v)}catch{};if(v==='M'||v==='A')cargarPlantillas();if(v==='A'&&!selected&&visibleOrders.length&&typeof window!=='undefined'&&window.innerWidth>900)openOrder(visibleOrders[0]);if(v==='I'){colaIdx=0;if(colaActual)openOrder(colaActual)}}
function quickStatus(o,st){openOrder(o);setStatus(st)}
/* Cola de trabajo (vista I): pendientes del más viejo al más nuevo. */
let colaIdx=$state(0);
let cola=$derived(orders.filter(o=>o.status==='pendiente').slice().sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)));
let colaActual=$derived(cola.length?cola[Math.min(colaIdx,cola.length-1)]:null);
function saltarCola(){if(!cola.length)return;colaIdx=Math.min(colaIdx+1,cola.length-1);if(colaActual)openOrder(colaActual)}
async function entregarYSiguiente(){if(!colaActual)return;await deliver();await new Promise(r=>setTimeout(r,450));if(colaActual)openOrder(colaActual)}
/* Vista H (tarjetas completas): estado por pedido. */
let hText=$state({}),hChat=$state({}),hProof=$state({}),hLightbox=$state('');
let mMenu=$state(null),mChat=$state({});
async function verComprobanteH(o){try{const c=await sb();const {data}=await c.from('orders').select('proof_data_url,proof_file_name').eq('id',o.id).maybeSingle();if(data?.proof_data_url)hProof[o.id]=data.proof_data_url}catch{}}
function entregarH(o){openOrder(o);deliverText=hText[o.id]||'';deliver()}
function metodoH(o,m){openOrder(o);deliveryMethod=m;saveDeliveryMethod()};
let dfilter=$state('todos');
function matchQ(o){
 if(!q.trim())return true;const s=q.trim().toLowerCase().replace(/^#/,'');
 return String(o.id)===s||[o.customer_name,o.client_name,o.customer_email,o.customer_phone,o.client_phone,o.product_title].some(v=>String(v||'').toLowerCase().includes(s))||(o.items||[]).some(x=>String(x.title||'').toLowerCase().includes(s));
}
/* Método de pago de un pedido: primero la columna payment_method
   si trae algo (pedidos viejos), y si no, la línea «Método: …» con
   la que el checkout abre el delivery_data. Las etiquetas reales
   del checkout son «BBVA», «Spin by OXXO» y «Binance Pay». */
function payMethodOf(o){
 const col=String(o?.payment_method||'');
 const txt=(String(o?.delivery_data||'').match(/Método:\s*([^\n]+)/)||[])[1]||'';
 const s=(col||txt).toLowerCase();
 if(/bbva/.test(s))return 'BBVA';
 if(/binance/.test(s))return 'Binance';
 if(/oxxo|spin/.test(s))return 'OXXO';
 return 'Sin identificar';
}
let visibleOrders=$derived(orders.filter(o=>(filter==='todos'||o.status===filter)&&(dfilter==='todos'||methodOf(o)===dfilter)&&(pfilter==='todos'||payMethodOf(o)===pfilter)&&matchQ(o)));
/* «Cargar más pedidos»: trae la siguiente página DESPUÉS de los ya
   cargados y la agrega sin duplicar (por si el refresco de 30 s ya
   metió alguno). El total sale del conteo exacto de la consulta. */
async function loadMoreOrders(){
 if(ordBusy||(ordTotal&&orders.length>=ordTotal))return;
 ordBusy=true;err='';
 try{
  const c=await sb();
  const {data,error,count}=await c.from('orders').select(ORDCOLS,{count:'exact'}).order('created_at',{ascending:false}).range(orders.length,orders.length+ORD_PAGE-1);
  if(error)throw error;
  if(count!=null)ordTotal=count;
  const ids=new Set(orders.map(o=>o.id));
  orders=[...orders,...(data||[]).filter(o=>!ids.has(o.id))];
 }catch(e){err='No se pudieron cargar más pedidos ('+(e.message||'error')+').'}
 ordBusy=false;
}
/* Exportar a CSV lo que la Bandeja está mostrando (con los filtros
   y la búsqueda actuales y las páginas cargadas): es la lista para
   la contabilidad de Miguel. Se genera en su navegador, sin tocar
   la base. */
function exportCSV(){
 const rows=visibleOrders;
 if(!rows.length){err='No hay pedidos visibles para exportar: ajusta los filtros o carga más pedidos.';return}
 err='';
 const esc=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
 const head=['Folio','Fecha','Cliente','Teléfono','Correo','Producto','Total','Estado','Método de pago','Método de entrega'];
 const lines=rows.map(o=>[o.id,new Date(o.created_at).toLocaleString('es-MX'),o.customer_name||o.client_name||'',o.customer_phone||o.client_phone||'',o.customer_email||'',(o.items?.length?o.items.map(x=>x.title+(x.option?' ('+x.option+')':'')).join(' + '):(o.product_title||'')),o.total??'',o.status||'',payMethodOf(o),methodLabel[methodOf(o)]||methodOf(o)].map(esc).join(','));
 const csv='\uFEFF'+head.map(esc).join(',')+'\n'+lines.join('\n');
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 a.download='pedidos-vessel-games.csv';a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),4000);
 ok='CSV descargado con '+rows.length+' pedidos (los visibles con los filtros actuales).';
}
let noteText=$state(''),noteBusy=$state(false),noteErr=$state(''),noteOk=$state('');
let corrMode=$state(false),corr=$state(null),corrBusy=$state(false),corrErr=$state('');
async function openOrder(o){selected=o;proof='';proofBig=false;odTab='resumen';detStep=1;detMore=false;cargarPlantillas();deliveryMethod=methodOf(o);smmTrack={};loadCostos();
 noteText=o.admin_notes||'';noteErr='';noteOk='';corrMode=false;corr=null;corrErr='';
 try{const c=await sb();const {data}=await c.from('orders').select('proof_data_url,proof_file_name').eq('id',o.id).maybeSingle();proof=data?.proof_data_url||''}catch{}}
/* Nota interna del pedido (columna admin_notes): la guarda el
   panel y SOLO la lee el panel — el panel del cliente pide las
   columnas de sus pedidos una por una y admin_notes no está entre
   ellas, así que el cliente nunca la ve en la tienda. Guardado
   verificado como el resto: la fila devuelta debe traer la nota
   exacta; si no, se muestra el error y no se finge el guardado. */
async function saveNote(){
 if(!selected||noteBusy)return;noteBusy=true;noteErr='';noteOk='';
 try{
  const c=await sb();
  const val=noteText.trim();
  const {data,error}=await c.from('orders').update({admin_notes:val||null}).eq('id',selected.id).select('id,admin_notes').single();
  if(error)throw error;
  if(!data||String(data.admin_notes||'')!==val)throw new Error('Supabase no devolvió la nota tal como se escribió. Revisa el pedido antes de reintentar.');
  selected={...selected,admin_notes:data.admin_notes};
  orders=orders.map(o=>o.id===selected.id?{...o,admin_notes:data.admin_notes}:o);
  noteOk='Nota interna guardada. Solo la ve el panel.';
  logAdmin('nota interna','orders',selected.id,val.slice(0,120),'bandeja');
 }catch(e){noteErr=e.message||'No se pudo guardar la nota interna.'}
 noteBusy=false;
}
/* Corrección de un pedido mal capturado: total, producto/título,
   opción y datos de entrega. El título y la opción también viven
   en items[0] (de ahí los leen la lista y Mi cuenta), así que se
   sincronizan en el mismo guardado. Solo se manda lo que cambió,
   la confirmación lista los cambios (y advierte si el pedido ya
   está entregado) y el Historial registra el antes → después. */
function openCorr(){
 if(!selected)return;
 corr={total:selected.total??'',title:selected.product_title||selected.items?.[0]?.title||'',option:selected.product_option||selected.items?.[0]?.option||'',delivery:String(selected.delivery_data||'')};
 corrErr='';corrMode=true;
}
async function saveCorrection(){
 if(!selected||!corr||corrBusy)return;
 const total=Number(corr.total);
 if(Number.isNaN(total)||total<0){corrErr='El total debe ser un número válido (0 o más).';return}
 const patch={},cambios=[];
 if(total!==Number(selected.total)){patch.total=total;cambios.push('total: '+money(selected.total)+' → '+money(total))}
 const nt=corr.title.trim();
 if(nt&&nt!==(selected.product_title||'')){patch.product_title=nt;cambios.push('producto: «'+(selected.product_title||'—')+'» → «'+nt+'»')}
 const nop=corr.option.trim();
 if(nop!==(selected.product_option||'')){patch.product_option=nop;cambios.push('opción: «'+(selected.product_option||'—')+'» → «'+(nop||'—')+'»')}
 if(corr.delivery!==String(selected.delivery_data||'')){patch.delivery_data=corr.delivery;cambios.push('datos de entrega actualizados')}
 if(patch.product_title!==undefined||patch.product_option!==undefined){
  if(Array.isArray(selected.items)&&selected.items.length)patch.items=selected.items.map((x,i)=>i===0?{...x,title:patch.product_title??x.title,option:patch.product_option??x.option}:x);
 }
 if(!cambios.length){corrErr='No cambiaste nada: ajusta algún campo antes de guardar.';return}
 if(!(await panelConfirm('¿Corregir el pedido #'+selected.id+'?\n\n'+cambios.join('\n')+(selected.status==='entregado'?'\n\nOJO: este pedido ya está ENTREGADO. La corrección cambia lo que se ve de un pedido ya cerrado.':''),'Sí, corregir')))return;
 corrBusy=true;corrErr='';err='';ok='';
 try{
  const c=await sb();
  const {data,error}=await c.from('orders').update(patch).eq('id',selected.id).select().single();
  if(error)throw error;
  if(!data)throw new Error('Supabase no devolvió el pedido corregido. No se sabe si se guardó: recarga el pedido antes de reintentar.');
  if(patch.total!==undefined&&Number(data.total)!==patch.total)throw new Error('El total devuelto ('+data.total+') no coincide con el corregido ('+patch.total+'). Revisa el pedido.');
  if(patch.product_title!==undefined&&data.product_title!==patch.product_title)throw new Error('El título devuelto no coincide con el corregido. Revisa el pedido.');
  selected={...selected,...data};
  orders=orders.map(o=>o.id===data.id?{...o,...data}:o);
  deliveryMethod=methodOf(selected);
  ok='Pedido #'+selected.id+' corregido: '+cambios.join(' · ');
  logAdmin('corregir','orders',selected.id,cambios.join(' · '),'bandeja');
  corrMode=false;corr=null;
 }catch(e){corrErr=e.message||'No se pudo corregir el pedido.'}
 corrBusy=false;
}
async function updateOrder(patch){
 const c=await sb();const {data,error}=await c.from('orders').update(patch).eq('id',selected.id).select().single();
 if(error){err=error.message;return false}selected={...selected,...data};orders=orders.map(o=>o.id===data.id?{...o,...data}:o);ok='Pedido actualizado.';
 logAdmin('actualizar','orders',data.id,patch.status?'Estado → '+patch.status:patch.delivery_data?'Método de entrega guardado':'','bandeja');
 return true;
}
/* Diálogo de confirmación PROPIO del panel (reemplaza al confirm()
   nativo en el paso a proceso): el 2026-12-25 el confirm() nativo no
   apareció nunca en el Chrome de Miguel al dar «Pago verificado →
   Proceso» en el pedido #134 — el clic moría en silencio porque el
   único paso previo es `if(!confirm(...)) return;` y un navegador que
   suprime los diálogos devuelve false sin mostrar nada. Un diálogo
   DOM no se puede suprimir y funciona igual en PC y móvil. */
function panelConfirm(texto,okLabel='Sí, continuar'){
 return new Promise(res=>{confirmPendiente={texto,okLabel,res}});
}
function resolverConfirm(v){const c=confirmPendiente;confirmPendiente=null;if(c)c.res(v)}
/* Vista previa de diseños del detalle de pedido (A/B/C): Miguel
   elige por letra; el elegido queda y el conmutador se retira. */
function setOdDesign(d){odDesign=d;try{localStorage.setItem('vg_od_design',d)}catch{}}
try{const d0=localStorage.getItem('vg_od_design');if(d0==='A'||d0==='B'||d0==='C')odDesign=d0}catch{}
/* Mensajes precargados para el chat del pedido (2026-12-25, pedido
   de Miguel): chips que dejan el texto puesto en la caja del chat
   sin enviarlo solo. La lista vive en vg_site_config (clave
   chat_plantillas), editable desde el mismo detalle del pedido;
   sin fila en la base se usan las de fábrica. */
const PLANTILLAS_DEF=['Pedido recibido ✅ Estamos verificando tu pago.','Su pedido está en proceso.','Tu pedido ya fue entregado ✅ ¡Gracias por tu compra!','¿Me confirmas el dato de entrega (ID o link), por favor?','En un momento te atendemos.'];
let plantillas=$state([...PLANTILLAS_DEF]),plantillasEdit=$state(false),plantillasText=$state(''),plantillasMsg=$state(''),chatPreset=$state(null);
function usarPlantilla(t){chatPreset={msg:t,n:Date.now()}}
async function cargarPlantillas(){try{const v=await cfgLoad('chat_plantillas');if(Array.isArray(v)){const limpias=v.filter(x=>typeof x==='string'&&x.trim());if(limpias.length)plantillas=limpias}}catch{}}
async function guardarPlantillas(){
 const out=plantillasText.split('\n').map(s=>s.trim()).filter(Boolean);
 if(!out.length){plantillasMsg='Deja al menos un mensaje en la lista.';return}
 try{await cfgSave('chat_plantillas',out,'Mensajes precargados del chat: '+out.length+' mensajes');plantillas=out;plantillasEdit=false;plantillasMsg='Mensajes guardados: ya salen como chips junto al chat.'}
 catch(e){plantillasMsg='No se pudo guardar: '+(e.message||'error')}
}
async function setStatus(status){
 if(status==='proceso'){
  /* Redes con envío automático (v45): pasar a «proceso» ES la
     autorización de Miguel — con su clic, el pedido de Redes se
     envía solo a SMMTurk. El aviso lo dice explícito para que
     nunca pase por accidente; si el método de entrega del pedido
     quedó en manual/kinguin, no se envía y el aviso es el normal. */
  const dd=String(selected?.delivery_data||'');
  const esRedesAuto=/SMMTURK:/.test(dd)&&/smmturk_status=pending/.test(dd)&&methodOf(selected)==='smmturk';
  if(!(await panelConfirm(esRedesAuto
   ?'¿Ya verificaste el comprobante de pago? Al pasar a proceso, este pedido de Redes se enviará AUTOMÁTICAMENTE a SMMTurk.'
   :'¿Ya verificaste el comprobante de pago?',esRedesAuto?'Sí, pasar a proceso y enviar':'Sí, pasar a proceso')))return;
 }
 const hecho=await updateOrder({status,unread_admin:false});
 if(status==='proceso'&&hecho)await enviarRedesAuto();
}
/* Dispara el endpoint de envío tras la autorización (proceso).
   El endpoint re-verifica en Supabase que el pedido esté en
   proceso antes de enviar; si algo falla, el pedido queda en
   proceso con el envío pendiente y aquí se avisa, nunca se
   marca enviado a mano. */
async function enviarRedesAuto(){
 const dd=String(selected?.delivery_data||'');
 if(!/SMMTURK:/.test(dd)||!/smmturk_status=pending/.test(dd))return;
 if(methodOf(selected)!=='smmturk')return;
 try{
  const c=await sb();const {data:{session}}=await c.auth.getSession();
  if(!session?.access_token){err='Redes: sin sesión válida; el pedido quedó en proceso con el envío pendiente.';return}
  const r=await fetch('/api/smmturk-order',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify({action:'add',order_id:selected.id})});
  const j=await r.json().catch(()=>null);
  if(j?.ok){const oid=(j.resultados||[]).find(x=>x.smmturk_order_id)?.smmturk_order_id;ok='Pedido en proceso y enviado a SMMTurk'+(oid?' (orden '+oid+')':'')+'.'}
  else{err='El pedido quedó en proceso, pero el envío a SMMTurk quedó pendiente: '+((j&&j.error)||('HTTP '+r.status))}
  await load();selected=orders.find(o=>o.id===selected.id)||selected;
 }catch(e){err='El pedido quedó en proceso; el envío a SMMTurk no respondió y quedó pendiente.'}
}
async function saveDelivery(){
 const base=String(selected.delivery_data||'').replace(/smmturk_delivery_method=\w+\n?/,'');
 await updateOrder({delivery_data:'smmturk_delivery_method='+deliveryMethod+'\n'+base});
}
async function deliver(){
 if(!deliverText.trim())return;busy=true;err='';
 /* Lote 5 (punto 33): la entrega también queda en el Historial.
    Antes deliver() no se anotaba y no había forma de rastrear
    quién entregó qué desde el panel. Se registra el pedido, el
    producto y un extracto corto de lo entregado. */
 const detalleEntrega=((selected.product_title||selected.items?.[0]?.title||'Pedido')+' · '+deliverText.trim().slice(0,80));
 try{await rpc('vg_deliver_order_v17',{p_order_id:selected.id,p_message:deliverText.trim()});ok='Entrega enviada y pedido marcado entregado.';logAdmin('entregar','orders',selected.id,detalleEntrega,'bandeja');deliverText='';await load();selected=orders.find(o=>o.id===selected.id)||selected}
 catch(e){
  try{await rpc('vg_live_chat_send_v10fixed',{p_thread_type:'order',p_thread_ref:String(selected.id),p_sender_role:'admin',p_sender_name:'Vessel Games',p_sender_phone:null,p_message:deliverText.trim(),p_attachment_url:null});await updateOrder({status:'entregado'});logAdmin('entregar','orders',selected.id,detalleEntrega,'bandeja');deliverText=''}
  catch{err=e.message||'No se pudo entregar.'}
 }
 busy=false;
}
/* ===== Secciones v11 (2026-12-20) =====
   Antes los editores vivían en un <select> poco visible y «productos»
   era UN editor genérico que mezclaba las 4 categorías de products en
   80 filas sin orden, con las etiquetas = nombre crudo de la columna
   en inglés (title, category, sort_order…) y campos gigantes. Miguel
   no encontraba sus editores de Xbox Cuentas / códigos «ni ninguna
   sección». Ahora: selector visible de botones con nombre y
   descripción en español, un editor por sección real de la tienda,
   cada uno contra la MISMA tabla que su sección lee, etiquetas en
   español y campos de tamaño normal (CSS .sec-* en app.css).
   Fortnite NO tiene editor: su tienda se alimenta sola de la API
   pública diaria (fortnite-api.com) y no vive en la base; la pestaña
   lo explica en vez de inventar una fuente. */
const F=(k,label,type='text',extra={})=>({k,label,type,...extra});
const ESTADO_SEL={type:'select',options:[['active','Activo'],['inactive','Inactivo']]};
const prodEditor=(label,cat,desc,hint)=>({label,desc,hint,table:'products',select:'id,title,category,image,options,badge,description,stock,active,sort_order',search:'title',where:['category',cat],orderBy:'sort_order',active:'active',optionsEditor:true,sub:r=>'products · '+r.category+' · fila #'+r.id,fields:[F('title','Título'),F('image','Imagen (URL)'),F('badge','Etiqueta'),F('description','Descripción','textarea',{wide:1}),F('stock','Existencia'),F('sort_order','Orden','number')]});
const editors={
 /* Frente v13: el editor de Inicio ya NO filtra solo tipo=cinta.
    Muestra y edita TODAS las filas de vg_inicio_contenido (todos los
    tipos que existan), porque es la tabla completa del contenido del
    frente. Lo que el Inicio lee hoy de la tabla es la cinta
    (tipo «cinta»); las láminas del carrusel NO viven aquí: sus
    textos son fijos en la sección y sus precios salen de su fuente
    (oferta hero vigente y Game Pass, que tiene su propio editor). */
 inicio:{label:'Inicio · Frente completo',desc:'Todo el contenido editable del frente (vg_inicio_contenido): la cinta y cualquier otra fila guardada.',table:'vg_inicio_contenido',select:'id,tipo,titulo,orden,activo',search:'titulo',orderBy:'orden',active:'activo',activeLabel:'Visible',sub:r=>(r.tipo||'sin tipo')+' · posición '+(r.orden??''),fields:[F('tipo','Tipo'),F('titulo','Texto','text',{wide:1}),F('orden','Orden','number')],hint:'El Inicio lee de esta tabla las filas activas de tipo «cinta» para la cinta que corre bajo el carrusel; cualquier fila de la tabla se puede editar aquí. La oferta del carrusel (GTA VI / Office) se edita en «Oferta hero», los textos del frente en «Textos del frente» y Game Pass en su propio editor.'},
 xbox:{label:'Xbox · Códigos',desc:'Juegos en código One / Series que vende la sección Xbox.',table:'vg_xbox_games',select:'slug,title,image,price,precio_lista,platform,status,generos,orden',search:'title',key:'slug',orderBy:'orden',sub:r=>(r.platform||'')+' · '+(r.slug||''),fields:[F('title','Título'),F('image','Imagen (URL)'),F('price','Precio (MXN)','number'),F('precio_lista','Precio de lista (MXN)','number'),F('platform','Plataforma'),F('status','Estado','select',{options:ESTADO_SEL.options}),F('generos','Géneros'),F('orden','Orden','number')]},
 cuentas:{label:'Xbox Cuentas',desc:'Juegos en cuenta nueva (México vs Turquía).',table:'vg_xbox_tr',select:'slug,title,image,venta_mxn,platform,status',search:'title',key:'slug',sub:r=>(r.platform||'')+' · '+(r.slug||''),fields:[F('title','Título'),F('image','Imagen (URL)'),F('venta_mxn','Precio de venta (MXN)','number'),F('platform','Plataforma'),F('status','Estado','select',{options:ESTADO_SEL.options})]},
 streaming:prodEditor('Streaming','streaming','Series, películas y música (products, categoría streaming).'),
 software:prodEditor('Software','software','Programas y suscripciones (products, categoría software).'),
 redes:prodEditor('Redes sociales','redes','Seguidores, likes y vistas (products, categoría redes).','OJO con el campo Descripción en Redes: trae mezclados el texto para el cliente y los datos internos del proveedor (SMMTURK: servicio, refill) que la tienda lee de ahí. Edítalo solo si sabes qué parte es cuál; título, imagen, etiqueta, existencia, orden y variantes no traen ese riesgo.'),
 coins:prodEditor('COINS · Paquetes','gaming','Paquetes de diamantes y monedas (products, categoría gaming).','Ojo: Mobile Legends y FC Points tienen paquetes de respaldo escritos en el código de la tienda; ese respaldo SOLO se usa si aquí no existe una fila con ese título. Si la fila existe aquí, manda esta.'),
 temporadas:{label:'COINS · Temporadas',desc:'El banner y la temporada vigente de cada moneda.',table:'vg_coins_temporadas',select:'*',search:'juego',active:'activo',sub:r=>(r.juego||'')+(r.etiqueta?' · '+r.etiqueta:''),fields:[F('juego','Juego'),F('temporada','Temporada'),F('etiqueta','Etiqueta'),F('imagen','Imagen del banner (URL)'),F('inicio','Inicio','date'),F('fin','Fin','date')],hint:'La imagen es el arte del banner de COINS (diseño G): al guardar, la sección lee la temporada vigente de esta misma tabla. Un juego sin fila vigente usa su imagen de servicio.'},
 actas:{label:'Actas Gob · Precios',desc:'Precio por trámite; esta tabla manda sobre la lista fija.',table:'vg_actas_precios',select:'tramite,precio',search:'tramite',key:'tramite',orderBy:'tramite',sub:()=>'',fields:[F('tramite','Trámite','text',{wide:1}),F('precio','Precio (MXN)','number')],hint:'La lista de 127 trámites es fija en la tienda; los precios guardados en esta tabla son los que el cliente ve y paga.'},
 gamepass:{label:'Game Pass',desc:'Precios de Trial y Personal (en código).',table:'vg_gamepass_precios',select:'*',search:'tipo',key:'tipo',sub:r=>'Tipo: '+(r.tipo||''),fields:[F('tipo','Tipo'),F('precio_venta','Precio de venta (MXN)','number'),F('xbox_precio','Precio en Xbox (MXN)','number'),F('estado','Estado','select',{options:[['activo','Activo'],['inactivo','Inactivo']]})]},
 pagos:{label:'Datos de pago',desc:'Cuentas que ve el cliente al pagar (BBVA, OXXO, Binance).',table:'vg_datos_pago',select:'clave,etiqueta,banco,numero,titular,nota,activo,orden',search:'etiqueta',key:'clave',active:'activo',orderBy:'orden',sub:r=>r.banco||'',fields:[F('clave','Clave'),F('etiqueta','Etiqueta visible'),F('banco','Banco'),F('numero','Número / CLABE / correo'),F('titular','Titular'),F('nota','Nota','textarea',{wide:1}),F('orden','Orden','number')]},
 /* Lote 5 (punto 17): el catálogo de regalos de tokens vive en
    vg_token_rewards (id, nombre, descripcion, costo, icono,
    imagen, activo, orden) — es la tabla que el RPC
    vg_mis_recompensas lee para «Tokens y regalos» de Mi cuenta.
    Hasta hoy solo se podía tocar por base; ahora es un editor más
    de Secciones, con la misma maquinaria verificada (saveRow /
    deleteRow) y su alta propia (addRegalo). Abajo del editor va la
    bandeja de canjes (punto 18). */
 regalos:{label:'Regalos · Tokens',desc:'El catálogo de regalos que el cliente canjea con tokens (vg_token_rewards).',table:'vg_token_rewards',select:'id,nombre,descripcion,costo,icono,imagen,activo,orden',search:'nombre',orderBy:'orden',active:'activo',activeLabel:'Activo',sub:r=>(r.costo??'')+' tokens',fields:[F('nombre','Nombre'),F('descripcion','Descripción','textarea',{wide:1}),F('costo','Costo (tokens)','number'),F('icono','Icono'),F('imagen','Imagen (URL)'),F('orden','Orden','number')],hint:'Estos regalos son los que el cliente ve en Mi cuenta → Tokens y regalos (el RPC vg_mis_recompensas lee esta tabla). Desactivar un regalo lo esconde del catálogo sin borrarlo; el costo es en tokens, no en pesos.'}
};
const cardTitle=r=>r.title||r.titulo||r.nombre||r.tramite||r.etiqueta||r.tipo||r.juego||'Fila';
/* ===== Secciones · Layout C «dos columnas tipo app» (2026-12-20) =====
   Propuesta C aprobada por Miguel: lista de productos a la izquierda
   (buscador, miniatura, precio «desde», punto de estado) y formulario
   grande del producto elegido a la derecha, con barra fija al pie
   (estado de cambios, Descartar, Guardar). Los guardados siguen
   siendo los de la v11 (saveRow/deleteRow/addTemporada, misma tabla,
   mismo espejo y mismo log); aquí solo cambia la presentación. */
const rowId=(e,r)=>String(e.key?r[e.key]:r.id);
let selRow=$derived.by(()=>{const e=editors[section];if(!e)return null;return rows.find(r=>rowId(e,r)===selId)||rows[0]||null});
/* Foto de cambios: proyecta SOLO lo editable (campos del editor, el
   toggle de activo y nombre+precio de variantes) para comparar la
   fila viva contra su _orig sin que el orden de claves ni campos
   extra (p. ej. props internas de una variante) marquen falso sucio. */
function snapOf(e,r){
 if(!r)return '';
 const o={};
 for(const f of e.fields)o[f.k]=r[f.k]??null;
 if(e.active)o.__active=!!r[e.active];
 if(e.optionsEditor)o.__options=(r.options||[]).map(x=>({name:x.name??'',price:x.price??null}));
 return JSON.stringify(o);
}
function origSnapOf(e,r){
 if(!r||!r._orig)return '';
 let orig={};try{orig=JSON.parse(r._orig)}catch{return ''}
 const o={};
 for(const f of e.fields)o[f.k]=orig[f.k]??null;
 if(e.active)o.__active=!!orig[e.active];
 if(e.optionsEditor)o.__options=(orig.options||[]).map(x=>({name:x.name??'',price:x.price??null}));
 return JSON.stringify(o);
}
let selDirty=$derived.by(()=>{const e=editors[section];const r=selRow;if(!e||!r||r._readonly)return false;return snapOf(e,r)!==origSnapOf(e,r)});
function discardSel(){
 const e=editors[section];const r=selRow;if(!e||!r||!r._orig)return;
 const i=rows.findIndex(x=>rowId(e,x)===rowId(e,r));if(i<0)return;
 let orig={};try{orig=JSON.parse(r._orig)}catch{return}
 rows[i]={...orig,_orig:r._orig,...(r._readonly?{_readonly:true}:{})};
}
/* Precio visible de la fila: en products manda la variante más barata
   («desde»); en el resto, su campo de precio propio. Sin precio
   (Inicio, Pagos, Temporadas) devuelve null y la lista/encabezado
   simplemente no pintan bloque de precio. */
function desdeTxt(e,r){
 if(e.optionsEditor){const ps=(r.options||[]).map(o=>+o.price).filter(n=>!Number.isNaN(n)&&n>0);return ps.length?money(Math.min(...ps)):null}
 if(section==='regalos')return r.costo!=null&&r.costo!==''?Number(r.costo).toLocaleString('es-MX')+' tokens':null;
 const k={xbox:'price',cuentas:'venta_mxn',actas:'precio',gamepass:'precio_venta'}[section];
 if(k&&r[k]!=null&&r[k]!=='')return money(r[k]);
 return null;
}
function listSub(e,r){
 if(e.optionsEditor){const n=r.options?.length||0;return n+(n===1?' opción':' opciones')}
 return e.sub?e.sub(r):'';
}
/* Estado para el punto de la lista y la píldora del encabezado:
   null cuando la sección no maneja estado (Actas). */
function statusOf(e,r){
 if(e.active)return {on:!!r[e.active],label:r[e.active]?(e.activeLabel||'Activo'):'Inactivo'};
 if(section==='xbox'||section==='cuentas')return {on:r.status==='active',label:r.status==='active'?'Activo':(r.status||'—')};
 if(section==='gamepass')return {on:r.estado==='activo',label:r.estado||''};
 return null;
}
function pillTxt(e,r){
 const s=statusOf(e,r);if(!s)return '';
 return s.label+(r.badge?' · '+r.badge:r.stock?' · '+r.stock:'');
}
function addOpt(r){if(!Array.isArray(r.options))r.options=[];r.options.push({name:'',price:0})}
function removeOpt(r,i){if(Array.isArray(r.options))r.options.splice(i,1)}
function pickSection(id){section=id;editQ='';selId=null;showNew=false;newProd=null;showNewReg=false;newReg=null;imgMsg='';loadSection();if(id==='regalos')loadCanjes()}
/* ===== Editores sin tope de 80 (Lote 4, punto 25) =====
   Antes cada editor cargaba máximo 80 filas por búsqueda y en
   catálogos de miles (Xbox) había que dar con la fila exacta en el
   buscador. Ahora la carga es por páginas de 80 con conteo exacto
   y botón «Cargar más filas» en la lista, como la Bandeja: la
   búsqueda y los filtros se mantienen entre páginas y el pie de
   la lista dice cuántas filas hay cargadas de cuántas. */
const SEC_PAGE=80;
let secTotal=$state(0),secMoreBusy=$state(false);
function secQuery(c,e){
 let query=c.from(e.table).select(e.select,{count:'exact'});
 if(e.where)query=query.eq(e.where[0],e.where[1]);
 if(editQ)query=query.ilike(e.search,'%'+editQ+'%');
 if(e.orderBy)query=query.order(e.orderBy,{ascending:true});
 /* Desempate estable: sin él, dos filas con el mismo valor de
    orden pueden repetirse o saltarse entre páginas. En los
    editores sin orden propio (Cuentas, Temporadas, Game Pass)
    el desempate queda como orden único de la paginación. */
 const tie=e.key||'id';
 if(tie!==e.orderBy)query=query.order(tie,{ascending:true});
 return query;
}
function secMapRows(e,data){
 return (data||[]).map(r=>{const x={...r};
  /* Los inputs type=date necesitan YYYY-MM-DD pelón: la base puede
     traer la fecha con hora y el campo se vería vacío. */
  for(const f of e.fields)if(f.type==='date'&&x[f.k])x[f.k]=String(x[f.k]).slice(0,10);
  return {...x,_orig:JSON.stringify(x)}});
}
async function loadSection(){
 if(CFG_SECTIONS.includes(section)||section==='fortnite')return;
 busy=true;err='';rows=[];secTotal=0;bulkSel=[];bulkMode=false;const e=editors[section];
 try{const c=await sb();
  const {data,error,count}=await secQuery(c,e).range(0,SEC_PAGE-1);
  if(error)throw error;rows=secMapRows(e,data);secTotal=count??rows.length;
  /* Game Pass: si RLS regresa 0 filas sin error, igual se cae al
     respaldo de solo lectura de la API en vez de fingir editor vacío. */
  if(section==='gamepass'&&!rows.length)throw new Error('vg_gamepass_precios no devolvió filas con esta sesión.');
 }catch(ex){
  if(section==='gamepass'){try{const d=await fetch('/api/gamepass-precios').then(r=>r.json());rows=(d.productos||[]).map(r=>({...r,_readonly:true}));err='Game Pass se lee de la misma fuente del panel; para editarlo aquí falta permiso de escritura en vg_gamepass_precios.'}catch{err=ex.message}}
  else err=ex.message;
 }
 if(secTotal<rows.length)secTotal=rows.length;
 /* Layout C: la selección sobrevive a la recarga (p. ej. tras Guardar);
    si la fila elegida ya no está en la lista, se elige la primera. */
 const eSel=editors[section];
 if(eSel){if(!rows.some(r=>rowId(eSel,r)===selId))selId=rows.length?rowId(eSel,rows[0]):null}
 busy=false;
}
async function loadMoreSection(){
 const e=editors[section];
 if(!e||secMoreBusy||busy||rows.length>=secTotal)return;
 secMoreBusy=true;err='';
 try{const c=await sb();
  const {data,error}=await secQuery(c,e).range(rows.length,rows.length+SEC_PAGE-1);
  if(error)throw error;
  const seen=new Set(rows.map(r=>rowId(e,r)));
  rows=[...rows,...secMapRows(e,data).filter(r=>!seen.has(rowId(e,r)))];
 }catch(ex){err=ex.message}
 secMoreBusy=false;
}
async function saveRow(r){
 const e=editors[section];
 /* Regalos no se guarda con update directo: la base ya trae los
    RPC de admin de la fase 33 (vg_admin_guardar_premio y compañía,
    con candado is_admin) y son la vía segura pensada para esto. */
 if(section==='regalos')return saveRegalo(r);
 busy=true;err='';ok='';
 const payload={};for(const f of e.fields){let v=r[f.k];if(f.type==='number')v=(v===''||v==null)?null:Number(v);payload[f.k]=v}
 if(e.active)payload[e.active]=!!r[e.active];
 if(e.optionsEditor&&r.options)payload.options=r.options;
 try{const c=await sb();let res;
  if(e.key)res=await c.from(e.table).update(payload).eq(e.key,JSON.parse(r._orig)[e.key]).select();
  else res=await c.from(e.table).update(payload).eq('id',r.id).select();
  if(res.error)throw res.error;
  /* PostgREST no marca error cuando RLS filtra la fila: regresa 0 filas
     y antes el panel decía «Guardado» sin haber guardado nada. */
  if(!res.data?.length)throw new Error('Supabase no actualizó ninguna fila (permiso RLS o registro no encontrado). No se guardó nada; revisa el permiso de escritura de '+e.table+'.');
  if(e.table==='products'){const m=await c.from('products_admin').upsert({product_id:String(r.id),title:r.title,category:r.category,image:r.image,badge:r.badge,stock:r.stock,options:r.options||[]},{onConflict:'product_id'});if(m.error)throw new Error('Se guardó en products pero falló el espejo products_admin: '+m.error.message)}
  ok='Guardado en la misma fuente que lee la tienda.';
  logAdmin('guardar',e.table,e.key?JSON.parse(r._orig)[e.key]:r.id);
  await loadSection();
 }catch(ex){err=ex.message}
 busy=false;
}
const coinGames=[['free_fire','Free Fire'],['warzone','Warzone'],['fortnite','Fortnite'],['halo','Halo'],['roblox','Roblox'],['mlbb','Mobile Legends'],['fc','FC 27']];
let newTemp=$state({juego:'free_fire',temporada:'',etiqueta:'',inicio:'',fin:'',imagen:'',activo:true});
async function addTemporada(){
 busy=true;err='';ok='';
 /* Auditoría 2026-12-29: `inicio` es obligatorio en la tabla; sin fecha
    el insert reventaba con el error crudo de la base. Se valida aquí con
    un mensaje claro en español antes de intentar guardar. */
 if(!newTemp.inicio){err='La temporada necesita su fecha de Inicio: sin ella la base la rechaza. Pon la fecha de Inicio y guarda de nuevo.';busy=false;return}
 if(!newTemp.temporada.trim()&&!newTemp.etiqueta.trim()){err='La temporada necesita nombre: llena «Temporada» o al menos la «Etiqueta».';busy=false;return}
 /* La tabla exige `temporada` NOT NULL además de `etiqueta`: si el campo
    queda vacío se usa la etiqueta como respaldo para no fallar el insert. */
 const payload={juego:newTemp.juego,temporada:newTemp.temporada.trim()||newTemp.etiqueta.trim(),etiqueta:newTemp.etiqueta.trim(),imagen:newTemp.imagen.trim(),inicio:newTemp.inicio||null,fin:newTemp.fin||null,activo:!!newTemp.activo};
 try{const c=await sb();const {data,error}=await c.from('vg_coins_temporadas').insert(payload).select();
  if(error)throw error;
  /* Igual que en saveRow: si RLS bloquea la inserción, PostgREST puede
     regresar 0 filas sin error; sin filas devueltas no se guardó nada
     y se muestra el error real en vez de fingir el alta. */
  if(!data?.length)throw new Error('Supabase no insertó ninguna fila (permiso RLS). No se guardó nada; revisa el permiso de escritura de vg_coins_temporadas.');
  ok='Temporada agregada en vg_coins_temporadas; COINS la mostrará mientras esté activa y vigente.';
  logAdmin('agregar','vg_coins_temporadas',data[0]?.id??payload.juego,payload.etiqueta);
  newTemp={juego:'free_fire',temporada:'',etiqueta:'',inicio:'',fin:'',imagen:'',activo:true};
  await loadSection();
 }catch(ex){err=ex.message}
 busy=false;
}
/* Eliminar fila (v10, editor de temporadas): hasta ahora solo se podía
   desactivar y un duplicado inactivo de mlbb quedó imposible de borrar.
   Mismo patrón anti-falso que saveRow: sin filas devueltas = no se
   borró nada (RLS) y se muestra el error real. */
async function deleteRow(r){
 const e=editors[section];
 if(section==='regalos')return deleteRegalo(r);
 const fid=e.key?JSON.parse(r._orig)[e.key]:r.id;
 if(!(await panelConfirm('¿Eliminar «'+cardTitle(r)+'» de '+e.label+'? Se borra la fila de '+e.table+' y NO se puede deshacer. Si solo quieres ocultarlo de la tienda, cancela y usa el campo «Activo».','Sí, eliminar')))return;
 busy=true;err='';ok='';
 try{
  const c=await sb();let res;
  if(e.key)res=await c.from(e.table).delete().eq(e.key,fid).select();
  else res=await c.from(e.table).delete().eq('id',r.id).select();
  if(res.error)throw res.error;
  if(!res.data?.length)throw new Error('Supabase no eliminó ninguna fila (permiso RLS o registro no encontrado). No se borró nada; revisa el permiso de borrado de '+e.table+'.');
  /* products tiene espejo en products_admin (la tienda fusiona ambas
     al leer): al borrar el servicio se borra también su espejo para
     que no resucite en la tienda. Es limpieza secundaria: si falla,
     la fila real ya se borró y no se finge un error que no pasó. */
  if(e.table==='products'){try{await c.from('products_admin').delete().eq('product_id',String(r.id))}catch{/* espejo: limpieza en silencio */}}
  ok='Fila eliminada de '+e.table+'.';
  logAdmin('eliminar',e.table,fid);
  await loadSection();
 }catch(ex){err=ex.message}
 busy=false;
}
/* ===== Regalos y canjes (Lote 5, puntos 17–18) =====
   Fuentes reales verificadas el 2026-12-24 contra la base y el
   historial del proyecto (fase 33 + arreglo de regalos del
   2026-12-13, workspace/vessel-precios/regalos-migracion-completa.md):
   · Catálogo: vg_token_rewards (id, nombre, descripcion, costo,
     icono, imagen, activo, orden) — lo lee vg_mis_recompensas.
   · Escritura SOLO por los RPC de admin (candado is_admin dentro):
     vg_admin_guardar_premio(p_id, p_nombre, p_descripcion,
     p_costo int, p_icono, p_activo, p_orden, p_imagen) crea con
     p_id null y edita con el id; vg_admin_borrar_premio(p_id).
   · Canjes: vg_token_redemptions (reward_nombre, costo, estado
     «solicitada»/«entregada»/«rechazada», cliente_nombre/email/
     phone, nota_admin, entregada_at). Se resuelven con
     vg_admin_resolver_canje(p_canje, p_estado, p_nota): al
     rechazar, EL RPC devuelve los tokens a la wallet del cliente
     y lo registra en vg_token_tx; el panel no toca saldos a mano.
   Cada guardado se verifica releyendo la fila real. */
async function saveRegalo(r){
 busy=true;err='';ok='';
 const nombre=String(r.nombre||'').trim();
 const costo=Math.round(Number(r.costo));
 try{
  if(!nombre)throw new Error('El regalo necesita nombre.');
  if(Number.isNaN(costo)||costo<0)throw new Error('El costo debe ser un número entero de tokens (el RPC lo espera entero).');
  await rpc('vg_admin_guardar_premio',{p_id:r.id,p_nombre:nombre,p_descripcion:r.descripcion||'',p_costo:costo,p_icono:r.icono||'🎁',p_activo:!!r.activo,p_orden:Math.round(Number(r.orden)||0),p_imagen:r.imagen||null});
  const c=await sb();const {data,error}=await c.from('vg_token_rewards').select('id,nombre,costo,activo').eq('id',r.id);
  if(error)throw error;
  if(!data?.length||data[0].nombre!==nombre||Number(data[0].costo)!==costo||!!data[0].activo!==!!r.activo)throw new Error('El RPC respondió, pero la fila no quedó como se guardó; recarga la lista y revisa el regalo.');
  ok='Regalo guardado: es el mismo catálogo que el cliente ve en Tokens y regalos.';
  logAdmin('guardar','vg_token_rewards',r.id,nombre+' · '+costo+' tokens');
  await loadSection();
 }catch(ex){err=ex.message}
 busy=false;
}
async function deleteRegalo(r){
 if(!(await panelConfirm('¿Eliminar el regalo «'+(r.nombre||'')+'» del catálogo? Se borra de vg_token_rewards con el RPC de admin y el cliente ya no lo verá. Si solo quieres esconderlo, cancela y quítale el «Activo».','Sí, eliminar')))return;
 busy=true;err='';ok='';
 try{
  await rpc('vg_admin_borrar_premio',{p_id:r.id});
  const c=await sb();const {data,error}=await c.from('vg_token_rewards').select('id').eq('id',r.id);
  if(error)throw error;
  if(data?.length)throw new Error('El RPC respondió, pero el regalo sigue en la tabla; no se borró.');
  ok='Regalo eliminado del catálogo.';
  logAdmin('eliminar','vg_token_rewards',r.id,String(r.nombre||''));
  await loadSection();
 }catch(ex){err=ex.message}
 busy=false;
}
let showNewReg=$state(false),newReg=$state(null);
function openNewReg(){newReg={nombre:'',descripcion:'',costo:'',icono:'🎁',imagen:'',orden:'',activo:true};showNewReg=true;err='';ok='';requestAnimationFrame(()=>{document.querySelector('.sec-addcard')?.scrollIntoView({behavior:'smooth',block:'start'})})}
async function addRegalo(){
 if(!newReg)return;
 const nombre=newReg.nombre.trim();
 const costo=Math.round(Number(newReg.costo));
 if(!nombre){err='Pon el nombre del regalo.';return}
 if(newReg.costo===''||Number.isNaN(costo)||costo<0){err='Pon el costo en tokens (número entero).';return}
 busy=true;err='';ok='';
 try{
  await rpc('vg_admin_guardar_premio',{p_id:null,p_nombre:nombre,p_descripcion:newReg.descripcion||'',p_costo:costo,p_icono:newReg.icono||'🎁',p_activo:!!newReg.activo,p_orden:Math.round(Number(newReg.orden)||0),p_imagen:newReg.imagen||null});
  showNewReg=false;newReg=null;
  ok='Regalo «'+nombre+'» creado en el catálogo.';
  logAdmin('agregar','vg_token_rewards','',nombre+' · '+costo+' tokens');
  await loadSection();
 }catch(ex){err=ex.message}
 busy=false;
}
let canjes=$state([]),canjesBusy=$state(false),canjesErr=$state(''),canjeNota=$state({});
let canjesPend=$derived(canjes.filter(x=>x.estado==='solicitada'));
let canjesResueltos=$derived(canjes.filter(x=>x.estado!=='solicitada').slice(0,10));
async function loadCanjes(){
 canjesBusy=true;canjesErr='';
 try{const c=await sb();
  const {data,error}=await c.from('vg_token_redemptions').select('id,user_id,reward_id,reward_nombre,costo,estado,cliente_nombre,cliente_email,cliente_phone,nota_admin,created_at,entregada_at').order('created_at',{ascending:false}).limit(60);
  if(error)throw error;canjes=data||[];
 }catch(e){canjesErr='No se pudieron cargar los canjes ('+(e.message||'error')+').'}
 canjesBusy=false;
}
async function resolverCanje(cj,estado){
 const nota=(canjeNota[cj.id]||'').trim();
 const txt=estado==='entregada'
  ?'¿Marcar como ENTREGADO el canje de «'+cj.reward_nombre+'» de '+(cj.cliente_nombre||'el cliente')+'? Queda registrado con tu nota.'
  :'¿RECHAZAR el canje de «'+cj.reward_nombre+'» de '+(cj.cliente_nombre||'el cliente')+'? El sistema le devuelve sus '+cj.costo+' tokens a su wallet y lo registra en sus movimientos.';
 if(!(await panelConfirm(txt,estado==='entregada'?'Sí, marcar entregado':'Sí, rechazar y devolver')))return;
 canjesBusy=true;canjesErr='';
 try{
  await rpc('vg_admin_resolver_canje',{p_canje:cj.id,p_estado:estado,p_nota:nota||null});
  logAdmin(estado==='entregada'?'canje entregado':'canje rechazado','vg_token_redemptions',cj.id,(cj.reward_nombre||'')+' · '+(cj.cliente_nombre||'')+(nota?' · '+nota:''));
  ok=estado==='entregada'?'Canje marcado como entregado.':'Canje rechazado: los tokens volvieron a la wallet del cliente.';
  await loadCanjes();
 }catch(e){canjesErr=e.message||'No se pudo resolver el canje.'}
 canjesBusy=false;
}
/* ===== Alta de servicios + subida de foto en products (2026-12-24) =====
   Pedido de Miguel: el panel debe ser un editor completo. Los editores
   de products (Streaming, Software, Redes, COINS · Paquetes) ganan:
   alta desde cero («＋ Agregar servicio»), borrado con confirmación
   (deleteRow, ya existía para temporadas y ahora también se ofrece
   aquí), campo Descripción editable (la columna description ya se
   leía en el select; solo faltaba el campo, que saveRow ya guarda
   porque el payload sale de e.fields) y subida de foto al bucket
   público «catalogo» de Supabase Storage — el mismo que ya usan las
   imágenes guardadas en products (p. ej. .../catalogo/productos/11.webp).
   La subida va con la sesión del admin por supabase-js (storage.from):
   si el bucket no tiene política de escritura para el admin, Supabase
   devuelve el error real y el panel lo muestra, sin fingir la subida;
   el campo Imagen (URL) sigue funcionando a mano como siempre. */
const IMG_BUCKET='catalogo';
let imgFileEl=null,imgApply=null,imgBusy=$state(false),imgMsg=$state('');
function pickImage(apply){imgApply=apply;if(imgFileEl)imgFileEl.click()}
async function onImgFile(ev){
 const file=ev.target.files?.[0];ev.target.value='';
 const apply=imgApply;imgApply=null;
 if(!file||!apply)return;
 imgBusy=true;imgMsg='';
 try{
  const c=await sb();
  const ext=(file.name.split('.').pop()||'png').toLowerCase().replace(/[^a-z0-9]/g,'')||'png';
  const path='productos/panel-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.'+ext;
  const {error}=await c.storage.from(IMG_BUCKET).upload(path,file,{contentType:file.type||undefined});
  if(error)throw error;
  const {data}=c.storage.from(IMG_BUCKET).getPublicUrl(path);
  if(!data?.publicUrl)throw new Error('Subió el archivo pero no se obtuvo la URL pública.');
  apply(data.publicUrl);
  imgMsg='Foto subida: el campo «Imagen (URL)» ya trae la dirección pública. No olvides Guardar.';
 }catch(e){imgMsg='No se pudo subir la foto ('+(e.message||'error')+'). Pega la URL a mano o revisa el permiso de escritura del bucket «'+IMG_BUCKET+'».'}
 imgBusy=false;
}
/* Alta: la fila nueva se escribe con la MISMA forma que las existentes
   (verificado contra la base el 2026-12-24): category de la sección,
   category_name visible, card_type 'normal', options [{name, price}]
   con al menos una opción (ninguna fila real vive sin opciones y la
   tienda calcula el precio desde ahí), price_label «$N MXN» del
   mínimo, image_url/delivery_note/whatsapp_text en '', sort_order al
   final de su categoría y el mismo espejo en products_admin que hace
   saveRow. El precio principal es la primera opción; las demás
   variantes son opcionales y reusan addOpt/removeOpt. */
let showNew=$state(false),newProd=$state(null);
function openNewProd(){
 newProd={title:'',price:'',optName:'',image:'',description:'',badge:'',stock:'',options:[],active:true};
 showNew=true;imgMsg='';
 requestAnimationFrame(()=>{document.querySelector('.sec-addcard')?.scrollIntoView({behavior:'smooth',block:'start'})});
}
function closeNewProd(){showNew=false;newProd=null;imgMsg=''}
async function addProduct(){
 const e=editors[section];
 if(!e?.optionsEditor||!newProd)return;
 const title=newProd.title.trim();
 if(!title){err='Pon el nombre del servicio.';return}
 const opts=[];
 const bp=Number(newProd.price);
 if(newProd.price!==''&&newProd.price!=null&&!Number.isNaN(bp)&&bp>0)opts.push({name:newProd.optName.trim()||'Precio único',price:bp});
 for(const o of newProd.options||[]){const p=Number(o.price);if(String(o.name||'').trim()&&p>0)opts.push({name:String(o.name).trim(),price:p})}
 if(!opts.length){err='Pon al menos un precio: el precio principal o una variante con nombre y precio.';return}
 busy=true;err='';ok='';
 const cat=e.where[1];
 const catName={streaming:'Streaming',software:'Software',redes:'Redes',gaming:'COINS'}[cat]||cat;
 const payload={title,category:cat,category_name:catName,card_type:'normal',image:newProd.image.trim(),image_url:'',badge:newProd.badge.trim(),description:newProd.description.trim(),stock:newProd.stock.trim(),delivery_note:'',whatsapp_text:'',options:opts,price_label:'$'+Math.min(...opts.map(o=>o.price))+' MXN',active:!!newProd.active,sort_order:rows.reduce((a,r)=>Math.max(a,+r.sort_order||0),0)+1};
 try{
  const c=await sb();
  const {data,error}=await c.from('products').insert(payload).select();
  if(error)throw error;
  /* Mismo patrón anti-falso que saveRow/addTemporada: 0 filas
     devueltas = RLS bloqueó el insert y NO se creó nada. */
  if(!data?.length)throw new Error('Supabase no insertó ninguna fila (permiso RLS). No se guardó nada; revisa el permiso de escritura de products.');
  const r=data[0];
  const m=await c.from('products_admin').upsert({product_id:String(r.id),title:r.title,category:r.category,image:r.image,badge:r.badge,stock:r.stock,options:r.options||[]},{onConflict:'product_id'});
  if(m.error)throw new Error('Se creó en products pero falló el espejo products_admin: '+m.error.message);
  ok='Servicio «'+title+'» agregado a '+e.label+': ya está en la misma tabla que lee la tienda.';
  logAdmin('agregar','products',r.id,title);
  closeNewProd();
  await loadSection();
  selId=String(r.id);
 }catch(ex){err=ex.message}
 busy=false;
}
/* ===== Activar / ocultar en lote en Xbox (Lote 4, punto 26) =====
   En los editores de Xbox Códigos y Xbox Cuentas, «Seleccionar
   varios» pone la lista en modo selección: tocar una fila la
   marca o desmarca en vez de abrirla, y la barra aplica Activar
   u Ocultar a todas las marcadas de una vez. El guardado verifica
   que vuelvan tantas filas como se pidieron (si RLS filtra
   alguna, se dice cuántas se aplicaron y cuántas no, sin fingir)
   y queda registrado en el Historial. Los valores de estado son
   los del propio editor («active» / «inactive» del campo Estado). */
let bulkMode=$state(false),bulkSel=$state([]);
function toggleBulk(r){
 const e=editors[section];const id=rowId(e,r);
 bulkSel=bulkSel.includes(id)?bulkSel.filter(x=>x!==id):[...bulkSel,id];
}
async function bulkSetStatus(status){
 const e=editors[section];
 const ids=[...bulkSel];
 if(!ids.length)return;
 const accion=status==='active'?'Activar':'Ocultar';
 if(!(await panelConfirm('¿'+accion+' '+ids.length+' juegos de '+e.label+'? El cambio se aplica en '+e.table+' y se refleja en la tienda al momento.','Sí, aplicar')))return;
 busy=true;err='';ok='';
 try{
  const c=await sb();
  const {data,error}=await c.from(e.table).update({status}).in(e.key,ids).select();
  if(error)throw error;
  if(!data||data.length!==ids.length)throw new Error('Supabase actualizó '+(data?.length||0)+' de '+ids.length+' filas (permiso RLS o registros no encontrados). Lo no actualizado sigue como estaba; recarga la lista para ver el estado real.');
  ok=accion+' en lote: '+ids.length+' juegos actualizados en '+e.table+'.';
  logAdmin(status==='active'?'activar en lote':'ocultar en lote',e.table,ids.length+' filas',ids.slice(0,6).join(', ')+(ids.length>6?'…':''));
  bulkSel=[];bulkMode=false;
  await loadSection();
 }catch(ex){err=ex.message}
 busy=false;
}
/* ===== Contenido editable en vg_site_config (Lote 4, puntos 19–24) =====
   Contenido que antes vivía quemado en el código (oferta hero,
   textos del frente, encabezados de sección, alias del buscador,
   campos de Actas y control de la fila de ofertas) ahora se edita
   aquí y se guarda en vg_site_config (clave/valor JSON), que es
   LA MISMA fuente que la tienda lee al cargar (data.js →
   siteConfig). Cada consumidor de la tienda cae a sus valores de
   fábrica (inicio-contenido.js / data.js / actas-data.js) si la
   clave no existe o la base no responde: guardar aquí nunca puede
   dejar la tienda peor que hoy. Los guardados se verifican igual
   que en el resto del panel: la fila devuelta debe traer el valor
   exacto que se mandó; si no, se muestra el error real. */
const CFG_SECTIONS=['hero','textos','encabezados','alias','actascampos','ofertas'];
let cfgBusy=$state(false);
async function cfgLoad(clave){
 const c=await sb();
 const {data,error}=await c.from('vg_site_config').select('clave,valor').eq('clave',clave);
 if(error)throw error;
 const v=data?.[0]?.valor;
 if(!v)return null;
 try{return JSON.parse(v)}catch{return null}
}
async function cfgSave(clave,obj,detalle){
 const valor=JSON.stringify(obj);
 const c=await sb();
 const upd=await c.from('vg_site_config').update({valor}).eq('clave',clave).select();
 if(upd.error)throw upd.error;
 if(upd.data?.length){
  if(upd.data[0].valor!==valor)throw new Error('Supabase devolvió un valor distinto al guardado en «'+clave+'»; no se aplicó el cambio.');
 }else{
  const ins=await c.from('vg_site_config').insert({clave,valor}).select();
  if(ins.error)throw ins.error;
  if(!ins.data?.length||ins.data[0].valor!==valor)throw new Error('Supabase no confirmó el guardado en vg_site_config (permiso RLS). No se guardó nada; revisa el permiso de escritura de vg_site_config.');
 }
 logAdmin('guardar','vg_site_config',clave,detalle);
}
function pickConfig(id){
 section=id;editQ='';selId=null;showNew=false;newProd=null;imgMsg='';err='';ok='';
 if(id==='hero')loadHeroCfg();
 else if(id==='textos')loadTxtCfg();
 else if(id==='encabezados')loadEncCfg();
 else if(id==='alias')loadAliasCfg();
 else if(id==='actascampos')loadActasCfg();
 else if(id==='ofertas')loadOfertasCfg();
}
/* --- Punto 19: oferta hero del carrusel --- */
let heroForm=$state(null),heroDb=$state(false);
async function loadHeroCfg(){
 cfgBusy=true;heroForm=null;err='';
 try{
  const cfg=await cfgLoad('inicio_hero');
  heroDb=Array.isArray(cfg);
  heroForm=HERO_DEF.map(d=>{
   const o=heroDb?cfg.find(x=>x&&x.key===d.key):null;
   const m={...d};
   if(o)for(const k of Object.keys(d)){
    if(k==='key'||k==='id')continue;
    const v=o[k];
    if(v===undefined||v===null||v==='')continue;
    m[k]=(k==='price'||k==='list')?Number(v):v;
   }
   return m;
  });
 }catch(ex){err=ex.message}
 cfgBusy=false;
}
async function saveHeroCfg(){
 if(!heroForm)return;
 for(const it of heroForm){
  if(!String(it.title||'').trim()){err='Cada oferta necesita el título del producto (revisa la oferta «'+it.key+'»).';return}
  if(!(Number(it.price)>0)){err='Cada oferta necesita un precio mayor a 0 (revisa la oferta «'+it.key+'»).';return}
 }
 cfgBusy=true;err='';ok='';
 try{
  const out=heroForm.map(it=>({...it,price:Number(it.price),list:(it.list===''||it.list==null)?null:Number(it.list)}));
  await cfgSave('inicio_hero',out,'Oferta hero: '+out.map(x=>x.title+' $'+x.price).join(' · '));
  heroDb=true;
  ok='Oferta hero guardada en la base: el carrusel del Inicio ya lee estos productos, precios y textos.';
 }catch(ex){err=ex.message}
 cfgBusy=false;
}
/* --- Punto 20: textos del frente (tres pasos, testimonios, FAQ) --- */
let txtForm=$state(null),txtDb=$state(false);
async function loadTxtCfg(){
 cfgBusy=true;txtForm=null;err='';
 try{
  const cfg=await cfgLoad('inicio_textos');
  txtDb=!!cfg;
  const pick=(arr,def)=>Array.isArray(arr)&&arr.length?arr:def;
  txtForm={
   pasos:pick(cfg?.pasos,TXT_DEF.pasos).map(x=>({t:String(x?.t??''),p:String(x?.p??'')})),
   testimonios:pick(cfg?.testimonios,TXT_DEF.testimonios).map(x=>({b:String(x?.b??''),p:String(x?.p??'')})),
   faq:pick(cfg?.faq,TXT_DEF.faq).map(x=>({q:String(x?.q??''),a:String(x?.a??'')}))};
 }catch(ex){err=ex.message}
 cfgBusy=false;
}
async function saveTxtCfg(){
 if(!txtForm)return;
 const clean=(arr,ks)=>arr.map(x=>{const o={};for(const k of ks)o[k]=String(x[k]||'').trim();return o}).filter(x=>ks.every(k=>x[k]));
 const out={pasos:clean(txtForm.pasos,['t','p']),testimonios:clean(txtForm.testimonios,['b','p']),faq:clean(txtForm.faq,['q','a'])};
 if(!out.pasos.length||!out.testimonios.length||!out.faq.length){err='Cada bloque necesita al menos un renglón completo (sin campos vacíos): tres pasos, testimonios y preguntas frecuentes.';return}
 cfgBusy=true;err='';ok='';
 try{
  await cfgSave('inicio_textos',out,'Textos del frente: '+out.pasos.length+' pasos, '+out.testimonios.length+' testimonios, '+out.faq.length+' preguntas');
  txtDb=true;txtForm=out;
  ok='Textos del frente guardados: el Inicio los lee desde la base.';
 }catch(ex){err=ex.message}
 cfgBusy=false;
}
/* --- Punto 21: encabezados de Streaming, Software y Redes --- */
const ENC_KEYS=['streaming','software','redes'];
let encForm=$state(null),encDb=$state(false);
async function loadEncCfg(){
 cfgBusy=true;encForm=null;err='';
 try{
  const cfg=await cfgLoad('secciones_encabezados');
  encDb=!!cfg;
  encForm={};
  for(const k of ENC_KEYS){
   const d=ENCAB_DEF[k],o=(cfg&&typeof cfg==='object')?cfg[k]:null;
   encForm[k]={title:o?.title||d.title,sub:o?.sub||d.sub,line:o?.line||d.line,
    benefitsTxt:(Array.isArray(o?.benefits)&&o.benefits.length?o.benefits:d.benefits).join('\n')};
  }
 }catch(ex){err=ex.message}
 cfgBusy=false;
}
async function saveEncCfg(){
 if(!encForm)return;
 const out={};
 for(const k of ENC_KEYS){
  const f=encForm[k];
  const benefits=String(f.benefitsTxt||'').split('\n').map(s=>s.trim()).filter(Boolean);
  if(!String(f.title||'').trim()){err='El encabezado de '+k+' necesita título.';return}
  if(!benefits.length){err='El encabezado de '+k+' necesita al menos un beneficio (uno por línea).';return}
  out[k]={title:String(f.title).trim(),sub:String(f.sub||'').trim(),line:String(f.line||'').trim(),benefits};
 }
 cfgBusy=true;err='';ok='';
 try{
  await cfgSave('secciones_encabezados',out,'Encabezados: '+ENC_KEYS.join(', '));
  encDb=true;
  ok='Encabezados guardados: Streaming, Software y Redes ya leen título, subtítulo, marcas y beneficios desde la base.';
 }catch(ex){err=ex.message}
 cfgBusy=false;
}
/* --- Punto 22: alias del buscador --- */
let aliasRows=$state(null),aliasDbMap=$state({});
async function loadAliasCfg(){
 cfgBusy=true;aliasRows=null;err='';
 try{
  const cfg=await cfgLoad('buscador_alias');
  aliasDbMap=(cfg&&typeof cfg==='object'&&!Array.isArray(cfg))?cfg:{};
  aliasRows=Object.entries(aliasDbMap).map(([k,v])=>({k,v:Array.isArray(v)?v.join(' '):''}));
 }catch(ex){err=ex.message}
 cfgBusy=false;
}
async function saveAliasCfg(){
 if(!aliasRows)return;
 const out={};
 for(const r of aliasRows){
  const k=String(r.k||'').trim().toLowerCase();
  if(!k)continue;
  out[k]=String(r.v||'').trim().split(/\s+/).filter(Boolean);
 }
 cfgBusy=true;err='';ok='';
 try{
  await cfgSave('buscador_alias',out,'Alias del buscador: '+Object.keys(out).length+' cambios');
  aliasDbMap=out;
  ok='Alias guardados: el buscador lee estos cambios desde la base (los de fábrica siguen aplicando donde no haya cambio).';
 }catch(ex){err=ex.message}
 cfgBusy=false;
}
/* --- Punto 23: campos por trámite de Actas Gob --- */
const ACT_SRV_NAMES=ACTAS_GRUPOS.flatMap(g=>g.items.map(x=>x.n));
let actDb=$state(null),actSrv=$state(''),actForm=$state(null),actLoaded=$state(false);
const actHasOverride=()=>!!(actDb&&Object.prototype.hasOwnProperty.call(actDb,actSrv));
function actSpecActual(){
 if(actHasOverride())return actDb[actSrv];
 return ACTAS_CAMPOS[actSrv]||null;
}
function actFillForm(){
 const spec=actSpecActual();
 actForm={
  campos:(spec?.c||[]).map(f=>typeof f==='string'?f:'▾ '+f.s).join('\n'),
  op:(spec?.op||[]).join('\n'),
  f:!!spec?.f,consent:!!spec?.consent,nota:spec?.nota||'',
  sinSpec:!spec,override:actHasOverride()};
}
async function loadActasCfg(){
 cfgBusy=true;actLoaded=false;actForm=null;err='';
 try{
  actDb=await cfgLoad('actas_campos');
  if(!actSrv||!ACT_SRV_NAMES.includes(actSrv))actSrv=ACT_SRV_NAMES[0];
  actFillForm();
  actLoaded=true;
 }catch(ex){err=ex.message}
 cfgBusy=false;
}
function actPickSrv(name){actSrv=name;actFillForm()}
async function saveActasCfg(){
 if(!actSrv||!actForm)return;
 const c=actForm.campos.split('\n').map(s=>s.trim()).filter(Boolean)
  .map(l=>l.startsWith('▾')?{s:l.replace(/^▾\s*/,'').trim()}:l);
 if(!c.length){err='Pon al menos un campo para el trámite (uno por línea). Si quieres que quede SIN campos propios, usa «Quitar campos propios».';return}
 const spec={c};
 const op=actForm.op.split('\n').map(s=>s.trim()).filter(Boolean);
 if(op.length)spec.op=op;
 if(actForm.f)spec.f=1;
 if(actForm.consent)spec.consent=1;
 if(String(actForm.nota||'').trim())spec.nota=String(actForm.nota).trim();
 const out={...(actDb||{}),[actSrv]:spec};
 cfgBusy=true;err='';ok='';
 try{
  await cfgSave('actas_campos',out,'Campos de Actas: '+actSrv);
  actDb=out;actFillForm();
  ok='Campos de «'+actSrv+'» guardados: el checkout pide exactamente estos datos para ese trámite.';
 }catch(ex){err=ex.message}
 cfgBusy=false;
}
async function clearActasCfg(){
 if(!actSrv)return;
 const fabrica=!!ACTAS_CAMPOS[actSrv];
 if(!(await panelConfirm(fabrica
  ?'¿Quitar los campos propios de «'+actSrv+'»? El trámite vuelve a pedir los campos de fábrica (los levantados de CyberDocs).'
  :'¿Quitar los campos propios de «'+actSrv+'»? Este trámite NO tiene campos de fábrica: quedará sin campos propios y el checkout le pedirá el dato genérico, como a los servicios sin tarjeta vigente.','Sí, quitar')))return;
 const out={...(actDb||{})};
 /* Con spec de fábrica basta borrar la clave; sin fábrica, el
    valor null es la marca explícita de «sin campos propios». */
 if(fabrica)delete out[actSrv];else out[actSrv]=null;
 cfgBusy=true;err='';ok='';
 try{
  await cfgSave('actas_campos',out,'Campos de Actas (quitar): '+actSrv);
  actDb=out;actFillForm();
  ok=fabrica?'«'+actSrv+'» volvió a los campos de fábrica.':'«'+actSrv+'» quedó sin campos propios: el checkout pedirá el dato genérico.';
 }catch(ex){err=ex.message}
 cfgBusy=false;
}
/* --- Punto 24: control de la fila de Ofertas destacadas --- */
let ofForm=$state(null),ofDb=$state(false);
async function loadOfertasCfg(){
 cfgBusy=true;ofForm=null;err='';
 try{
  const cfg=await cfgLoad('ofertas_control');
  ofDb=!!cfg;
  ofForm={
   fijados:(Array.isArray(cfg?.fijados)&&cfg.fijados.length?cfg.fijados:OFERTAS_DEF.fijados).join('\n'),
   excluidos:(Array.isArray(cfg?.excluidos)?cfg.excluidos:[]).join('\n')};
 }catch(ex){err=ex.message}
 cfgBusy=false;
}
async function saveOfertasCfg(){
 if(!ofForm)return;
 const lines=s=>String(s||'').split('\n').map(x=>x.trim()).filter(Boolean);
 const out={fijados:lines(ofForm.fijados),excluidos:lines(ofForm.excluidos)};
 cfgBusy=true;err='';ok='';
 try{
  await cfgSave('ofertas_control',out,'Ofertas destacadas: '+out.fijados.length+' fijados, '+out.excluidos.length+' excluidos');
  ofDb=true;
  ok='Control de ofertas guardado: la fila del Inicio respeta estos fijados y excluidos.';
 }catch(ex){err=ex.message}
 cfgBusy=false;
}
let anaLoaded=$state(false);
/* Lote 5 (puntos 30–32): rango de fechas (hoy / 7 días / 30 días /
   todo lo cargado), embudo visita → abrió pago → pedido creado con
   los eventos que la tienda YA registra (page_view, checkout_open,
   order_created) y exportar CSV de lo mostrado. Ojo honesto: el
   evento order_created solo trae la sección, NO el producto, así
   que «ventas por producto» no sale de la analítica; sale de los
   pedidos reales (Bandeja). Lo que sí se puede: pedidos y aperturas
   de pago por sección. */
let anaRango=$state('todo');
const ANA_RANGOS=[['hoy','Hoy'],['7d','Últimos 7 días'],['30d','Últimos 30 días'],['todo','Todo']];
function anaDesde(){
 const n=new Date();
 if(anaRango==='hoy')return new Date(n.getFullYear(),n.getMonth(),n.getDate());
 if(anaRango==='7d')return new Date(Date.now()-7*864e5);
 if(anaRango==='30d')return new Date(Date.now()-30*864e5);
 return null;
}
/* Analítica v2 (2026-12-30): la carga pagina la tabla COMPLETA del
   rango (el tope viejo de 5,000 eventos dejaba fuera casi todo el
   historial y los bloques salían recortados) y además trae los
   pedidos y los usuarios del rango para las ventas reales. Los
   eventos nuevos (product_view, add_to_cart, search y el dispositivo
   en metadata) se registran en la tienda desde esta mejora: sus
   bloques se llenan de hoy en adelante y lo dicen en su nota. */
let anaOrders=$state([]),anaUsers=$state([]),anaProg=$state('');
/* Paginación por cursor sobre el id (keyset): el salto por OFFSET
   con orden por fecha se hacía más lento en cada página y a las
   ~25,000 filas la base cancelaba la consulta por timeout; con el
   cursor cada página es un rango del índice y cuesta lo mismo.
   El orden de llegada no importa: todo se agrega en el cliente. */
async function fetchAllAna(tabla,cols,desde){
 const c=await sb();let out=[],cursor=null,total=0;
 try{let cq=c.from(tabla).select('id',{count:'exact',head:true});if(desde)cq=cq.gte('created_at',desde.toISOString());const cr=await cq;total=cr.count||0}catch{}
 for(let page=0;page<80;page++){
  let q=c.from(tabla).select(cols).order('id',{ascending:true}).limit(1000);
  if(desde)q=q.gte('created_at',desde.toISOString());
  if(cursor!=null)q=q.gt('id',cursor);
  const {data,error}=await q;if(error)throw error;
  if(!data||!data.length)break;
  out=out.concat(data);cursor=data[data.length-1].id;
  anaProg=out.length+(total?' de '+total:'')+' cargados…';
  if(data.length<1000)break;
 }
 return out;
}
async function loadAnalytics(){
 busy=true;err='';anaLoaded=false;anaProg='';
 try{
  const d=anaDesde();
  analytics=await fetchAllAna('vg_analytics_events','id,created_at,session_id,event_type,product_name,section,city,region,country,metadata',d);
  anaOrders=await fetchAllAna('orders','id,created_at,status,total,items,user_id',d);
  anaUsers=await fetchAllAna('vg_users','id,created_at',d);
 }catch(e){err=e.message}
 anaProg='';busy=false;anaLoaded=true;
}
let anaView=$derived.by(()=>{const d=anaDesde();if(!d)return analytics;return analytics.filter(r=>new Date(r.created_at)>=d)});
/* top(): agrupa por una columna EXCLUYENDO vacíos (antes los nulos
   salían como una barra «Sin dato» que se comía el bloque entero). */
const top=(key,src=anaView,n=12)=>{const m=new Map();for(const r of src){const v=r[key];if(v==null||v==='')continue;m.set(v,(m.get(v)||0)+1)}const tot=[...m.values()].reduce((a,b)=>a+b,0);return[...m].sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>[k,v,tot?Math.round(v/tot*1000)/10:0])};
const topEvent=(tipo,key)=>top(key,anaView.filter(r=>r.event_type===tipo));
let visits=$derived(anaView.filter(r=>r.event_type==='page_view').length);
let sessions=$derived(new Set(anaView.map(r=>r.session_id)).size);
const pctN=(a,b)=>b?Math.round(a/b*1000)/10:0;
let funnel=$derived.by(()=>{
 const pv=anaView.filter(r=>r.event_type==='product_view').length,
  ac=anaView.filter(r=>r.event_type==='add_to_cart').length,
  co=anaView.filter(r=>r.event_type==='checkout_open').length,
  oc=anaView.filter(r=>r.event_type==='order_created').length;
 return {v:visits,pv,ac,co,oc,pvPct:pctN(pv,visits),acPct:pctN(ac,pv),coPct:pctN(co,visits),ocPct:pctN(oc,co),totPct:pctN(oc,visits),nuevo:pv===0&&ac===0};
});
/* Ventas reales: salen de los pedidos del rango, no de los eventos. */
const pagadoA=o=>o.status==='proceso'||o.status==='entregado';
let ventas=$derived.by(()=>{
 const validas=anaOrders.filter(o=>o.status!=='cancelado');
 const pagadas=anaOrders.filter(pagadoA);
 const ingresos=pagadas.reduce((s,o)=>s+(+o.total||0),0);
 return {pedidos:validas.length,entregados:anaOrders.filter(o=>o.status==='entregado').length,ingresos,ticket:pagadas.length?Math.round(ingresos/pagadas.length):0};
});
const secDeItem=it=>it.cuenta?'Xbox Cuentas':(String(it.id||'').startsWith('cod-')?'Xbox código':(String(it.id||'').startsWith('cta-')?'Xbox Cuentas':(it.tag||it.categoryLabel||'Servicios y otros')));
/* Ambos bloques de ventas usan SOLO pedidos pagados (proceso +
   entregado), la misma base que el KPI de Ingresos, para que las
   cifras cuadren entre bloques. */
let ventasProducto=$derived.by(()=>{
 const m=new Map();
 for(const o of anaOrders){if(!pagadoA(o))continue;for(const it of o.items||[]){const k=it.title||'Sin nombre';const e=m.get(k)||{n:0,ing:0};e.n++;e.ing+=(+it.price||0);m.set(k,e)}}
 return[...m].sort((a,b)=>b[1].n-a[1].n).slice(0,12);
});
let ventasSeccion=$derived.by(()=>{
 const m=new Map();
 for(const o of anaOrders){if(!pagadoA(o))continue;for(const it of o.items||[]){const k=secDeItem(it);const e=m.get(k)||{n:0,ing:0};e.n++;e.ing+=(+it.price||0);m.set(k,e)}}
 return[...m].sort((a,b)=>b[1].ing-a[1].ing);
});
const diaLocal=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
/* Tendencia diaria: visitas y pedidos por día (últimos 30 días del rango). */
let tendencia=$derived.by(()=>{
 const dias=anaRango==='hoy'?1:(anaRango==='7d'?7:30);
 const out=[];const hoy=new Date();
 for(let i=dias-1;i>=0;i--){const d=new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate()-i);out.push({key:diaLocal(d),label:d.getDate()+'/'+(d.getMonth()+1),v:0,p:0})}
 const byKey=new Map(out.map(x=>[x.key,x]));
 for(const r of anaView){if(r.event_type!=='page_view')continue;const x=byKey.get(diaLocal(r.created_at));if(x)x.v++}
 for(const o of anaOrders){if(o.status==='cancelado')continue;const x=byKey.get(diaLocal(o.created_at));if(x)x.p++}
 /* Etiqueta «N ped.» solo donde no se encime con la anterior
    (pedido de Miguel: los números se miraban mal, 2026-12-30). */
 let ult=-9;out.forEach((x,i)=>{x.plab=!!x.p&&i-ult>=3;if(x.plab)ult=i});
 return out;
});
let tendenciaMax=$derived(Math.max(1,...tendencia.map(x=>x.v)));
let tendenciaPed=$derived(tendencia.reduce((a,x)=>a+x.p,0));
let tendenciaPico=$derived(tendencia.reduce((a,x)=>x.v>(a?.v||0)?x:a,null));
/* Horas: las 24 horas del día con su conteo de vistas, para la
   gráfica de barras con la hora pico destacada. */
let horas24=$derived.by(()=>{
 const h=Array(24).fill(0);
 for(const r of anaView){if(r.event_type!=='page_view')continue;h[new Date(r.created_at).getHours()]++}
 return h;
});
let horasMax=$derived(Math.max(0,...horas24));
let horaPico=$derived(horas24.indexOf(horasMax));
/* Etiquetas presentables de sección (2026-12-30): los eventos
   guardan el id interno (inicio, xbox, buscar…) y a veces duplicado
   por mayúsculas (xbox / Xbox) o por nombre (buscar / busqueda).
   Aquí se fusionan y se muestran con su nombre real en español; al
   fusionar, los conteos se SUMAN en una sola barra. */
const SEC_LABEL={inicio:'Inicio',xbox:'Xbox One/Series','xbox-one-series':'Xbox One/Series',cuentas:'Xbox Cuentas','xbox-cuentas':'Xbox Cuentas',streaming:'Streaming',software:'Software',actas:'Actas Gob',redes:'Redes',coins:'COINS',fortnite:'Fortnite',cuenta:'Mi cuenta',panel:'Panel admin',buscar:'Búsqueda',busqueda:'Búsqueda',gaming:'Juegos',retro:'Retro',producto:'Ficha de producto',carrito:'Carrito',all:'General',ofertas:'Ofertas','free-fire':'Free Fire','free-fire-oferta':'Oferta Free Fire','oferta-gamepass':'Oferta Game Pass','oferta-game-pass':'Oferta Game Pass','gamepass-oferta':'Oferta Game Pass',gamepass:'Game Pass','game-pass':'Game Pass',playstation:'PlayStation','play-station':'PlayStation'};
/* La clave se normaliza (minúsculas, espacios y guiones bajos a
   guión) para que variantes del mismo id («oferta gamepass»,
   «oferta_gamepass», «oferta-gamepass») caigan en la MISMA etiqueta
   y no salgan dos filas que se leen igual. */
const secLabel=s=>{const k=String(s||'').trim().toLowerCase().replace(/[\s_]+/g,'-');if(!k)return '';return SEC_LABEL[k]||k.split('-').map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' ')};
const grp=(rows,fn)=>{const m=new Map();for(const r of rows){const k=fn(r);if(!k)continue;m.set(k,(m.get(k)||0)+1)}const tot=[...m.values()].reduce((a,b)=>a+b,0);return[...m].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([k,v])=>[k,v,tot?Math.round(v/tot*1000)/10:0])};
let seccionesVistas=$derived(grp(anaView,r=>secLabel(r.section)));
let aperturasSec=$derived(grp(anaView.filter(r=>r.event_type==='checkout_open'),r=>secLabel(r.section)));
let pedidosSec=$derived(grp(anaView.filter(r=>r.event_type==='order_created'),r=>secLabel(r.section)));
let ventasSecTot=$derived(ventasSeccion.reduce((s,x)=>s+x[1].ing,0));
let ventasProdTot=$derived(ventasProducto.reduce((s,x)=>s+x[1].n,0));
const DEV_COLOR={'Móvil':'#22f1d1','PC':'#8b5cf6','Tablet':'#f5b84c'};
/* Búsquedas (evento search: metadata.q = texto, metadata.n = cuántos
   resultados dio). Se registran desde la mejora de 2026-12-30. */
let busquedas=$derived.by(()=>{
 const m=new Map(),sinM=new Map();
 for(const r of anaView){if(r.event_type!=='search')continue;const q=String(r.metadata?.q||'').trim();if(!q)continue;m.set(q,(m.get(q)||0)+1);if((r.metadata?.n??1)===0)sinM.set(q,(sinM.get(q)||0)+1)}
 const tot=[...m.values()].reduce((a,b)=>a+b,0);
 const conPct=(mm,base)=>[...mm].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([k,v])=>[k,v,base?Math.round(v/base*1000)/10:0]);
 return {top:conPct(m,tot),sin:conPct(sinM,tot),total:tot};
});
let dispositivos=$derived(top('device',anaView.map(r=>({device:r.metadata?.device||''})),6));
let clientesAna=$derived.by(()=>{
 const porUser=new Map();
 for(const o of anaOrders){if(o.status==='cancelado'||!o.user_id)continue;porUser.set(o.user_id,(porUser.get(o.user_id)||0)+1)}
 let rec=0;for(const n of porUser.values())if(n>=2)rec++;
 return {nuevos:anaUsers.length,recurrentes:rec,compradores:porUser.size};
});
function exportAnalyticsCSV(){
 const rows=[['fecha','tipo','seccion','producto','ciudad','region','pais','sesion']];
 for(const r of anaView)rows.push([r.created_at||'',r.event_type||'',r.section||'',r.product_name||'',r.city||'',r.region||'',r.country||'',r.session_id||'']);
 descargarCSV('analitica-vessel-games.csv',rows);
 ok='Analítica exportada: '+anaView.length+' eventos del rango elegido.';
}
/* ===== Respaldo desde el panel (Lote 5, punto 35) =====
   Descargas CSV generadas en el navegador con la sesión del admin,
   paginando la tabla completa de 1,000 en 1,000. No escribe nada
   en la base: es solo lectura. Sirve de respaldo y para trabajar
   los datos fuera (Excel, contabilidad). */
function descargarCSV(nombre,rows){
 const esc=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
 const csv='\uFEFF'+rows.map(r=>r.map(esc).join(',')).join('\n');
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 a.download=nombre;a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}
let bkBusy=$state(''),bkMsg=$state('');
async function respaldo(tabla,clave){
 if(bkBusy)return;bkBusy=clave;bkMsg='';err='';
 try{
  const c=await sb();
  let todas=[];
  for(let from=0;from<20000;from+=1000){
   const {data,error}=await c.from(tabla).select('*').range(from,from+999);
   if(error)throw error;
   todas=todas.concat(data||[]);
   if(!data||data.length<1000)break;
  }
  if(!todas.length)throw new Error('La tabla '+tabla+' no devolvió filas con esta sesión.');
  const cols=[...new Set(todas.flatMap(r=>Object.keys(r)))];
  const cell=v=>v==null?'':(typeof v==='object'?JSON.stringify(v):v);
  descargarCSV('respaldo-'+clave+'.csv',[cols,...todas.map(r=>cols.map(k=>cell(r[k])))]);
  bkMsg='Respaldo descargado: '+todas.length+' filas de '+tabla+'.';
  logAdmin('respaldo',tabla,todas.length+' filas','Descarga CSV desde el panel','mando');
 }catch(e){err='Respaldo de '+tabla+': '+(e.message||'error')}
 bkBusy='';
}
/* ===== Interruptor de tienda / mantenimiento (Lote 5, punto 36) =====
   Vive en vg_site_config, clave «tienda_estado» (la misma fuente
   de configuración del Lote 4): {mantenimiento: bool, mensaje}.
   La tienda lo lee al cargar (App.svelte → siteConfig): con
   mantenimiento activo, el visitante ve solo el letrero; la sesión
   ADMIN sigue viendo la tienda y el panel normales, así que el
   interruptor nunca puede dejar fuera a Miguel. Sin clave o con la
   base caída, la tienda abre como siempre (respaldo seguro). */
let mantSt=$state(null),mantMsg=$state(''),mantBusy=$state(false);
async function loadTiendaEstado(){
 try{const v=await cfgLoad('tienda_estado');mantSt=v&&typeof v==='object'?v:{mantenimiento:false,mensaje:''};mantMsg=mantSt.mensaje||''}
 catch{mantSt={mantenimiento:false,mensaje:''}}
}
async function setTiendaEstado(on){
 if(mantBusy)return;
 if(!(await panelConfirm(on?'¿Poner la tienda en MANTENIMIENTO? Los clientes verán solo el letrero de «Estamos haciendo mejoras». Tú sigues viendo la tienda normal con tu sesión de admin.':'¿Abrir la tienda? Los clientes vuelven a ver el catálogo completo.',on?'Sí, poner en mantenimiento':'Sí, abrir la tienda')))return;
 mantBusy=true;err='';ok='';
 try{
  await cfgSave('tienda_estado',{mantenimiento:on,mensaje:mantMsg.trim()},on?'Tienda en mantenimiento':'Tienda abierta');
  mantSt={mantenimiento:on,mensaje:mantMsg.trim()};
  ok=on?'Tienda en mantenimiento: los clientes ven el letrero; tú la sigues viendo abierta.':'Tienda abierta para todos.';
 }catch(e){err=e.message}
 mantBusy=false;
}
</script>
<div class="overlay account-overlay admin-overlay" role="dialog" aria-label="Panel admin"><div class="account admin">
<button class="x" onclick={onclose} aria-label="Cerrar">×</button>
<aside class="account-side"><img src="/vesselito.webp" alt="Vesselito"><h2>Panel admin</h2><p class="side-email" title={user?.email}>{profile?.name||user?.email}</p>
<nav>
 <button class:on={tab==='mando'} onclick={()=>tab='mando'}>Mando</button>
 <button class:on={tab==='bandeja'} onclick={()=>tab='bandeja'}>Bandeja {#if pendientes}<em>{pendientes}</em>{/if}</button>
 <button class:on={tab==='secciones'} onclick={()=>{tab='secciones';loadSection()}}>Secciones</button>
 <button class:on={tab==='precios'} onclick={()=>{tab='precios';loadPrecios()}}>Precios</button>
 <button class:on={tab==='mensajes'} onclick={()=>tab='mensajes'}>Mensajes {#if sinLeer}<em>{sinLeer}</em>{/if}</button>
 <button class:on={tab==='usuarios'} onclick={()=>{tab='usuarios';if(!uLoaded)loadUsers(true)}}>Usuarios</button>
 <button class:on={tab==='resenas'} onclick={()=>{tab='resenas';if(!rvLoaded)loadResenas()}}>Reseñas {#if rvPend}<em>{rvPend}</em>{/if}</button>
 <button class:on={tab==='analitica'} onclick={()=>{tab='analitica';loadAnalytics()}}>Analítica / mapa</button>
 <button class:on={tab==='historial'} onclick={()=>{tab='historial';loadLog()}}>Historial</button>
 <button onclick={actualizar} disabled={updBusy}>{updBusy?'Actualizando…':'Actualizar'}</button>
 <button onclick={toggleSound} title="Sonido de aviso cuando entra un pedido o un mensaje nuevo">{sndMuted?'🔕 Sonido apagado':'🔔 Sonido activado'}</button>
 <button onclick={oncuenta}>Ver panel de cliente</button>
 <button onclick={async()=>{await signOut();onclose()}}>Cerrar sesión</button>
</nav></aside>
<section class="account-main">
{#if err}<p class="note">{err}</p>{/if}{#if ok}<p class="ok-note">{ok}</p>{/if}
{#if tab==='mando'}
 <h3>Mando</h3><p class="tab-sub">El día de un vistazo: pedidos, ingresos y lo que falta por entregar.</p>
 <div class="mando2">
 <div class="md-hero">
 <div class="md-stat"><small>Pedidos hoy</small><b>{pedidosHoy}</b><span>creados hoy</span></div>
 <div class="md-stat"><small>Ingresos hoy</small><b>{money(ingresosHoy)}</b><span>proceso + entregados de hoy</span>{#if deltaHoy}<em class="md-delta {deltaHoy.c}">{deltaHoy.t}</em>{/if}</div>
 <button type="button" class="md-stat md-go" onclick={()=>tab='bandeja'}><small>Pendientes</small><b>{pendientes}</b><span>por verificar → ir a la Bandeja</span></button>
 <button type="button" class="md-stat md-go" class:md-alert={sinLeer>0} onclick={()=>tab='mensajes'}><small>Mensajes sin leer</small><b>{sinLeer}</b><span>{sinLeer>0?'de clientes · toca para leerlos →':'de clientes'}</span></button></div>
 {#if salud&&(salud.viejoPedido||salud.viejoMsg||salud.stockBajo?.length)}
 <div class="md-card md-wide md-alertas"><h4>⚠ Necesita atención</h4>
 {#if salud.viejoPedido}<button type="button" class="md-al" onclick={()=>{tab='bandeja';openOrder(salud.viejoPedido)}}>🧾 Pedido <b>#{salud.viejoPedido.id}</b> ({salud.viejoPedido.status}) esperando desde hace <b>{edadTxt(salud.viejoPedido.created_at)}</b> →</button>{/if}
 {#if salud.viejoMsg}<button type="button" class="md-al" onclick={()=>tab='mensajes'}>💬 Mensaje sin leer desde hace <b>{edadTxt(salud.viejoMsg.created_at)}</b>{#if salud.viejoMsg.thread_type==='order'} · pedido #{salud.viejoMsg.thread_ref}{/if} →</button>{/if}
 {#each salud.stockBajo as p}<button type="button" class="md-al" onclick={()=>tab='secciones'}>📦 Stock bajo: <b>{p.title}</b> · quedan <b>{p.n}</b> →</button>{/each}
 </div>
 {/if}
 {#if salud}
 <div class="md-card md-wide"><h4>Salud de la tienda</h4>
 <div class="md-salud-row">
 {#if salud.esaHora}<span class="md-fact">🟢 <b>Catálogo Xbox</b> · actualizado {horaTxt(salud.esaHora)} · {salud.esaLote} en el lote · <b>{salud.activos} activos</b></span>{/if}
 <span class="md-fact">☁️ <b>Supabase</b> · egress {SALUD_EGRESS.pct}% del ciclo · dato del {SALUD_EGRESS.fecha} (sin lectura en vivo)</span>
 {#each salud.canjes as cj}<button type="button" class="md-fact md-canje" onclick={()=>tab='secciones'}>🎁 <b>Canje pendiente:</b> {cj.reward_nombre} · {cj.costo} tokens · {cj.cliente_nombre||'cliente'} →</button>{/each}
 </div></div>
 {/if}
 {#if topHoy}<div class="md-hoy">🏆 <span>Lo más vendido hoy: <b>{topHoy.producto}</b> ({topHoy.np}) · Sección que más vendió: <b>{topHoy.seccion}</b></span></div>
 {:else}<div class="md-hoy dim">Sin ventas pagadas todavía hoy.</div>{/if}
 <div class="md-card md-wide"><h4>Pendientes por tipo de entrega</h4>
 <div class="md-chips">{#each porEntrega as p}<span class="md-chip" class:on={p.n>0}>{p.label}<b>{p.n}</b></span>{/each}</div>
 <p class="md-foot">{orders.length} pedidos recientes cargados · sin método guardado cuenta como Manual.</p></div>
 <div class="md-card"><h4>Ingresos y ganancia · semana y mes</h4>
 {#if mandoErr}<p class="note">{mandoErr}</p>
 {:else if !mandoStats}
 {#if mandoBusy}<div class="md-skel" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><p class="md-foot">Cargando ingresos del periodo…</p>{:else}<p class="md-foot">Sin datos del periodo todavía.</p>{/if}
 {:else}
 <div class="md-nums">
 <div><small>Ingresos · semana</small><b>{money(mandoStats.semana.ing)}</b><span>{mandoStats.semana.nPed} pedidos pagados, desde el lunes</span></div>
 <div><small>Ingresos · mes</small><b>{money(mandoStats.mes.ing)}</b><span>{mandoStats.mes.nPed} pedidos pagados del mes</span></div>
 <div><small>Ganancia códigos · semana</small><b class="md-gan">{mandoStats.semana.gan>0?'+':''}{money(mandoStats.semana.gan)}</b><span>solo códigos con costo cargado</span></div>
 <div><small>Ganancia códigos · mes</small><b class="md-gan">{mandoStats.mes.gan>0?'+':''}{money(mandoStats.mes.gan)}</b><span>solo códigos con costo cargado</span></div></div>
 <div class="md-chart" role="img" aria-label="Ingresos por día de los últimos 7 días">{#each mandoDias as d}<div class="md-col" title="{d.label}: {money(d.v)}"><i style="height:{Math.max(4,d.v/mandoDiasMax*100)}%"></i><small>{d.label}</small></div>{/each}</div>
 <p class="md-foot">Ingresos por día · últimos 7 días (de los pedidos cargados). «Pagado» = en proceso o entregado. La ganancia usa solo códigos con costo Kinguin cargado (Precios): este mes, {money(mandoStats.mes.ventaCod)} en códigos con costo conocido; los otros {money(mandoStats.mes.sinCosto)} (cuentas, servicios y códigos sin costo) no se estiman.{#if costoOff} ⚠ Hoy no hay costos cargados: la ganancia sale en $0 porque no hay con qué calcularla.{/if}</p>
 {/if}</div>
 <div class="md-card md-smm"><h4>Saldo SMMTurk</h4>
 <p class="md-saldo" class:err={!!smmSaldoErr}>{smmSaldoBusy?'Consultando…':(smmSaldo||(smmSaldoErr?'⚠ '+smmSaldoErr:'Sin consultar'))}</p>
 <p class="md-foot">Saldo real para los envíos automáticos de Redes; se consulta al momento con tu sesión de admin.</p>
 <button class="viewbtn md-smmbtn" disabled={smmSaldoBusy} onclick={loadSmmSaldo}>{smmSaldoBusy?'Consultando…':'Consultar saldo'}</button>
 <p class="md-foot md-esa">El saldo de Kinguin ESA no se consulta desde el panel: su llave no vive en la tienda, solo en el conector de Muse (seguridad).</p></div>
 <div class="md-card"><h4>Estado de la tienda</h4>
 {#if !mantSt}<p class="desc">Cargando el estado de la tienda…</p>
 {:else}
 <div class="row"><span><b>{mantSt.mantenimiento?'🟠 En mantenimiento':'🟢 Abierta'}</b><br><small>{mantSt.mantenimiento?'Los clientes solo ven el letrero de «Estamos haciendo mejoras». Con tu sesión de admin tú sigues viendo la tienda y el panel normales: el interruptor nunca te deja fuera.':'Los clientes ven la tienda completa.'} El estado se guarda en la base (vg_site_config) y la tienda lo lee al cargar; si la base no responde, la tienda abre como siempre.</small></span>
 {#if mantSt.mantenimiento}<button class="add" disabled={mantBusy} onclick={()=>setTiendaEstado(false)}>Abrir tienda</button>{:else}<button class="viewbtn danger" disabled={mantBusy} onclick={()=>setTiendaEstado(true)}>Poner en mantenimiento</button>{/if}</div>
 <label class="field">Mensaje del letrero (opcional)<input bind:value={mantMsg} placeholder="Ej. Volvemos hoy a las 6 pm"></label>
 <p class="desc">Si escribes un mensaje, se guarda junto con el próximo cambio de estado y sale bajo el letrero. El letrero siempre trae el botón de WhatsApp de la tienda.</p>
 {/if}
 </div>
 <div class="md-card"><h4>Respaldo de datos</h4>
 <p class="desc">Descargas CSV generadas en tu navegador con tu sesión de admin, con la tabla completa (no solo lo cargado en pantalla). No cambian nada en la base: son solo lectura, para tu respaldo y tu contabilidad.</p>
 <div class="tools">
  <button class="viewbtn" disabled={!!bkBusy} onclick={()=>respaldo('products','catalogo-productos')}>{bkBusy==='catalogo-productos'?'Generando…':'Catálogo · Servicios'}</button>
  <button class="viewbtn" disabled={!!bkBusy} onclick={()=>respaldo('vg_xbox_games','catalogo-xbox-codigos')}>{bkBusy==='catalogo-xbox-codigos'?'Generando…':'Catálogo · Xbox códigos'}</button>
  <button class="viewbtn" disabled={!!bkBusy} onclick={()=>respaldo('orders','pedidos')}>{bkBusy==='pedidos'?'Generando…':'Pedidos'}</button>
  <button class="viewbtn" disabled={!!bkBusy} onclick={()=>respaldo('vg_users','usuarios')}>{bkBusy==='usuarios'?'Generando…':'Usuarios'}</button>
 </div>
 {#if bkMsg}<p class="ok-note">{bkMsg}</p>{/if}
 </div>
 <div class="md-card md-wide"><h4>Cola de atención</h4>
 {#each orders.filter(o=>o.status==='pendiente').slice(0,10) as o}<button class="order-card" onclick={()=>{tab='bandeja';openOrder(o)}}><span><b>#{o.id} · {o.product_title||o.items?.[0]?.title}</b><small>{o.customer_name||o.client_name} · {when(o.created_at)}</small></span><b>{money(o.total)}</b></button>
 {:else}<p class="desc">Sin pedidos pendientes.</p>{/each}
 </div>
 </div>
{:else if tab==='bandeja'}
 <div class="bjRoot" class:kLight={bjView==='K'} class:aMode={bjView==='A'}>
 <h3>Bandeja de pedidos</h3><p class="tab-sub">Busca por folio, cliente, correo, teléfono o producto; filtra por estado, tipo de entrega y método de pago. Con «Cargar más pedidos» llegas a los pedidos viejos, y «Exportar CSV» baja los visibles para tu contabilidad.</p>
 <div class="tools"><input bind:value={q} placeholder="Folio (#id), cliente, correo, teléfono o producto">
 <select bind:value={filter}><option value="todos">Todos los estados</option><option value="pendiente">Pendiente</option><option value="proceso">Proceso</option><option value="entregado">Entregado</option><option value="cancelado">Cancelado</option></select>
 <select bind:value={dfilter}><option value="todos">Toda entrega</option><option value="manual">Manual</option><option value="kinguin">API Kinguin</option><option value="smmturk">SMMTurk</option></select>
 <select bind:value={pfilter}><option value="todos">Todo pago</option><option value="BBVA">BBVA</option><option value="OXXO">OXXO</option><option value="Binance">Binance</option><option value="Sin identificar">Sin identificar</option></select>
 <button class="viewbtn" onclick={exportCSV}>Exportar CSV</button>
 <span class="count">{visibleOrders.length} visibles · {orders.length} cargados{#if ordTotal}{' de '+ordTotal}{/if}</span></div>
 {#snippet sumSpans()}
    <span class="od-l1"><span class="od-folio">Pedido #{selected.id}</span><span class="od-pill od-{selected.status}">{selected.status}</span><span class="od-total">{money(selected.total)}</span><span class="od-cli">{selected.customer_name||selected.client_name} · {selected.customer_phone||selected.client_phone||'sin teléfono'}</span></span>
    <span class="od-l2"><span class="od-prod">{selected.items?.[0]?.title||selected.product_title||'Pedido'}{#if selected.items?.[0]?.option} · {selected.items[0].option}{/if}</span><span class="od-meta">{when(selected.created_at)} · Pago: <b>{payMethodOf(selected)}</b> · Entrega: <b>{methodLabel[methodOf(selected)]}</b>{#if selected.customer_email} · {selected.customer_email}{/if}</span></span>
  {/snippet}
  {#snippet accionesBtns()}
    {#if selected.status==='pendiente'}<button class="add buy" onclick={()=>setStatus('proceso')}>Pago verificado → Proceso</button>{/if}
    {#if selected.status!=='entregado'}<button class="viewbtn" onclick={()=>setStatus('entregado')}>Marcar entregado</button>{/if}
    {#if selected.status!=='cancelado'}<button class="viewbtn danger" onclick={()=>setStatus('cancelado')}>Cancelar</button>{/if}
  {/snippet}
  {#snippet metodoBtns()}
    <button class="pay-method mini" class:on={deliveryMethod==='manual'} onclick={()=>deliveryMethod='manual'}><b>Manual</b></button>
    <button class="pay-method mini" class:on={deliveryMethod==='kinguin'} onclick={()=>deliveryMethod='kinguin'}><b>API Kinguin</b></button>
    <button class="pay-method mini" class:on={deliveryMethod==='smmturk'} onclick={()=>deliveryMethod='smmturk'}><b>SMMTurk</b></button>
    <button class="viewbtn" onclick={saveDelivery}>Guardar método de entrega</button>
  {/snippet}
  {#snippet bloqueDatos()}
{#each selected.items||[] as x}<div class="row"><span>{x.title}<br><small>{x.option||''}</small></span><b>{money(x.price)}</b></div>{/each}
{#each ddRows as r}<div class="drow">{#if r.label}<span>{r.label}:</span> {/if}<b>{r.value}</b></div>{/each}
  {/snippet}
  {#snippet bloqueCosto()}
  {#if selCod.length}
  {#if !costoMap}<p class="desc">Cargando costos Kinguin…</p>
  {:else}
  {#each selCod as y}
   <div class="row"><span>{y.x.title}<br><small>{#if costoMap.get(y.slug)!=null}Costo Kinguin: {money(costoMap.get(y.slug))} · se vendió en {money(y.x.price)}{:else}Este código no tiene costo Kinguin cargado en vg_precios_kinguin.{/if}</small></span>
   <b>{#if costoMap.get(y.slug)!=null}{(+y.x.price-costoMap.get(y.slug))>=0?'+':''}{money(+y.x.price-costoMap.get(y.slug))}{:else}Costo: sin registro{/if}</b></div>
  {/each}
  {#if selProfit&&selProfit.nCosto}<p class="desc">Ganancia en los códigos con costo cargado de este pedido: <b>{selProfit.ganancia>=0?'+':''}{money(selProfit.ganancia)}</b> (costo total {money(selProfit.costo)}).{#if selProfit.nCosto<selProfit.nCod} {selProfit.nCod-selProfit.nCosto} código(s) sin costo cargado quedan fuera del cálculo.{/if}</p>
  {:else}<p class="desc">Ningún código de este pedido tiene costo Kinguin cargado: la ganancia no se puede calcular y no se estima.</p>{/if}
  {/if}
  {:else}<p class="desc">Costo: sin registro — este pedido no trae juegos en código; la ganancia solo se calcula en códigos Xbox con costo Kinguin cargado.</p>{/if}
  {/snippet}
  {#snippet bloqueSMM()}
{#each smmBlocks as b}
   <div class="row"><span><b>Servicio {b.service} · cantidad {b.qty}</b><br><small>{#if b.oid}Orden SMMTurk #{b.oid} · anotado en el pedido: {b.estadoLocal||'—'}{:else}Aún no enviado a SMMTurk: el pedido no trae id de orden del proveedor.{/if}</small>
   {#if b.oid&&smmTrack[b.oid]?.estado}<br><small>Estado en SMMTurk: <b>{smmTrack[b.oid].estado}</b><br>{smmTrack[b.oid].detalle}</small>{/if}
   {#if b.oid&&smmTrack[b.oid]?.msg}<br><small>{smmTrack[b.oid].msg}</small>{/if}
   {#if b.oid&&smmTrack[b.oid]?.err}<br><small style="color:#ff9c9c">{smmTrack[b.oid].err}</small>{/if}</span>
   {#if b.oid}<span class="smm-btns">
    <button class="viewbtn" disabled={smmTrack[b.oid]?.busy} onclick={()=>smmStatus(b)}>Estado</button>
    <button class="viewbtn" disabled={smmTrack[b.oid]?.busy} onclick={()=>smmAccion(b,'refill')}>Refill</button>
    <button class="viewbtn danger" disabled={smmTrack[b.oid]?.busy} onclick={()=>smmAccion(b,'cancel')}>Cancelar</button>
   </span>{/if}
   </div>
  {/each}
  <p class="desc">El estado, el refill y la cancelación se piden a SMMTurk en el momento por el endpoint del panel; lo que el proveedor responda es lo que se muestra, sin marcar nada a mano.</p>
  {/snippet}
  {#snippet bloqueNota()}
  <p class="desc">Solo la ve el panel: el cliente no la ve en su cuenta ni en el chat. Sirve para recordatorios del pedido («paga el viernes», «pedir a tal proveedor»).</p>
  <label class="field">Nota<textarea rows="2" bind:value={noteText} placeholder="Escribe tu nota interna de este pedido"></textarea></label>
  {#if noteErr}<p class="note">{noteErr}</p>{/if}{#if noteOk}<p class="ok-note">{noteOk}</p>{/if}
  <button class="viewbtn" disabled={noteBusy} onclick={saveNote}>{noteBusy?'Guardando…':'Guardar nota interna'}</button>
  {/snippet}
  {#snippet bloqueCorregir()}
  {#if !corrMode}
  <p class="desc">¿El pedido quedó mal capturado? Corrige el total, el producto o los datos de entrega; la corrección queda registrada en el Historial con el antes y el después.</p>
  <button class="viewbtn" onclick={openCorr}>Corregir este pedido</button>
  {:else if corr}
  <div class="corr-form">
   <label class="field">Total (MXN)<input type="number" min="0" step="0.01" bind:value={corr.total}></label>
   <label class="field">Producto / título<input bind:value={corr.title}></label>
   <label class="field">Opción<input bind:value={corr.option}></label>
   <label class="field">Datos de entrega<textarea rows="4" bind:value={corr.delivery}></textarea></label>
  </div>
  {#if selected.status==='entregado'}<p class="note">OJO: este pedido ya está ENTREGADO. La corrección cambia lo que se ve de un pedido ya cerrado.</p>{/if}
  {#if corrErr}<p class="note">{corrErr}</p>{/if}
  <div class="checkout-actions"><button class="add" disabled={corrBusy} onclick={saveCorrection}>{corrBusy?'Guardando…':'Guardar corrección'}</button><button class="viewbtn" disabled={corrBusy} onclick={()=>{corrMode=false;corr=null}}>Cancelar</button></div>
  {/if}
  {/snippet}
  {#snippet bloqueComprobante()}
  <div class="od-proof-flex"><button class="od-thumb" onclick={()=>proofBig=true}><img src={proof} alt="Comprobante de pago"><span>Toca para ampliar</span></button><div class="od-proof-txt"><b>{payMethodOf(selected)}</b><br>{when(selected.created_at)}<p class="desc">Clic en la miniatura para verlo grande.</p></div></div>
  {/snippet}
  {#snippet bloqueEntregar()}
  <label class="field">Entregar código / datos<textarea rows="3" bind:value={deliverText} placeholder="Código, cuenta o instrucciones para el cliente"></textarea></label>
  <button class="add buy" disabled={busy||!deliverText.trim()} onclick={deliver}>Enviar entrega al chat</button>
  {/snippet}
  {#snippet bloquePlantillas()}
    <div class="plantillas">
     <p class="plantillas-label">Mensajes rápidos — toca uno y queda escrito en el chat, listo para enviar:</p>
     <div class="plantillas-chips">{#each plantillas as p}<button class="pchip" onclick={()=>usarPlantilla(p)}>{p}</button>{/each}<button class="pchip edit" onclick={()=>{plantillasText=plantillas.join('\n');plantillasEdit=!plantillasEdit;plantillasMsg=''}}>✎ Editar mensajes</button></div>
     {#if plantillasEdit}
     <label class="field">Mensajes precargados (uno por línea)<textarea rows="6" bind:value={plantillasText}></textarea></label>
     <div class="checkout-actions"><button class="add" onclick={guardarPlantillas}>Guardar mensajes</button><button class="viewbtn" onclick={()=>plantillasEdit=false}>Cancelar</button></div>
     {/if}
     {#if plantillasMsg}<p class="desc">{plantillasMsg}</p>{/if}
    </div>
  {/snippet}
{#snippet detalleE(conVolver)}
{#if conVolver}<button class="link-btn od-back" onclick={()=>selected=null}>← Bandeja</button>{/if}
<div class="order-detail" class:detV1={detDesign==='1'} class:detV2={detDesign==='4'}>
<div class="od-head">
   <div class="od-sum">{@render sumSpans()}</div>
   <div class="od-line">{@render accionesBtns()}{@render metodoBtns()}</div>
  </div>
{#if detDesign==='2'}
  <!-- Variante 2 · Por pasos: 1 Verificar, 2 Entregar, 3 Chat. -->
  <div class="detSteps">
   <button class:on={detStep===1} onclick={()=>detStep=1}>1 · Verificar</button>
   <button class:on={detStep===2} onclick={()=>detStep=2}>2 · Entregar</button>
   <button class:on={detStep===3} onclick={()=>detStep=3}>3 · Chat</button>
  </div>
  {#if detStep===1}
  <div class="odE-grid">
   <div class="odE-card"><h4>Datos de entrega</h4>{@render bloqueDatos()}</div>
   {#if proof}<div class="odE-card"><h4>Comprobante</h4>{@render bloqueComprobante()}</div>{/if}
   {#if smmBlocks.length}<div class="odE-card"><h4>Seguimiento SMMTurk</h4>{@render bloqueSMM()}</div>{/if}
   <div class="odE-card"><h4>Costo y ganancia</h4>{@render bloqueCosto()}</div>
   <div class="odE-card full"><h4>Nota interna</h4>{@render bloqueNota()}<h4>Corregir pedido</h4>{@render bloqueCorregir()}</div>
  </div>
  <button class="add buy detNext" onclick={()=>detStep=2}>Sigue: Entregar →</button>
  {:else if detStep===2}
  <div class="odE-grid">
   <div class="odE-card full"><h4>Entregar al cliente</h4>{@render bloqueEntregar()}</div>
  </div>
  <button class="add buy detNext" onclick={()=>detStep=3}>Sigue: Chat →</button>
  {:else}
  <div class="odE-grid">
   <div class="odE-card full"><h4>Chat con el cliente</h4>{@render bloquePlantillas()}<Chat type="order" refId={selected.id} {user} {profile} admin={true} preset={chatPreset}/></div>
  </div>
  {/if}
{:else if detDesign==='3'}
  <!-- Variante 3 · Chat protagonista: chat primero y grande; la
       entrega pegada al chat; datos/comprobante/costo plegados. -->
  <div class="odE-grid">
   <div class="odE-card full detChatCard"><h4>Chat con el cliente</h4>{@render bloquePlantillas()}<Chat type="order" refId={selected.id} {user} {profile} admin={true} preset={chatPreset}/></div>
   <div class="odE-card full"><h4>Entregar al cliente</h4>{@render bloqueEntregar()}</div>
  </div>
  <button class="viewbtn detMoreBtn" onclick={()=>detMore=!detMore}>{detMore?'▾ Ocultar datos del pedido':'▸ Ver datos, comprobante y costo'}</button>
  {#if detMore}
  <div class="odE-grid detV3more">
   <div class="odE-card"><h4>Datos de entrega</h4>{@render bloqueDatos()}</div>
   {#if proof}<div class="odE-card"><h4>Comprobante</h4>{@render bloqueComprobante()}</div>{/if}
   {#if smmBlocks.length}<div class="odE-card"><h4>Seguimiento SMMTurk</h4>{@render bloqueSMM()}</div>{/if}
   <div class="odE-card"><h4>Costo y ganancia</h4>{@render bloqueCosto()}</div>
   <div class="odE-card full"><h4>Nota interna</h4>{@render bloqueNota()}<h4>Corregir pedido</h4>{@render bloqueCorregir()}</div>
  </div>
  {/if}
{:else if detDesign==='4'}
  <!-- Variante 1+ · Columnas mejorada (pedido de Miguel 2026-12-30):
       info FIJA a la izquierda; a la derecha, Entregar y Chat en
       tarjetas SEPARADAS; comprobante grande; mensajes ordenados. -->
  <div class="odE-grid detV2grid">
   <div class="detColInfo">
    <div class="odE-card"><h4>Datos de entrega</h4>{@render bloqueDatos()}</div>
    {#if proof}<div class="odE-card"><h4>Comprobante</h4>{@render bloqueComprobante()}</div>{/if}
    {#if smmBlocks.length}<div class="odE-card"><h4>Seguimiento SMMTurk</h4>{@render bloqueSMM()}</div>{/if}
    <div class="odE-card"><h4>Costo y ganancia</h4>{@render bloqueCosto()}</div>
    <div class="odE-card"><h4>Nota interna</h4>{@render bloqueNota()}<h4>Corregir pedido</h4>{@render bloqueCorregir()}</div>
   </div>
   <div class="detColWork">
    <div class="odE-card"><h4>Entregar al cliente</h4>{@render bloqueEntregar()}</div>
    <div class="odE-card"><h4>Chat con el cliente</h4>{@render bloquePlantillas()}<Chat type="order" refId={selected.id} {user} {profile} admin={true} preset={chatPreset}/></div>
   </div>
  </div>
{:else if detDesign==='5'}
  <!-- Variante NUEVA · Espacio de trabajo (Miguel 2026-12-30: «quiero
       que en verdad se note el cambio»): NO son las tarjetas de siempre
       reordenadas — es un espacio de 3 zonas con identidad propia:
       resumen del cliente a la izquierda, chat protagonista al centro
       con fondo propio, y acciones a la derecha con el avance del
       pedido (Pendiente → Proceso → Entregado) en pastilla. -->
  <div class="detN">
   <aside class="detN-side">
    <div class="detN-cli"><span class="detN-ava">{(selected.customer_name||selected.client_name||'C').trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase()}</span><div><b>{selected.customer_name||selected.client_name||'Cliente'}</b><small>{selected.customer_phone||selected.client_phone||'sin teléfono'}{#if selected.customer_email}<br>{selected.customer_email}{/if}</small></div></div>
    <div class="detN-prod">{selected.items?.[0]?.title||selected.product_title||'Pedido'}{#if selected.items?.[0]?.option} · {selected.items[0].option}{/if}</div>
    <div class="detN-total">{money(selected.total)}</div>
    <div class="detN-meta">{when(selected.created_at)} · Pago: <b>{payMethodOf(selected)}</b> · Entrega: <b>{methodLabel[methodOf(selected)]}</b></div>
    {#if proof}<div class="detN-proof"><button class="od-thumb" onclick={()=>proofBig=true}><img src={proof} alt="Comprobante de pago"><span>Toca para ampliar</span></button></div>{/if}
    <div class="detN-block"><h4>Datos de entrega</h4>{@render bloqueDatos()}</div>
    <div class="detN-block"><h4>Costo y ganancia</h4>{@render bloqueCosto()}</div>
   </aside>
   <section class="detN-chat">
    <h4>💬 Chat con el cliente</h4>
    {@render bloquePlantillas()}
    <Chat type="order" refId={selected.id} {user} {profile} admin={true} preset={chatPreset}/>
   </section>
   <aside class="detN-act">
    <div class="detN-steps">
     <span class:on={selected.status==='pendiente'||selected.status==='proceso'||selected.status==='entregado'}>Pendiente</span><i></i><span class:on={selected.status==='proceso'||selected.status==='entregado'}>En proceso</span><i></i><span class:on={selected.status==='entregado'}>Entregado</span>
    </div>
    {#if selected.status==='cancelado'}<p class="detN-cancel">Pedido cancelado</p>{/if}
    <div class="detN-block"><h4>Entregar al cliente</h4>{@render bloqueEntregar()}</div>
    {#if smmBlocks.length}<div class="detN-block"><h4>Seguimiento SMMTurk</h4>{@render bloqueSMM()}</div>{/if}
    <div class="detN-block"><h4>Nota interna</h4>{@render bloqueNota()}<h4>Corregir pedido</h4>{@render bloqueCorregir()}</div>
   </aside>
  </div>
{:else}
  <div class="odE-grid">
   <div class="odE-card"><h4>Datos de entrega</h4>{@render bloqueDatos()}</div>
   {#if proof}<div class="odE-card"><h4>Comprobante</h4>{@render bloqueComprobante()}</div>{/if}
   {#if smmBlocks.length}<div class="odE-card"><h4>Seguimiento SMMTurk</h4>{@render bloqueSMM()}</div>{/if}
   <div class="odE-card"><h4>Costo y ganancia</h4>{@render bloqueCosto()}</div>
   <div class="odE-card full detWork"><h4>Entregar al cliente</h4>
    {@render bloqueEntregar()}
    {@render bloquePlantillas()}
    <Chat type="order" refId={selected.id} {user} {profile} admin={true} preset={chatPreset}/>
   </div>
   <div class="odE-card full"><h4>Nota interna</h4>{@render bloqueNota()}<h4>Corregir pedido</h4>{@render bloqueCorregir()}</div>
  </div>
{/if}
  {#if proofBig&&proof}<div class="od-lightbox" role="button" tabindex="-1" aria-label="Cerrar comprobante" onclick={()=>proofBig=false}><img src={proof} alt="Comprobante de pago ampliado"></div>{/if}
</div>
{/snippet}
<!-- Selectores de Vista / Ideas / Detalle ELIMINADOS (Miguel
     2026-12-30: «quita todo lo demas para que no siga saliendo todo
     eso ahi»). La Bandeja queda fija: PC = Consola, movil = A, y el
     detalle fijo en «3 · Chat» (candados junto a los restore). -->
{#if bjView==='A'}
 <div class="bjA" class:open={!!selected} class:altOn={!!selected}>
  <div class="aList">
   <input class="aSearch" bind:value={q} placeholder="Buscar pedido, cliente o producto…">
   {#each visibleOrders as o}
   <button class="aRow" class:on={selected?.id===o.id} onclick={()=>{aPinOpen=false;aStepManual=null;openOrder(o)}}>
    <span class="aAva">{(o.customer_name||o.client_name||'C').trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase()}</span>
    <span class="aRow-main">
     <span class="aL1"><b>{o.customer_name||o.client_name||'Cliente'}</b><small>{when(o.created_at)}</small></span>
     <span class="aL2">{o.items?.[0]?.title||o.product_title||'Pedido'}{#if o.items?.[0]?.option} · {o.items[0].option}{/if}</span>
     <span class="aL3"><span class="od-pill od-{o.status}">{o.status}</span><span class="aFolio">#{o.id} · {money(o.total)}</span>{#if o.unread_admin}<em class="aUnread">{o.unread_admin}</em>{/if}</span>
    </span>
   </button>
   {:else}<p class="desc">Sin pedidos con este filtro.</p>{/each}
  </div>
  <div class="aConv">
   {#if selected}
   <div class="aHead">
    <button class="aBack" onclick={()=>selected=null} aria-label="Volver a la lista">←</button>
    <span class="aAva">{(selected.customer_name||selected.client_name||'C').trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase()}</span>
    <div class="aHead-main"><b>{selected.customer_name||selected.client_name||'Cliente'}</b><small>Pedido #{selected.id} · {when(selected.created_at)}{#if selected.customer_phone||selected.client_phone} · {selected.customer_phone||selected.client_phone}{/if}</small></div>
    <span class="od-pill od-{selected.status}">{selected.status}</span>
   </div>
   <div class="aPin" class:open={aPinOpen}>
    <button class="aPin-toggle" onclick={()=>aPinOpen=!aPinOpen}>Detalle del pedido {aPinOpen?'▴':'▾'}</button>
    <div class="aPin-det">
    {#each selected.items||[] as x}<div class="aPin-row"><span>{x.title}{#if x.option} · <small>{x.option}</small>{/if}</span><b>{money(x.price)}</b></div>{/each}
    <div class="aPin-row"><span>Pago: <b>{payMethodOf(selected)}</b> · Entrega: <b>{methodLabel[methodOf(selected)]}</b></span><b>{money(selected.total)}</b></div>
    {#each ddRows as r}<div class="aPin-row"><span>{r.label}: <b>{r.value}</b></span></div>{/each}
    {#if hProof[selected.id]}<img class="aProof" src={hProof[selected.id]} alt="Comprobante de pago">{:else}<button class="viewbtn aProofBtn" onclick={()=>verComprobanteH(selected)}>🧾 Ver comprobante</button>{/if}
    </div>
    {#if selected.status==='pendiente'}
     <button class="add buy aPrimary" onclick={()=>quickStatus(selected,'proceso')}>Autorizar y enviar</button>
    {:else if selected.status==='proceso'}
     <label class="field">Entregar código / datos<textarea rows="2" bind:value={hText[selected.id]} placeholder="Pega aquí el código o los datos de la cuenta…"></textarea></label>
     <button class="add buy aPrimary" disabled={!hText[selected.id]?.trim()} onclick={()=>entregarH(selected)}>Enviar entrega</button>
    {:else if selected.status==='entregado'}
     <p class="mDone">✓ Entregado</p>
    {/if}
   </div>
   <div class="plantillas aChatChips"><p class="plantillas-label">Mensajes rápidos para el chat:</p><div class="pchips">{#each plantillas as p}<button class="pchip" onclick={()=>usarPlantilla(p)}>{p}</button>{/each}<button class="pchip edit" onclick={()=>{setBjView('E');openOrder(selected)}}>✎ Editar mensajes</button></div></div>
   <div class="aChat"><Chat type="order" refId={selected.id} {user} {profile} admin={true} preset={chatPreset}/></div>
   {:else}
   <div class="aEmpty"><p>Elige una conversación de la lista para atenderla aquí: el pedido, el comprobante, tus mensajes rápidos y el chat quedan en una sola pantalla.</p></div>
   {/if}
  </div>
 </div>
 {#if selected}
 <div class="aAlt">
  <div class="aHead">
   <button class="aBack" onclick={()=>selected=null} aria-label="Volver a la lista">←</button>
   <span class="aAva">{(selected.customer_name||selected.client_name||'C').trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase()}</span>
   <div class="aHead-main"><b>{selected.customer_name||selected.client_name||'Cliente'}</b><small>Pedido #{selected.id} · {money(selected.total)}{#if selected.customer_phone||selected.client_phone} · {selected.customer_phone||selected.client_phone}{/if}</small></div>
   <span class="od-pill od-{selected.status}">{selected.status}</span>
  </div>
   <div class="v3steps">
    <button class:on={aPaso==='1'} onclick={()=>aStepManual='1'}>1 · Verificar</button>
    <button class:on={aPaso==='2'} onclick={()=>aStepManual='2'}>2 · Entregar</button>
    <button class:on={aPaso==='3'} onclick={()=>aStepManual='3'}>3 · Chat</button>
   </div>
   <div class="v3body">
    {#if aPaso==='1'}
     {#each selected.items||[] as x}<div class="aPin-row"><span>{x.title}{#if x.option} · <small>{x.option}</small>{/if}</span><b>{money(x.price)}</b></div>{/each}
     <div class="aPin-row"><span>Pago: <b>{payMethodOf(selected)}</b> · Entrega: <b>{methodLabel[methodOf(selected)]}</b></span><b>{money(selected.total)}</b></div>
     {#each ddRows as r}<div class="aPin-row"><span>{r.label}: <b>{r.value}</b></span></div>{/each}
     {#if hProof[selected.id]}<img class="aProof big" src={hProof[selected.id]} alt="Comprobante de pago">{:else}<button class="viewbtn" onclick={()=>verComprobanteH(selected)}>🧾 Ver comprobante grande</button>{/if}
     {#if selected.status==='pendiente'}<button class="add buy aPrimary" onclick={()=>{quickStatus(selected,'proceso');aStepManual='2'}}>Pago verificado → Entregar</button>
     {:else}<p class="mDone">✓ Pago verificado</p><button class="add buy aPrimary" onclick={()=>aStepManual='2'}>Ir a entregar →</button>{/if}
    {:else if aPaso==='2'}
     {#if selected.status==='entregado'}<p class="mDone">✓ Este pedido ya fue entregado.</p>
     {:else}
      <div class="plantillas"><p class="plantillas-label">Mensajes rápidos para la entrega:</p><div class="pchips tidy">{#each plantillas as p}<button class="pchip" onclick={()=>hText[selected.id]=p}>{p}</button>{/each}</div></div>
      <label class="field">Código / datos de la cuenta<textarea rows="3" bind:value={hText[selected.id]} placeholder="Pega aquí el código o los datos…"></textarea></label>
      <button class="add buy aPrimary" disabled={!hText[selected.id]?.trim()} onclick={()=>{entregarH(selected);aStepManual='3'}}>Enviar entrega →</button>
     {/if}
    {:else}
     <div class="plantillas"><p class="plantillas-label">Mensajes rápidos:</p><div class="pchips tidy">{#each plantillas as p}<button class="pchip" onclick={()=>usarPlantilla(p)}>{p}</button>{/each}</div></div>
     <div class="aChat inV3"><Chat type="order" refId={selected.id} {user} {profile} admin={true} preset={chatPreset}/></div>
    {/if}
   </div>
 </div>
 {/if}
{:else if bjView==='M'}
 <div class="bjM">
  <div class="mCounts">
   <div class="mStat"><b>{orders.filter(o=>o.status==='pendiente').length}</b><span>Pendientes</span></div>
   <div class="mStat"><b>{orders.filter(o=>o.status==='proceso').length}</b><span>En proceso</span></div>
   <div class="mStat"><b>{orders.filter(o=>o.status==='entregado'&&new Date(o.created_at).toDateString()===new Date().toDateString()).length}</b><span>Entregados hoy</span></div>
   <p class="mCounts-note">Conteos sobre los pedidos cargados en la lista.</p>
  </div>
  {#each visibleOrders as o}
  <article class="mRow">
   <div class="mHead">
    <div class="mHead-main">
     <p class="mL1"><span class="mFolio">#{o.id}</span><span class="od-pill od-{o.status}">{o.status}</span><span class="mTotal">{money(o.total)}</span></p>
     <p class="mProd">{o.items?.[0]?.title||o.product_title||'Pedido'}{#if o.items?.[0]?.option} · <span class="mOpt">{o.items[0].option}</span>{/if}</p>
     <p class="mCli">{o.customer_name||o.client_name||'Cliente'}{#if o.customer_phone||o.client_phone} · {o.customer_phone||o.client_phone}{/if} · {when(o.created_at)}</p>
    </div>
    {#if hProof[o.id]}<button class="mThumbBtn" onclick={()=>hLightbox=hProof[o.id]}><img class="mThumb" src={hProof[o.id]} alt="Comprobante"></button>
    {:else}<button class="mProofBtn" onclick={()=>verComprobanteH(o)}>🧾<span>Comprobante</span></button>{/if}
    <div class="mMenuWrap">
     <button class="mDots" onclick={()=>mMenu=mMenu===o.id?null:o.id} aria-label="Más acciones">⋯</button>
     {#if mMenu===o.id}
     <div class="mMenu">
      <button onclick={()=>{mMenu=null;const abrir=!mChat[o.id];mChat[o.id]=abrir;if(abrir)openOrder(o)}}>💬 Chat del pedido</button>
      <button onclick={()=>{mMenu=null;setBjView('E');openOrder(o)}}>Nota interna / Corregir…</button>
      {#if o.status!=='cancelado'}<button class="danger" onclick={()=>{mMenu=null;quickStatus(o,'cancelado')}}>Cancelar pedido</button>{/if}
     </div>
     {/if}
    </div>
   </div>
   <div class="mData">
    <div class="mDrow"><span>Pago</span><b>{payMethodOf(o)}</b></div>
    <div class="mDrow"><span>Entrega</span><b>{methodLabel[methodOf(o)]}</b></div>
    {#each ddRowsOf(o) as r}<div class="mDrow"><span>{r.label}</span><b>{r.value}</b></div>{/each}
    {#if profitOf(o,costoMap).hayCosto}<div class="mDrow"><span>Ganancia</span><b class="mGan">+{money(profitOf(o,costoMap).ganancia)}</b></div>{/if}
   </div>
   {#each smmBlocksOf(o) as b}
   <p class="mSmm">SMMTurk · servicio {b.service} · cantidad {b.qty}{#if b.oid} · orden #{b.oid} · {b.estadoLocal||''}{:else} · aún no enviado{/if}</p>
   {/each}
   {#if o.status==='pendiente'}
   <div class="mAction"><button class="mPrimary" onclick={()=>quickStatus(o,'proceso')}>Autorizar y enviar</button></div>
   {:else if o.status==='proceso'}
   <div class="mDeliver">
    <div class="plantillas">
     <p class="plantillas-label">Mensajes rápidos</p>
     <div class="pchips">{#each plantillas as p}<button class="pchip" onclick={()=>hText[o.id]=p}>{p}</button>{/each}<button class="pchip edit" onclick={()=>{setBjView('E');openOrder(o)}}>✎ Editar mensajes</button></div>
    </div>
    <label class="field">Entregar código / datos<textarea rows="2" bind:value={hText[o.id]} placeholder="Pega aquí el código o los datos de la cuenta…"></textarea></label>
    <div class="mAction"><button class="mPrimary" disabled={!hText[o.id]?.trim()} onclick={()=>entregarH(o)}>Enviar entrega</button></div>
   </div>
   {:else if o.status==='entregado'}
   <p class="mDone">✓ Entregado</p>
   {/if}
   {#if mChat[o.id]&&selected?.id===o.id}
   <div class="mChatBox"><Chat type="order" refId={selected.id} {user} {profile} admin={true} preset={chatPreset}/></div>
   {/if}
  </article>
  {:else}<p class="desc">Sin pedidos con ese filtro.</p>{/each}
  {#if ordTotal&&orders.length<ordTotal}<button class="viewbtn" disabled={ordBusy} onclick={loadMoreOrders}>{ordBusy?'Cargando más…':'Cargar más pedidos'}</button>{/if}
  {#if hLightbox}
  <div class="od-lightbox" role="button" tabindex="-1" aria-label="Cerrar comprobante" onclick={()=>hLightbox=null}><img src={hLightbox} alt="Comprobante grande"></div>
  {/if}
 </div>
{:else if bjView==='E'}
 <div class="bj-grid" class:has-sel={!!selected}>
  <div class="bj-list">
   <p class="bj-title">Pedidos</p>
   {#each visibleOrders as o}<button class="order-card" class:on={selected?.id===o.id} onclick={()=>openOrder(o)}><span><b>#{o.id} · {o.product_title||o.items?.[0]?.title||'Pedido'}</b><small>{o.customer_name||o.client_name} · {when(o.created_at)} · {o.status} · entrega {methodLabel[methodOf(o)]}{#if o.unread_admin} · sin leer{/if}</small></span><b>{money(o.total)}</b></button>
 {:else}<p class="desc">Sin pedidos con ese filtro.</p>{/each}
   {#if ordTotal&&orders.length<ordTotal}<button class="viewbtn" disabled={ordBusy} onclick={loadMoreOrders}>{ordBusy?'Cargando más…':'Cargar más pedidos ('+orders.length+' de '+ordTotal+')'}</button>{/if}
  </div>
  <div class="bj-det">
  {#if selected}{@render detalleE(true)}
  {:else}<div class="order-detail bj-empty"><p class="desc">Elige un pedido de la lista para ver su detalle aquí mismo: autorizar, comprobante, entrega y chat, sin salir de la Bandeja.</p></div>{/if}
  </div>
 </div>
{:else if bjView==='G'}
 <div class="bjG" class:has-sel={!!selected}>
  <div class="bjG-list">
   {#each visibleOrders as o}
   <div class="gRow" class:on={selected?.id===o.id}>
    <button class="gRow-main" onclick={()=>openOrder(o)}>
     <span class="gRow-l1"><b>#{o.id} · {o.items?.[0]?.title||o.product_title||'Pedido'}</b><span class="od-pill od-{o.status}">{o.status}</span><b class="gRow-total">{money(o.total)}</b></span>
     <span class="gRow-l2">{o.customer_name||o.client_name||'Cliente'}{#if o.items?.[0]?.option} · {o.items[0].option}{/if} · Pago: {payMethodOf(o)} · Entrega: {methodLabel[methodOf(o)]} · {when(o.created_at)}</span>
    </button>
    <span class="gRow-actions">
     {#if o.status==='pendiente'}<button class="mini buy" onclick={()=>quickStatus(o,'proceso')}>Proceso</button>{/if}
     {#if o.status==='proceso'}<button class="mini" onclick={()=>quickStatus(o,'entregado')}>Entregado</button>{/if}
    </span>
   </div>
   {:else}<p class="desc">Sin pedidos con ese filtro.</p>{/each}
   {#if ordTotal&&orders.length<ordTotal}<button class="viewbtn" disabled={ordBusy} onclick={loadMoreOrders}>{ordBusy?'Cargando más…':'Cargar más pedidos ('+orders.length+' de '+ordTotal+')'}</button>{/if}
  </div>
  <div class="bj-det">
  {#if selected}{@render detalleE(true)}
  {:else}<div class="order-detail bj-empty"><p class="desc">Vista previa: elige un pedido de la lista. Los datos clave ya se ven en cada fila y Proceso / Entregado se pulsan sin abrir.</p></div>{/if}
  </div>
 </div>
{:else if bjView==='H'}
 <div class="bjH">
  {#each visibleOrders as o}
  <article class="hCard">
   <div class="hHead">
    <span class="od-folio">Pedido #{o.id}</span><span class="od-pill od-{o.status}">{o.status}</span><span class="od-total">{money(o.total)}</span>
    <span class="hMeta">{o.customer_name||o.client_name||'Cliente'} · {o.items?.[0]?.title||o.product_title||'Pedido'}{#if o.items?.[0]?.option} · {o.items[0].option}{/if} · {when(o.created_at)} · Pago: <b>{payMethodOf(o)}</b> · Entrega: <b>{methodLabel[methodOf(o)]}</b>{#if o.customer_email} · {o.customer_email}{/if}</span>
   </div>
   <div class="hGrid">
    <div class="hBlock"><h4>Datos de entrega</h4>
     {#each o.items||[] as x}<div class="row"><span>{x.title}<br><small>{x.option||''}</small></span><b>{money(x.price)}</b></div>{/each}
     {#each ddRowsOf(o) as r}<div class="drow">{#if r.label}<span>{r.label}:</span> {/if}<b>{r.value}</b></div>{/each}
     {#if profitOf(o,costoMap)&&profitOf(o,costoMap).nCosto}<p class="desc">Ganancia en códigos con costo: <b>{profitOf(o,costoMap).ganancia>=0?'+':''}{money(profitOf(o,costoMap).ganancia)}</b></p>{/if}
    </div>
    <div class="hBlock"><h4>Comprobante</h4>
     {#if hProof[o.id]}<div class="od-proof-flex"><button class="od-thumb" onclick={()=>hLightbox=hProof[o.id]}><img src={hProof[o.id]} alt="Comprobante de pago"><span>Toca para ampliar</span></button><div class="od-proof-txt"><b>{payMethodOf(o)}</b><br>{when(o.created_at)}</div></div>
     {:else}<button class="viewbtn" onclick={()=>verComprobanteH(o)}>Ver comprobante</button>{/if}
    </div>
    {#if smmBlocksOf(o).length}<div class="hBlock"><h4>Seguimiento SMMTurk</h4>
     {#each smmBlocksOf(o) as b}<p class="desc"><b>Servicio {b.service} · cantidad {b.qty}</b><br>{#if b.oid}Orden SMMTurk #{b.oid} · {b.estadoLocal||'—'}{:else}Aún no enviado: se manda al pasar a proceso.{/if}</p>{/each}
     <button class="viewbtn" onclick={()=>{openOrder(o);setBjView('E')}}>Estado / Refill / Cancelar en Dos paneles →</button>
    </div>{/if}
    <div class="hBlock hEntrega"><h4>Entregar</h4>
     <div class="od-line"><span class="od-metodo-label">Método:</span>{#each ['manual','kinguin','smmturk'] as m}<button class="pay-method mini" class:on={methodOf(o)===m} onclick={()=>metodoH(o,m)}><b>{methodLabel[m]}</b></button>{/each}</div>
     <label class="field">Entregar código / datos<textarea rows="2" bind:value={hText[o.id]} placeholder="Código, cuenta o instrucciones para el cliente"></textarea></label>
     <div class="plantillas-chips">{#each plantillas as p}<button class="pchip" onclick={()=>hText[o.id]=p}>{p}</button>{/each}</div>
     <div class="checkout-actions">
      {#if o.status==='pendiente'}<button class="add buy" onclick={()=>quickStatus(o,'proceso')}>Pago verificado → Proceso</button>{/if}
      <button class="add buy" disabled={!hText[o.id]?.trim()} onclick={()=>entregarH(o)}>Enviar entrega y marcar entregado</button>
      {#if o.status!=='entregado'&&o.status!=='cancelado'}<button class="viewbtn danger" onclick={()=>quickStatus(o,'cancelado')}>Cancelar</button>{/if}
      <button class="viewbtn" onclick={()=>hChat[o.id]=!hChat[o.id]}>💬 Chat del pedido</button>
     </div>
     {#if hChat[o.id]}<Chat type="order" refId={o.id} {user} {profile} admin={true}/>{/if}
     <p class="desc">Nota interna y corregir pedido: ábrelo en la vista Dos paneles.</p>
    </div>
   </div>
  </article>
  {:else}<p class="desc">Sin pedidos con ese filtro.</p>{/each}
  {#if ordTotal&&orders.length<ordTotal}<button class="viewbtn" disabled={ordBusy} onclick={loadMoreOrders}>{ordBusy?'Cargando más…':'Cargar más pedidos ('+orders.length+' de '+ordTotal+')'}</button>{/if}
  {#if hLightbox}<div class="od-lightbox" role="button" tabindex="-1" aria-label="Cerrar comprobante" onclick={()=>hLightbox=''}><img src={hLightbox} alt="Comprobante de pago ampliado"></div>{/if}
 </div>
{:else if bjView==='I'}
 <div class="bjI">
  <div class="cola-bar">
   <span><b>Cola de pendientes:</b> {cola.length} en espera{#if colaActual} · atendiendo el #{colaActual.id} ({when(colaActual.created_at)}){/if}</span>
   <span class="cola-btns">
    <button class="add buy" disabled={!colaActual} onclick={entregarYSiguiente}>Entregar y siguiente →</button>
    <button class="viewbtn" disabled={!colaActual} onclick={saltarCola}>Saltar →</button>
    <button class="viewbtn" onclick={()=>setBjView('E')}>Ver lista</button>
   </span>
  </div>
  {#if colaActual}{@render detalleE(false)}
  {:else}<div class="order-detail bj-empty"><p class="desc">🎉 Cola vacía: no hay pedidos pendientes por autorizar.</p></div>{/if}
 </div>
{:else if bjView==='J'}
 <div class="bjJ">
  {#each [['pendiente','Pendientes','#f5b544'],['proceso','En proceso','#4f8cff'],['entregado','Entregados','#2fbf71']] as [st,label,col]}
  <section class="jCol">
   <div class="jCol-h" style="--jc:{col}">{label}<span class="jCount">{visibleOrders.filter(o=>o.status===st||(st==='entregado'&&o.status==='cancelado')).length}</span></div>
   <div class="jCards">
   {#each visibleOrders.filter(o=>o.status===st||(st==='entregado'&&o.status==='cancelado')) as o}
    <article class="jCard" class:on={selected?.id===o.id}>
     <button class="jCard-main" onclick={()=>openOrder(o)}>
      <span class="jL1"><b>#{o.id}</b><span class="od-pill od-{o.status}">{o.status}</span><b class="jTotal">{money(o.total)}</b></span>
      <span class="jTitle">{o.items?.[0]?.title||o.product_title||'Pedido'}</span>
      <span class="jMeta">{o.customer_name||o.client_name||'Cliente'}{#if o.items?.[0]?.option} · {o.items[0].option}{/if} · {methodLabel[methodOf(o)]} · {payMethodOf(o)}</span>
     </button>
     <span class="jFoot">
      {#if hProof[o.id]}<button class="jThumbBtn" onclick={()=>openOrder(o)}><img class="jThumb" src={hProof[o.id]} alt="Comprobante"></button>
      {:else}<button class="jProofBtn" onclick={()=>verComprobanteH(o)}>🧾 Comprobante</button>{/if}
      {#if o.status==='pendiente'}<button class="mini buy" onclick={()=>quickStatus(o,'proceso')}>Proceso →</button>{/if}
      {#if o.status==='proceso'}<button class="mini buy" onclick={()=>quickStatus(o,'entregado')}>Entregar →</button>{/if}
     </span>
    </article>
   {:else}<p class="desc jEmpty">Sin pedidos aquí.</p>{/each}
   </div>
  </section>
  {/each}
 </div>
 {#if selected}
 <div class="jBackdrop" role="button" tabindex="-1" aria-label="Cerrar detalle" onclick={()=>selected=null}></div>
 <aside class="jDrawer"><button class="link-btn jClose" onclick={()=>selected=null}>Cerrar ✕</button>{@render detalleE(false)}</aside>
 {/if}
{:else if bjView==='K'}
 <div class="bjK">
  <table class="kTable">
   <colgroup><col style="width:66px"><col style="width:15%"><col><col style="width:96px"><col style="width:112px"><col style="width:98px"></colgroup>
   <thead><tr><th>Folio</th><th>Cliente</th><th>Producto</th><th>Total</th><th>Estado</th><th></th></tr></thead>
   <tbody>
   {#each visibleOrders as o}
    <tr class:on={selected?.id===o.id} onclick={()=>openOrder(o)}>
     <td class="kFolio">#{o.id}</td>
     <td>{o.customer_name||o.client_name||'—'}</td>
     <td>{o.items?.[0]?.title||o.product_title||'Pedido'}<br><small class="kSub">{o.items?.[0]?.option||''} · {payMethodOf(o)} · {methodLabel[methodOf(o)]}</small></td>
     <td class="kTotal">{money(o.total)}</td>
     <td><span class="kPill k-{o.status}">{o.status}</span></td>
     <td class="kAct">
      {#if o.status==='pendiente'}<button class="kBtn buy" onclick={(e)=>{e.stopPropagation();quickStatus(o,'proceso')}}>Proceso</button>{/if}
      {#if o.status==='proceso'}<button class="kBtn buy" onclick={(e)=>{e.stopPropagation();quickStatus(o,'entregado')}}>Entregar</button>{/if}
     </td>
    </tr>
   {:else}<tr><td colspan="6" class="kEmpty">Sin pedidos con ese filtro.</td></tr>{/each}
   </tbody>
  </table>
  {#if ordTotal&&orders.length<ordTotal}<button class="kBtn kMore" disabled={ordBusy} onclick={loadMoreOrders}>{ordBusy?'Cargando más…':'Cargar más pedidos'}</button>{/if}
  {#if selected}
  <div class="kBackdrop" role="button" tabindex="-1" aria-label="Cerrar detalle" onclick={()=>selected=null}></div>
  <aside class="kDrawer"><button class="link-btn kClose" onclick={()=>selected=null}>Cerrar ✕</button>{@render detalleE(false)}</aside>
  {/if}
 </div>
{:else if bjView==='L'}
 <div class="bjL">
  <nav class="lRail">
   <p class="lRail-t">Estados</p>
   {#each [['todos','Todos'],['pendiente','Pendientes'],['proceso','En proceso'],['entregado','Entregados'],['cancelado','Cancelados']] as [v,label]}
   <button class="lNav" class:on={filter===v} onclick={()=>filter=v}>{label}<span class="lCount">{v==='todos'?orders.length:orders.filter(o=>o.status===v).length}</span></button>
   {/each}
  </nav>
  <!-- Consola: detalle en el lugar de la tabla (pedido de Miguel
       2026-12-30): antes el inspector se pintaba ABAJO de la tabla
       completa y había que bajar hasta el final para ver el pedido
       elegido. Ahora el detalle ocupa el lugar de la tabla, ahí mismo,
       con botón para volver a todos los pedidos. -->
  {#if selected}
  <div class="bj-det lInspMain">
   <div class="lBackBar"><button class="viewbtn" onclick={()=>{selected=null;proofBig=false}}>← Volver a todos los pedidos</button><span class="lBackInfo">Pedido #{selected.id} · {selected.status}</span></div>
   {@render detalleE(false)}
  </div>
  {:else}
  <div class="lTable">
   <div class="lHead"><span>Folio</span><span>Cliente · Producto</span><span>Total</span><span>Estado</span><span></span></div>
   {#each visibleOrders as o}
   <div class="lRow" class:on={selected?.id===o.id} role="button" tabindex="0" onclick={()=>openOrder(o)} onkeydown={(e)=>e.key==='Enter'&&openOrder(o)}>
    <span class="lFolio">#{o.id}</span>
    <span class="lMain"><b>{o.items?.[0]?.title||o.product_title||'Pedido'}</b><small>{o.customer_name||o.client_name||'Cliente'}{#if o.items?.[0]?.option} · {o.items[0].option}{/if} · {methodLabel[methodOf(o)]} · {payMethodOf(o)} · {when(o.created_at)}</small></span>
    <span class="lTotal">{money(o.total)}</span>
    <span><span class="od-pill od-{o.status}">{o.status}</span></span>
    <span class="lAct">
     {#if o.status==='pendiente'}<button class="mini buy" onclick={(e)=>{e.stopPropagation();quickStatus(o,'proceso')}}>Proceso</button>{/if}
     {#if o.status==='proceso'}<button class="mini buy" onclick={(e)=>{e.stopPropagation();quickStatus(o,'entregado')}}>Entregar</button>{/if}
    </span>
   </div>
   {:else}<p class="desc">Sin pedidos con ese filtro.</p>{/each}
   {#if ordTotal&&orders.length<ordTotal}<button class="viewbtn" disabled={ordBusy} onclick={loadMoreOrders}>{ordBusy?'Cargando más…':'Cargar más pedidos'}</button>{/if}
  </div>
  {/if}
 </div>
{/if}
 </div>
{:else if tab==='secciones'}
 <div class="sec-edit">
 <h3>Secciones</h3><p class="tab-sub">Elige la sección: cada editor guarda en la misma fuente que la tienda lee. Si un guardado no se aplica, verás el error aquí en vez de un «Guardado» falso.</p>
 <div class="sec-picker">
  {#each Object.entries(editors) as [id,e]}<button class:on={section===id} onclick={()=>pickSection(id)}><b>{e.label}</b><small>{e.desc}</small></button>{/each}
  <button class:on={section==='fortnite'} onclick={()=>{section='fortnite'}}><b>Fortnite · Tienda diaria</b><small>Sin editor: se alimenta sola de la API diaria.</small></button>
  <button class:on={section==='hero'} onclick={()=>pickConfig('hero')}><b>Oferta hero</b><small>Las ofertas del carrusel: producto, precios y textos.</small></button>
  <button class:on={section==='textos'} onclick={()=>pickConfig('textos')}><b>Textos del frente</b><small>Tres pasos, testimonios y preguntas frecuentes.</small></button>
  <button class:on={section==='encabezados'} onclick={()=>pickConfig('encabezados')}><b>Encabezados de sección</b><small>Título, subtítulo, marcas y beneficios de Streaming, Software y Redes.</small></button>
  <button class:on={section==='alias'} onclick={()=>pickConfig('alias')}><b>Alias del buscador</b><small>Equivalencias que teclea el cliente: gta, cod, rdr, fifa…</small></button>
  <button class:on={section==='actascampos'} onclick={()=>pickConfig('actascampos')}><b>Actas · Campos por trámite</b><small>Qué datos pide el checkout por cada servicio.</small></button>
  <button class:on={section==='ofertas'} onclick={()=>pickConfig('ofertas')}><b>Ofertas destacadas · Control</b><small>Fijar o excluir juegos de la fila de ofertas del Inicio.</small></button>
 </div>
 {#if section==='fortnite'}
  <article class="sec-info"><h4>Fortnite no se edita desde el panel</h4><p>La tienda de Fortnite se actualiza sola cada día desde la API pública de Fortnite (fortnite-api.com): los artículos y precios del día no viven en la base de datos de Vessel Games, así que no hay filas que editar aquí. No existe un editor posible sin inventar una fuente nueva; si un día se guarda una copia propia de la tienda, este espacio se convierte en su editor.</p></article>
 {:else if CFG_SECTIONS.includes(section)}
 <!-- ===== Editores de contenido en vg_site_config (Lote 4) =====
      Cada uno guarda en vg_site_config la MISMA clave que la
      tienda lee al cargar; sin cambios guardados, la tienda usa
      sus valores de fábrica y se ve como siempre. -->
 {#if section==='hero'}
 <article class="sec-card">
  <header class="sec-card-head"><div class="sec-card-title"><b>Oferta hero del carrusel</b><small>Las dos ofertas grandes del carrusel del Inicio: qué producto se muestra, su precio de oferta y su precio tachado. Se guarda en la base (vg_site_config) y el Inicio lee de ahí.</small></div></header>
  {#if cfgBusy&&!heroForm}<p class="desc">Cargando…</p>
  {:else if heroForm}
  <p class="desc">{heroDb?'Hay cambios guardados en la base: el Inicio muestra lo que pongas aquí.':'Todavía no hay cambios guardados: el formulario trae los valores actuales de la tienda y al guardar pasan a mandar desde la base.'} Las láminas de Xbox Cuentas y Game Pass del mismo carrusel salen de sus fuentes reales (conteo de juegos y precios vigentes) y no se editan aquí.</p>
  {#each heroForm as it,i}
   <h4 class="cfg-sub">Oferta {i+1} · ranura «{it.key}»</h4>
   <div class="sec-fields">
    <label class="sec-field"><span>Producto (título de la ficha)</span><input bind:value={it.title}></label>
    <label class="sec-field"><span>Subtítulo de la ficha</span><input bind:value={it.sub}></label>
    <label class="sec-field"><span>Precio de oferta (MXN)</span><input type="number" bind:value={it.price}></label>
    <label class="sec-field"><span>Precio tachado / referencia (MXN)</span><input type="number" bind:value={it.list}></label>
    <label class="sec-field wide"><span>Imagen (URL o ruta)</span><input bind:value={it.image}></label>
    <label class="sec-field"><span>Etiqueta</span><input bind:value={it.tag}></label>
    <label class="sec-field"><span>Categoría visible</span><input bind:value={it.categoryLabel}></label>
    <label class="sec-field"><span>Entrega (texto de la ficha)</span><input bind:value={it.delivery}></label>
    <label class="sec-field"><span>Texto chico de la lámina</span><input bind:value={it.kick}></label>
    <label class="sec-field"><span>Botón de la lámina</span><input bind:value={it.cta}></label>
    <label class="sec-field wide"><span>Título de la lámina (admite HTML para resaltar una palabra)</span><input bind:value={it.slideTitle}></label>
    <label class="sec-field wide"><span>Descripción de la lámina</span><textarea rows="2" bind:value={it.desc}></textarea></label>
   </div>
   <label class="sec-check"><input type="checkbox" bind:checked={it.bare}> Lámina sin texto encima (la imagen ya trae el título impreso: solo se ven el precio y el botón)</label>
  {/each}
  <div class="sec-save"><button class="add" disabled={cfgBusy} onclick={saveHeroCfg}>Guardar oferta hero</button></div>
  {:else}<p class="desc">No se pudo cargar la oferta hero. Revisa el aviso de arriba.</p>{/if}
 </article>
 {:else if section==='textos'}
 <article class="sec-card">
  <header class="sec-card-head"><div class="sec-card-title"><b>Textos del frente</b><small>«Compra fácil en tres pasos», testimonios y preguntas frecuentes del Inicio. Se guardan en la base (vg_site_config) y el Inicio lee de ahí; los renglones incompletos se descartan al guardar.</small></div></header>
  {#if cfgBusy&&!txtForm}<p class="desc">Cargando…</p>
  {:else if txtForm}
  <p class="desc">{txtDb?'Hay cambios guardados en la base: el Inicio muestra estos textos.':'Todavía no hay cambios guardados: el formulario trae los textos actuales de la tienda.'}</p>
  <h4 class="cfg-sub">Compra fácil en tres pasos</h4>
  {#each txtForm.pasos as s,i}
   <div class="sec-fields cfg-row">
    <label class="sec-field"><span>Paso {i+1} · Título</span><input bind:value={s.t}></label>
    <label class="sec-field"><span>Texto</span><input bind:value={s.p}></label>
    <button class="secc-vx cfg-del" onclick={()=>txtForm.pasos.splice(i,1)} aria-label="Quitar paso">✕</button>
   </div>
  {/each}
  <button class="secc-addvar" onclick={()=>txtForm.pasos.push({t:'',p:''})}>＋ Agregar paso</button>
  <h4 class="cfg-sub">Testimonios y referencias</h4>
  {#each txtForm.testimonios as t,i}
   <div class="sec-fields cfg-row">
    <label class="sec-field"><span>Nombre / grupo</span><input bind:value={t.b}></label>
    <label class="sec-field"><span>Texto</span><input bind:value={t.p}></label>
    <button class="secc-vx cfg-del" onclick={()=>txtForm.testimonios.splice(i,1)} aria-label="Quitar testimonio">✕</button>
   </div>
  {/each}
  <button class="secc-addvar" onclick={()=>txtForm.testimonios.push({b:'',p:''})}>＋ Agregar testimonio</button>
  <h4 class="cfg-sub">Preguntas frecuentes</h4>
  {#each txtForm.faq as f,i}
   <div class="sec-fields cfg-row">
    <label class="sec-field"><span>Pregunta</span><input bind:value={f.q}></label>
    <label class="sec-field"><span>Respuesta</span><input bind:value={f.a}></label>
    <button class="secc-vx cfg-del" onclick={()=>txtForm.faq.splice(i,1)} aria-label="Quitar pregunta">✕</button>
   </div>
  {/each}
  <button class="secc-addvar" onclick={()=>txtForm.faq.push({q:'',a:''})}>＋ Agregar pregunta</button>
  <div class="sec-save"><button class="add" disabled={cfgBusy} onclick={saveTxtCfg}>Guardar textos del frente</button></div>
  {:else}<p class="desc">No se pudieron cargar los textos. Revisa el aviso de arriba.</p>{/if}
 </article>
 {:else if section==='encabezados'}
 <article class="sec-card">
  <header class="sec-card-head"><div class="sec-card-title"><b>Encabezados de sección</b><small>Título, subtítulo, línea de marcas y beneficios de Streaming, Software y Redes. Se guardan en la base (vg_site_config) y cada sección lee de ahí; el color, el icono y la imagen de la sección no cambian.</small></div></header>
  {#if cfgBusy&&!encForm}<p class="desc">Cargando…</p>
  {:else if encForm}
  <p class="desc">{encDb?'Hay cambios guardados en la base: las secciones muestran estos encabezados.':'Todavía no hay cambios guardados: el formulario trae los encabezados actuales de la tienda.'} Beneficios: uno por línea, se pintan como píldoras junto al encabezado.</p>
  {#each ENC_KEYS as k}
   <h4 class="cfg-sub">{k==='streaming'?'Streaming':k==='software'?'Software':'Redes'}</h4>
   <div class="sec-fields">
    <label class="sec-field"><span>Título</span><input bind:value={encForm[k].title}></label>
    <label class="sec-field"><span>Subtítulo</span><input bind:value={encForm[k].sub}></label>
    <label class="sec-field wide"><span>Línea de marcas</span><input bind:value={encForm[k].line}></label>
    <label class="sec-field wide"><span>Beneficios (uno por línea)</span><textarea rows="2" bind:value={encForm[k].benefitsTxt}></textarea></label>
   </div>
  {/each}
  <div class="sec-save"><button class="add" disabled={cfgBusy} onclick={saveEncCfg}>Guardar encabezados</button></div>
  {:else}<p class="desc">No se pudieron cargar los encabezados. Revisa el aviso de arriba.</p>{/if}
 </article>
 {:else if section==='alias'}
 <article class="sec-card">
  <header class="sec-card-head"><div class="sec-card-title"><b>Alias del buscador</b><small>Las equivalencias que teclea el cliente («gta» encuentra Grand Theft Auto). Los cambios se guardan en la base (vg_site_config) y el buscador los lee de ahí; los alias de fábrica siguen aplicando donde no haya un cambio guardado.</small></div></header>
  {#if cfgBusy&&!aliasRows}<p class="desc">Cargando…</p>
  {:else if aliasRows}
  <p class="desc">Forma corta → palabras del título, separadas por espacios y en minúsculas, sin acentos y con los números en dígitos (ej. «gta v» ya trae la «v» como 5 por el numeral romano). <b>Dejar las palabras vacías borra ese alias</b> (incluso si es de fábrica). Quitar un renglón solo deshace el cambio guardado: el alias de fábrica, si existe, vuelve a aplicar.</p>
  {#each aliasRows as r,i}
   <div class="sec-fields cfg-row">
    <label class="sec-field"><span>Forma corta</span><input bind:value={r.k} placeholder="Ej. gta"></label>
    <label class="sec-field"><span>Palabras del título</span><input bind:value={r.v} placeholder="Ej. grand theft auto"></label>
    <button class="secc-vx cfg-del" onclick={()=>aliasRows.splice(i,1)} aria-label="Quitar cambio de alias">✕</button>
   </div>
  {:else}<p class="desc">Sin cambios guardados: el buscador usa solo los alias de fábrica.</p>{/each}
  <button class="secc-addvar" onclick={()=>aliasRows.push({k:'',v:''})}>＋ Agregar alias</button>
  <div class="sec-save"><button class="add" disabled={cfgBusy} onclick={saveAliasCfg}>Guardar alias</button></div>
  <h4 class="cfg-sub">Alias de fábrica (referencia)</h4>
  <p class="desc">{#each Object.entries(ALIAS_FABRICA) as [k,v],i}{#if i} · {/if}<b>{k}</b> → {v.join(' ')}{#if Object.prototype.hasOwnProperty.call(aliasDbMap,k)} <em>({aliasDbMap[k]?.length?'cambiado en la base':'borrado en la base'})</em>{/if}{/each}</p>
  {:else}<p class="desc">No se pudieron cargar los alias. Revisa el aviso de arriba.</p>{/if}
 </article>
 {:else if section==='actascampos'}
 <article class="sec-card">
  <header class="sec-card-head"><div class="sec-card-title"><b>Actas · Campos por trámite</b><small>Qué datos pide el checkout por cada servicio, como los pide CyberDocs. Los cambios se guardan en la base (vg_site_config) y el checkout lee la spec efectiva: la guardada aquí si existe, si no la de fábrica levantada de CyberDocs.</small></div></header>
  {#if cfgBusy&&!actLoaded}<p class="desc">Cargando…</p>
  {:else if actLoaded&&actForm}
  <label class="sec-field wide"><span>Servicio</span><select value={actSrv} onchange={e=>actPickSrv(e.currentTarget.value)}>
   {#each ACT_SRV_NAMES as n}<option value={n}>{n}{(actDb&&Object.prototype.hasOwnProperty.call(actDb,n))?' ●':''}</option>{/each}
  </select></label>
  <p class="desc">{#if actForm.override}<b>Este servicio tiene campos propios guardados en la base</b>: son los que pide el checkout.{:else if actForm.sinSpec}Este servicio <b>no tiene campos propios ni de fábrica</b>: el checkout le pide el dato genérico.{:else}Este servicio usa los <b>campos de fábrica</b> (los de CyberDocs): al guardar, quedan como propios en la base.{/if} El ● en la lista marca los servicios con campos propios guardados. Hay {actDb?Object.keys(actDb).length:0} cambio(s) guardado(s) en total.</p>
  <div class="sec-fields">
   <label class="sec-field wide"><span>Campos que se piden (uno por línea, en orden)</span><textarea rows="6" bind:value={actForm.campos}></textarea></label>
   <label class="sec-field wide"><span>Campos opcionales (uno por línea; deben estar también en la lista de arriba)</span><textarea rows="2" bind:value={actForm.op}></textarea></label>
   <label class="sec-field wide"><span>Nota para el cliente (opcional, se muestra junto a los campos)</span><input bind:value={actForm.nota} placeholder="Ej. Después del pago se te manda mensaje directo."></label>
  </div>
  <p class="desc">Para un campo de <b>lista desplegable</b> (como «Lugar de expedición» del CSF), empieza su línea con <b>▾</b> seguido del nombre: las opciones salen de la lista de lugares ya cargada en la tienda.</p>
  <label class="sec-check"><input type="checkbox" bind:checked={actForm.f}> Pide archivos para el proveedor (el cliente los adjunta en el chat de su pedido)</label>
  <label class="sec-check"><input type="checkbox" bind:checked={actForm.consent}> Exige el descargo de responsabilidad (checkbox obligatorio)</label>
  <div class="sec-save"><button class="add" disabled={cfgBusy} onclick={saveActasCfg}>Guardar campos de este trámite</button>
  <button class="viewbtn danger-btn" disabled={cfgBusy} onclick={clearActasCfg}>Quitar campos propios</button></div>
  {:else}<p class="desc">No se pudieron cargar los campos. Revisa el aviso de arriba.</p>{/if}
 </article>
 {:else if section==='ofertas'}
 <article class="sec-card">
  <header class="sec-card-head"><div class="sec-card-title"><b>Ofertas destacadas · Control</b><small>La fila «Ofertas destacadas» del Inicio se arma sola con códigos activos de hasta $300 y rotación diaria. Aquí fijas juegos que nunca falten y excluyes los que nunca deben salir. Se guarda en la base (vg_site_config) y la fila lee de ahí.</small></div></header>
  {#if cfgBusy&&!ofForm}<p class="desc">Cargando…</p>
  {:else if ofForm}
  <p class="desc">{ofDb?'Hay control guardado en la base: la fila respeta estas listas.':'Todavía no hay control guardado: las listas traen el comportamiento actual de la tienda.'} Se escribe el <b>slug</b> del juego (el que se ve en Xbox · Códigos, bajo el título), uno por línea. Un fijado solo entra si el juego está activo y cuesta $300 o menos, como cualquier oferta de la fila; los fijados van al cierre de la fila, tras los 10 de la rotación, igual que hoy.</p>
  <div class="sec-fields">
   <label class="sec-field wide"><span>Juegos fijados (uno por línea; vacío = los de fábrica: xcom-2-standard y yuoni-standard)</span><textarea rows="3" bind:value={ofForm.fijados}></textarea></label>
   <label class="sec-field wide"><span>Juegos excluidos (uno por línea; nunca salen en la fila)</span><textarea rows="3" bind:value={ofForm.excluidos}></textarea></label>
  </div>
  <div class="sec-save"><button class="add" disabled={cfgBusy} onclick={saveOfertasCfg}>Guardar control de ofertas</button></div>
  {:else}<p class="desc">No se pudo cargar el control de ofertas. Revisa el aviso de arriba.</p>{/if}
 </article>
 {/if}
 {:else}
 {#if editors[section].hint}<p class="sec-hint">{editors[section].hint}</p>{/if}
 <input type="file" accept="image/*" bind:this={imgFileEl} onchange={onImgFile} style="display:none" aria-hidden="true">
 <!-- Auditoría 2026-12-29: las tarjetas de «agregar» van ANTES de las
      columnas; antes abrían hasta abajo, fuera de pantalla, y el clic en
      «＋ Agregar servicio» parecía no hacer nada (queja de Miguel). -->
 {#if showNew&&newProd&&editors[section].optionsEditor}<article class="sec-card sec-addcard">
  <header class="sec-card-head"><div class="sec-card-title"><b>Agregar servicio a {editors[section].label}</b><small>Se guarda en products (categoría «{editors[section].where[1]}»), la misma tabla que lee la tienda; al guardar aparece en la lista de la izquierda.</small></div></header>
  <div class="sec-fields">
  <label class="sec-field"><span>Nombre</span><input bind:value={newProd.title} placeholder="Ej. Netflix, Office 365…"></label>
  <label class="sec-field"><span>Precio principal (MXN)</span><input type="number" bind:value={newProd.price} placeholder="Ej. 90"></label>
  <label class="sec-field"><span>Nombre de la opción principal</span><input bind:value={newProd.optName} placeholder="Ej. Cuenta Completa · Perfil 1 Mes"></label>
  <label class="sec-field"><span>Etiqueta</span><input bind:value={newProd.badge} placeholder="Ej. Disponible · Oferta"></label>
  <label class="sec-field"><span>Existencia</span><input bind:value={newProd.stock} placeholder="Vacío = disponible"></label>
  <label class="sec-field wide"><span>Imagen (URL)</span><input bind:value={newProd.image} placeholder="Pega la URL o sube la foto con el botón de abajo"></label>
  <div class="sec-upload"><button class="viewbtn" disabled={imgBusy} onclick={()=>pickImage(u=>{newProd.image=u})}>{imgBusy?'Subiendo foto…':'⬆ Subir foto desde mi equipo'}</button>{#if imgMsg}<small>{imgMsg}</small>{/if}</div>
  <label class="sec-field wide"><span>Descripción</span><textarea rows="2" bind:value={newProd.description} placeholder="Lo que ve el cliente en la ficha del servicio"></textarea></label>
  </div>
  <div class="secc-variants" style="margin-top:12px"><span class="sec-opts-title">Más variantes (opcional)</span>
   {#each newProd.options as o,i}<div class="secc-vrow"><input class="secc-vname" bind:value={o.name} placeholder="Ej. Perfil 3 Meses" aria-label="Nombre de la variante"><span class="secc-vprice">$<input type="number" bind:value={o.price} aria-label="Precio de la variante"> MXN</span><button class="secc-vx" onclick={()=>removeOpt(newProd,i)} aria-label="Quitar variante">✕</button></div>
   {:else}<p class="desc">Sin variantes extra: el servicio se vende con el precio principal.</p>{/each}
   <button class="secc-addvar" onclick={()=>addOpt(newProd)}>＋ Agregar variante</button></div>
  <label class="sec-check"><input type="checkbox" bind:checked={newProd.active}> Activo (visible en la tienda)</label>
  <div class="sec-save"><button class="add" disabled={busy} onclick={addProduct}>Agregar servicio</button><button class="viewbtn" disabled={busy} onclick={closeNewProd}>Cancelar</button></div>
 </article>{/if}
 {#if section==='temporadas'}<article class="sec-card">
  <header class="sec-card-head"><div class="sec-card-title"><b>Agregar temporada</b><small>Se guarda en vg_coins_temporadas, la misma tabla que lee COINS.</small></div></header>
  <div class="sec-fields">
  <label class="sec-field"><span>Juego</span><select bind:value={newTemp.juego}>{#each coinGames as [id,name]}<option value={id}>{name} ({id})</option>{/each}</select></label>
  <label class="sec-field"><span>Temporada</span><input bind:value={newTemp.temporada} placeholder="Ej. Temporada 43 · Whimsical Tour"></label>
  <label class="sec-field"><span>Etiqueta</span><input bind:value={newTemp.etiqueta} placeholder="Ej. Temporada 1 · Nombre"></label>
  <label class="sec-field"><span>Inicio</span><input type="date" bind:value={newTemp.inicio}></label>
  <label class="sec-field"><span>Fin</span><input type="date" bind:value={newTemp.fin}></label>
  <label class="sec-field"><span>Imagen del banner (URL)</span><input bind:value={newTemp.imagen} placeholder="URL del arte del banner"></label>
  </div>
  <label class="sec-check"><input type="checkbox" bind:checked={newTemp.activo}> Activa</label>
  <div class="sec-save"><button class="add" disabled={busy} onclick={addTemporada}>Agregar temporada</button></div>
 </article>{/if}
 {#if showNewReg&&newReg}<article class="sec-card sec-addcard">
  <header class="sec-card-head"><div class="sec-card-title"><b>Agregar regalo</b><small>Se crea con el RPC de admin (vg_admin_guardar_premio) en vg_token_rewards, el mismo catálogo que el cliente ve en Tokens y regalos.</small></div></header>
  <div class="sec-fields">
  <label class="sec-field"><span>Nombre</span><input bind:value={newReg.nombre} placeholder="Ej. Netflix 1 mes"></label>
  <label class="sec-field"><span>Costo (tokens, entero)</span><input type="number" min="0" step="1" bind:value={newReg.costo} placeholder="Ej. 50"></label>
  <label class="sec-field"><span>Icono</span><input bind:value={newReg.icono} placeholder="🎁"></label>
  <label class="sec-field"><span>Orden</span><input type="number" step="1" bind:value={newReg.orden} placeholder="Ej. 8"></label>
  <label class="sec-field wide"><span>Imagen (URL, opcional)</span><input bind:value={newReg.imagen} placeholder="Vacío = se muestra el icono"></label>
  <label class="sec-field wide"><span>Descripción</span><textarea rows="2" bind:value={newReg.descripcion} placeholder="Lo que ve el cliente en la tarjeta del regalo"></textarea></label>
  </div>
  <label class="sec-check"><input type="checkbox" bind:checked={newReg.activo}> Activo (visible en el catálogo del cliente)</label>
  <div class="sec-save"><button class="add" disabled={busy} onclick={addRegalo}>Agregar regalo</button><button class="viewbtn" disabled={busy} onclick={()=>{showNewReg=false;newReg=null}}>Cancelar</button></div>
 </article>{/if}
 <div class="secc-cols">
  <div class="secc-list">
   <div class="secc-search"><input bind:value={editQ} placeholder="Buscar en {editors[section].label}…" onkeydown={e=>e.key==='Enter'&&loadSection()}><button class="viewbtn" onclick={loadSection}>Buscar</button></div>
   {#if editors[section].optionsEditor}<button class="secc-addsrv" onclick={openNewProd}>＋ Agregar servicio</button>{/if}
   {#if section==='regalos'}<button class="secc-addsrv" onclick={openNewReg}>＋ Agregar regalo</button>{/if}
   {#if section==='xbox'||section==='cuentas'}
    {#if !bulkMode}<button class="secc-bulkbtn" onclick={()=>{bulkMode=true;bulkSel=[]}}>☑ Seleccionar varios para activar / ocultar</button>
    {:else}<div class="secc-bulkbar"><span><b>{bulkSel.length}</b> seleccionado(s) · toca filas para marcarlas</span>
     <button class="viewbtn" disabled={busy||!bulkSel.length} onclick={()=>bulkSetStatus('active')}>Activar</button>
     <button class="viewbtn" disabled={busy||!bulkSel.length} onclick={()=>bulkSetStatus('inactive')}>Ocultar</button>
     <button class="viewbtn" disabled={busy} onclick={()=>{bulkMode=false;bulkSel=[]}}>Listo</button></div>{/if}
   {/if}
   <div class="secc-items">
   <!-- Sin llave en el each: al cambiar de sección, `rows` aún trae las
        filas de la sección anterior mientras `editors[section]` ya es
        el nuevo, y rowId daría claves duplicadas (each_key_duplicate). -->
   {#each rows as r}
    <button class="secc-item" class:on={(selRow&&rowId(editors[section],r)===rowId(editors[section],selRow))||(bulkMode&&bulkSel.includes(rowId(editors[section],r)))} onclick={()=>{if(bulkMode&&(section==='xbox'||section==='cuentas'))toggleBulk(r);else selId=rowId(editors[section],r)}}>
     {#if bulkMode&&(section==='xbox'||section==='cuentas')}<span class="secc-bulkbox">{bulkSel.includes(rowId(editors[section],r))?'☑':'☐'}</span>{/if}
     {#if r.image||r.imagen}<img src={img(r.image||r.imagen,160)} alt="">{/if}
     <span class="secc-item-n"><b>{cardTitle(r)}</b><small>{listSub(editors[section],r)}</small></span>
     {#if desdeTxt(editors[section],r)}<span class="secc-item-p">{desdeTxt(editors[section],r)}{#if editors[section].optionsEditor}<small>desde</small>{/if}</span>{/if}
     {#if statusOf(editors[section],r)}<span class="secc-dot" class:off={!statusOf(editors[section],r).on}></span>{/if}
    </button>
   {:else}<p class="desc">{busy?'Cargando...':'Sin filas. Busca un producto para editarlo.'}</p>{/each}
   </div>
   <div class="secc-list-foot">{rows.length}{secTotal>rows.length?' de '+secTotal:''} filas · toca una para editarla →</div>
   {#if secTotal>rows.length}<button class="viewbtn secc-more" disabled={secMoreBusy||busy} onclick={loadMoreSection}>{secMoreBusy?'Cargando…':'Cargar más filas ('+(secTotal-rows.length)+' restantes)'}</button>{/if}
  </div>
  <div class="secc-form">
  {#if selRow}
   <div class="secc-fhead">
    {#if selRow.image||selRow.imagen}<img src={img(selRow.image||selRow.imagen,340)} alt="">{/if}
    <div class="secc-ftitle"><b>{cardTitle(selRow)}</b>{#if editors[section].sub?.(selRow)}<small>{editors[section].sub(selRow)}</small>{/if}
    {#if statusOf(editors[section],selRow)}<span class="secc-pill" class:off={!statusOf(editors[section],selRow).on}><i></i>{pillTxt(editors[section],selRow)}</span>{/if}</div>
    {#if desdeTxt(editors[section],selRow)}<div class="secc-fprice"><b>{editors[section].optionsEditor?'desde ':''}{desdeTxt(editors[section],selRow)}</b><small>precio visible en la tienda</small></div>{/if}
   </div>
   <div class="secc-body">
    <div class="secc-fields">{#each editors[section].fields as f}<label class="sec-field" class:wide={f.wide}><span>{f.label}</span>
     {#if f.type==='select'}<select bind:value={selRow[f.k]} disabled={selRow._readonly}>{#if !(f.options||[]).some(([v])=>v===String(selRow[f.k]))}<option value={selRow[f.k]}>{selRow[f.k]}</option>{/if}{#each f.options||[] as [v,l]}<option value={v}>{l}</option>{/each}</select>
     {:else if f.type==='textarea'}<textarea rows="2" bind:value={selRow[f.k]} disabled={selRow._readonly}></textarea>
     {:else if f.type==='date'}<input type="date" bind:value={selRow[f.k]} disabled={selRow._readonly}>
     {:else if f.type==='number'}<input type="number" bind:value={selRow[f.k]} disabled={selRow._readonly}>
     {:else}<input bind:value={selRow[f.k]} disabled={selRow._readonly}>{/if}</label>
     {#if f.k==='image'&&editors[section].optionsEditor}<div class="sec-upload"><button class="viewbtn" disabled={imgBusy||selRow._readonly} onclick={()=>pickImage(u=>{selRow.image=u})}>{imgBusy?'Subiendo foto…':'⬆ Subir foto desde mi equipo'}</button>{#if imgMsg}<small>{imgMsg}</small>{/if}</div>{/if}{/each}
     {#if editors[section].active}<label class="sec-field"><span>{editors[section].activeLabel||'Activo'}</span><span class="secc-activebox"><input type="checkbox" bind:checked={selRow[editors[section].active]} disabled={selRow._readonly}> Sí, visible en la tienda</span></label>{/if}
    </div>
    {#if editors[section].optionsEditor}<div class="secc-variants"><span class="sec-opts-title">Variantes y precios</span>
     {#each selRow.options||[] as o,i}<div class="secc-vrow"><input class="secc-vname" bind:value={o.name} disabled={selRow._readonly} aria-label="Nombre de la variante"><span class="secc-vprice">$<input type="number" bind:value={o.price} disabled={selRow._readonly} aria-label="Precio de la variante"> MXN</span><button class="secc-vx" disabled={selRow._readonly} onclick={()=>removeOpt(selRow,i)} aria-label="Quitar variante">✕</button></div>
     {:else}<p class="desc">Sin variantes registradas.</p>{/each}
     <button class="secc-addvar" disabled={selRow._readonly} onclick={()=>addOpt(selRow)}>＋ Agregar variante</button></div>{/if}
   </div>
   <footer class="secc-foot">
    <span class="secc-hint" class:dirty={selDirty}>{selDirty?'● Cambios sin guardar':'Sin cambios pendientes'}</span>
    {#if section==='temporadas'||editors[section].optionsEditor||section==='regalos'}<button class="viewbtn danger-btn" disabled={busy||selRow._readonly} onclick={()=>deleteRow(selRow)}>Eliminar</button>{/if}
    <button class="secc-discard" disabled={busy||!selDirty} onclick={discardSel}>Descartar</button>
    <button class="add secc-savebtn" disabled={busy||selRow._readonly} onclick={()=>saveRow(selRow)}>Guardar {cardTitle(selRow)}</button>
   </footer>
  {:else}<p class="desc secc-empty">{busy?'Cargando...':'Sin filas para editar en esta sección.'}</p>{/if}
  </div>
 </div>
 {#if section==='regalos'}<article class="sec-card">
  <header class="sec-card-head"><div class="sec-card-title"><b>Bandeja de canjes</b><small>Las solicitudes de regalo de los clientes (vg_token_redemptions). Al rechazar, el sistema devuelve los tokens a la wallet del cliente automáticamente; no se tocan saldos a mano.</small></div></header>
  {#if canjesErr}<p class="note">{canjesErr}</p>{/if}
  <h4 class="cfg-sub">Pendientes ({canjesPend.length})</h4>
  {#each canjesPend as cj}
   <div class="row"><span><b>{cj.reward_nombre}</b> · {cj.costo} tokens<br><small>{cj.cliente_nombre||'Cliente'} · {cj.cliente_email||''}{#if cj.cliente_phone} · {cj.cliente_phone}{/if} · {when(cj.created_at)}</small></span></div>
   <div class="tools"><input bind:value={canjeNota[cj.id]} placeholder="Nota para el cliente (opcional)">
   <button class="add" disabled={canjesBusy} onclick={()=>resolverCanje(cj,'entregada')}>Marcar entregado</button>
   <button class="viewbtn danger" disabled={canjesBusy} onclick={()=>resolverCanje(cj,'rechazada')}>Rechazar y devolver tokens</button></div>
  {:else}<p class="desc">{canjesBusy?'Cargando canjes…':'Sin canjes pendientes. Cuando un cliente canjee un regalo, su solicitud aparece aquí.'}</p>{/each}
  {#if canjesResueltos.length}<h4 class="cfg-sub">Resueltos (últimos {canjesResueltos.length})</h4>
  {#each canjesResueltos as cj}<div class="row"><span><b>{cj.reward_nombre}</b> · {cj.estado}<br><small>{cj.cliente_nombre||'Cliente'} · {when(cj.created_at)}{#if cj.entregada_at} · entregado {when(cj.entregada_at)}{/if}{#if cj.nota_admin} · Nota: {cj.nota_admin}{/if}</small></span><b>{cj.costo} tokens</b></div>{/each}{/if}
 </article>{/if}
 {/if}
 </div>
{:else if tab==='precios'}
 <h3>Precios Kinguin</h3><p class="tab-sub">Por juego: precio de Xbox, tu costo en Kinguin, en cuánto lo vendes y la ganancia. Xbox y tu precio salen de vg_xbox_games; el costo y el link directo, de la última corrida ESA cargada en vg_precios_kinguin.</p>
 {#if pkError}<p class="desc pk-aviso">⚠ {pkError} <button class="viewbtn" onclick={loadPrecios}>Reintentar</button></p>
 {:else if pkOff}<p class="desc pk-aviso">⚠ Todavía no hay costos Kinguin cargados: falta crear la tabla <b>vg_precios_kinguin</b> y subir la última corrida ESA (SQL y cargador listos en panel-precios/). Mientras tanto ves Xbox y tu precio reales, y el botón de cada juego lo busca en Kinguin por nombre.</p>
 {:else if pkSinDatos}<p class="desc pk-aviso">⚠ La tabla vg_precios_kinguin existe pero está vacía: falta cargar los datos de la última corrida ESA (cargador listo en panel-precios/).</p>
 {:else if pkCargado}<p class="desc">Costo Kinguin cargado en <b>{pkConCosto}</b> de {pkRows.length} juegos{#if pkFecha} · última corrida: {when(pkFecha)}{/if}. Sin costo cargado, la ganancia no se inventa: sale «—» y el botón busca el juego en Kinguin.</p>
 <p class="desc"><b>Salud del repaso:</b> el costo más reciente se cargó {#if pkFecha}el {when(pkFecha)} (hace {Math.max(0,Math.round((Date.now()-new Date(pkFecha))/36e5))} h){:else}nunca{/if} y {pkRecientes} costo(s) se cargaron en las últimas 24 h. La corrida ESA corre cada 6 h: si la fecha más reciente lleva más de ~6 h sin moverse y no entran costos nuevos, la corrida dejó de aplicar o de cargarse. Ojo: la base <b>no guarda historial de corridas</b>; esto se deduce de la fecha de los costos cargados, que es lo único real que hay. Con «Editar» corriges el precio de venta o el costo cargado de un juego sin salir de aquí; el costo corregido puede cambiar en la próxima corrida ESA.</p>{/if}
 <div class="tools"><input bind:value={pkQ} placeholder="Buscar juego">
 <label class="sec-check pk-check"><input type="checkbox" bind:checked={pkSoloBaratos}> Solo baratos con ganancia (≤ $300) · {pkBaratos}</label>
 <label class="sec-check pk-check"><input type="checkbox" bind:checked={pkIncluirOcultos} onchange={e=>{pkIncluirOcultos=e.currentTarget.checked;loadPrecios()}}> Incluir ocultos (ganancia si volvieran)</label>
 <select bind:value={pkSort}><option value="ganancia">Ganancia: mayor a menor</option><option value="precio">Tu precio: menor a mayor</option><option value="nombre">Nombre A–Z</option></select>
 <span class="count">{pkBusy&&!pkCargado?'Cargando…':pkView.length+' juegos'}</span></div>
 <div class="pk-head"><span></span><span>Juego</span><span class="pk-r">Xbox</span><span class="pk-r">Kinguin</span><span class="pk-r">Tu precio</span><span class="pk-r">Ganancia</span><span></span></div>
 {#each pkView.slice(0,300) as r (r.slug)}
  <div class="pk-row">
   {#if r.image}<img src={img(r.image,120)} alt="">{:else}<span></span>{/if}
   <span class="pk-name"><b>{r.title}</b><small>{r.platform}{#if r.kgRegion} · Kinguin {r.kgRegion}{/if}{#if r.status&&r.status!=='active'} · <em class="unread">Oculto: si volviera, dejaría {r.ganancia!=null?((r.ganancia>0?'+':'')+money(r.ganancia)):'— (sin costo cargado)'}</em>{/if}</small></span>
   <span class="pk-num" data-l="Xbox">{r.precio_lista?money(r.precio_lista):'—'}</span>
   <span class="pk-num" data-l="Kinguin">{r.costo!=null?money(r.costo):'—'}</span>
   <span class="pk-num" data-l="Tu precio"><b>{money(r.price)}</b></span>
   <span class="pk-num" data-l="Ganancia" class:pk-pos={r.ganancia>0} class:pk-neg={r.ganancia!=null&&r.ganancia<=0}>{r.ganancia!=null?(r.ganancia>0?'+':'')+money(r.ganancia):'—'}</span>
   <span class="pk-btns">{#if r.kgUrl}<a class="viewbtn pk-btn" href={r.kgUrl} target="_blank" rel="noopener">Ver en Kinguin</a>{:else}<a class="viewbtn pk-btn" href={kgSearch(r.title)} target="_blank" rel="noopener">Buscar en Kinguin</a>{/if}<button class="viewbtn pk-btn" onclick={()=>pkEditSlug===r.slug?pkCloseEdit():pkOpenEdit(r)}>Editar</button></span>
  </div>
  {#if pkEditSlug===r.slug}
  <div class="pk-edit">
   <label class="field">Tu precio de venta (MXN)<input type="number" min="0" step="0.01" bind:value={pkEditPrice}></label>
   <label class="field">Costo Kinguin cargado (MXN, vacío = sin costo)<input type="number" min="0" step="0.01" bind:value={pkEditCosto}></label>
   {#if pkEditErr}<p class="note">{pkEditErr}</p>{/if}
   <div class="checkout-actions"><button class="add" disabled={pkEditBusy} onclick={()=>pkSaveEdit(r)}>{pkEditBusy?'Guardando…':'Guardar corrección'}</button><button class="viewbtn" disabled={pkEditBusy} onclick={pkCloseEdit}>Cancelar</button></div>
   <p class="desc">El precio nuevo manda en la tienda al momento. El costo solo enmienda el dato cargado: la próxima corrida ESA lo recalcula.</p>
  </div>
  {/if}
 {:else}<p class="desc">{pkBusy?'Cargando...':pkError?'Sin datos: la carga falló (aviso de arriba).':'Sin juegos con ese filtro.'}</p>{/each}
 {#if pkView.length>300}<p class="desc">Mostrando 300 de {pkView.length}. Usa el buscador o el filtro de baratos para acotar.</p>{/if}
{:else if tab==='mensajes'}
 <h3>Mensajes</h3><p class="tab-sub">Todos los chats con clientes: los de pedido y los directos (sin pedido). Toca un hilo para abrirlo y responder; con «Mensaje nuevo» tú inicias la conversación con un cliente registrado, sin que tenga pedido.</p>
 {#if msgThread}
  <button class="link-btn" onclick={()=>{msgThread=null;refreshMessages()}}>← Todos los mensajes</button>
  <div class="order-detail"><h4>{threadLabel(msgThread)}</h4>
  {#if msgThread.type==='order'}<p class="desc">Chat del pedido: aquí respondes al cliente; para entregar o cambiar el estado, abre el pedido en Bandeja.</p>{/if}
  <Chat type={msgThread.type} refId={msgThread.ref} {user} {profile} admin={true} title={msgThread.type==='direct'?'Mensaje directo':'Chat del pedido'} onactivity={refreshMessages}/></div>
 {:else}
  <div class="tools"><button class="add" onclick={()=>{msgNew=!msgNew;if(msgNew&&!msgUsers.length)loadMsgUsers()}}>＋ Mensaje nuevo</button>
  <input bind:value={msgQ} placeholder="Buscar en los mensajes (cliente, pedido o texto)">
  <span class="count">{threadsView.length} hilos · {sinLeer} sin leer · {messages.length} mensajes cargados</span>
  <button class="viewbtn" onclick={loadMoreMessages}>Cargar más mensajes</button></div>
  <p class="desc">Los hilos se arman con los mensajes cargados (los {msgLimit} más recientes). Si una conversación vieja no sale, dale «Cargar más mensajes» y vuelve a buscar.</p>
  {#if msgNew}
   <div class="order-detail"><h4>Escribir a un cliente</h4>
   <p class="desc">El mensaje directo lo ve el cliente en su cuenta, en Mensajes, y ahí mismo puede responderte. Solo se puede iniciar con clientes que tengan WhatsApp registrado, porque su hilo va ligado a ese número (así lo identifica el sistema y así lo abre el cliente en su cuenta: sin WhatsApp en su perfil, ni siquiera vería el hilo). A un cliente sin WhatsApp escríbele por correo con el botón «Correo».</p>
   <div class="tools"><input bind:value={msgUsersQ} placeholder="Buscar por nombre, correo o teléfono"></div>
   {#if msgUsersErr}<p class="note">{msgUsersErr}</p>{/if}
   {#each msgUsersView as u}
    <div class="row"><span><b>{u.name||'Cliente'}</b><br><small>{u.email||''}{#if u.phone} · {u.phone}{/if}</small></span>
    {#if u.phone}<button class="viewbtn" onclick={()=>openNewDirect(u)}>Escribir</button>{:else}<span class="smm-btns"><em class="unread">sin WhatsApp</em>{#if u.email}<a class="viewbtn" href={'mailto:'+u.email}>Correo</a>{/if}</span>{/if}</div>
   {:else}<p class="desc">{msgUsersBusy?'Cargando clientes...':'Sin clientes con ese criterio.'}</p>{/each}
   </div>
  {/if}
  {#each threadsView as t}
   <button class="order-card" onclick={()=>openThread(t)}><span><b>{threadLabel(t)}</b><small>{#if t.last}{t.last.sender_role==='admin'?'Tú: ':''}{String(t.last.message||'').slice(0,90)} · {when(t.last.created_at)}{/if}</small></span>{#if t.unread}<em class="unread">{t.unread} sin leer</em>{/if}</button>
  {:else}<p class="desc">{msgQ?'Sin hilos con ese texto en los mensajes cargados. Prueba «Cargar más mensajes».':'Sin mensajes todavía.'}</p>{/each}
 {/if}
{:else if tab==='usuarios'}
 <h3>Usuarios</h3><p class="tab-sub">Todos los clientes registrados, con su ficha: datos, pedidos, saldo de tokens y referidos. También aquí das o quitas el acceso de administrador (caso del segundo admin) y ajustas tokens con motivo registrado.</p>
 {#if uSel}
  <button class="link-btn" onclick={()=>{uSel=null;cargarSaldos(uRows)}}>← Todos los usuarios</button>
  <div class="order-detail">
   <h4>{uName(uSel)} {#if esAdminU(uSel)}<em class="unread" style="color:var(--mint)">· Administrador</em>{/if}</h4>
   <p class="desc">{uSel.email||'sin correo'} · {uSel.phone?('+52 '+uSel.phone):'sin WhatsApp'}<br>
   Registrado: {when(uSel.created_at)} · Compras registradas: {Number(uSel.total_purchases||0)} · Código de referido: {uSel.referral_code||'—'}</p>
   {#if uSel.email}<p class="desc"><a class="viewbtn" href={'mailto:'+uSel.email}>✉ Escribir por correo</a> {#if !uSel.phone}Este cliente no tiene WhatsApp registrado: el chat directo no puede abrirse con él (su hilo va ligado al número), así que el correo es la vía directa.{/if}</p>{/if}
   {#if uDetailErr}<p class="note">{uDetailErr}</p>{/if}
   <h4>Pedidos ({uOrders.length})</h4>
   {#each uOrders as o}<button class="order-card" onclick={()=>{tab='bandeja';openOrder(o)}}><span><b>#{o.id} · {o.product_title||o.items?.[0]?.title||'Pedido'}</b><small>{when(o.created_at)} · {o.status}</small></span><b>{money(o.total)}</b></button>
   {:else}<p class="desc">{uDetailBusy?'Cargando…':'Sin pedidos ligados a su cuenta, correo o teléfono.'}</p>{/each}
   <h4>Tokens</h4>
   <div class="kpis kpis-3">
    <article><small>Saldo</small><b>{uWallet?Number(uWallet.balance||0).toLocaleString('es-MX'):'0'}</b><span>{uWallet?'en su billetera (vg_token_wallet)':'sin billetera creada todavía'}</span></article>
    <article><small>Columna del perfil</small><b>{Number(uSel.tokens||0).toLocaleString('es-MX')}</b><span>tokens guardados en vg_users</span></article>
    <article><small>Movimientos</small><b>{uTx.length}</b><span>últimos registrados</span></article>
   </div>
   <div class="us-tokform">
    <label class="field">Cantidad de tokens<input type="number" min="1" step="1" bind:value={tokAmt} placeholder="Ej. 100"></label>
    <label class="field">Motivo (obligatorio)<input bind:value={tokMotivo} placeholder="Ej. Reposición por pedido #123"></label>
   </div>
   <div class="checkout-actions">
    <button class="add" disabled={tokBusy} onclick={()=>adjustTokens(1)}>＋ Sumar tokens</button>
    <button class="viewbtn danger" disabled={tokBusy} onclick={()=>adjustTokens(-1)}>－ Restar tokens</button>
   </div>
   {#if uTx.length}<h4>Últimos movimientos de tokens</h4>
   {#each uTx as t}<div class="row"><span>{t.description||t.motivo||t.type||'Movimiento'}<br><small>{when(t.created_at)}{#if t.type} · {t.type}{/if}</small></span><b>{Number(t.cantidad??t.amount??0)>0?'+':''}{Number(t.cantidad??t.amount??0).toLocaleString('es-MX')}</b></div>{/each}{/if}
   <h4>Referidos</h4>
   {#if uReferrer}<p class="desc">Lo refirió: <b>{uName(uReferrer)}</b> ({uReferrer.email||''})</p>{/if}
   {#if uReferred.length}<p class="desc">Clientes que se registraron con su link ({uReferred.length}):</p>
   {#each uReferred as r}<div class="row"><span><b>{uName(r)}</b><br><small>{r.email||''} · {when(r.created_at)}</small></span></div>{/each}
   {:else if uRefRows.length}<p class="desc">Registros en la tabla de referidos ({uRefRows.length}):</p>
   {#each uRefRows as r}<div class="row"><span><b>{r.referred_user_id}</b><br><small>código {r.referral_code||'—'} · {when(r.created_at)}</small></span></div>{/each}
   {:else}<p class="desc">{uDetailBusy?'Cargando…':'Sin referidos registrados.'}</p>{/if}
   <h4>Acceso de administrador</h4>
   {#if esAdminU(uSel)}
    <p class="desc">Esta cuenta <b>sí es administradora</b> (rol: {uSel.rol||'—'} · is_admin: {uSel.is_admin?'sí':'no'}). Hay {adminCount} administrador(es) en total.</p>
    <button class="viewbtn danger" disabled={admBusy||uSel.id===user?.id} onclick={()=>setAdmin(uSel,false)}>Quitar acceso de administrador</button>
    {#if uSel.id===user?.id}<p class="desc">Es tu propia cuenta: no puedes quitarte el acceso a ti mismo.</p>{/if}
   {:else}
    <p class="desc">Esta cuenta no es administradora (rol: {uSel.rol||'—'} · is_admin: {uSel.is_admin?'sí':'no'}).</p>
    <button class="add" disabled={admBusy} onclick={()=>setAdmin(uSel,true)}>Dar acceso de administrador</button>
   {/if}
   <h4>Bloquear cuenta</h4>
   {#if uSel.bloqueado}
    <p class="desc">Esta cuenta está <b>bloqueada</b>: la base rechaza sus pedidos y al entrar se le cierra la sesión con aviso. Sus datos y su historial se conservan.</p>
    <button class="add" disabled={blkBusy} onclick={()=>setBloqueo(uSel,false)}>Desbloquear cuenta</button>
   {:else}
    <p class="desc">Al bloquearla, la cuenta <b>no podrá hacer pedidos</b> (la base los rechaza aunque lo intenten por fuera de la página) y al entrar se le cerrará la sesión con aviso. Sus datos, tokens e historial se conservan.</p>
    <button class="viewbtn danger" disabled={blkBusy||esAdminU(uSel)} onclick={()=>setBloqueo(uSel,true)}>Bloquear cuenta</button>
    {#if esAdminU(uSel)}<p class="desc">Es administradora: quítale el acceso de administrador antes de bloquearla.</p>{/if}
   {/if}
   <h4>Eliminar cuenta</h4>
   <p class="desc">Eliminar es <b>para siempre</b>: se borra el acceso, el perfil, la billetera de tokens y los pedidos no entregados. Si tiene pedidos <b>entregados</b>, la base no deja eliminarla (solo bloquearla), para no borrar historial de ventas.</p>
   <button class="viewbtn danger" disabled={delBusy||uSel.id===user?.id} onclick={()=>eliminarUsuario(uSel)}>Eliminar esta cuenta</button>
   {#if uSel.id===user?.id}<p class="desc">Es tu propia cuenta: no puedes eliminarla.</p>{/if}
  </div>
 {:else}
  <div class="tools"><input bind:value={uQ} placeholder="Buscar por nombre, correo o teléfono" onkeydown={e=>e.key==='Enter'&&loadUsers(true)}>
  <button class="viewbtn" onclick={()=>loadUsers(true)}>Buscar</button>
  <span class="count">{uBusy?'Cargando…':uTotal+' usuarios'}</span></div>
  {#if uErr}<p class="note">{uErr}</p>{/if}
  {#each uRows as u}
   <button class="order-card" onclick={()=>openUser(u)}><span><b>{uName(u)}{#if esAdminU(u)} · Admin{/if}{#if u.bloqueado} · <span style="color:#ff8a8a">Bloqueado</span>{/if}</b><small>{u.email||''}{#if u.phone} · {u.phone}{/if} · desde {when(u.created_at)}</small></span><span style="text-align:right"><b>{Number(u.total_purchases||0)} compras</b><small style="color:#f5c542;font-weight:600">🪙 {Number(uSaldos[u.id]||0).toLocaleString('es-MX')} tokens</small></span></button>
  {:else}<p class="desc">{uBusy?'Cargando usuarios...':uLoaded?'Sin usuarios con ese criterio.':'Sin usuarios cargados.'}</p>{/each}
  {#if uMore}<button class="viewbtn" disabled={uBusy} onclick={()=>loadUsers(false)}>Cargar más usuarios ({uRows.length} de {uTotal})</button>{/if}
 {/if}
{:else if tab==='resenas'}
 <h3>Reseñas</h3><p class="tab-sub">Las reseñas que los clientes dejan en sus pedidos entregados. Llegan en «pendiente» y solo salen en la portada cuando las publicas; la portada muestra las publicadas.</p>
 {#if rvErr}<p class="note">{rvErr}</p>{/if}
 <div class="tools"><span class="count">{rvBusy?'Cargando…':rvRows.length+' reseñas · '+rvPend+' en pendientes'}</span><button class="viewbtn" disabled={rvBusy} onclick={loadResenas}>Recargar</button></div>
 {#each rvRows as r}
  <div class="order-card" style="display:block">
   <span><b>{rvItem(r).customer||'Cliente'}</b> <small>· {rvItem(r).service||'Servicio'} · {when(r.created_at)}</small></span>
   <p style="margin:6px 0"><span style="color:#f5c542">{'★'.repeat(Math.max(1,Math.min(5,Number(rvItem(r).stars||5))))}</span> — {rvItem(r).review||''}</p>
   <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
    <span class="st st-{r.status}">{rvPublicada(r)?'Publicada':r.status==='cancelado'?'No publicada':'Pendiente'}</span>
    <button class="add" disabled={rvBusyId===r.id||rvPublicada(r)} onclick={()=>resenaStatus(r,'validado')}>Publicar</button>
    <button class="viewbtn" disabled={rvBusyId===r.id||r.status==='pendiente'} onclick={()=>resenaStatus(r,'pendiente')}>Pendiente</button>
    <button class="viewbtn danger" disabled={rvBusyId===r.id||r.status==='cancelado'} onclick={()=>resenaStatus(r,'cancelado')}>No publicar</button>
   </div>
  </div>
 {:else}<p class="desc">{rvBusy?'Cargando reseñas...':rvLoaded?'Todavía no hay reseñas.':'Sin reseñas cargadas.'}</p>{/each}
{:else if tab==='analitica'}
 <div class="ana2">
 <h3>Analítica y mapa de visitas</h3>
 <div class="tools">{#each ANA_RANGOS as [id,label]}<button class="viewbtn" class:on={anaRango===id} onclick={()=>{anaRango=id;loadAnalytics()}}>{label}</button>{/each}
 <button class="viewbtn" disabled={!anaLoaded} onclick={exportAnalyticsCSV}>Exportar CSV</button>
 <span class="count">{anaLoaded?anaView.length+' eventos en el rango':('Cargando… '+anaProg)}</span></div>
 <div class="kpis">
 <article><small>Visitas</small><b>{anaLoaded?visits:'…'}</b><span>páginas vistas</span></article>
 <article><small>Sesiones</small><b>{anaLoaded?sessions:'…'}</b><span>navegadores únicos</span></article>
 <article><small>Pedidos</small><b>{anaLoaded?ventas.pedidos:'…'}</b><span>{anaLoaded?ventas.entregados+' entregados':'de la Bandeja'}</span></article>
 <article><small>Ingresos</small><b>{anaLoaded?money(ventas.ingresos):'…'}</b><span>en proceso + entregados</span></article>
 <article><small>Ticket promedio</small><b>{anaLoaded?money(ventas.ticket):'…'}</b><span>por pedido pagado</span></article></div>
 <h4>Tendencia diaria</h4>
 <div class="trend">{#each tendencia as d, i}<div class="trend-col" title="{d.label}: {d.v} visitas · {d.p} pedidos"><b>{d.v===tendenciaMax&&d.v?d.v:''}</b>{#if d.plab}<em>{d.p} ped.</em>{/if}<i style="height:{Math.max(3,d.v/tendenciaMax*100)}%"></i><small>{i%5===0||i===tendencia.length-1?d.label:''}</small></div>{/each}</div>
 <p class="desc">Barras: visitas por día; la etiqueta verde marca los pedidos de ese día (de la Bandeja).{#if tendenciaPico?.v} Día con más visitas: <b>{tendenciaPico.label}</b> con {tendenciaPico.v}.{/if} Pedidos en el rango: <b>{tendenciaPed}</b>.</p>
 <h4>Embudo de venta</h4>
 <div class="kpis">
 <article><small>Visitas</small><b>{anaLoaded?funnel.v:'…'}</b><span>entraron a la tienda</span></article>
 <article><small>Vieron un producto</small><b>{anaLoaded?funnel.pv:'…'}</b><span>{anaLoaded?funnel.pvPct+'% de las visitas':''}</span></article>
 <article><small>Al carrito</small><b>{anaLoaded?funnel.ac:'…'}</b><span>{anaLoaded?funnel.acPct+'% de los que vieron':''}</span></article>
 <article><small>Abrieron el pago</small><b>{anaLoaded?funnel.co:'…'}</b><span>{anaLoaded?funnel.coPct+'% de las visitas':''}</span></article>
 <article><small>Pedidos creados</small><b>{anaLoaded?funnel.oc:'…'}</b><span>{anaLoaded?funnel.ocPct+'% de los que abrieron el pago · '+funnel.totPct+'% de las visitas':''}</span></article></div>
 {#if anaLoaded&&funnel.nuevo}<p class="desc">«Vieron un producto» y «Al carrito» se volvieron a registrar hoy (2026-12-30): la tienda anterior los guardaba y la nueva dejó de hacerlo el 20 de diciembre. En rangos recientes se llenan conforme entre gente.</p>{/if}
 <p class="desc">El embudo usa los eventos de la tienda. Las ventas por producto y por sección de abajo salen de los <b>pedidos reales</b> de la Bandeja, no de los eventos.</p>
 <AnalyticsMap rows={anaView}/>
 <div class="analytics-grid">
  <section><h4>Ventas por sección (pedidos pagados)</h4>{#each ventasSeccion as [k,e]}<div class="bar-row"><span>{k}</span><i style="width:{Math.max(4,e.ing/(ventasSeccion[0]?.[1].ing||1)*100)}%"></i><b>{money(e.ing)}<em>{ventasSecTot?Math.round(e.ing/ventasSecTot*1000)/10:0}%</em></b></div>{/each}{#if !ventasSeccion.length}<div class="ana-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5 20v-5M11 20V6M17 20v-8"/><path d="M3 20h18" opacity=".45"/></svg><p>Sin pedidos pagados en este rango.</p></div>{/if}</section>
  <section><h4>Productos más pedidos (pagados)</h4>{#each ventasProducto as [k,e]}<div class="bar-row"><span>{k}</span><i style="width:{Math.max(4,e.n/(ventasProducto[0]?.[1].n||1)*100)}%"></i><b>{e.n} · {money(e.ing)}<em>{ventasProdTot?Math.round(e.n/ventasProdTot*1000)/10:0}%</em></b></div>{/each}{#if !ventasProducto.length}<div class="ana-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5 20v-5M11 20V6M17 20v-8"/><path d="M3 20h18" opacity=".45"/></svg><p>Sin pedidos pagados en este rango.</p></div>{/if}</section>
  <section><h4>Productos vistos</h4>{#each topEvent('product_view','product_name') as [k,v,p]}<div class="bar-row"><span>{k}</span><i style="width:{Math.max(4,v/(topEvent('product_view','product_name')[0]?.[1]||1)*100)}%"></i><b>{v}<em>{p}%</em></b></div>{/each}{#if !topEvent('product_view','product_name').length}<div class="ana-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5 20v-5M11 20V6M17 20v-8"/><path d="M3 20h18" opacity=".45"/></svg><p>Sin vistas de producto en este rango: la tienda nueva dejó de registrarlas el 20 de diciembre y se volvieron a registrar hoy (2026-12-30). En «Todo» sí hay historial de la tienda anterior.</p></div>{/if}</section>
  <section><h4>Búsquedas más hechas</h4>{#each busquedas.top as [k,v,p]}<div class="bar-row"><span>{k}</span><i style="width:{Math.max(4,v/(busquedas.top[0]?.[1]||1)*100)}%"></i><b>{v}<em>{p}%</em></b></div>{/each}{#if !busquedas.total}<div class="ana-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/></svg><p>Se empezaron a registrar hoy (2026-12-30): antes la tienda no guardaba las búsquedas.</p></div>{/if}</section>
  <section><h4>Búsquedas sin resultados</h4>{#each busquedas.sin as [k,v,p]}<div class="bar-row"><span>{k}</span><i style="width:{Math.max(4,v/(busquedas.sin[0]?.[1]||1)*100)}%"></i><b>{v}<em>{p}%</em></b></div>{/each}{#if !busquedas.sin.length}<div class="ana-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/></svg><p>{busquedas.total?'Ninguna búsqueda quedó sin resultados en este rango.':'Se empezaron a registrar hoy (2026-12-30).'} Sirve para saber qué catálogo te falta.</p></div>{/if}</section>
  <section><h4>Secciones más vistas</h4>{#each seccionesVistas as [k,v,p]}<div class="bar-row"><span>{k}</span><i style="width:{Math.max(4,v/(seccionesVistas[0]?.[1]||1)*100)}%"></i><b>{v}<em>{p}%</em></b></div>{/each}{#if !seccionesVistas.length}<div class="ana-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5 20v-5M11 20V6M17 20v-8"/><path d="M3 20h18" opacity=".45"/></svg><p>Aún sin datos en este rango.</p></div>{/if}</section>
  <section><h4>Dispositivos</h4>{#if dispositivos.length}<div class="dstack">{#each dispositivos as [k,v,p]}<i style="width:{p}%;background:{DEV_COLOR[k]||'#64748b'}" title="{k}: {v} ({p}%)"></i>{/each}</div>{#each dispositivos as [k,v,p]}<div class="dleg"><span><i class="dot" style="background:{DEV_COLOR[k]||'#64748b'}"></i>{k}</span><b>{v}<em>{p}%</em></b></div>{/each}{#if dispositivos.length<2}<p class="desc">Por ahora solo hay eventos desde PC: el dispositivo se empezó a registrar hoy (2026-12-30), así que el reparto móvil/PC se va formando con las visitas nuevas.</p>{/if}{:else}<div class="ana-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/></svg><p>El dispositivo se empezó a registrar hoy (2026-12-30) en cada evento nuevo.</p></div>{/if}</section>
  <section><h4>Horas de más movimiento</h4>{#if horasMax>0}<div class="trend hrs">{#each horas24 as v,h}<div class="trend-col" class:pico={v===horasMax} title="{h}:00 — {v} visitas"><b>{v===horasMax&&v?v:''}</b><i style="height:{Math.max(3,v/Math.max(1,horasMax)*100)}%"></i><small>{h%3===0?h+'h':''}</small></div>{/each}</div><p class="desc">Hora pico: <b>{horaPico}:00</b> con {horasMax} visitas en el rango.</p>{:else}<div class="ana-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><p>Aún sin datos en este rango.</p></div>{/if}</section>
  <section><h4>Clientes</h4>
   <div class="bar-row"><span>Compradores con cuenta</span><i style="width:100%"></i><b>{anaLoaded?clientesAna.compradores:'…'}</b></div>
   <div class="bar-row"><span>Recurrentes (2+ pedidos)</span><i style="width:{Math.max(4,(clientesAna.recurrentes/Math.max(1,clientesAna.compradores))*100)}%"></i><b>{anaLoaded?clientesAna.recurrentes:'…'}</b></div>
   <div class="bar-row"><span>Cuentas nuevas en el rango</span><i style="width:100%"></i><b>{anaLoaded?clientesAna.nuevos:'…'}</b></div></section>
  <section><h4>Países</h4>{#each top('country') as [k,v,p]}<div class="bar-row"><span>{k}</span><i style="width:{Math.max(4,v/(top('country')[0]?.[1]||1)*100)}%"></i><b>{v}<em>{p}%</em></b></div>{/each}{#if !top('country').length}<div class="ana-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.9 5.7 3.9 9S14.5 18.4 12 21c-2.5-2.6-3.9-5.7-3.9-9S9.5 5.6 12 3z"/></svg><p>Aún sin datos en este rango.</p></div>{/if}</section>
  <section><h4>Ciudades</h4>{#each top('city') as [k,v,p]}<div class="bar-row"><span>{k}</span><i style="width:{Math.max(4,v/(top('city')[0]?.[1]||1)*100)}%"></i><b>{v}<em>{p}%</em></b></div>{/each}{#if !top('city').length}<div class="ana-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M12 21s-7-5.5-7-11a7 7 0 1 1 14 0c0 5.5-7 11-7 11z"/><circle cx="12" cy="10" r="2.6"/></svg><p>Aún sin datos en este rango.</p></div>{/if}</section>
  <section><h4>Aperturas de pago por sección</h4>{#each aperturasSec as [k,v,p]}<div class="bar-row"><span>{k}</span><i style="width:{Math.max(4,v/(aperturasSec[0]?.[1]||1)*100)}%"></i><b>{v}<em>{p}%</em></b></div>{/each}{#if !aperturasSec.length}<div class="ana-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5 20v-5M11 20V6M17 20v-8"/><path d="M3 20h18" opacity=".45"/></svg><p>Aún sin datos en este rango.</p></div>{/if}</section>
  <section><h4>Pedidos creados por sección</h4>{#each pedidosSec as [k,v,p]}<div class="bar-row"><span>{k}</span><i style="width:{Math.max(4,v/(pedidosSec[0]?.[1]||1)*100)}%"></i><b>{v}<em>{p}%</em></b></div>{/each}{#if !pedidosSec.length}<div class="ana-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5 20v-5M11 20V6M17 20v-8"/><path d="M3 20h18" opacity=".45"/></svg><p>Aún sin datos en este rango.</p></div>{/if}</section>
 </div>
 </div>
{:else if tab==='historial'}
 <h3>Historial de cambios</h3><p class="tab-sub">Guardados, altas, eliminaciones y entregas hechos desde este panel, con usuario y fecha. Nota honesta: aquí solo queda lo que se hace DESDE el panel; los cambios del repaso ESA, por SQL o por otros medios no pasan por aquí y no quedan registrados.</p>
 {#if logOff}
  <p class="desc">El historial aún no está activo en la base: falta crear la tabla <b>vg_admin_log</b> (SQL listo en mejoras-panel-v10/crear-vg-admin-log.sql). Los guardados del panel siguen funcionando igual; solo no quedan registrados hasta que la tabla exista.</p>
 {:else if !logRows.length}
  <p class="desc">Sin cambios registrados todavía. El próximo guardado o borrado del panel aparece aquí.</p>
 {:else}
  <div class="tools"><input bind:value={logQ} placeholder="Buscar (acción, tabla, fila, detalle)">
  <select bind:value={logSeccion}><option value="todas">Toda sección</option>{#each logSecciones as s}<option value={s}>{s}</option>{/each}</select>
  <select bind:value={logUsuario}><option value="todos">Todo usuario</option>{#each logUsuarios as u}<option value={u}>{u}</option>{/each}</select>
  <span class="count">{logView.length} de {logRows.length} registros</span></div>
  {#each logView as l}<div class="row"><span><b>{l.accion}</b> · {l.tabla} · fila {l.fila_id}<br><small>{l.seccion} · {l.usuario||'admin'} · {when(l.created_at)}{#if l.detalle} · {l.detalle}{/if}</small></span></div>
  {:else}<p class="desc">Sin registros con ese filtro.</p>{/each}
 {/if}
{/if}
{#if confirmPendiente}
<div class="vgcf-back">
 <div class="vgcf-box" role="alertdialog" aria-modal="true" aria-label="Confirmación">
  <p>{confirmPendiente.texto}</p>
  <div class="vgcf-btns">
   <button class="viewbtn" onclick={()=>resolverConfirm(false)}>Cancelar</button>
   <button class="add buy" onclick={()=>resolverConfirm(true)}>{confirmPendiente.okLabel}</button>
  </div>
 </div>
</div>
{/if}
</section></div></div>
<style>
/* ===== Mando rediseñado (2026-12-30): centro de mando del día.
   Franja principal con los 4 números, tarjetas con jerarquía y
   sin huecos muertos; solo presentación, datos intactos. ===== */
.mando2{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start}
.mando2 h4{margin:0 0 10px;font-size:15px}
.md-wide{grid-column:1/-1}
.md-hero{grid-column:1/-1;display:grid;grid-template-columns:repeat(4,1fr);gap:12px;background:linear-gradient(135deg,rgba(139,92,246,.16),rgba(34,241,209,.07));border:1px solid var(--line);border-radius:18px;padding:16px}
.md-stat{background:rgba(10,10,22,.45);border:1px solid var(--line);border-radius:14px;padding:13px 14px;text-align:left;font:inherit;color:inherit;width:100%}
.md-stat small{display:block;color:var(--mut);font-weight:900;text-transform:uppercase;letter-spacing:.07em;font-size:11px}
.md-stat b{display:block;font-size:30px;margin:5px 0 2px;color:var(--cyan);font-variant-numeric:tabular-nums}
.md-stat span{color:var(--mut);font-size:12.5px}
button.md-stat{cursor:pointer}
button.md-stat:hover{border-color:var(--cyan)}
.md-stat.md-alert{border-color:rgba(255,77,94,.65);background:rgba(255,77,94,.10)}
.md-stat.md-alert b{color:#ff8291}
.md-card{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:16px}
.md-card .row{border-bottom:0;padding:4px 0}
.md-chips{display:flex;flex-wrap:wrap;gap:9px}
.md-chip{display:inline-flex;align-items:center;gap:9px;border:1px solid var(--line);border-radius:999px;padding:8px 8px 8px 14px;font-weight:700;font-size:13.5px;color:var(--mut)}
.md-chip b{background:var(--panel2,#1b1b2e);border-radius:999px;min-width:30px;text-align:center;padding:3px 8px;color:var(--txt);font-variant-numeric:tabular-nums}
.md-chip.on{color:var(--txt);border-color:rgba(245,184,76,.6)}
.md-chip.on b{background:rgba(245,184,76,.2);color:#f5b84c}
.md-foot{color:var(--mut);font-size:12.5px;line-height:1.5;margin:11px 0 0}
.md-nums{display:grid;grid-template-columns:1fr 1fr;gap:13px 16px}
.md-nums small{display:block;color:var(--mut);font-weight:900;text-transform:uppercase;letter-spacing:.07em;font-size:11px}
.md-nums b{display:block;font-size:23px;margin:4px 0 1px;color:var(--cyan);font-variant-numeric:tabular-nums}
.md-nums b.md-gan{color:var(--mint,#5eead4)}
.md-nums span{color:var(--mut);font-size:12px}
.md-chart{display:flex;align-items:flex-end;gap:7px;height:86px;margin-top:15px;border-bottom:1px solid var(--line);padding:0 2px}
.md-col{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:5px}
.md-col i{display:block;width:100%;max-width:34px;border-radius:5px 5px 0 0;background:linear-gradient(180deg,var(--vio,#8b5cf6),rgba(139,92,246,.35))}
.md-col small{color:var(--mut);font-size:10.5px;text-transform:capitalize}
.md-skel{display:flex;align-items:flex-end;gap:7px;height:86px}
.md-skel i{flex:1;border-radius:5px;background:var(--panel2,#1b1b2e);animation:mdpulse 1.1s ease-in-out infinite alternate}
.md-skel i:nth-child(1){height:35%}.md-skel i:nth-child(2){height:60%}.md-skel i:nth-child(3){height:45%}.md-skel i:nth-child(4){height:75%}.md-skel i:nth-child(5){height:55%}.md-skel i:nth-child(6){height:85%}.md-skel i:nth-child(7){height:65%}
@keyframes mdpulse{from{opacity:.45}to{opacity:1}}
.md-saldo{font-size:29px;font-weight:800;color:var(--cyan);margin:2px 0 0;font-variant-numeric:tabular-nums;word-break:break-word}
.md-saldo.err{color:#ff8291;font-size:16px}
.md-smmbtn{width:100%;margin-top:13px;padding:12px;font-size:14.5px}
.md-esa{opacity:.75}
.md-delta{display:block;font-style:normal;font-weight:800;font-size:12.5px;margin-top:3px}
.md-delta.up{color:#4ade80}
.md-delta.down{color:#ff8291}
.md-hoy{grid-column:1/-1;display:flex;gap:9px;align-items:center;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:11px 15px;font-size:13.5px}
.md-hoy.dim{color:var(--mut)}
.md-salud-row{display:flex;flex-wrap:wrap;gap:9px 24px;align-items:center}
.md-fact{font-size:13.5px;color:var(--mut)}
.md-fact b{color:var(--txt)}
button.md-fact{cursor:pointer;background:none;border:0;font:inherit;text-align:left;padding:0}
.md-canje,.md-canje b{color:#f5b84c}
.md-alertas{border-color:rgba(245,184,76,.45)}
.md-alertas h4{color:#f5b84c}
.md-al{display:block;width:100%;text-align:left;background:rgba(245,184,76,.07);border:1px solid rgba(245,184,76,.25);border-radius:11px;padding:10px 13px;margin-top:8px;font:inherit;font-size:13.5px;color:var(--txt);cursor:pointer}
.md-al:hover{border-color:#f5b84c}
@media(max-width:900px){
 .mando2{grid-template-columns:1fr}
 .md-hero{grid-template-columns:1fr 1fr;padding:12px;gap:10px}
 .md-stat b{font-size:25px}
 .md-nums b{font-size:20px}
}
/* Analítica v2 (2026-12-30): gráfica de tendencia diaria en barras
   CSS (sin librerías): valor arriba, barra morada y fecha abajo; la
   etiqueta verde marca los pedidos del día. */
.trend{display:flex;gap:3px;align-items:flex-end;height:132px;background:#0d0f18;border:1px solid var(--line,#2a2a38);border-radius:12px;padding:10px 10px 6px}
.trend-col{flex:1 1 0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;min-width:0}
.trend-col i{display:block;width:72%;background:linear-gradient(180deg,var(--pur,#7c3aed),#4c1d95);border-radius:4px 4px 0 0}
.trend-col b{font-size:10.5px;color:#c9cede;line-height:1.1}
.trend-col em{font-style:normal;font-size:9px;color:var(--mint,#5eead4);line-height:1.1;white-space:nowrap}
.trend-col small{font-size:9.5px;color:var(--mut,#9aa3c0);margin-top:3px;white-space:nowrap}
/* Analítica v2 · pase de diseño (2026-12-30): tarjetas que se
   ajustan a su contenido (sin huecos inflados), filas parejas con
   número y % alineados, estados vacíos con ícono y barra
   proporcional de dispositivos. Todo bajo .ana2 para no tocar el
   resto del panel. */
.ana2 .analytics-grid{align-items:start}
.ana2 .analytics-grid section{padding:15px 16px}
.ana2 .analytics-grid h4{margin:0 0 9px;font-size:14.5px}
.ana2 .bar-row{grid-template-columns:minmax(0,1.2fr) minmax(64px,1fr) auto;gap:10px;margin:7px 0}
.ana2 .bar-row span{font-size:13.5px}
.ana2 .bar-row i{height:9px}
.ana2 .bar-row b{font-size:13.5px;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.ana2 .bar-row b em,.dleg b em{font-style:normal;color:var(--mut,#9aa3c0);font-weight:600;margin-left:6px;font-size:12px}
.ana2 .kpis{grid-template-columns:repeat(5,1fr)}
@media(max-width:900px){.ana2 .kpis{grid-template-columns:1fr 1fr}}
.ana-empty{display:flex;flex-direction:column;align-items:center;gap:7px;text-align:center;padding:15px 12px;border:1px dashed var(--line,#2a2a38);border-radius:12px;color:var(--mut,#9aa3c0)}
.ana-empty svg{width:26px;height:26px;opacity:.6}
.ana-empty p{margin:0;font-size:12.5px;line-height:1.45}
.dstack{display:flex;height:16px;border-radius:99px;overflow:hidden;background:#1a1d2c;margin:2px 0 8px}
.dstack i{display:block;height:100%}
.dleg{display:flex;justify-content:space-between;align-items:center;padding:5px 0;border-bottom:1px dashed #1c1f2e;font-size:13.5px}
.dleg:last-of-type{border-bottom:none}
.dleg .dot{display:inline-block;width:9px;height:9px;border-radius:99px;margin-right:8px}
.dleg b{font-variant-numeric:tabular-nums;white-space:nowrap}
/* Bandeja A · «WhatsApp» (2026-12-30): la lista de pedidos como
   lista de conversaciones y el pedido abierto como una sola
   conversación con el resumen fijado arriba, la acción principal y
   los mensajes rápidos junto al chat. En móvil la conversación
   ocupa toda la pantalla con botón de volver. */
.bj-switch.ideas{margin-top:6px}
.bjA{display:grid;grid-template-columns:330px minmax(0,1fr);gap:0;border:1px solid var(--line,#2a2a38);border-radius:16px;overflow:hidden;background:var(--panel,#10121c);min-height:560px}
.aList{border-right:1px solid var(--line,#2a2a38);overflow-y:auto;max-height:76vh;padding:6px}
.aRow{display:flex;gap:11px;width:100%;text-align:left;background:transparent;border:none;border-radius:12px;padding:10px;cursor:pointer;color:inherit;align-items:flex-start}
.aRow:hover{background:#171a29}.aRow.on{background:#1d2138}
.aAva{flex:none;width:42px;height:42px;border-radius:50%;background:linear-gradient(135deg,#7c3aed,#22f1d1);color:#fff;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center}
.aRow-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.aL1{display:flex;justify-content:space-between;gap:8px}.aL1 b{font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.aL1 small{color:var(--mut,#9aa3c0);font-size:11px;white-space:nowrap}
.aL2{font-size:13px;color:#c6cbdd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.aL3{display:flex;align-items:center;gap:8px;margin-top:2px}.aFolio{font-size:12px;color:var(--mut,#9aa3c0)}
.aUnread{margin-left:auto;background:#e5484d;color:#fff;font-style:normal;font-weight:800;font-size:11px;min-width:19px;height:19px;border-radius:99px;display:flex;align-items:center;justify-content:center;padding:0 5px}
.aConv{display:flex;flex-direction:column;min-width:0}
.aHead{display:flex;align-items:center;gap:11px;padding:10px 14px;border-bottom:1px solid var(--line,#2a2a38);background:#141726}
.aHead .aAva{width:38px;height:38px;font-size:13px}
.aHead-main{flex:1;min-width:0;display:flex;flex-direction:column}.aHead-main b{font-size:15px}.aHead-main small{color:var(--mut,#9aa3c0);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.aBack{display:none;background:#1d2138;border:1px solid var(--line,#2a2a38);color:inherit;border-radius:10px;width:34px;height:34px;font-size:16px;cursor:pointer}
.aPin{padding:12px 14px;border-bottom:1px solid var(--line,#2a2a38);background:#12141f;display:flex;flex-direction:column;gap:7px}
.aPin-row{display:flex;justify-content:space-between;gap:10px;font-size:13.5px}.aPin-row span{min-width:0;overflow:hidden;text-overflow:ellipsis}
.aProof{width:54px;height:54px;object-fit:cover;border-radius:10px;border:1px solid var(--line,#2a2a38)}
.aProofBtn{align-self:flex-start}
.aPrimary{width:100%;margin-top:4px}
.aChatChips{padding:10px 14px 0}
.aChat{padding:6px 14px 14px;flex:1}
.aEmpty{padding:40px 30px;color:var(--mut,#9aa3c0);text-align:center;font-size:14.5px;line-height:1.55}
.aSearch{display:none}
.aPin-toggle{display:none}
/* Pantalla del pedido en móvil (2026-12-30): la lista A queda y
   al abrir un pedido manda el flujo Por pasos que eligió Miguel:
   1 · Verificar → 2 · Entregar → 3 · Chat, una cosa por pantalla.
   En PC la conversación de la A se queda como él la aprobó. */
.aAlt{display:none}
@media(max-width:900px){
 /* Fuera filas de experimentos en el teléfono (Vista / Ideas
    nuevas / Detalle): son controles de PC para comparar
    diseños; en móvil solo estorbaban. */
 .bjRoot .bj-switch{display:none}
 .bjA.altOn{display:none}
 .aAlt{display:flex;flex-direction:column;border:1px solid var(--line,#2a2a38);border-radius:16px;overflow:hidden;background:var(--panel,#10121c)}
 .aAlt .aBack{display:block}
 .aProof.big{width:100%;height:auto;max-height:300px;object-fit:contain;background:#0b0d16}
 /* Mensajes rápidos ordenados (pedido de Miguel): rejilla pareja
    de 2 columnas, chips del mismo tamaño y texto centrado; si el
    último queda solo, ocupa la fila completa. */
 .pchips.tidy{display:grid;grid-template-columns:1fr 1fr;gap:8px}
 .pchips.tidy .pchip{height:54px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:12.5px;line-height:1.3;padding:6px 9px;border-radius:14px;overflow:hidden}
 .pchips.tidy .pchip:last-child:nth-child(odd){grid-column:1/-1}
 .v3steps{display:flex;gap:6px;padding:10px 12px 0}
 .v3steps button{flex:1;background:#171a29;border:1px solid var(--line,#2a2a38);color:inherit;border-radius:99px;padding:8px 4px;font-weight:700;font-size:13px;cursor:pointer}
 .v3steps button.on{background:#7c3aed;border-color:#7c3aed;color:#fff}
 .v3body{padding:12px 14px 14px;display:flex;flex-direction:column;gap:9px}
 .aChat.inV3{padding:0}
}
.aPin-det{display:flex;flex-direction:column;gap:7px}
@media(max-width:900px){
 .bjA{grid-template-columns:1fr;min-height:0}
 .bjA .aConv{display:none}.bjA.open .aConv{display:flex}.bjA.open .aList{display:none}
 .aList{max-height:none;border-right:none}
 .aBack{display:block}
 .aSearch{display:block;width:100%;margin:2px 0 8px;padding:11px 13px;border-radius:12px;border:1px solid var(--line,#2a2a38);background:#171a29;color:inherit;font-size:14px}
 .aPin-toggle{display:block;width:100%;background:none;border:none;color:#8b93b8;font-size:12.5px;font-weight:700;text-align:left;padding:0;cursor:pointer}
 .aPin-det{display:none}.aPin.open .aPin-det{display:flex}
 /* En móvil la vista A manda: fuera el encabezado y los filtros de
    la Bandeja, que se comían la primera pantalla. */
 .bjRoot.aMode>h3,.bjRoot.aMode>.tab-sub,.bjRoot.aMode>.tools,.bjRoot.aMode>.bj-switch:not(.ideas){display:none}
}
.trend.hrs{height:108px}
.trend-col.pico i{background:linear-gradient(180deg,var(--mint,#5eead4),#0d9488)}
.trend-col.pico b{color:var(--mint,#5eead4)}
/* Detalle de pedido rediseñado (2026-12-25): encabezado fijo con
   resumen y acciones para autorizar sin bajar, comprobante en
   miniatura ampliable y cuerpo en dos columnas (una en móvil). */
.od-head{position:sticky;top:70px;z-index:80;background:#151830;border:1px solid var(--line,#2a2a38);border-radius:14px;padding:12px 14px;margin-bottom:14px;box-shadow:0 12px 26px #0009}
.od-sum{display:flex;flex-wrap:wrap;gap:5px 14px;align-items:center}
.od-folio{font-weight:900;font-size:17px}
.od-total{font-weight:900;color:var(--mint,#5eead4);font-size:17px}
.od-pill{border-radius:999px;padding:2px 11px;font-size:12px;font-weight:800;text-transform:capitalize}
.od-pendiente{background:#3a2f10;color:#ffd76a}
.od-proceso{background:#14304a;color:#7cc4ff}
.od-entregado{background:#0f3524;color:#5eead4}
.od-cancelado{background:#3d1420;color:#ff9c9c}
.od-cli,.od-prod{font-weight:700}
.od-meta{flex-basis:100%;color:var(--mut,#9aa3c0);font-size:13px}
.od-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:11px}
.od-metodo{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:10px}
.od-metodo-label{font-size:13px;color:var(--mut,#9aa3c0);font-weight:700}
.pay-method.mini{padding:6px 13px;border-radius:10px}
.od-grid{display:grid;grid-template-columns:1.12fr .88fr;gap:0 24px;align-items:start}
.od-col h4:first-child{margin-top:2px}
.od-thumb{display:block;background:#0d0f18;border:1px solid var(--line,#2a2a38);border-radius:12px;padding:0;overflow:hidden;cursor:zoom-in;max-width:160px}
.od-thumb img{width:100%;height:112px;object-fit:cover;display:block}
.od-thumb span{display:block;padding:5px 8px;font-size:12px;color:var(--mut,#9aa3c0);text-align:center}
.od-lightbox{position:fixed;inset:0;background:#030208d9;z-index:320;display:grid;place-items:center;padding:16px;cursor:zoom-out}
.od-lightbox img{max-width:min(680px,94vw);max-height:90vh;border-radius:14px}
@media(max-width:900px){.od-grid{grid-template-columns:1fr}.od-head{top:60px}}
/* Conmutador de diseños del detalle (vista previa A/B/C). */
.od-switch{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:12px;background:#0d0f18;border:1px dashed var(--line,#2a2a38);border-radius:12px;padding:8px 10px}
.od-switch span{font-size:13px;color:var(--mut,#9aa3c0);font-weight:700;margin-right:2px}
.od-switch button{font:inherit;font-weight:800;font-size:13.5px;padding:7px 14px;border-radius:999px;border:1px solid var(--line,#2a2a38);background:#171a29;color:inherit;cursor:pointer}
.od-switch button.on{background:var(--pur,#7c3aed);border-color:var(--pur,#7c3aed);color:#fff}
/* Diseño A: acordeón de bloques. */
.odA-acc{display:grid;gap:8px}
.odA-head{width:100%;display:flex;justify-content:space-between;align-items:center;font:inherit;font-size:15px;padding:11px 14px;border-radius:12px;border:1px solid var(--line,#2a2a38);background:#171a29;color:inherit;cursor:pointer}
.odA-body{border:1px solid var(--line,#2a2a38);border-top:none;border-radius:0 0 12px 12px;padding:6px 14px 14px;margin-top:-8px;background:#10121c}
.odA-body h4:first-child{margin-top:8px}
/* Diseño B: barra fija + pestañas. */
.odB-bar{position:sticky;top:70px;z-index:80;background:#151830;border:1px solid var(--line,#2a2a38);border-radius:14px;padding:12px 14px;margin-bottom:14px;box-shadow:0 12px 26px #0009}
.odB-tabs{display:flex;gap:6px;margin-top:11px}
.odB-tabs button{font:inherit;font-weight:800;font-size:14px;padding:8px 18px;border-radius:999px;border:1px solid var(--line,#2a2a38);background:#171a29;color:inherit;cursor:pointer}
.odB-tabs button.on{background:var(--pur,#7c3aed);border-color:var(--pur,#7c3aed);color:#fff}
.odB-panel{border:1px solid var(--line,#2a2a38);border-radius:14px;padding:6px 16px 16px;background:#10121c}
/* Diseño C: contenido + riel lateral fijo. */
.odC-grid{display:grid;grid-template-columns:minmax(0,1fr) 292px;gap:22px;grid-template-areas:"main rail";align-items:start}
.odC-main{grid-area:main;min-width:0}
.odC-main h4:first-child{margin-top:2px}
.odC-rail{grid-area:rail}
.odC-card{position:sticky;top:70px;background:#151830;border:1px solid var(--line,#2a2a38);border-radius:14px;padding:14px}
.odC-actions{display:grid;gap:8px;margin-top:12px}
.odC-actions button{width:100%}
.odC-met-label{font-size:12.5px;font-weight:800;color:var(--mut,#9aa3c0);text-transform:uppercase;letter-spacing:.06em;margin:14px 0 6px}
.odC-met{display:grid;gap:6px}
.odC-met button{width:100%}
@media(max-width:900px){.odC-grid{grid-template-columns:1fr;grid-template-areas:"rail" "main"}.odB-bar{top:60px}.odC-card{top:60px}}
/* Diseño E (elegido por Miguel, 2026-12-25): Bandeja en dos
   paneles — lista a la izquierda y detalle a la derecha en la
   misma pantalla. En móvil se alternan: lista o detalle, con
   botón de volver. */
.bj-grid{display:grid;grid-template-columns:342px minmax(0,1fr);gap:18px;align-items:start}
.bj-list{display:grid;gap:9px;align-content:start;grid-template-columns:minmax(0,1fr)}
.bj-list .order-card{margin:0}
.order-card.on{border-color:var(--pur,#7c3aed);background:#171230}
.bj-empty{padding:26px}
.od-back{display:none}
/* En el diseño E el encabezado del detalle NO va pegado: con la
   lista al lado, las acciones ya quedan a la vista al abrir el
   pedido, y el sticky tapaba los chips de mensajes al bajar. */
/* Ajuste a la maqueta E aprobada (2026-12-25): el encabezado va
   ABIERTO sobre el fondo (sin tarjeta), las acciones y el método
   en una sola línea fluida, y las tarjetas con el aire de la
   maqueta (padding amplio, títulos sin margen extra). */
.bj-det .od-head{position:static;background:transparent;border:none;padding:2px 2px 4px;margin-bottom:14px;box-shadow:none}
.bj-list .order-card>span{min-width:0}
.bj-list,.bj-det{min-width:0}
.bj-list .order-card{box-sizing:border-box}
.bj-list .order-card b{flex:none}
.od-thumb img{object-fit:contain;background:#0b0d16}
.od-line{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:12px}
.od-line .od-metodo-label{margin-left:6px}
.bj-title{font-weight:800;font-size:15px;margin:2px 0 4px}
.bj-det .order-detail{background:transparent;border:none;padding:0;border-radius:0}
.od-l1{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.od-l2{display:flex;gap:8px;flex-wrap:wrap;margin-top:5px;color:var(--mut,#9aa3c0);font-size:14px;align-items:baseline}
.od-l2 .od-prod{color:#c9cede;font-weight:700}
.drow{display:block;padding:5px 0;border-bottom:1px dashed #1c1f2e}
.drow:last-child{border-bottom:none}
.drow span{color:var(--mut,#9aa3c0)}
.drow b{font-weight:600;overflow-wrap:anywhere}
.od-proof-flex{display:flex;gap:14px;align-items:flex-start}
.od-proof-flex .od-thumb{width:112px;flex:none}
.od-proof-txt{font-size:14px}
.od-proof-txt .desc{margin-top:6px}
.bj-list .order-card>b{white-space:nowrap}
.odE-card .row b{overflow-wrap:anywhere}
.odE-card .row>span,.hBlock .row>span{min-width:0;overflow-wrap:anywhere}
.odE-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}
.odE-grid .full{grid-column:1/-1}
.odE-card{background:#10121c;border:1px solid var(--line,#2a2a38);border-radius:16px;padding:18px 20px;min-width:0}
.odE-card h4{margin:0 0 10px;font-size:15px}
.odE-card h4:not(:first-child){margin-top:16px}
@media(min-width:901px){.bj-list{position:sticky;top:70px;max-height:calc(100vh - 88px);overflow:auto;padding-right:2px}}
@media(max-width:900px){
 .bj-grid{grid-template-columns:1fr}
 .bj-grid.has-sel .bj-list{display:none}
 .bj-grid:not(.has-sel) .bj-det{display:none}
 .od-back{display:inline-block;margin-bottom:10px}
 .odE-grid{grid-template-columns:1fr}
}
/* Mensajes precargados del chat del pedido. */
.plantillas{margin:14px 0 6px;border-top:1px dashed var(--line,#2a2a38);padding-top:12px}
.plantillas-label{font-size:13px;color:var(--mut,#9aa3c0);font-weight:700;margin-bottom:8px}
.plantillas-chips{display:flex;gap:6px;flex-wrap:wrap}
.pchip{font:inherit;font-size:13px;font-weight:700;padding:7px 12px;border-radius:999px;border:1px solid var(--line,#2a2a38);background:#171a29;color:inherit;cursor:pointer;text-align:left}
.pchip:hover{border-color:var(--pur,#7c3aed)}
.pchip.edit{border-style:dashed;color:var(--mut,#9aa3c0)}
/* Conmutador de vistas de la Bandeja (E/G/H/I). */
.bj-switch{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:0 0 14px}
.bj-switch-label{font-size:13px;color:var(--mut,#9aa3c0);font-weight:700}
.bj-switch button{font:inherit;font-size:13px;font-weight:800;padding:7px 13px;border-radius:999px;border:1px solid var(--line,#2a2a38);background:#12141f;color:inherit;cursor:pointer}
.bj-switch button.on{background:var(--pur,#7c3aed);border-color:var(--pur,#7c3aed);color:#fff}
/* G · Tipo correo: filas densas + vista previa. */
.bjG{display:grid;grid-template-columns:minmax(340px,44%) minmax(0,1fr);gap:18px;align-items:start}
.bjG-list{display:grid;gap:7px;align-content:start;grid-template-columns:minmax(0,1fr);min-width:0}
@media(min-width:901px){.bjG-list{position:sticky;top:70px;max-height:calc(100vh - 88px);overflow:auto;padding-right:2px}}
.gRow{display:flex;gap:8px;align-items:center;min-width:0;background:#10121c;border:1px solid var(--line,#2a2a38);border-radius:12px;padding:9px 11px}
.gRow.on{border-color:var(--pur,#7c3aed);background:#171230}
.gRow-main{flex:1;min-width:0;overflow:hidden;background:none;border:none;color:inherit;font:inherit;text-align:left;cursor:pointer;display:grid;gap:3px;padding:0}
.gRow-l1{display:flex;gap:9px;align-items:center;min-width:0}
.gRow-main>*{min-width:0}
.gRow-l1 b:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gRow-total{margin-left:auto;white-space:nowrap}
.gRow-l2{font-size:12.5px;color:var(--mut,#9aa3c0);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gRow-actions{display:flex;gap:6px;flex:none}
.mini{font:inherit;font-size:12.5px;font-weight:800;padding:6px 11px;border-radius:9px;border:1px solid var(--line,#2a2a38);background:#171a29;color:#fff;cursor:pointer}
.mini.buy{background:var(--pur,#7c3aed);border-color:var(--pur,#7c3aed)}
/* H · Tarjetas completas sin detalle. */
.bjH{display:grid;gap:14px}
.hCard{background:#10121c;border:1px solid var(--line,#2a2a38);border-radius:16px;padding:16px 18px}
.hHead{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.hMeta{color:var(--mut,#9aa3c0);font-size:13.5px}
.hGrid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px;align-items:start}
.hBlock{background:#0c0e17;border:1px solid #1e2130;border-radius:12px;padding:12px 14px;min-width:0}
.hBlock h4{margin:0 0 8px;font-size:14px}
.hEntrega{grid-column:1/-1}
/* I · Cola de trabajo. */
.cola-bar{display:flex;gap:12px;align-items:center;flex-wrap:wrap;background:#10121c;border:1px solid var(--line,#2a2a38);border-radius:14px;padding:12px 16px;margin-bottom:14px}
.cola-btns{display:flex;gap:8px;margin-left:auto;flex-wrap:wrap}
@media(max-width:900px){
 .bjG{grid-template-columns:1fr}
 .bjG.has-sel .bjG-list{display:none}
 .bjG:not(.has-sel) .bj-det{display:none}
 .hGrid{grid-template-columns:1fr}
 .gRow-l2{white-space:normal}
}
/* J · Kanban de pedidos. */
.bjJ{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-items:start}
.jCol{background:#0c0e16;border:1px solid #1d2030;border-radius:16px;padding:12px;min-width:0}
.jCol-h{display:flex;gap:8px;align-items:center;font-weight:800;font-size:14px;padding:2px 4px 10px;border-bottom:2px solid var(--jc,#888);margin-bottom:10px}
.jCount{margin-left:auto;background:#171a29;border:1px solid var(--line,#2a2a38);border-radius:999px;padding:1px 9px;font-size:12.5px}
.jCards{display:grid;gap:9px}
.jCard{background:#12141f;border:1px solid #23263a;border-radius:13px;padding:11px 12px;display:grid;gap:8px;min-width:0}
.jCard.on{border-color:var(--pur,#7c3aed)}
.jCard-main{background:none;border:none;color:inherit;font:inherit;text-align:left;cursor:pointer;display:grid;gap:4px;padding:0;min-width:0}
.jL1{display:flex;gap:8px;align-items:center;min-width:0}
.jTotal{margin-left:auto;white-space:nowrap}
.jTitle{font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.jMeta{font-size:12.5px;color:var(--mut,#9aa3c0);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.jFoot{display:flex;gap:8px;align-items:center}
.jThumb{width:46px;height:32px;object-fit:cover;border-radius:7px;border:1px solid var(--line,#2a2a38);display:block}
.jThumbBtn{background:none;border:none;padding:0;cursor:pointer}
.jProofBtn{font:inherit;font-size:12.5px;font-weight:700;padding:6px 10px;border-radius:9px;border:1px solid var(--line,#2a2a38);background:#171a29;color:inherit;cursor:pointer}
.jFoot .mini{margin-left:auto}
.jEmpty{padding:6px 4px}
.jBackdrop{position:fixed;inset:0;background:rgba(5,6,10,.8);z-index:180}
.jDrawer{position:fixed;top:0;right:0;height:100dvh;width:min(600px,96vw);background:#0b0d16;z-index:190;overflow:auto;padding:18px;box-shadow:-18px 0 44px rgba(0,0,0,.65);border-left:1px solid #23263a}
.jDrawer .order-detail{background:transparent;border:none;padding:0}
.jDrawer .odE-grid,.kDrawer .odE-grid{grid-template-columns:1fr}
.jDrawer .od-head{position:static}
.jClose{margin-bottom:10px}
@media(max-width:900px){.bjJ{grid-template-columns:1fr}}
/* K · Profesional claro: tema claro acotado a la Bandeja. */
.bjRoot{position:relative}
.kLight{--line:#dfe3ec;color:#16181d;background:#f4f5f8;border-radius:18px;padding:18px}
.kLight h3{color:#101318}
.kLight .tab-sub,.kLight .desc,.kLight .count{color:#5b6474}
.kLight .tools input,.kLight .tools select{background:#fff;border-color:#d4d9e3;color:#16181d}
.kLight .bj-switch button{background:#fff;border-color:#d4d9e3;color:#16181d}
.kLight .bj-switch button.on{background:#5b3df0;border-color:#5b3df0;color:#fff}
.bjK{background:#eef0f4;border:1px solid #dfe3ec;border-radius:16px;padding:14px;overflow-x:auto}
.kTable{width:100%;table-layout:fixed;border-collapse:separate;border-spacing:0;background:#fff;border:1px solid #e2e6ef;border-radius:12px;overflow:hidden;font-size:13.5px}
.kTable td{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kSub{color:#6a7284;font-size:12px}
.kTable th{text-align:left;font-size:11.5px;text-transform:uppercase;letter-spacing:.06em;color:#6a7284;padding:11px 14px;border-bottom:1px solid #e2e6ef;background:#fafbfc;white-space:nowrap}
.kTable td{padding:12px 12px;border-bottom:1px solid #eef0f4;color:#23262d;vertical-align:middle}
.kTable tbody tr{cursor:pointer}
.kTable tbody tr:hover{background:#f6f8ff}
.kTable tbody tr.on{background:#eef0ff}
.kTable tbody tr:last-child td{border-bottom:none}
.kFolio{font-weight:800;color:#101318}
.kTotal{font-weight:800;color:#101318;white-space:nowrap}
.kPill{font-size:12px;font-weight:800;padding:4px 10px;border-radius:999px;text-transform:capitalize;white-space:nowrap}
.k-pendiente{background:#fef3c7;color:#92400e}
.k-proceso{background:#dbeafe;color:#1e40af}
.k-entregado{background:#dcfce7;color:#166534}
.k-cancelado{background:#fee2e2;color:#991b1b}
.kBtn{font:inherit;font-size:13px;font-weight:800;padding:7px 13px;border-radius:9px;border:1px solid #d4d9e3;background:#fff;color:#16181d;cursor:pointer;white-space:nowrap}
.kBtn.buy{background:#5b3df0;border-color:#5b3df0;color:#fff}
.kMore{margin-top:12px}
.kEmpty{color:#6a7284;text-align:center}
.kBackdrop{position:absolute;inset:0;background:rgba(15,20,34,.12);z-index:65}
.kDrawer{position:absolute;top:0;right:0;bottom:0;width:min(620px,96%);background:#fff;z-index:70;box-shadow:-18px 0 44px rgba(15,20,34,.18);overflow:auto;padding:16px 18px;border-left:1px solid #e2e6ef}
.kDrawer .order-detail{background:transparent;border:none;padding:0}
.kClose{color:#5b3df0;margin-bottom:8px;font-weight:800}
.kLight .od-head{background:#fff;border-color:#e2e6ef;box-shadow:0 8px 22px rgba(15,20,34,.08);position:static}
.kLight .od-folio,.kLight .od-cli,.kLight .od-prod{color:#16181d}
.kLight .od-total{color:#0e9f6e}
.kLight .od-meta{color:#6a7284}
.kLight .od-meta b{color:#23262d}
.kLight .odE-card{background:#fff;border-color:#e2e6ef;color:#23262d}
.kLight .odE-card h4{color:#101318}
.kLight .drow{border-color:#e8ebf2}
.kLight .drow span{color:#6a7284}
.kLight .drow b,.kLight .row{color:#23262d}
.kLight .row small{color:#6a7284}
.kLight .field{color:#3c4356}
.kLight .field input,.kLight .field textarea{background:#fff;border-color:#d4d9e3;color:#16181d}
.kLight .pchip{background:#f1f3f8;border-color:#dfe3ec;color:#23262d}
.kLight .pay-method{background:#f1f3f8;border-color:#dfe3ec;color:#23262d}
.kLight .viewbtn{background:#fff;border-color:#d4d9e3;color:#16181d}
.kLight .plantillas-label{color:#6a7284}
.kLight .od-thumb{background:#fff;border-color:#e2e6ef;color:#23262d}
@media(max-width:900px){.kTable th:nth-child(4),.kTable td:nth-child(4),.kTable th:nth-child(5),.kTable td:nth-child(5){display:none}}
/* L · Consola premium: riel + tabla densa + inspector. */
.bjL{display:grid;grid-template-columns:150px minmax(0,1fr);border:1px solid #1d2030;border-radius:16px;overflow:hidden;background:#0a0b10;align-items:stretch}
.lRail{border-right:1px solid #1d2030;padding:14px 10px;display:flex;flex-direction:column;gap:4px;background:#0c0e14}
.lRail-t{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#7c8499;margin:8px 8px 4px}
.lNav{font:inherit;font-size:13.5px;font-weight:600;text-align:left;padding:8px 10px;border-radius:9px;border:none;background:none;color:#c9cede;cursor:pointer;display:flex;align-items:center;gap:6px}
.lNav.on{background:#171a29;color:#fff}
.lCount{margin-left:auto;font-size:12px;color:#7c8499;background:#12141f;border:1px solid #23263a;border-radius:999px;padding:0 8px}
.lTable{min-width:0;padding:6px 0;overflow:auto}
.lHead,.lRow{display:grid;grid-template-columns:52px minmax(0,1fr) 84px 100px 88px;gap:10px;align-items:center;padding:8px 14px}
.lHead{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#7c8499;border-bottom:1px solid #1d2030}
.lRow{border-bottom:1px solid #14161f;cursor:pointer;font-size:13px}
.lRow:hover{background:#10121b}
.lRow.on{background:#141126;box-shadow:inset 3px 0 0 var(--pur,#7c3aed)}
.lFolio{font-weight:800;color:#8f96ad}
.lMain{min-width:0}
.lMain b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lMain small{color:#7c8499}
.lTotal{font-weight:800;white-space:nowrap}
.lInsp{grid-column:2;border-top:1px solid #1d2030;padding:14px;min-width:0;background:#0c0e14}
.bjL>*{min-width:0}
.lInsp{overflow:hidden}
.lInsp .odE-grid{grid-template-columns:1fr}
/* Consola: el detalle abierto ocupa el lugar de la tabla (columna 2,
   primera fila), con su barra de regreso fija arriba. */
.lInspMain{grid-column:2;padding:14px;min-width:0;background:#0c0e14}
.lInspMain .odE-grid{grid-template-columns:1fr}
.lBackBar{position:sticky;top:0;z-index:6;background:#0c0e14;padding:2px 0 10px}
@media(max-width:900px){.lInspMain{grid-column:1}}
/* Variantes del detalle del pedido (a elegir por Miguel, 2026-12-30) */
.detSteps{display:flex;gap:8px;margin:12px 0 14px;flex-wrap:wrap}
.detSteps button{font:inherit;font-weight:700;font-size:13.5px;padding:9px 16px;border-radius:999px;border:1px solid #2a2e44;background:#12141f;color:#c9cede;cursor:pointer}
.detSteps button.on{background:var(--pur,#7c3aed);border-color:var(--pur,#7c3aed);color:#fff}
.detNext{margin-top:12px;width:100%}
.detMoreBtn{margin:12px 0 4px;width:100%}
/* 1 · Columnas: info a la izquierda; entregar + chat a la derecha. */
@media(min-width:1100px){
 .detV1 .odE-grid,.lInspMain .detV1 .odE-grid{grid-template-columns:minmax(290px,370px) minmax(0,1fr)}
 .detV1 .odE-card{grid-column:1}
 .detV1 .odE-card.detWork{grid-column:2;grid-row:1/span 8}
 .detV1 .odE-card.full:not(.detWork){grid-column:1}
}
/* 1+ · Columnas mejorada (detDesign 4) */
.detV2 .od-head{border-bottom:1px solid #23263a;padding-bottom:12px;margin-bottom:14px}
.odE-grid.detV2grid{grid-template-columns:minmax(290px,370px) minmax(0,1fr);align-items:start}
.lInspMain .odE-grid.detV2grid{grid-template-columns:minmax(290px,370px) minmax(0,1fr)}
.detColInfo{display:flex;flex-direction:column;gap:16px;min-width:0;position:sticky;top:12px}
.detColWork{display:flex;flex-direction:column;gap:16px;min-width:0}
.detV2 .od-proof-flex{flex-direction:column;align-items:stretch}
.detV2 .od-proof-flex .od-thumb{width:100%;max-width:300px}
.detV2 .od-thumb img{height:190px}
.detV2 .plantillas-chips{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.detV2 .plantillas-chips .pchip{min-height:46px;display:flex;align-items:center;justify-content:center;text-align:center}
.detV2 .plantillas-chips .pchip.edit{grid-column:1/-1}
.detV2 .plantillas-chips .pchip:nth-child(odd):nth-last-child(2){grid-column:1/-1}
@media(max-width:1099px){
 .odE-grid.detV2grid,.lInspMain .odE-grid.detV2grid{grid-template-columns:1fr}
 .detColInfo{position:static}
 .detColWork{order:-1}
}
/* NUEVO · Espacio de trabajo del pedido (detDesign 5) */
.detN{display:grid;grid-template-columns:300px minmax(0,1fr) 330px;gap:16px;align-items:start;margin-top:6px}
.lInspMain .detN{grid-template-columns:300px minmax(0,1fr) 330px}
.detN-side{display:flex;flex-direction:column;gap:14px;min-width:0;position:sticky;top:12px;background:#10121d;border:1px solid #23263a;border-radius:16px;padding:16px}
.detN-act{display:flex;flex-direction:column;gap:14px;min-width:0}
.detN-cli{display:flex;gap:12px;align-items:center}
.detN-ava{width:46px;height:46px;flex:none;border-radius:50%;background:linear-gradient(135deg,#7c3aed,#06b6d4);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:17px;color:#fff}
.detN-cli b{display:block;font-size:15.5px}
.detN-cli small{color:var(--mut,#9aa3c0);font-size:12.5px;line-height:1.35}
.detN-prod{font-weight:700;font-size:15px;line-height:1.35}
.detN-total{font-size:27px;font-weight:800;color:var(--mint,#5eead4)}
.detN-meta{color:var(--mut,#9aa3c0);font-size:12.5px;line-height:1.5}
.detN-proof .od-thumb{width:100%;max-width:none}
.detN-proof .od-thumb img{height:300px}
.detN-block{background:#10121d;border:1px solid #23263a;border-radius:16px;padding:14px 16px}
.detN-block h4{margin:0 0 8px;font-size:13px;text-transform:uppercase;letter-spacing:.05em;color:#8f96ad}
.detN-side .detN-block{background:transparent;border:none;padding:0}
.detN-chat{background:#0d1512;border:1px solid #1e2b23;border-radius:18px;padding:16px;min-width:0}
.detN-chat h4{margin:0 0 10px;font-size:15px}
.detN-chat .plantillas-chips{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.detN-chat .plantillas-chips .pchip{min-height:44px;display:flex;align-items:center;justify-content:center;text-align:center}
.detN-chat .plantillas-chips .pchip.edit{grid-column:1/-1}
.detN-chat .plantillas-chips .pchip:nth-child(odd):nth-last-child(2){grid-column:1/-1}
.detN-steps{display:flex;align-items:center;gap:8px;background:#10121d;border:1px solid #23263a;border-radius:999px;padding:10px 14px}
.detN-steps span{font-size:12.5px;font-weight:700;color:#7c8499;white-space:nowrap}
.detN-steps span.on{color:#5eead4}
.detN-steps i{flex:1;height:2px;background:#23263a;border-radius:2px}
.detN-cancel{color:#ff9c9c;font-weight:700;margin:0}
@media(max-width:1279px){
 .detN,.lInspMain .detN{grid-template-columns:280px minmax(0,1fr)}
 .detN-act{grid-column:1/-1;flex-direction:row;flex-wrap:wrap}
 .detN-act>.detN-block{flex:1 1 300px}
 .detN-steps{flex:1 1 100%}
}
@media(max-width:760px){
 .detN,.lInspMain .detN{grid-template-columns:1fr}
 .detN-side{position:static;order:1}
 .detN-chat{order:-2}
 .detN-act{order:-1;flex-direction:column}
 .detN-act>.detN-block{flex:none}
}
/* CHAT (detalle unico, detDesign 3) y CONSOLA pulidos — Miguel
   2026-12-30: «mejora la opcion de chat y consola». */
.detChatCard{background:#0d1512;border-color:#1e2b23}
.detChatCard .plantillas-chips{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.detChatCard .plantillas-chips .pchip{min-height:44px;display:flex;align-items:center;justify-content:center;text-align:center}
.detChatCard .plantillas-chips .pchip.edit{grid-column:1/-1}
.detChatCard .plantillas-chips .pchip:nth-child(odd):nth-last-child(2){grid-column:1/-1}
.detV3more .od-proof-flex{flex-direction:column;align-items:stretch}
.detV3more .od-thumb{width:100%;max-width:340px}
.detV3more .od-thumb img{height:400px}
.lBackBar{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.lBackInfo{font-weight:700;color:var(--mut,#9aa3c0);font-size:13.5px}
@media(max-width:1100px){.bjL{grid-template-columns:150px minmax(0,1fr)}}
@media(max-width:900px){.bjL{grid-template-columns:1fr}.lRail{flex-direction:row;flex-wrap:wrap;border-right:none;border-bottom:1px solid #1d2030}.lHead{display:none}.lRow{grid-template-columns:46px minmax(0,1fr) 76px 88px}.lRow>span:nth-child(3),.lRow>span:nth-child(4){display:none}}
/* M · Diseño único: una acción por pedido, todo a la vista, plano y limpio. */
.bjM{max-width:880px}
.mCounts{display:flex;gap:34px;align-items:baseline;padding:6px 2px 16px;border-bottom:1px solid #23263a;margin-bottom:6px;flex-wrap:wrap}
.mStat{display:flex;align-items:baseline;gap:9px}
.mStat b{font-size:24px;font-weight:800}
.mStat span{color:var(--mut,#9aa3c0);font-size:13.5px}
.mCounts-note{margin-left:auto;color:var(--mut,#9aa3c0);font-size:12px}
.mRow{padding:20px 2px 22px;border-bottom:1px solid #1d2030}
.mHead{display:flex;gap:14px;align-items:flex-start}
.mHead-main{flex:1;min-width:0}
.mL1{display:flex;gap:10px;align-items:center;margin:0}
.mFolio{font-size:17px;font-weight:800}
.mTotal{margin-left:auto;font-size:17px;font-weight:800;color:#2ee6a8;white-space:nowrap}
.mProd{margin:5px 0 0;font-size:15px;font-weight:650}
.mOpt{color:var(--mut,#9aa3c0);font-weight:500}
.mCli{margin:3px 0 0;color:var(--mut,#9aa3c0);font-size:13px}
.mThumb{width:56px;height:56px;object-fit:cover;border-radius:10px;border:1px solid var(--line,#2a2a38);display:block}
.mThumbBtn{background:none;border:none;padding:0;cursor:pointer}
.mProofBtn{display:flex;flex-direction:column;align-items:center;gap:2px;font:inherit;font-size:11px;color:var(--mut,#9aa3c0);background:#12141f;border:1px solid var(--line,#2a2a38);border-radius:10px;padding:8px 10px;cursor:pointer}
.mMenuWrap{position:relative;flex-shrink:0}
.mDots{font:inherit;font-size:20px;line-height:1;background:none;border:1px solid var(--line,#2a2a38);color:inherit;border-radius:10px;width:38px;height:38px;cursor:pointer}
.mMenu{position:absolute;right:0;top:44px;z-index:40;background:#141626;border:1px solid #2b2e45;border-radius:12px;padding:6px;min-width:220px;box-shadow:0 16px 40px rgba(0,0,0,.6);display:grid;gap:2px}
.mMenu button{font:inherit;font-size:13.5px;text-align:left;background:none;border:none;color:inherit;padding:9px 10px;border-radius:8px;cursor:pointer}
.mMenu button:hover{background:#1d2036}
.mMenu button.danger{color:#ff9c9c}
.mData{margin-top:14px}
.mDrow{display:flex;gap:14px;padding:6px 0;border-bottom:1px dashed #1a1c29;font-size:14px;min-width:0}
.mDrow span{color:var(--mut,#9aa3c0);min-width:118px;flex-shrink:0}
.mDrow b{font-weight:600;overflow-wrap:anywhere;min-width:0}
.mGan{color:#2ee6a8}
.mSmm{margin:10px 0 0;color:var(--mut,#9aa3c0);font-size:13px}
.mAction{margin-top:16px}
.mPrimary{font:inherit;font-size:15.5px;font-weight:800;color:#fff;background:linear-gradient(90deg,#7c3aed,#9333ea);border:none;border-radius:12px;padding:14px 34px;cursor:pointer;min-width:min(320px,100%)}
.mPrimary:disabled{opacity:.45;cursor:not-allowed}
.mDeliver{margin-top:16px}
.mDeliver .field{margin-top:10px}
.mDone{margin:14px 0 0;color:#2ee6a8;font-weight:700}
.mChatBox{margin-top:14px}
@media(max-width:900px){
 .mCounts{gap:20px}
 .mCounts-note{margin-left:0}
 .mL1{flex-wrap:wrap}
 .mTotal{margin-left:0}
 .mAction{position:sticky;bottom:10px;z-index:5}
 .mPrimary{width:100%;padding:16px}
 .mDrow span{min-width:96px}
}
/* Diálogo de confirmación propio del panel (paso a proceso). */
.vgcf-back{position:fixed;inset:0;background:#030208b8;z-index:300;display:grid;place-items:center;padding:18px}
.vgcf-box{background:#11131f;border:1px solid var(--line,#2a2a38);border-radius:16px;max-width:440px;width:100%;padding:22px}
.vgcf-box p{line-height:1.55;margin:0 0 18px;font-size:15.5px;white-space:pre-line}
.vgcf-btns{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
/* Usuarios: el formulario de ajuste de tokens va en dos columnas en
   PC y una en móvil; el resto de la pestaña reusa las clases del
   panel (.order-card, .row, .kpis, .tools, .field). */
.us-tokform{display:grid;grid-template-columns:1fr 2fr;gap:0 14px}
.smm-btns{display:flex;gap:6px;flex-wrap:wrap;align-items:flex-start}
.us-tokform .field{margin-bottom:4px}
@media(max-width:900px){.us-tokform{grid-template-columns:1fr}}
/* Lote 3: el formulario de corrección de pedidos va en dos
   columnas en PC y una en móvil, como el de tokens. */
.corr-form{display:grid;grid-template-columns:1fr 1fr;gap:0 14px}
.corr-form .field{margin-bottom:4px}
@media(max-width:900px){.corr-form{grid-template-columns:1fr}}
/* Lote 4: subtítulos de bloque en los editores de contenido
   (vg_site_config), renglones con botón de quitar, barra de
   selección en lote de Xbox y botón «Cargar más filas». */
.cfg-sub{margin:18px 0 8px;font-size:14px}
.cfg-row{align-items:end}
.cfg-del{margin-bottom:10px}
.secc-bulkbtn{width:100%;margin:0 0 8px;padding:8px 10px;border:1px dashed var(--line,#2a2a38);border-radius:10px;background:transparent;color:inherit;cursor:pointer;font:inherit}
.secc-bulkbar{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 8px}
.secc-bulkbar span{flex:1 1 100%;font-size:12.5px;opacity:.85}
.secc-bulkbox{font-size:16px;line-height:1;margin-right:2px}
.secc-more{width:100%;margin-top:6px}
/* Lote 5: editor en línea de Precios, botones dobles de la fila y
   botón activo del rango de Analítica. */
.pk-btns{display:flex;flex-direction:column;gap:6px}
.pk-edit{display:grid;grid-template-columns:1fr 1fr;gap:0 14px;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:-2px 0 10px}
.pk-edit .field{margin-bottom:4px}
.pk-edit .note,.pk-edit .checkout-actions,.pk-edit .desc{grid-column:1/-1}
@media(max-width:900px){.pk-edit{grid-template-columns:1fr}}
.tools .viewbtn.on{background:#23263f;border-color:var(--pur,#7c3aed);color:#fff}
</style>
