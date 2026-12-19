<script>
import {sb,rpc,cleanPhone} from './auth.js';
let {type='order',refId='',user=null,profile=null,admin=false,title='Chat de entrega'}=$props();
let msgs=$state([]),text=$state(''),busy=$state(false),err=$state(''),box;
const threadRef=()=>type==='direct'?cleanPhone(profile?.phone||user?.user_metadata?.phone):String(refId);
async function load(){
 const ref=threadRef();if(!ref){msgs=[];return}
 try{const d=await rpc('vg_live_chat_fetch_v10fixed',{p_thread_type:type,p_thread_ref:ref});if(Array.isArray(d))msgs=d}catch{
  try{const c=await sb();const {data,error}=await c.from('vg_live_chat_messages').select('id,sender_role,sender_name,message,attachment_url,created_at').eq('thread_type',type).eq('thread_ref',ref).order('created_at').limit(400);if(!error)msgs=data||[]}catch{}
 }
 queueMicrotask(()=>box&&(box.scrollTop=box.scrollHeight));
}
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
<section class="chatbox"><h3>{title}</h3>
<div class="chat-msgs" bind:this={box}>
 {#each msgs as m}<div class="chat-msg" class:mine={admin?m.sender_role==='admin':m.sender_role!=='admin'} class:system={m.sender_role==='system'}>
  <small>{m.sender_name||(m.sender_role==='admin'?'Vessel Games':'Cliente')} · {when(m.created_at)}</small>
  <p>{m.message}</p>{#if m.attachment_url}<a href={m.attachment_url} target="_blank" rel="noopener">Ver adjunto</a>{/if}
 </div>{:else}<p class="desc">Todavía no hay mensajes en este chat.</p>{/each}
</div>
{#if err}<p class="note">{err}</p>{/if}
<div class="chat-send"><textarea rows="2" bind:value={text} placeholder="Escribe tu mensaje..." onkeydown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}}></textarea>
<button class="add" disabled={busy||!text.trim()} onclick={send}>{busy?'Enviando...':'Enviar'}</button></div>
</section>
