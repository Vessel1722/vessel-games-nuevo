<script>
import {sb,rpc,cleanPhone} from './auth.js';
import {initNotify,notifyOnce,playTone,isMuted,setMuted} from './notify.js';
let {type='order',refId='',user=null,profile=null,admin=false,title='Chat de tu pedido',onactivity=null,preset=null,onclose=null,onexpand=null}=$props();
let msgs=$state([]),text=$state(''),busy=$state(false),err=$state(''),box;
/* Mensajes precargados (panel admin, 2026-12-25): el padre pasa
   preset={msg,n}; cuando n cambia, el texto queda puesto en la
   caja de mensaje, listo para ajustar y enviar — nunca se envía
   solo al tocar el chip. */
let presetN=0;
$effect(()=>{if(preset&&preset.n&&preset.n!==presetN){presetN=preset.n;text=preset.msg||''}});
/* Adjuntos (Lote 3, 2026-12-24): el RPC vg_live_chat_send_v10fixed
   ya recibía p_attachment_url en todos sus llamados (siempre null)
   y la lectura ya devuelve attachment_url, que esta misma vista
   pinta como «Ver adjunto»: lo único que faltaba era subir el
   archivo y pasar la URL. La subida va al bucket público
   «catalogo» (el mismo de las fotos de producto del panel),
   carpeta chat/, con la sesión de quien escribe; si Storage
   rechaza la subida, se muestra el error real y no se finge el
   adjunto. */
let attUrl=$state(''),attName=$state(''),attBusy=$state(false),attErr=$state(''),fileEl=null;
async function pickFile(ev){
 const f=ev.target.files?.[0];ev.target.value='';
 if(!f)return;
 if(f.size>50*1024*1024){attErr='Ese archivo pasa de 50 MB, el límite del chat. Manda una foto o un video más corto o en menor calidad.';return}
 attBusy=true;attErr='';
 try{
  const c=await sb();
  const ext=(f.name.split('.').pop()||'bin').toLowerCase().replace(/[^a-z0-9]/g,'')||'bin';
  const path='chat/'+type+'-'+(threadRef()||'hilo')+'-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.'+ext;
  const {error}=await c.storage.from('catalogo').upload(path,f,{contentType:f.type||undefined});
  if(error)throw error;
  const {data}=c.storage.from('catalogo').getPublicUrl(path);
  if(!data?.publicUrl)throw new Error('Subió el archivo pero no se obtuvo la URL pública.');
  attUrl=data.publicUrl;attName=f.name;
 }catch(e){attErr='No se pudo subir el adjunto ('+(e.message||'error')+').'}
 attBusy=false;
}
let muted=$state(isMuted());
initNotify();
function toggleSound(){muted=!muted;setMuted(muted);if(!muted){initNotify();playTone('msg')}}
/* Hilo: si quien monta el chat pasa refId explícito (el panel admin
   abriendo el directo de UN cliente), ese ref manda para cualquier
   tipo de hilo. Sin refId, el directo del cliente se resuelve con SU
   propio teléfono, como siempre. */
const threadRef=()=>refId?String(refId):(type==='direct'?cleanPhone(profile?.phone||user?.user_metadata?.phone):'');
/* Aviso de mensaje nuevo (notify.js): se recuerda qué mensajes ya
   se vieron EN ESTE hilo; la primera carga solo fija la línea base
   (el historial al abrir no suena). En cargas siguientes, un
   mensaje nuevo de la OTRA parte (al cliente: del admin; al admin:
   del cliente) suena y, si la pestaña está en segundo plano, sale
   notificación del sistema. Los mensajes propios nunca avisan, y
   notifyOnce deduplica contra el panel admin si ambos detectan
   el mismo mensaje. */
let seenKey='',seenIds=new Set();
function detectNew(list){
 const key=type+'|'+threadRef();
 if(key!==seenKey){seenKey=key;seenIds=new Set(list.map(m=>m.id));return}
 const fresh=list.filter(m=>!seenIds.has(m.id));
 for(const m of list)seenIds.add(m.id);
 const fromOther=fresh.filter(m=>admin?m.sender_role==='client':m.sender_role!=='client');
 if(!fromOther.length)return;
 const last=fromOther[fromOther.length-1];
 notifyOnce('msg-'+last.id,{title:'Vessel Games',kind:'msg',
  body:admin?('Nuevo mensaje de '+(last.sender_name||'un cliente')+': '+String(last.message||'').slice(0,80)):'Tienes un mensaje nuevo de Vessel Games'});
}
async function load(){
 const ref=threadRef();if(!ref){msgs=[];return}
 /* Solo se baja al final si ya estabas hasta abajo: el refresco
    periódico no debe arrancar a alguien que está leyendo arriba. */
 const nearBottom=!box||(box.scrollHeight-box.scrollTop-box.clientHeight<140);
 let list=null;
 try{const d=await rpc('vg_live_chat_fetch_v10fixed',{p_thread_type:type,p_thread_ref:ref});if(Array.isArray(d))list=d}catch{
  try{const c=await sb();const {data,error}=await c.from('vg_live_chat_messages').select('id,sender_role,sender_name,message,attachment_url,created_at,read_by_admin,read_by_client').eq('thread_type',type).eq('thread_ref',ref).order('created_at').limit(400);if(!error)list=data||[]}catch{}
 }
 if(list){msgs=list;detectNew(list);marcarLeidos(list);if(nearBottom)queueMicrotask(()=>box&&(box.scrollTop=box.scrollHeight))}
 if(onactivity)try{onactivity()}catch{}
}
/* Confirmación de lectura tipo WhatsApp (2026-12-29, pedido de
   Miguel: «no veo si mi cliente ya miró el mensaje»): al cargar el
   hilo se marcan leídos los mensajes de la OTRA parte vía el RPC
   vg_live_chat_marcar_leido (el cliente marca los del admin en
   read_by_client; el admin, los del cliente en read_by_admin, igual
   que ya hacía la pestaña Mensajes). Las palomitas de los mensajes
   propios salen de esas columnas, que el fetch ya devuelve. Sin
   mensajes nuevos por marcar no se llama al RPC. */
let marcando=false;
function marcarLeidos(list){
 if(marcando)return;
 const hay=admin?list.some(m=>m.sender_role==='client'&&!m.read_by_admin)
              :list.some(m=>m.sender_role!=='client'&&!m.read_by_client);
 if(!hay)return;marcando=true;
 rpc('vg_live_chat_marcar_leido',{p_thread_type:type,p_thread_ref:threadRef()}).catch(()=>{}).finally(()=>{marcando=false});
}
/* El chat no tenía realtime ni refresco: sin esto, un mensaje que
   llega con el chat abierto no se veía (ni avisaba) hasta recargar.
   Polling ligero mientras el chat está montado (15 s al nacer;
   bajado a 8 s en el rediseño tipo app de mensajería, 2026-12-28,
   para que la conversación se sienta viva sin recargar). */
$effect(()=>{const iv=setInterval(()=>load(),8000);return()=>clearInterval(iv)});
/* Regla de Miguel: el mensaje directo lo inicia SOLO Vessel Games.
   El cliente ve el hilo y puede responder, pero su cuadro de
   escritura solo aparece cuando ya hay un mensaje del admin en el
   hilo (antes salía siempre y el envío rebotaba en el servidor con
   el aviso de «espera a que te escriban primero»). En los chats de
   pedido el cliente sí puede escribir primero. */
let canWrite=$derived(admin||type!=='direct'||msgs.some(m=>m.sender_role==='admin'));
$effect(()=>{refId;profile?.phone;load()});
async function send(){
 const ref=threadRef();if(!text.trim()&&!attUrl)return;if(!ref){err='No se pudo identificar el chat de este pedido. Cierra el pedido y vuelve a abrirlo.';return}busy=true;err='';
 const role=admin?'admin':'client';
 try{
  await rpc('vg_live_chat_send_v10fixed',{p_thread_type:type,p_thread_ref:ref,p_sender_role:role,p_sender_name:admin?'Vessel Games':(profile?.name||'Cliente'),p_sender_phone:role==='client'?ref:null,p_message:text.trim()||'Adjunto',p_attachment_url:attUrl||null});
  text='';attUrl='';attName='';attErr='';await load();
 }catch(e){err=/row-level|violates/i.test(e.message||'')?'Espera a que Vessel Games te escriba primero para responder aquí.':(e.message||'No se pudo enviar.')}
 busy=false;
}
/* Rediseño tipo app de mensajería (2026-12-28, pedido de Miguel:
   «que ellos lo entiendan como mensajes comunes de alguna app
   conocida»): burbujas propias a la derecha en morado de la marca
   y de la otra parte a la izquierda, hora corta dentro de la
   burbuja, separadores de día (Hoy/Ayer/fecha), avisos del sistema
   como píldora discreta al centro (ya no como bloque enorme que se
   confunde con un mensaje) y foto del adjunto dentro de la burbuja
   cuando el adjunto es imagen. */
const fmtTime=v=>v?new Date(v).toLocaleTimeString('es-MX',{hour:'numeric',minute:'2-digit'}):'';
const dayKey=v=>{const d=new Date(v);return d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate()};
const dayLabel=v=>{const d=new Date(v),hoy=new Date(),ayer=new Date(Date.now()-864e5);
 if(dayKey(v)===dayKey(hoy))return 'Hoy';
 if(dayKey(v)===dayKey(ayer))return 'Ayer';
 return d.toLocaleDateString('es-MX',{day:'numeric',month:'long',...(d.getFullYear()!==hoy.getFullYear()?{year:'numeric'}:{})})};
let items=$derived.by(()=>{const out=[];let last='';
 for(const m of msgs){const k=dayKey(m.created_at);
  if(k!==last){last=k;out.push({kind:'day',id:'dia-'+k,label:dayLabel(m.created_at)})}
  out.push({kind:'msg',id:m.id,m})}
 return out});
const isImg=u=>!!u&&/\.(png|jpe?g|webp|gif|avif)(\?|#|$)/i.test(u);
const isVideo=u=>!!u&&/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(u);
const soloAdjunto=m=>!!m.attachment_url&&(!m.message||m.message.trim()==='Adjunto');
</script>
<section class="chatbox"><div class="chat-head">{#if onclose}<button class="chat-nav" onclick={onclose} title="Volver">←</button>{/if}<h3>{title}</h3>{#if onexpand}<button class="chat-nav" onclick={onexpand} title="Abrir el chat en pantalla completa">⛶</button>{/if}<button class="chat-snd" onclick={toggleSound} title="Sonido de aviso cuando llega un mensaje nuevo">{muted?'🔕':'🔔'}</button></div>
<div class="chat-msgs" bind:this={box}>
 {#each items as it (it.id)}
  {#if it.kind==='day'}<div class="chat-day"><span>{it.label}</span></div>
  {:else if it.m.sender_role==='system'}<div class="chat-sys"><span>{it.m.message} · {fmtTime(it.m.created_at)}</span></div>
  {:else}<div class="chat-msg" class:mine={admin?it.m.sender_role==='admin':it.m.sender_role!=='admin'}>
   {#if it.m.attachment_url}
    {#if isImg(it.m.attachment_url)}<a class="chat-att" href={it.m.attachment_url} target="_blank" rel="noopener"><img src={it.m.attachment_url} alt="Adjunto del chat" loading="lazy" onload={()=>{if(box&&(box.scrollHeight-box.scrollTop-box.clientHeight<260))box.scrollTop=box.scrollHeight}}></a>
    {:else if isVideo(it.m.attachment_url)}<video class="chat-vid" src={it.m.attachment_url} controls preload="metadata" playsinline onloadedmetadata={()=>{if(box&&(box.scrollHeight-box.scrollTop-box.clientHeight<260))box.scrollTop=box.scrollHeight}}></video>
    {:else}<a class="chat-attfile" href={it.m.attachment_url} target="_blank" rel="noopener">📎 Ver adjunto</a>{/if}
   {/if}
   {#if !soloAdjunto(it.m)}<p>{it.m.message}</p>{/if}
   <span class="chat-time">{fmtTime(it.m.created_at)}</span>{#if admin?it.m.sender_role==='admin':it.m.sender_role==='client'}{@const leido=admin?it.m.read_by_client:it.m.read_by_admin}<span class="chat-ticks" class:read={!!leido} title={leido?'Leído':'Enviado'}>{leido?'✓✓':'✓'}</span>{/if}
  </div>{/if}
 {:else}<p class="desc chat-empty">{admin?'Todavía no hay mensajes en este chat.':'Aquí aparecerán los mensajes de tu pedido. Escríbenos lo que necesites.'}</p>{/each}
</div>
{#if err}<p class="note">{err}</p>{/if}
{#if canWrite}
<div class="chat-send"><textarea rows="1" bind:value={text} placeholder="Mensaje..." onkeydown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}}></textarea>
<input type="file" bind:this={fileEl} onchange={pickFile} style="display:none" aria-hidden="true">
<button class="chat-clip" disabled={busy||attBusy} onclick={()=>fileEl&&fileEl.click()} title="Adjuntar una foto o un video: se sube y se manda con tu mensaje">{attBusy?'…':'📎'}</button>
<button class="chat-go" disabled={busy||attBusy||(!text.trim()&&!attUrl)} onclick={send} title="Enviar mensaje">{busy?'…':'➤'}</button></div>
{#if attUrl}<p class="desc">Adjunto listo: <b>{attName||'archivo'}</b> — se envía con tu mensaje. <button class="link-btn" onclick={()=>{attUrl='';attName=''}}>Quitar</button></p>{/if}
{#if attErr}<p class="note">{attErr}</p>{/if}
{:else}
<p class="desc">Vessel Games todavía no te escribe por este chat. Cuando te escriban, aquí mismo podrás responder.</p>
{/if}
</section>
<style>
.chat-head{display:flex;align-items:center;gap:8px}
.chat-head h3{margin:0;font-size:17px;line-height:1.25;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chat-snd{width:36px;height:36px;border-radius:50%;padding:0;display:grid;place-items:center;font-size:16px;background:#1e2333;border:1px solid #2c3350;color:#f2f3fa;cursor:pointer;flex:none}
.chat-nav{width:36px;height:36px;border-radius:50%;padding:0;display:grid;place-items:center;font-size:17px;background:transparent;border:1px solid #2c3350;color:#f2f3fa;cursor:pointer;flex:none}
/* Palomitas de lectura junto a la hora, solo en mensajes propios:
   ✓ enviado (gris) y ✓✓ leído (azul, como WhatsApp). */
.chat-ticks{float:right;margin:10px 0 0 3px;font-size:10px;line-height:1;letter-spacing:-2.5px;color:#9aa3b2}
.chat-ticks.read{color:#53bdeb}
</style>
