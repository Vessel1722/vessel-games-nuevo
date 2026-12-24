<script>
import {money,img,supa} from './data.js';
import {sb,rpc,cleanPhone,signOut} from './auth.js';
import {initNotify,notifyOnce,playTone,isMuted,setMuted} from './notify.js';
import Chat from './Chat.svelte';
import AnalyticsMap from './AnalyticsMap.svelte';
let {user,profile,onclose,oncuenta}=$props();
let tab=$state('mando'),orders=$state([]),messages=$state([]),busy=$state(true),err=$state(''),ok=$state(''),filter=$state('todos'),q=$state(''),selected=$state(null),proof=$state(''),deliverText=$state(''),deliveryMethod=$state('manual');
let section=$state('inicio'),rows=$state([]),editQ=$state(''),analytics=$state([]),selId=$state(null);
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
async function loadLog(){
 logOff=false;logRows=[];
 try{
  const c=await sb();
  const {data,error}=await c.from('vg_admin_log').select('id,created_at,seccion,tabla,accion,fila_id,usuario,detalle').order('created_at',{ascending:false}).limit(200);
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
  for(let from=0;from<10000;from+=1000){
   const rows=await pkTimeout(supa('vg_xbox_games',`select=slug,title,image,price,precio_lista,platform,status&status=eq.active&order=orden.asc,slug.asc&limit=1000&offset=${from}`),20000);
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
  pkConCosto=0;pkFecha='';
  pkRows=games.map(g=>{const k=mapa.get(g.slug);const costo=k&&k.costo_mxn!=null?Number(k.costo_mxn):null;
   if(k){pkConCosto++;if(k.actualizado&&String(k.actualizado)>pkFecha)pkFecha=String(k.actualizado)}
   return {...g,costo,kgUrl:k?.url_kinguin||'',kgRegion:k?.region||'',ganancia:costo==null||Number.isNaN(costo)?null:Math.round((+g.price||0)-costo)}});
  pkCargado=true;
 }catch(e){if(mySeq===pkSeq)pkError='No se pudo cargar la lista de juegos ('+(e.message||'error de red')+'). Revisa tu conexión y reintenta.'}
 finally{if(mySeq===pkSeq)pkBusy=false}
}
const kgSearch=t=>'https://www.kinguin.net/listing?phrase='+encodeURIComponent(t||'')+'&platforms=10,20&hideUnavailable=1&active=1';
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
async function refreshMessages(){
 try{const c=await sb();const {data,error}=await c.from('vg_live_chat_messages').select('id,thread_type,thread_ref,sender_role,sender_name,sender_phone,message,read_by_admin,created_at').order('created_at',{ascending:false}).limit(500);
  if(!error)messages=data||[]}catch{}
}
async function load(){
 busy=true;err='';
 try{const c=await sb();
  const {data,error}=await c.from('orders').select('id,created_at,status,total,items,product_title,product_option,customer_name,client_name,customer_phone,client_phone,customer_email,delivery_data,unread_admin,source').order('created_at',{ascending:false}).limit(300);
  if(error)throw error;orders=data||[];
  await refreshMessages();
  absorbKnown();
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
  const {data,error}=await c.from('orders').select('id,created_at,status,total,items,product_title,product_option,customer_name,client_name,customer_phone,client_phone,customer_email,delivery_data,unread_admin,source').order('created_at',{ascending:false}).limit(300);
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
  orders=fresh;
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
let tokAmt=$state(''),tokMotivo=$state(''),tokBusy=$state(false);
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
  let query=c.from('vg_users').select('id,name,email,phone,rol,is_admin,referral_code,referred_by,total_purchases,tokens,created_at',{count:'exact'}).order('created_at',{ascending:false}).range(from,from+U_PAGE-1);
  const s=uQ.trim().replace(/[%_,()]/g,' ').trim();
  if(s)query=query.or(`name.ilike.%${s}%,email.ilike.%${s}%,phone.ilike.%${s}%`);
  const {data,error,count}=await query;
  if(error)throw error;
  uRows=reset?(data||[]):[...uRows,...(data||[])];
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
 if(!confirm(make
  ?'¿Dar acceso de ADMINISTRADOR a '+quien+'?\n\nPodrá entrar al panel, editar precios y secciones, ver pedidos y mensajes. Úsalo solo para personas de tu confianza.'
  :'¿Quitar el acceso de administrador a '+quien+'?\n\nYa no podrá entrar al panel; su cuenta de cliente sigue igual.'))return;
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
async function adjustTokens(dir){
 const u=uSel;if(!u||tokBusy)return;
 const amt=Math.floor(Math.abs(Number(tokAmt)));
 if(!amt||Number.isNaN(amt)){uDetailErr='Escribe cuántos tokens quieres '+(dir>0?'sumar':'restar')+'.';return}
 const motivo=tokMotivo.trim();
 if(motivo.length<3){uDetailErr='Escribe el motivo del ajuste (queda registrado en el historial del cliente y del panel).';return}
 const actual=Number(uWallet?.balance??0);
 const delta=dir>0?amt:-amt;
 const nuevo=actual+delta;
 if(nuevo<0){uDetailErr='Ese resta dejaría el saldo en negativo: el cliente tiene '+actual+' tokens.';return}
 if(!confirm((dir>0?'¿Sumar ':'¿Restar ')+amt+' tokens a '+uName(u)+''+(u.email?' ('+u.email+')':'')+'?\n\nMotivo: '+motivo+'\nSaldo: '+actual+' → '+nuevo+' tokens.'))return;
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
let dfilter=$state('todos');
function matchQ(o){
 if(!q.trim())return true;const s=q.trim().toLowerCase().replace(/^#/,'');
 return String(o.id)===s||[o.customer_name,o.client_name,o.customer_email,o.customer_phone,o.client_phone,o.product_title].some(v=>String(v||'').toLowerCase().includes(s))||(o.items||[]).some(x=>String(x.title||'').toLowerCase().includes(s));
}
let visibleOrders=$derived(orders.filter(o=>(filter==='todos'||o.status===filter)&&(dfilter==='todos'||methodOf(o)===dfilter)&&matchQ(o)));
async function openOrder(o){selected=o;proof='';deliveryMethod=methodOf(o);
 try{const c=await sb();const {data}=await c.from('orders').select('proof_data_url,proof_file_name').eq('id',o.id).maybeSingle();proof=data?.proof_data_url||''}catch{}}
async function updateOrder(patch){
 const c=await sb();const {data,error}=await c.from('orders').update(patch).eq('id',selected.id).select().single();
 if(error){err=error.message;return false}selected={...selected,...data};orders=orders.map(o=>o.id===data.id?{...o,...data}:o);ok='Pedido actualizado.';
 logAdmin('actualizar','orders',data.id,patch.status?'Estado → '+patch.status:patch.delivery_data?'Método de entrega guardado':'','bandeja');
 return true;
}
async function setStatus(status){
 if(status==='proceso'){
  /* Redes con envío automático (v45): pasar a «proceso» ES la
     autorización de Miguel — con su clic, el pedido de Redes se
     envía solo a SMMTurk. El confirm lo dice explícito para que
     nunca pase por accidente; si el método de entrega del pedido
     quedó en manual/kinguin, no se envía y el aviso es el normal. */
  const dd=String(selected?.delivery_data||'');
  const esRedesAuto=/SMMTURK:/.test(dd)&&/smmturk_status=pending/.test(dd)&&methodOf(selected)==='smmturk';
  if(!confirm(esRedesAuto
   ?'¿Ya verificaste el comprobante de pago? Al pasar a proceso, este pedido de Redes se enviará AUTOMÁTICAMENTE a SMMTurk.'
   :'¿Ya verificaste el comprobante de pago?'))return;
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
 try{await rpc('vg_deliver_order_v17',{p_order_id:selected.id,p_message:deliverText.trim()});ok='Entrega enviada y pedido marcado entregado.';deliverText='';await load();selected=orders.find(o=>o.id===selected.id)||selected}
 catch(e){
  try{await rpc('vg_live_chat_send_v10fixed',{p_thread_type:'order',p_thread_ref:String(selected.id),p_sender_role:'admin',p_sender_name:'Vessel Games',p_sender_phone:null,p_message:deliverText.trim(),p_attachment_url:null});await updateOrder({status:'entregado'});deliverText=''}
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
 inicio:{label:'Inicio · Frente completo',desc:'Todo el contenido editable del frente (vg_inicio_contenido): la cinta y cualquier otra fila guardada.',table:'vg_inicio_contenido',select:'id,tipo,titulo,orden,activo',search:'titulo',orderBy:'orden',active:'activo',activeLabel:'Visible',sub:r=>(r.tipo||'sin tipo')+' · posición '+(r.orden??''),fields:[F('tipo','Tipo'),F('titulo','Texto','text',{wide:1}),F('orden','Orden','number')],hint:'El Inicio lee de esta tabla las filas activas de tipo «cinta» para la cinta que corre bajo el carrusel; cualquier fila de la tabla se puede editar aquí. Los precios de la oferta del carrusel (GTA VI / Office) y de Game Pass NO viven en esta tabla: salen de su fuente y se editan en su propio editor.'},
 xbox:{label:'Xbox · Códigos',desc:'Juegos en código One / Series que vende la sección Xbox.',table:'vg_xbox_games',select:'slug,title,image,price,precio_lista,platform,status,generos,orden',search:'title',key:'slug',orderBy:'orden',sub:r=>(r.platform||'')+' · '+(r.slug||''),fields:[F('title','Título'),F('image','Imagen (URL)'),F('price','Precio (MXN)','number'),F('precio_lista','Precio de lista (MXN)','number'),F('platform','Plataforma'),F('status','Estado','select',{options:ESTADO_SEL.options}),F('generos','Géneros'),F('orden','Orden','number')]},
 cuentas:{label:'Xbox Cuentas',desc:'Juegos en cuenta nueva (México vs Turquía).',table:'vg_xbox_tr',select:'slug,title,image,venta_mxn,platform,status',search:'title',key:'slug',sub:r=>(r.platform||'')+' · '+(r.slug||''),fields:[F('title','Título'),F('image','Imagen (URL)'),F('venta_mxn','Precio de venta (MXN)','number'),F('platform','Plataforma'),F('status','Estado','select',{options:ESTADO_SEL.options})]},
 streaming:prodEditor('Streaming','streaming','Series, películas y música (products, categoría streaming).'),
 software:prodEditor('Software','software','Programas y suscripciones (products, categoría software).'),
 redes:prodEditor('Redes sociales','redes','Seguidores, likes y vistas (products, categoría redes).','OJO con el campo Descripción en Redes: trae mezclados el texto para el cliente y los datos internos del proveedor (SMMTURK: servicio, refill) que la tienda lee de ahí. Edítalo solo si sabes qué parte es cuál; título, imagen, etiqueta, existencia, orden y variantes no traen ese riesgo.'),
 coins:prodEditor('COINS · Paquetes','gaming','Paquetes de diamantes y monedas (products, categoría gaming).','Ojo: Mobile Legends y FC Points tienen paquetes de respaldo escritos en el código de la tienda; ese respaldo SOLO se usa si aquí no existe una fila con ese título. Si la fila existe aquí, manda esta.'),
 temporadas:{label:'COINS · Temporadas',desc:'El banner y la temporada vigente de cada moneda.',table:'vg_coins_temporadas',select:'*',search:'juego',active:'activo',sub:r=>(r.juego||'')+(r.etiqueta?' · '+r.etiqueta:''),fields:[F('juego','Juego'),F('temporada','Temporada'),F('etiqueta','Etiqueta'),F('imagen','Imagen del banner (URL)'),F('inicio','Inicio','date'),F('fin','Fin','date')],hint:'La imagen es el arte del banner de COINS (diseño G): al guardar, la sección lee la temporada vigente de esta misma tabla. Un juego sin fila vigente usa su imagen de servicio.'},
 actas:{label:'Actas Gob · Precios',desc:'Precio por trámite; esta tabla manda sobre la lista fija.',table:'vg_actas_precios',select:'tramite,precio',search:'tramite',key:'tramite',orderBy:'tramite',sub:()=>'',fields:[F('tramite','Trámite','text',{wide:1}),F('precio','Precio (MXN)','number')],hint:'La lista de 127 trámites es fija en la tienda; los precios guardados en esta tabla son los que el cliente ve y paga.'},
 gamepass:{label:'Game Pass',desc:'Precios de Trial y Personal (en código).',table:'vg_gamepass_precios',select:'*',search:'tipo',key:'tipo',sub:r=>'Tipo: '+(r.tipo||''),fields:[F('tipo','Tipo'),F('precio_venta','Precio de venta (MXN)','number'),F('xbox_precio','Precio en Xbox (MXN)','number'),F('estado','Estado','select',{options:[['activo','Activo'],['inactivo','Inactivo']]})]},
 pagos:{label:'Datos de pago',desc:'Cuentas que ve el cliente al pagar (BBVA, OXXO, Binance).',table:'vg_datos_pago',select:'clave,etiqueta,banco,numero,titular,nota,activo,orden',search:'etiqueta',key:'clave',active:'activo',orderBy:'orden',sub:r=>r.banco||'',fields:[F('clave','Clave'),F('etiqueta','Etiqueta visible'),F('banco','Banco'),F('numero','Número / CLABE / correo'),F('titular','Titular'),F('nota','Nota','textarea',{wide:1}),F('orden','Orden','number')]}
};
const cardTitle=r=>r.title||r.titulo||r.tramite||r.etiqueta||r.tipo||r.juego||'Fila';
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
function pickSection(id){section=id;editQ='';selId=null;showNew=false;newProd=null;imgMsg='';loadSection()}
async function loadSection(){
 busy=true;err='';rows=[];const e=editors[section];
 try{const c=await sb();let query=c.from(e.table).select(e.select).limit(80);
  if(e.where)query=query.eq(e.where[0],e.where[1]);
  if(editQ)query=query.ilike(e.search,'%'+editQ+'%');
  if(e.orderBy)query=query.order(e.orderBy,{ascending:true});
  const {data,error}=await query;if(error)throw error;rows=(data||[]).map(r=>{const x={...r};
   /* Los inputs type=date necesitan YYYY-MM-DD pelón: la base puede
      traer la fecha con hora y el campo se vería vacío. */
   for(const f of e.fields)if(f.type==='date'&&x[f.k])x[f.k]=String(x[f.k]).slice(0,10);
   return {...x,_orig:JSON.stringify(x)}});
  /* Game Pass: si RLS regresa 0 filas sin error, igual se cae al
     respaldo de solo lectura de la API en vez de fingir editor vacío. */
  if(section==='gamepass'&&!rows.length)throw new Error('vg_gamepass_precios no devolvió filas con esta sesión.');
 }catch(ex){
  if(section==='gamepass'){try{const d=await fetch('/api/gamepass-precios').then(r=>r.json());rows=(d.productos||[]).map(r=>({...r,_readonly:true}));err='Game Pass se lee de la misma fuente del panel; para editarlo aquí falta permiso de escritura en vg_gamepass_precios.'}catch{err=ex.message}}
  else err=ex.message;
 }
 /* Layout C: la selección sobrevive a la recarga (p. ej. tras Guardar);
    si la fila elegida ya no está en la lista, se elige la primera. */
 const eSel=editors[section];
 if(eSel){if(!rows.some(r=>rowId(eSel,r)===selId))selId=rows.length?rowId(eSel,rows[0]):null}
 busy=false;
}
async function saveRow(r){
 const e=editors[section];busy=true;err='';ok='';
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
 const fid=e.key?JSON.parse(r._orig)[e.key]:r.id;
 if(!confirm('¿Eliminar «'+cardTitle(r)+'» de '+e.label+'? Se borra la fila de '+e.table+' y NO se puede deshacer. Si solo quieres ocultarlo de la tienda, cancela y usa el campo «Activo».'))return;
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
let anaLoaded=$state(false);
async function loadAnalytics(){
 busy=true;err='';anaLoaded=false;
 try{const c=await sb();const {data,error}=await c.from('vg_analytics_events').select('id,created_at,session_id,event_type,product_name,section,city,region,country').order('created_at',{ascending:false}).limit(5000);if(error)throw error;analytics=data||[]}
 catch(e){err=e.message}
 busy=false;anaLoaded=true;
}
const top=(key)=>{const m=new Map();for(const r of analytics){const v=r[key]||'Sin dato';m.set(v,(m.get(v)||0)+1)}return[...m].sort((a,b)=>b[1]-a[1]).slice(0,12)};
let visits=$derived(analytics.filter(r=>r.event_type==='page_view').length);
let sessions=$derived(new Set(analytics.map(r=>r.session_id)).size);
</script>
<div class="overlay account-overlay" role="dialog" aria-label="Panel admin"><div class="account admin">
<button class="x" onclick={onclose} aria-label="Cerrar">×</button>
<aside class="account-side"><img src="/vesselito.webp" alt="Vesselito"><h2>Panel admin</h2><p class="side-email" title={user?.email}>{profile?.name||user?.email}</p>
<nav>
 <button class:on={tab==='mando'} onclick={()=>tab='mando'}>Mando</button>
 <button class:on={tab==='bandeja'} onclick={()=>tab='bandeja'}>Bandeja {#if pendientes}<em>{pendientes}</em>{/if}</button>
 <button class:on={tab==='secciones'} onclick={()=>{tab='secciones';loadSection()}}>Secciones</button>
 <button class:on={tab==='precios'} onclick={()=>{tab='precios';loadPrecios()}}>Precios</button>
 <button class:on={tab==='mensajes'} onclick={()=>tab='mensajes'}>Mensajes {#if sinLeer}<em>{sinLeer}</em>{/if}</button>
 <button class:on={tab==='usuarios'} onclick={()=>{tab='usuarios';if(!uLoaded)loadUsers(true)}}>Usuarios</button>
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
 <div class="kpis">
 <article><small>Pedidos hoy</small><b>{pedidosHoy}</b><span>creados hoy</span></article>
 <article><small>Ingresos hoy</small><b>{money(ingresosHoy)}</b><span>proceso + entregados de hoy</span></article>
 <article><small>Pendientes</small><b>{pendientes}</b><span>por verificar</span></article>
 <article><small>Mensajes sin leer</small><b>{sinLeer}</b><span>de clientes</span></article></div>
 <h4>Pendientes por tipo de entrega</h4>
 <div class="kpis kpis-3">
 {#each porEntrega as p}<article><small>{p.label}</small><b>{p.n}</b><span>pendientes o en proceso</span></article>{/each}
 </div>
 <p class="desc">{orders.length} pedidos recientes cargados. El tipo de entrega sale del método guardado en cada pedido; sin método guardado cuenta como Manual.</p>
 <h4>Cola de atención</h4>
 {#each orders.filter(o=>o.status==='pendiente').slice(0,10) as o}<button class="order-card" onclick={()=>{tab='bandeja';openOrder(o)}}><span><b>#{o.id} · {o.product_title||o.items?.[0]?.title}</b><small>{o.customer_name||o.client_name} · {when(o.created_at)}</small></span><b>{money(o.total)}</b></button>
 {:else}<p class="desc">Sin pedidos pendientes.</p>{/each}
{:else if tab==='bandeja'}
 <h3>Bandeja de pedidos</h3><p class="tab-sub">Busca por folio, cliente, correo, teléfono o producto; filtra por estado y tipo de entrega.</p>
 <div class="tools"><input bind:value={q} placeholder="Folio (#id), cliente, correo, teléfono o producto">
 <select bind:value={filter}><option value="todos">Todos los estados</option><option value="pendiente">Pendiente</option><option value="proceso">Proceso</option><option value="entregado">Entregado</option><option value="cancelado">Cancelado</option></select>
 <select bind:value={dfilter}><option value="todos">Toda entrega</option><option value="manual">Manual</option><option value="kinguin">API Kinguin</option><option value="smmturk">SMMTurk</option></select>
 <span class="count">{visibleOrders.length} pedidos</span></div>
 {#if selected}<button class="link-btn" onclick={()=>selected=null}>← Bandeja</button>
  <div class="order-detail"><h4>Pedido #{selected.id} · {money(selected.total)}</h4>
  <p class="desc">{selected.customer_name||selected.client_name} · {selected.customer_phone||selected.client_phone||'sin teléfono'} · {selected.customer_email||''}<br>{when(selected.created_at)} · Estado: <b>{selected.status}</b></p>
  {#each selected.items||[] as x}<div class="row"><span>{x.title}<br><small>{x.option||''}</small></span><b>{money(x.price)}</b></div>{/each}
  {#if selected.delivery_data}<p class="desc" style="white-space:pre-line"><b>Datos:</b> {selected.delivery_data}</p>{/if}
  {#if proof}<h4>Comprobante</h4><img class="proof-img" src={proof} alt="Comprobante de pago">{/if}
  <h4>Entrega</h4><div class="pay-methods">
   <button class="pay-method" class:on={deliveryMethod==='manual'} onclick={()=>deliveryMethod='manual'}><b>Manual</b><span>Lo entrego yo</span></button>
   <button class="pay-method" class:on={deliveryMethod==='kinguin'} onclick={()=>deliveryMethod='kinguin'}><b>API Kinguin</b><span>Solo códigos Xbox</span></button>
   <button class="pay-method" class:on={deliveryMethod==='smmturk'} onclick={()=>deliveryMethod='smmturk'}><b>SMMTurk</b><span>Solo Redes</span></button></div>
  <button class="viewbtn" onclick={saveDelivery}>Guardar método de entrega</button>
  <div class="checkout-actions">
   {#if selected.status==='pendiente'}<button class="add buy" onclick={()=>setStatus('proceso')}>Pago verificado → Proceso</button>{/if}
   {#if selected.status!=='entregado'}<button class="viewbtn" onclick={()=>setStatus('entregado')}>Marcar entregado</button>{/if}
   {#if selected.status!=='cancelado'}<button class="viewbtn danger" onclick={()=>setStatus('cancelado')}>Cancelar</button>{/if}</div>
  <label class="field">Entregar código / datos<textarea rows="3" bind:value={deliverText} placeholder="Código, cuenta o instrucciones para el cliente"></textarea></label>
  <button class="add buy" disabled={busy||!deliverText.trim()} onclick={deliver}>Enviar entrega al chat</button>
  <Chat type="order" refId={selected.id} {user} {profile} admin={true}/></div>
 {:else}{#each visibleOrders as o}<button class="order-card" onclick={()=>openOrder(o)}><span><b>#{o.id} · {o.product_title||o.items?.[0]?.title||'Pedido'}</b><small>{o.customer_name||o.client_name} · {when(o.created_at)} · {o.status} · entrega {methodLabel[methodOf(o)]}{#if o.unread_admin} · sin leer{/if}</small></span><b>{money(o.total)}</b></button>
 {:else}<p class="desc">Sin pedidos con ese filtro.</p>{/each}{/if}
{:else if tab==='secciones'}
 <div class="sec-edit">
 <h3>Secciones</h3><p class="tab-sub">Elige la sección: cada editor guarda en la misma fuente que la tienda lee. Si un guardado no se aplica, verás el error aquí en vez de un «Guardado» falso.</p>
 <div class="sec-picker">
  {#each Object.entries(editors) as [id,e]}<button class:on={section===id} onclick={()=>pickSection(id)}><b>{e.label}</b><small>{e.desc}</small></button>{/each}
  <button class:on={section==='fortnite'} onclick={()=>{section='fortnite'}}><b>Fortnite · Tienda diaria</b><small>Sin editor: se alimenta sola de la API diaria.</small></button>
 </div>
 {#if section==='fortnite'}
  <article class="sec-info"><h4>Fortnite no se edita desde el panel</h4><p>La tienda de Fortnite se actualiza sola cada día desde la API pública de Fortnite (fortnite-api.com): los artículos y precios del día no viven en la base de datos de Vessel Games, así que no hay filas que editar aquí. No existe un editor posible sin inventar una fuente nueva; si un día se guarda una copia propia de la tienda, este espacio se convierte en su editor.</p></article>
 {:else}
 {#if editors[section].hint}<p class="sec-hint">{editors[section].hint}</p>{/if}
 <input type="file" accept="image/*" bind:this={imgFileEl} onchange={onImgFile} style="display:none" aria-hidden="true">
 <div class="secc-cols">
  <div class="secc-list">
   <div class="secc-search"><input bind:value={editQ} placeholder="Buscar en {editors[section].label}…" onkeydown={e=>e.key==='Enter'&&loadSection()}><button class="viewbtn" onclick={loadSection}>Buscar</button></div>
   {#if editors[section].optionsEditor}<button class="secc-addsrv" onclick={openNewProd}>＋ Agregar servicio</button>{/if}
   <div class="secc-items">
   <!-- Sin llave en el each: al cambiar de sección, `rows` aún trae las
        filas de la sección anterior mientras `editors[section]` ya es
        el nuevo, y rowId daría claves duplicadas (each_key_duplicate). -->
   {#each rows as r}
    <button class="secc-item" class:on={selRow&&rowId(editors[section],r)===rowId(editors[section],selRow)} onclick={()=>selId=rowId(editors[section],r)}>
     {#if r.image||r.imagen}<img src={img(r.image||r.imagen,160)} alt="">{/if}
     <span class="secc-item-n"><b>{cardTitle(r)}</b><small>{listSub(editors[section],r)}</small></span>
     {#if desdeTxt(editors[section],r)}<span class="secc-item-p">{desdeTxt(editors[section],r)}{#if editors[section].optionsEditor}<small>desde</small>{/if}</span>{/if}
     {#if statusOf(editors[section],r)}<span class="secc-dot" class:off={!statusOf(editors[section],r).on}></span>{/if}
    </button>
   {:else}<p class="desc">{busy?'Cargando...':'Sin filas. Busca un producto para editarlo.'}</p>{/each}
   </div>
   <div class="secc-list-foot">{rows.length} filas · toca una para editarla →</div>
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
    {#if section==='temporadas'||editors[section].optionsEditor}<button class="viewbtn danger-btn" disabled={busy||selRow._readonly} onclick={()=>deleteRow(selRow)}>Eliminar</button>{/if}
    <button class="secc-discard" disabled={busy||!selDirty} onclick={discardSel}>Descartar</button>
    <button class="add secc-savebtn" disabled={busy||selRow._readonly} onclick={()=>saveRow(selRow)}>Guardar {cardTitle(selRow)}</button>
   </footer>
  {:else}<p class="desc secc-empty">{busy?'Cargando...':'Sin filas para editar en esta sección.'}</p>{/if}
  </div>
 </div>
 {#if showNew&&newProd&&editors[section].optionsEditor}<article class="sec-card">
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
 {/if}
 </div>
{:else if tab==='precios'}
 <h3>Precios Kinguin</h3><p class="tab-sub">Por juego: precio de Xbox, tu costo en Kinguin, en cuánto lo vendes y la ganancia. Xbox y tu precio salen de vg_xbox_games; el costo y el link directo, de la última corrida ESA cargada en vg_precios_kinguin.</p>
 {#if pkError}<p class="desc pk-aviso">⚠ {pkError} <button class="viewbtn" onclick={loadPrecios}>Reintentar</button></p>
 {:else if pkOff}<p class="desc pk-aviso">⚠ Todavía no hay costos Kinguin cargados: falta crear la tabla <b>vg_precios_kinguin</b> y subir la última corrida ESA (SQL y cargador listos en panel-precios/). Mientras tanto ves Xbox y tu precio reales, y el botón de cada juego lo busca en Kinguin por nombre.</p>
 {:else if pkSinDatos}<p class="desc pk-aviso">⚠ La tabla vg_precios_kinguin existe pero está vacía: falta cargar los datos de la última corrida ESA (cargador listo en panel-precios/).</p>
 {:else if pkCargado}<p class="desc">Costo Kinguin cargado en <b>{pkConCosto}</b> de {pkRows.length} juegos{#if pkFecha} · última corrida: {when(pkFecha)}{/if}. Sin costo cargado, la ganancia no se inventa: sale «—» y el botón busca el juego en Kinguin.</p>{/if}
 <div class="tools"><input bind:value={pkQ} placeholder="Buscar juego">
 <label class="sec-check pk-check"><input type="checkbox" bind:checked={pkSoloBaratos}> Solo baratos con ganancia (≤ $300) · {pkBaratos}</label>
 <select bind:value={pkSort}><option value="ganancia">Ganancia: mayor a menor</option><option value="precio">Tu precio: menor a mayor</option><option value="nombre">Nombre A–Z</option></select>
 <span class="count">{pkBusy&&!pkCargado?'Cargando…':pkView.length+' juegos'}</span></div>
 <div class="pk-head"><span></span><span>Juego</span><span class="pk-r">Xbox</span><span class="pk-r">Kinguin</span><span class="pk-r">Tu precio</span><span class="pk-r">Ganancia</span><span></span></div>
 {#each pkView.slice(0,300) as r (r.slug)}
  <div class="pk-row">
   {#if r.image}<img src={img(r.image,120)} alt="">{:else}<span></span>{/if}
   <span class="pk-name"><b>{r.title}</b><small>{r.platform}{#if r.kgRegion} · Kinguin {r.kgRegion}{/if}</small></span>
   <span class="pk-num" data-l="Xbox">{r.precio_lista?money(r.precio_lista):'—'}</span>
   <span class="pk-num" data-l="Kinguin">{r.costo!=null?money(r.costo):'—'}</span>
   <span class="pk-num" data-l="Tu precio"><b>{money(r.price)}</b></span>
   <span class="pk-num" data-l="Ganancia" class:pk-pos={r.ganancia>0} class:pk-neg={r.ganancia!=null&&r.ganancia<=0}>{r.ganancia!=null?(r.ganancia>0?'+':'')+money(r.ganancia):'—'}</span>
   {#if r.kgUrl}<a class="viewbtn pk-btn" href={r.kgUrl} target="_blank" rel="noopener">Ver en Kinguin</a>{:else}<a class="viewbtn pk-btn" href={kgSearch(r.title)} target="_blank" rel="noopener">Buscar en Kinguin</a>{/if}
  </div>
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
  <span class="count">{threads.length} hilos · {sinLeer} sin leer</span></div>
  {#if msgNew}
   <div class="order-detail"><h4>Escribir a un cliente</h4>
   <p class="desc">El mensaje directo lo ve el cliente en su cuenta, en Mensajes, y ahí mismo puede responderte. Solo se puede iniciar con clientes que tengan WhatsApp registrado, porque su hilo va ligado a ese número.</p>
   <div class="tools"><input bind:value={msgUsersQ} placeholder="Buscar por nombre, correo o teléfono"></div>
   {#if msgUsersErr}<p class="note">{msgUsersErr}</p>{/if}
   {#each msgUsersView as u}
    <div class="row"><span><b>{u.name||'Cliente'}</b><br><small>{u.email||''}{#if u.phone} · {u.phone}{/if}</small></span>
    {#if u.phone}<button class="viewbtn" onclick={()=>openNewDirect(u)}>Escribir</button>{:else}<em class="unread">sin WhatsApp</em>{/if}</div>
   {:else}<p class="desc">{msgUsersBusy?'Cargando clientes...':'Sin clientes con ese criterio.'}</p>{/each}
   </div>
  {/if}
  {#each threads as t}
   <button class="order-card" onclick={()=>openThread(t)}><span><b>{threadLabel(t)}</b><small>{#if t.last}{t.last.sender_role==='admin'?'Tú: ':''}{String(t.last.message||'').slice(0,90)} · {when(t.last.created_at)}{/if}</small></span>{#if t.unread}<em class="unread">{t.unread} sin leer</em>{/if}</button>
  {:else}<p class="desc">Sin mensajes todavía.</p>{/each}
 {/if}
{:else if tab==='usuarios'}
 <h3>Usuarios</h3><p class="tab-sub">Todos los clientes registrados, con su ficha: datos, pedidos, saldo de tokens y referidos. También aquí das o quitas el acceso de administrador (caso del segundo admin) y ajustas tokens con motivo registrado.</p>
 {#if uSel}
  <button class="link-btn" onclick={()=>uSel=null}>← Todos los usuarios</button>
  <div class="order-detail">
   <h4>{uName(uSel)} {#if esAdminU(uSel)}<em class="unread" style="color:var(--mint)">· Administrador</em>{/if}</h4>
   <p class="desc">{uSel.email||'sin correo'} · {uSel.phone?('+52 '+uSel.phone):'sin WhatsApp'}<br>
   Registrado: {when(uSel.created_at)} · Compras registradas: {Number(uSel.total_purchases||0)} · Código de referido: {uSel.referral_code||'—'}</p>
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
   <p class="desc">Todavía <b>no se puede bloquear</b> desde el panel: la base no tiene campo de bloqueo en vg_users y ni el acceso ni la tienda revisan ningún candado, así que un botón aquí no bloquearía nada en realidad. Queda como pendiente de base (columna + revisión al entrar), documentado en el reporte de esta pestaña.</p>
  </div>
 {:else}
  <div class="tools"><input bind:value={uQ} placeholder="Buscar por nombre, correo o teléfono" onkeydown={e=>e.key==='Enter'&&loadUsers(true)}>
  <button class="viewbtn" onclick={()=>loadUsers(true)}>Buscar</button>
  <span class="count">{uBusy?'Cargando…':uTotal+' usuarios'}</span></div>
  {#if uErr}<p class="note">{uErr}</p>{/if}
  {#each uRows as u}
   <button class="order-card" onclick={()=>openUser(u)}><span><b>{uName(u)}{#if esAdminU(u)} · Admin{/if}</b><small>{u.email||''}{#if u.phone} · {u.phone}{/if} · desde {when(u.created_at)}</small></span><b>{Number(u.total_purchases||0)} compras</b></button>
  {:else}<p class="desc">{uBusy?'Cargando usuarios...':uLoaded?'Sin usuarios con ese criterio.':'Sin usuarios cargados.'}</p>{/each}
  {#if uMore}<button class="viewbtn" disabled={uBusy} onclick={()=>loadUsers(false)}>Cargar más usuarios ({uRows.length} de {uTotal})</button>{/if}
 {/if}
{:else if tab==='analitica'}
 <h3>Analítica y mapa de visitas</h3><div class="kpis">
 <article><small>Visitas</small><b>{anaLoaded?visits:'Cargando…'}</b><span>page_view</span></article>
 <article><small>Sesiones</small><b>{anaLoaded?sessions:'Cargando…'}</b><span>únicas</span></article>
 <article><small>Eventos</small><b>{anaLoaded?analytics.length:'Cargando…'}</b><span>recientes</span></article></div>
 <AnalyticsMap rows={analytics}/>
 <div class="analytics-grid">
  <section><h4>Países</h4>{#each top('country') as [k,v]}<div class="bar-row"><span>{k}</span><i style="width:{Math.max(4,v/(top('country')[0]?.[1]||1)*100)}%"></i><b>{v}</b></div>{/each}</section>
  <section><h4>Ciudades</h4>{#each top('city') as [k,v]}<div class="bar-row"><span>{k}</span><i style="width:{Math.max(4,v/(top('city')[0]?.[1]||1)*100)}%"></i><b>{v}</b></div>{/each}</section>
  <section><h4>Secciones</h4>{#each top('section') as [k,v]}<div class="bar-row"><span>{k}</span><i style="width:{Math.max(4,v/(top('section')[0]?.[1]||1)*100)}%"></i><b>{v}</b></div>{/each}</section>
  <section><h4>Productos vistos</h4>{#each top('product_name') as [k,v]}<div class="bar-row"><span>{k}</span><i style="width:{Math.max(4,v/(top('product_name')[0]?.[1]||1)*100)}%"></i><b>{v}</b></div>{/each}</section>
 </div>
{:else if tab==='historial'}
 <h3>Historial de cambios</h3><p class="tab-sub">Guardados, altas y eliminaciones hechos desde este panel, con usuario y fecha.</p>
 {#if logOff}
  <p class="desc">El historial aún no está activo en la base: falta crear la tabla <b>vg_admin_log</b> (SQL listo en mejoras-panel-v10/crear-vg-admin-log.sql). Los guardados del panel siguen funcionando igual; solo no quedan registrados hasta que la tabla exista.</p>
 {:else if !logRows.length}
  <p class="desc">Sin cambios registrados todavía. El próximo guardado o borrado del panel aparece aquí.</p>
 {:else}
  {#each logRows as l}<div class="row"><span><b>{l.accion}</b> · {l.tabla} · fila {l.fila_id}<br><small>{l.seccion} · {l.usuario||'admin'} · {when(l.created_at)}{#if l.detalle} · {l.detalle}{/if}</small></span></div>{/each}
 {/if}
{/if}
</section></div></div>
<style>
/* Usuarios: el formulario de ajuste de tokens va en dos columnas en
   PC y una en móvil; el resto de la pestaña reusa las clases del
   panel (.order-card, .row, .kpis, .tools, .field). */
.us-tokform{display:grid;grid-template-columns:1fr 2fr;gap:0 14px}
.us-tokform .field{margin-bottom:4px}
@media(max-width:900px){.us-tokform{grid-template-columns:1fr}}
</style>
