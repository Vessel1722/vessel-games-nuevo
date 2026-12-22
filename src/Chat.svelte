<script>
import {sb,rpc,cleanPhone} from './auth.js';
import {initNotify,notifyOnce,playTone,isMuted,setMuted} from './notify.js';
let {type='order',refId='',user=null,profile=null,admin=false,title='Chat de entrega',onactivity=null}=$props();
let msgs=$state([]),text=$state(''),busy=$state(false),err=$state(''),box;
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
  try{const c=await sb();const {data,error}=await c.from('vg_live_chat_messages').select('id,sender_role,sender_name,message,attachment_url,created_at').eq('thread_type',type).eq('thread_ref',ref).order('created_at').limit(400);if(!error)list=data||[]}catch{}
 }
 if(list){msgs=list;detectNew(list);if(nearBottom)queueMicrotask(()=>box&&(box.scrollTop=box.scrollHeight))}
 if(onactivity)try{onactivity()}catch{}
}
/* El chat no tenía realtime ni refresco: sin esto, un mensaje que
   llega con el chat abierto no se veía (ni avisaba) hasta recargar.
   Polling ligero cada 15 s mientras el chat está montado. */
$effect(()=>{const iv=setInterval(()=>load(),15000);return()=>clearInterval(iv)});
/* Regla de Miguel: el mensaje directo lo inicia SOLO Vessel Games.
   El cliente ve el hilo y puede responder, pero su cuadro de
   escritura solo aparece cuando ya hay un mensaje del admin en el
   hilo (antes salía siempre y el envío rebotaba en el servidor con
   el aviso de «espera a que te escriban primero»). En los chats de
   pedido el cliente sí puede escribir primero. */
let canWrite=$derived(admin||type!=='direct'||msgs.some(m=>m.sender_role==='admin'));
$effect(()=>{refId;profile?.phone;load()});
async function send(){
 const ref=threadRef();if(!text.trim()||!ref)return;busy=true;err='';
 const role=admin?'admin':'client';
 try{
  await rpc('vg_live_chat_send_v10fixed',{p_thread_type:type,p_thread_ref:ref,p_sender_role:role,p_sender_name:admin?'Vessel Games':(profile?.name||'Cliente'),p_sender_phone:role==='client'?ref:null,p_message:text.trim(),p_attachment_url:null});
  text='';await load();
 }catch(e){err=/row-level|violates/i.test(e.message||'')?'Espera a que Vessel Games te escriba primero para responder aquí.':(e.message||'No se pudo enviar.')}
 busy=false;
}
const when=v=>v?new Date(v).toLocaleString('es-MX',{dateStyle:'short',timeStyle:'short'}):'';
</script>
<section class="chatbox"><div class="chat-head"><h3>{title}</h3><button class="viewbtn chat-snd" onclick={toggleSound} title="Sonido de aviso cuando llega un mensaje nuevo">{muted?'🔕 Sonido apagado':'🔔 Sonido activado'}</button></div>
<div class="chat-msgs" bind:this={box}>
 {#each msgs as m}<div class="chat-msg" class:mine={admin?m.sender_role==='admin':m.sender_role!=='admin'} class:system={m.sender_role==='system'}>
  <small>{m.sender_name||(m.sender_role==='admin'?'Vessel Games':'Cliente')} · {when(m.created_at)}</small>
  <p>{m.message}</p>{#if m.attachment_url}<a href={m.attachment_url} target="_blank" rel="noopener">Ver adjunto</a>{/if}
 </div>{:else}<p class="desc">Todavía no hay mensajes en este chat.</p>{/each}
</div>
{#if err}<p class="note">{err}</p>{/if}
{#if canWrite}
<div class="chat-send"><textarea rows="2" bind:value={text} placeholder="Escribe tu mensaje..." onkeydown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}}></textarea>
<button class="add" disabled={busy||!text.trim()} onclick={send}>{busy?'Enviando...':'Enviar'}</button></div>
{:else}
<p class="desc">Vessel Games todavía no te escribe por este chat. Cuando te escriban, aquí mismo podrás responder.</p>
{/if}
</section>
<style>
.chat-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
.chat-head h3{margin:0}
.chat-snd{padding:6px 10px;font-size:12.5px;flex:none}
</style>
