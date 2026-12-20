<script>
import {money,img,supa} from './data.js';
import {sb,rpc,cleanPhone} from './auth.js';
import Chat from './Chat.svelte';
import AnalyticsMap from './AnalyticsMap.svelte';
let {user,profile,onclose}=$props();
let tab=$state('mando'),orders=$state([]),messages=$state([]),busy=$state(true),err=$state(''),ok=$state(''),filter=$state('todos'),q=$state(''),selected=$state(null),proof=$state(''),deliverText=$state(''),deliveryMethod=$state('manual');
let section=$state('productos'),rows=$state([]),editQ=$state(''),analytics=$state([]);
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
async function load(){
 busy=true;err='';
 try{const c=await sb();
  const [o,m]=await Promise.allSettled([
   c.from('orders').select('id,created_at,status,total,items,product_title,product_option,customer_name,client_name,customer_phone,client_phone,customer_email,delivery_data,unread_admin,source').order('created_at',{ascending:false}).limit(300),
   c.from('vg_live_chat_messages').select('id,thread_type,thread_ref,sender_role,sender_name,message,read_by_admin,created_at').order('created_at',{ascending:false}).limit(200)]);
  if(o.status==='fulfilled'){if(o.value.error)throw o.value.error;orders=o.value.data||[]}
  if(m.status==='fulfilled'&&!m.value.error)messages=m.value.data||[];
 }catch(e){err=e.message}
 busy=false;
}
load();
/* Método de entrega de un pedido: vive como marcador dentro de
   delivery_data (smmturk_delivery_method=…); sin marcador = manual,
   el mismo criterio que usa openOrder al abrir el detalle. */
const methodOf=o=>(String(o.delivery_data||'').match(/smmturk_delivery_method=(\w+)/)||[])[1]||'manual';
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
async function openOrder(o){selected=o;proof='';deliveryMethod=(String(o.delivery_data||'').match(/smmturk_delivery_method=(\w+)/)||[])[1]||'manual';
 try{const c=await sb();const {data}=await c.from('orders').select('proof_data_url,proof_file_name').eq('id',o.id).maybeSingle();proof=data?.proof_data_url||''}catch{}}
async function updateOrder(patch){
 const c=await sb();const {data,error}=await c.from('orders').update(patch).eq('id',selected.id).select().single();
 if(error){err=error.message;return false}selected={...selected,...data};orders=orders.map(o=>o.id===data.id?{...o,...data}:o);ok='Pedido actualizado.';
 logAdmin('actualizar','orders',data.id,patch.status?'Estado → '+patch.status:patch.delivery_data?'Método de entrega guardado':'','bandeja');
 return true;
}
async function setStatus(status){
 if(status==='proceso'&&!confirm('¿Ya verificaste el comprobante de pago?'))return;
 await updateOrder({status,unread_admin:false});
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
const editors={
 productos:{label:'Streaming / Software / Redes / COINS',table:'products',select:'id,title,category,image,options,badge,description,stock,active,sort_order',search:'title',fields:['title','category','image','badge','stock','sort_order'],active:'active'},
 xbox:{label:'Xbox One / Series código',table:'vg_xbox_games',select:'slug,title,image,price,precio_lista,platform,status',search:'title',fields:['title','image','price','precio_lista','platform','status'],key:'slug'},
 cuentas:{label:'Xbox Cuentas',table:'vg_xbox_tr',select:'slug,title,image,venta_mxn,platform,status',search:'title',fields:['title','image','venta_mxn','platform','status'],key:'slug'},
 actas:{label:'Actas Gob',table:'vg_actas_precios',select:'tramite,precio',search:'tramite',fields:['tramite','precio'],key:'tramite'},
 inicio:{label:'Inicio · cinta (ticker)',table:'vg_inicio_contenido',select:'id,tipo,titulo,orden,activo',search:'titulo',fields:['titulo','orden'],active:'activo',where:['tipo','cinta']},
 pagos:{label:'Métodos de pago',table:'vg_datos_pago',select:'clave,etiqueta,banco,numero,titular,nota,activo,orden',search:'etiqueta',fields:['clave','etiqueta','banco','numero','titular','nota','orden'],key:'clave',active:'activo'},
 gamepass:{label:'Game Pass',table:'vg_gamepass_precios',select:'*',search:'tipo',fields:['tipo','precio_venta','xbox_precio','estado'],key:'tipo'},
 temporadas:{label:'COINS temporadas',table:'vg_coins_temporadas',select:'*',search:'juego',fields:['juego','temporada','etiqueta','imagen','inicio','fin'],active:'activo',hint:'La imagen es el arte del banner de COINS (diseño G): al guardar, la sección lee la temporada vigente de esta misma tabla. Un juego sin fila vigente usa su imagen de servicio.'}
};
async function loadSection(){
 busy=true;err='';rows=[];const e=editors[section];
 try{const c=await sb();let query=c.from(e.table).select(e.select).limit(80);
  if(e.where)query=query.eq(e.where[0],e.where[1]);
  if(editQ)query=query.ilike(e.search,'%'+editQ+'%');
  const {data,error}=await query;if(error)throw error;rows=(data||[]).map(r=>({...r,_orig:JSON.stringify(r)}));
  /* Game Pass: si RLS regresa 0 filas sin error, igual se cae al
     respaldo de solo lectura de la API en vez de fingir editor vacío. */
  if(section==='gamepass'&&!rows.length)throw new Error('vg_gamepass_precios no devolvió filas con esta sesión.');
 }catch(ex){
  if(section==='gamepass'){try{const d=await fetch('/api/gamepass-precios').then(r=>r.json());rows=(d.productos||[]).map(r=>({...r,_readonly:true}));err='Game Pass se lee de la misma fuente del panel; para editarlo aquí falta permiso de escritura en vg_gamepass_precios.'}catch{err=ex.message}}
  else err=ex.message;
 }
 busy=false;
}
async function saveRow(r){
 const e=editors[section];busy=true;err='';ok='';
 const payload={};for(const f of e.fields)payload[f]=r[f];if(e.active)payload[e.active]=!!r[e.active];
 if(section==='productos'&&r.options)payload.options=r.options;
 try{const c=await sb();let res;
  if(e.key)res=await c.from(e.table).update(payload).eq(e.key,JSON.parse(r._orig)[e.key]).select();
  else res=await c.from(e.table).update(payload).eq('id',r.id).select();
  if(res.error)throw res.error;
  /* PostgREST no marca error cuando RLS filtra la fila: regresa 0 filas
     y antes el panel decía «Guardado» sin haber guardado nada. */
  if(!res.data?.length)throw new Error('Supabase no actualizó ninguna fila (permiso RLS o registro no encontrado). No se guardó nada; revisa el permiso de escritura de '+e.table+'.');
  if(section==='productos'){const m=await c.from('products_admin').upsert({product_id:String(r.id),title:r.title,category:r.category,image:r.image,badge:r.badge,stock:r.stock,options:r.options||[]},{onConflict:'product_id'});if(m.error)throw new Error('Se guardó en products pero falló el espejo products_admin: '+m.error.message)}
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
 if(!confirm('¿Eliminar esta fila de '+e.label+' ('+fid+')? No se puede deshacer.'))return;
 busy=true;err='';ok='';
 try{
  const c=await sb();let res;
  if(e.key)res=await c.from(e.table).delete().eq(e.key,fid).select();
  else res=await c.from(e.table).delete().eq('id',r.id).select();
  if(res.error)throw res.error;
  if(!res.data?.length)throw new Error('Supabase no eliminó ninguna fila (permiso RLS o registro no encontrado). No se borró nada; revisa el permiso de borrado de '+e.table+'.');
  ok='Fila eliminada de '+e.table+'.';
  logAdmin('eliminar',e.table,fid);
  await loadSection();
 }catch(ex){err=ex.message}
 busy=false;
}
async function loadAnalytics(){
 busy=true;err='';
 try{const c=await sb();const {data,error}=await c.from('vg_analytics_events').select('id,created_at,session_id,event_type,product_name,section,city,region,country').order('created_at',{ascending:false}).limit(5000);if(error)throw error;analytics=data||[]}
 catch(e){err=e.message}
 busy=false;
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
 <button class:on={tab==='mensajes'} onclick={()=>tab='mensajes'}>Mensajes {#if sinLeer}<em>{sinLeer}</em>{/if}</button>
 <button class:on={tab==='analitica'} onclick={()=>{tab='analitica';loadAnalytics()}}>Analítica / mapa</button>
 <button class:on={tab==='historial'} onclick={()=>{tab='historial';loadLog()}}>Historial</button>
 <button onclick={load}>Actualizar</button>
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
  {#if selected.delivery_data}<p class="desc"><b>Datos:</b> {selected.delivery_data}</p>{/if}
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
 <h3>Secciones</h3><p class="desc">Edita la misma fuente que lee la tienda. Guarda fila por fila.</p>
 <div class="tools"><select bind:value={section} onchange={loadSection}>{#each Object.entries(editors) as [id,e]}<option value={id}>{e.label}</option>{/each}</select>
 <input bind:value={editQ} placeholder="Buscar para editar" onkeydown={e=>e.key==='Enter'&&loadSection()}><button class="viewbtn" onclick={loadSection}>Buscar</button></div>
 {#if editors[section].hint}<p class="desc">{editors[section].hint}</p>{/if}
 {#if section==='temporadas'}<article class="editor-row"><div class="editor-fields">
  <h4>Agregar temporada</h4>
  <label class="field">juego<select bind:value={newTemp.juego}>{#each coinGames as [id,name]}<option value={id}>{name} ({id})</option>{/each}</select></label>
  <label class="field">temporada<input bind:value={newTemp.temporada} placeholder="Ej. Temporada 43 · Whimsical Tour"></label>
  <label class="field">etiqueta<input bind:value={newTemp.etiqueta} placeholder="Ej. Temporada 1 · Nombre"></label>
  <label class="field">inicio<input type="date" bind:value={newTemp.inicio}></label>
  <label class="field">fin<input type="date" bind:value={newTemp.fin}></label>
  <label class="field">imagen<input bind:value={newTemp.imagen} placeholder="URL del arte del banner"></label>
  <label class="check"><input type="checkbox" bind:checked={newTemp.activo}> Activa</label>
  <div class="editor-save"><button class="add" disabled={busy} onclick={addTemporada}>Agregar temporada</button></div>
 </div></article>{/if}
 {#each rows as r}<article class="editor-row" class:noimg={!r.image&&!r.imagen}>
  {#if r.image||r.imagen}<img src={img(r.image||r.imagen,160)} alt="">{/if}
  <div class="editor-fields">{#each editors[section].fields as f}<label class="field">{f}<input bind:value={r[f]} disabled={r._readonly}></label>{/each}
  {#if editors[section].active}<label class="check"><input type="checkbox" bind:checked={r[editors[section].active]}> Activo</label>{/if}
  {#if section==='productos'&&r.options?.length}<div class="option-editor">{#each r.options as o}<label class="field">{o.name}<input type="number" bind:value={o.price}></label>{/each}</div>{/if}
  <!-- v4: Guardar DENTRO de la tarjeta, al final de sus campos; antes
       iba en una tercera columna y al hacer scroll se montaba sobre
       los campos de la tarjeta siguiente. -->
  <div class="editor-save"><button class="add" disabled={busy||r._readonly} onclick={()=>saveRow(r)}>Guardar</button>
  {#if section==='temporadas'}<button class="viewbtn danger-btn" disabled={busy||r._readonly} onclick={()=>deleteRow(r)}>Eliminar</button>{/if}</div>
  </div></article>
 {:else}<p class="desc">{busy?'Cargando...':'Sin filas. Busca un producto para editarlo.'}</p>{/each}
{:else if tab==='mensajes'}
 <h3>Mensajes recientes</h3>
 {#each messages.slice(0,60) as m}<div class="row"><span><b>{m.sender_name||m.sender_role}</b> · {m.thread_type} {m.thread_ref}<br>{m.message}<br><small>{when(m.created_at)}</small></span>{#if m.sender_role==='client'&&!m.read_by_admin}<em class="unread">sin leer</em>{/if}</div>
 {:else}<p class="desc">Sin mensajes.</p>{/each}
 <p class="desc">Para responder, abre el pedido en Bandeja. Los mensajes directos se inician desde el panel actual hasta conectar el selector de clientes aquí.</p>
{:else if tab==='analitica'}
 <h3>Analítica y mapa de visitas</h3><div class="kpis">
 <article><small>Visitas</small><b>{visits}</b><span>page_view</span></article>
 <article><small>Sesiones</small><b>{sessions}</b><span>únicas</span></article>
 <article><small>Eventos</small><b>{analytics.length}</b><span>recientes</span></article></div>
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
