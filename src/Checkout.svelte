<script>
import {money,clearCart,supa,products,customQtyCtx,customQtyCalc} from './data.js';
import {sb,rpc,cleanPhone} from './auth.js';
import {ACTAS_CONSENT,ACTAS_LUGARES,fetchActasCamposDb,specActaDe} from './actas-data.js';
/* Campos por trámite editados en el panel (vg_site_config, clave
   «actas_campos»): se bajan al abrir el checkout y specActaDe
   resuelve la spec efectiva por servicio. Si la base no responde
   o no hay cambios guardados, camposDb queda null y TODAS las
   specs son las de fábrica de actas-data.js: el checkout se
   comporta exactamente como antes (respaldo total). */
let camposDb=$state(null);
fetchActasCamposDb().then(m=>{if(m)camposDb=m}).catch(()=>{});
let {items,user,profile,onclose,onlogin,ondone,buynow=false}=$props();
let step=$state(1),methods=$state([]),method=$state(null),name=$state(profile?.name||''),phone=$state(profile?.phone||''),delivery=$state(''),proof=$state(null),proofUrl=$state(''),busy=$state(false),err=$state(''),order=$state(null),copied=$state('');
let total=$derived(items.reduce((a,x)=>a+ +x.price,0));
let cuenta=$derived(items.filter(x=>x.cuenta).reduce((a,x)=>a+ +x.price,0));
const brands={bbva:['BBVA','Transferencia / depósito'],oxxo:['Spin by OXXO','Depósito en OXXO'],spin:['Spin by OXXO','Depósito en OXXO'],binance:['Binance Pay','USDT / Binance Pay']};
async function loadMethods(){
 try{const c=await sb();const {data,error}=await c.from('vg_datos_pago').select('clave,etiqueta,banco,numero,titular,nota,activo,orden').eq('activo',true).order('orden');if(!error&&data?.length)methods=data}catch{}
 if(!methods.length)methods=Object.entries(brands).map(([clave,[etiqueta,banco]],i)=>({clave,etiqueta,banco,numero:'',titular:'',nota:'',orden:i,missing:true}));
 method=methods[0];
}
loadMethods();
function pickProof(e){const f=e.target.files?.[0];if(!f)return;if(!f.type.startsWith('image/')){err='El comprobante debe ser una imagen.';return}if(f.size>6*1024*1024){err='La imagen pesa más de 6 MB. Sube una captura más ligera.';return}proof=f;err='';const r=new FileReader();r.onload=()=>proofUrl=r.result;r.readAsDataURL(f)}
async function copy(v,label){await navigator.clipboard.writeText(String(v));copied=label;setTimeout(()=>copied='',1800)}
async function revalidate(){
 // Relee precios vigentes donde la fuente es pública; si cambió, detiene y avisa.
 let redesCards=null;
 for(const x of items){
  try{
   if(x.id.startsWith('cod-')){const slug=x.id.slice(4);const [r]=await supa('vg_xbox_games',`select=price,status&slug=eq.${encodeURIComponent(slug)}&limit=1`);if(!r||r.status!=='active')throw new Error(x.title+' ya no está disponible.');if(+r.price!==+x.price)throw new Error('El precio de '+x.title+' cambió a '+money(r.price)+'. Vuelve a agregarlo para pagar el precio vigente.')}
   if(x.id.startsWith('cta-')){const [r]=await supa('vg_xbox_tr',`select=venta_mxn,status&slug=eq.${encodeURIComponent(x.slug||x.id.slice(4))}&limit=1`);if(!r||r.status!=='active')throw new Error(x.title+' ya no está disponible.');if(+r.venta_mxn!==+x.price&&x.from!==true)throw new Error('El precio de '+x.title+' cambió a '+money(r.venta_mxn)+'.')}
   if(x.id.startsWith('redes-')){
    /* REDES (v41): antes el checkout NO revalidaba estos precios.
       La variante normal debe seguir costando lo del catálogo y
       la PERSONALIZADA se RECOMPUTA con la regla de data.js
       (customQtyCtx/customQtyCalc, mismo rango [mínimo, tope
       SMMTurk] leído de los datos del producto) desde las
       variantes guardadas: se acepta SOLO si el recomputo
       coincide con el precio del ítem. Sin tarjeta, sin grupo
       válido o fuera de rango, falla cerrada como las demás. */
    if(!redesCards)redesCards=await products('redes');
    const base=String(x.title||'').split(' — ')[0];
    const card=redesCards.find(c=>c.title===base);
    if(!card)throw new Error(x.title+' ya no está disponible.');
    const label=String(x.title||'').slice(base.length+3);
    const segs=label.split(' · ');
    if(segs.includes('Personalizada')){
     const ctx=customQtyCtx(card.options,segs.length>=3?segs[0]:null);
     const r=ctx?customQtyCalc(ctx,qtyOf(x)):null;
     if(!r)throw new Error('El precio de '+x.title+' ya no aplica: la cantidad está fuera del rango permitido.');
     if(+r.price!==+x.price)throw new Error('El precio de '+x.title+' cambió a '+money(r.price)+'. Vuelve a agregarlo para pagar el precio vigente.');
    }else{
     const opt=(card.options||[]).find(o=>o.name===label);
     if(!opt)throw new Error(x.title+' ya no está disponible.');
     if(+opt.price!==+x.price)throw new Error('El precio de '+x.title+' cambió a '+money(opt.price)+'. Vuelve a agregarlo para pagar el precio vigente.');
    }
    /* Envío automático Redes (v45): si la variante trae mapeo
       SMMTurk y la cantidad se puede leer, se anota el servicio
       para que submit() deje el bloque de máquina en el
       delivery_data. El envío NO ocurre aquí: el pedido nace
       «pendiente» y solo se envía cuando Miguel verifica el pago
       y lo pasa a «proceso» en el panel (endpoint lo re-verifica). */
    const smmId=(card.options||[]).find(o=>o.smmId)?.smmId||null;
    const smmQty=qtyOf(x);
    if(smmId&&smmQty)smmPorItem[x.id]={service:smmId,qty:smmQty};
   }
  }catch(e){/* Falla cerrada: si no se pudo revalidar (red, fuente caída),
     no se cobra a ciegas; antes el catch tragaba el error y seguía. */
   throw new Error(e?.message&&/precio|disponible/.test(e.message)?e.message:'No se pudo revalidar el precio de '+x.title+'. Revisa tu conexión e intenta de nuevo.')}
 }
}
async function submit(){
 err='';if(!user){onlogin();return}
 if(cuenta>0&&cuenta<200){err='La compra mínima en cuenta nueva es $200 MXN.';return}
 if(!commentsOk){err=commentsMsg();step=1;return}
 if(!actaOk){err=actaMsg();step=1;return}
 if(needsData()&&!delivery.trim()){err=dataMsg();step=1;return}
 if(!name.trim()){err='Escribe tu nombre.';return}
 if(!method){err='Elige un método de pago.';return}
 if(!proof){err='Sube la captura de tu comprobante para confirmar el pedido.';return}
 busy=true;
 try{
  await revalidate();
  const orderItems=items.map(x=>({id:x.id,title:x.title,option:x.desc||x.tag||'',price:+x.price,image:x.image||'',cuenta:!!x.cuenta}));
  const commentsBlock=commentItems.map(x=>`Comentarios personalizados — ${x.title}:\n`+linesOf(x).map((l,i)=>`${i+1}. ${l}`).join('\n')).join('\n');
  /* Bloque de máquina para el envío automático de Redes: queda
     «pending» en el pedido y el endpoint lo procesa SOLO cuando
     el pedido pase a «proceso» (autorización de pago de Miguel). */
  const smmBlock=items.filter(x=>smmPorItem[x.id]).map(x=>{const s=smmPorItem[x.id];const link=carriedLink(x)||delivery.trim();return `SMMTURK: service ${s.service} · qty ${s.qty}`+(link?`\nLink: ${link}`:'')+`\nsmmturk_status=pending`}).join('\n');
  const deliveryData=[method?`Método: ${method.etiqueta}`:'',delivery.trim()?(dataLabel+': '+delivery.trim()):'',actasBlock(),commentsBlock,smmBlock].filter(Boolean).join('\n');
  const args={p_customer_name:name.trim(),p_customer_phone:cleanPhone(phone),p_customer_email:user.email||'',p_items:orderItems,p_total:total,p_delivery_data:deliveryData,p_proof_data_url:proofUrl,p_proof_file_name:proof.name||'comprobante.jpg',p_proof_mime:proof.type||'image/jpeg',p_source:'vessel-games-nuevo'};
  let created;
  try{created=await rpc('vg_create_order_v10fixed',args)}catch(e){
   /* El respaldo por inserción directa solo aplica si la función no
      existe; si el RPC rechazó el pedido (validación/permiso), ya no
      se salta esa validación insertando por la tabla. */
   if(!/could not find|PGRST202|404/i.test(e?.message||''))throw e;
   const c=await sb();const payload={status:'pendiente',source:'vessel-games-nuevo',total,currency:'MXN',items:orderItems,customer_name:name.trim(),customer_phone:cleanPhone(phone),client_name:name.trim(),client_phone:cleanPhone(phone),customer_email:user.email||'',delivery_data:deliveryData,product_title:orderItems[0].title,product_option:orderItems[0].option,proof_data_url:proofUrl,proof_file_name:proof.name,proof_mime:proof.type,unread_admin:true,unread_client:false};
   const {data,error}=await c.from('orders').insert(payload).select().single();if(error)throw error;created=data;
  }
  order=Array.isArray(created)?created[0]:created;
  try{await rpc('vg_live_chat_send_v10fixed',{p_thread_type:'order',p_thread_ref:String(order.id),p_sender_role:'system',p_sender_name:'Vessel Games',p_sender_phone:null,p_message:'Pedido recibido.\n'+orderItems.map(x=>'• '+x.title+' — '+money(x.price)).join('\n')+'\nTotal: '+money(total)+'\nMétodo: '+method.etiqueta,p_attachment_url:null})}catch{}
  /* Compra directa (buynow): el pedido es SOLO este producto y el
     carrito guardado del cliente NO se toca. Solo el checkout que
     viene del carrito lo vacía al confirmar, como siempre. */
  if(!buynow)clearCart();
  step=4;ondone?.(order);
 }catch(e){err=e.message||'No se pudo crear el pedido.'}
 busy=false;
}
/* Dato de entrega OBLIGATORIO donde sin él no se puede entregar
   (aprobado por Miguel, 2026-12-20). Antes era un solo campo genérico
   y OPCIONAL, y la detección fallaba por camino: revisaba solo
   título+categoryLabel con una regex sin «warzone» ni el tag, así que
   los CODPoints agregados desde el carrito (addCart de Coins no trae
   categoryLabel) no mostraban el campo, y 121 de 127 trámites de
   Actas tampoco (su categoryLabel es el grupo: CURP, IMSS, SAT…).
   Ahora la detección es por ítem (id/tag/categoría/título, el mismo
   criterio salga por compra directa o por el carrito) y cada tipo
   trae su etiqueta. NO se pide en Xbox código, Xbox Cuentas, Halo,
   FC ni Warzone (código al cliente), ni en Pavos (cuenta nueva con
   correo y contraseña), ni en Robux (vía Game Pass del juego, con
   indicaciones tras el pago): esos se entregan en código o en cuenta. */
function dataReq(x){
 const id=String(x?.id||''),tag=String(x?.tag||''),cat=String(x?.categoryLabel||''),t=String(x?.title||'');
 if(x?.cuenta||id.startsWith('cta-'))return null;
 if(id.startsWith('cod-'))return null;
 if(id.startsWith('acta-')||tag==='Actas Gob'||cat==='Actas Gob'){
  /* Con spec de CyberDocs, los datos se piden por campo en su propio
     bloque (actaItems, más abajo); este genérico queda solo para los
     servicios sin tarjeta vigente en CyberDocs. */
  if(specActaDe(camposDb,t))return null;
  return{label:'Datos para el trámite',hint:'Escribe los datos que pide tu trámite (nombre completo, CURP y lo que aplique). Sin ellos no se puede procesar.'}}
 if(id.startsWith('redes-')||cat==='Redes'||tag==='Redes')
  return{label:'Enlace o usuario de tu red social',hint:'Pega el enlace de tu perfil o publicación, o tu @usuario, según el servicio. Sin eso no se puede entregar.'};
 const isCoin=id.startsWith('coin-')||tag==='COINS'||cat==='Coins';
 if(isCoin||/free fire|warzone|codpoints|pavos|robux|mobile legends|halo|fc points/i.test(t)){
  if(/halo/i.test(t))return null;
  if(/fc points/i.test(t))return null;
  if(/free fire/i.test(t))return{label:'Tu ID de Free Fire',hint:'Escribe tu ID de jugador de Free Fire (solo números). La recarga va a ese ID.'};
  if(/warzone|codpoints|call of duty/i.test(t))return null; /* Warzone: se entrega en CÓDIGO al cliente (corrección de Miguel 2026-12-21), no es recarga por ID. */
  if(/pavos|fortnite/i.test(t))return null; /* Pavos: se entregan en CUENTA NUEVA — al cliente se le manda correo y contraseña de la cuenta con los Pavos cargados (corrección de Miguel 2026-12-21), no es regalo a su Epic. */
  if(/robux|roblox/i.test(t))return null; /* Robux: se entregan vía Game Pass del juego; tras el pago se le mandan al cliente las indicaciones para crear el pase (corrección de Miguel 2026-12-21). No se pide usuario. */
  if(/mobile legends/i.test(t))return{label:'Tu ID de Mobile Legends',hint:'Escribe tu ID y tu servidor (ej. 12345678 (1234)). La recarga va a ese ID.'};
  if(isCoin)return{label:'Tu ID de jugador',hint:'Escribe el ID o usuario donde va tu recarga.'};
 }
 return null}
let dataItems=$derived(items.map(x=>({x,req:dataReq(x)})).filter(y=>y.req));
const needsData=()=>dataItems.length>0;
let dataLabel=$derived.by(()=>{const ls=[...new Set(dataItems.map(y=>y.req.label))];
 return ls.length===1?ls[0]:'Datos de entrega'});
let dataHints=$derived.by(()=>{const seen=new Map();
 for(const y of dataItems)if(!seen.has(y.req.label))seen.set(y.req.label,y);
 return[...seen.values()]});
function dataMsg(){
 const y=dataItems[0];if(!y)return'';
 return `Falta tu dato de entrega: ${y.req.label.toLowerCase()} (para «${y.x.title}»). Sin ese dato no se puede entregar tu pedido.`}
/* Servicios de «Comentarios personalizados» (Redes, cualquier
   plataforma): el servicio publica los textos del cliente, así que
   sin esos comentarios NO se puede entregar. El checkout no los
   pedía: solo existía el campo genérico de «Datos de entrega» y el
   pedido podía completarse sin un solo comentario. Aquí se detectan
   por el título del servicio (la parte antes del « — » de la
   variante) y la cantidad sale del nombre de la variante elegida
   («… — 10» = paquete de 10 comentarios). Los textos viajan en el
   MISMO delivery_data donde hoy va el enlace/usuario de entrega,
   así la Bandeja del panel los muestra junto al pedido. */
let comments=$state({});
/* Mapeo SMMTurk por ítem de Redes, llenado en revalidate() y
   usado en submit() para el bloque de máquina del delivery_data. */
const smmPorItem={};
const isCommentsItem=x=>{
 const base=String(x.title||'').split(' — ')[0];
 const isRedes=String(x.id||'').startsWith('redes-')||x.categoryLabel==='Redes'||x.tag==='Redes';
 return isRedes&&/comentarios\s+personalizados/i.test(base)};
let commentItems=$derived(items.filter(isCommentsItem));
function qtyOf(x){
 const parts=String(x.title||'').split(' — ');
 const seg=parts.length>1?parts[parts.length-1]:(String(x.desc||'').split('·')[0]||'');
 const m=seg.match(/\d[\d.,]*/);
 if(!m)return null;
 const raw=m[0];
 if(/^\d{1,3}([.,]\d{3})+$/.test(raw))return parseInt(raw.replace(/[.,]/g,''),10);
 const n=parseInt(raw.split(/[.,]/)[0],10);
 return Number.isFinite(n)&&n>0?n:null}
const linesOf=x=>String(comments[x.id]||'').split('\n').map(s=>s.trim()).filter(Boolean);
const needOf=x=>qtyOf(x);
const itemCommentsOk=x=>{const n=needOf(x),c=linesOf(x).length;return n?c>=n:c>=1};
let commentsOk=$derived(commentItems.every(itemCommentsOk));
function commentsMsg(){
 const x=commentItems.find(i=>!itemCommentsOk(i));if(!x)return'';
 const n=needOf(x),got=linesOf(x).length;
 return n?`Faltan comentarios en «${x.title}»: escribiste ${got} de ${n}. Escribe uno por línea.`:`Escribe al menos 1 comentario en «${x.title}», uno por línea.`}
/* ACTAS GOB: datos POR SERVICIO, iguales a los que pide CyberDocs MX
   al elegir el servicio (levantamiento verificado 2026-12-23, orden
   de Miguel: «si en acta piden curp, tu pon lo mismo en la mia»).
   La spec vive en actas-data.js (ACTAS_CAMPOS): etiquetas exactas en
   orden; {s} = lista desplegable (Lugar de expedición del CSF);
   f = «Archivos para el proveedor (opcional)» — aquí el cliente lo
   adjunta en el chat de su pedido, que sí acepta archivos; consent =
   checkbox de descargo Genérico obligatorio. Los valores viajan en
   el delivery_data como bloque por servicio, igual que los
   comentarios de Redes, y la Bandeja los muestra con el pedido. */
const actaSpec=x=>specActaDe(camposDb,x?.title);
const isActaItem=x=>String(x?.id||'').startsWith('acta-')||x?.tag==='Actas Gob'||x?.categoryLabel==='Actas Gob';
let actaItems=$derived(items.filter(x=>isActaItem(x)&&actaSpec(x)));
let actaVals=$state({}),actaConsent=$state({});
const aKey=(x,l)=>x.id+'|'+l;
const aLabel=f=>typeof f==='string'?f:f.s;
const actaMissing=x=>{const s=actaSpec(x);if(!s)return[];const op=new Set(s.op||[]);const miss=s.c.filter(f=>{const l=aLabel(f);return!op.has(l)&&!String(actaVals[aKey(x,l)]||'').trim()}).map(aLabel);if(s.consent&&!actaConsent[x.id])miss.push('consent');return miss};
let actaOk=$derived(actaItems.every(x=>actaMissing(x).length===0));
function actaMsg(){const x=actaItems.find(y=>actaMissing(y).length);if(!x)return'';const m=actaMissing(x);if(m.length===1&&m[0]==='consent')return`Acepta el descargo de responsabilidad para «${x.title}».`;return`Faltan datos de «${x.title}»: ${m.filter(v=>v!=='consent')[0]||''}. Sin ellos no se puede procesar el trámite.`}
const actasBlock=()=>actaItems.map(x=>{const s=actaSpec(x);const lines=s.c.map(f=>{const l=aLabel(f);const v=String(actaVals[aKey(x,l)]||'').trim();return v?`${l}: ${v}`:''}).filter(Boolean);if(s.consent)lines.push('Descargo de Responsabilidad GENERICO: aceptado');return`Datos del trámite — ${x.title}:\n`+lines.join('\n')}).join('\n');
/* v44 (ventana de Redes, diseño C «Por pasos»): el dato de
   entrega que el cliente ya escribió en el paso 2 de la ventana
   viaja CON el ítem — el enlace/usuario en item.delivery y los
   textos de comentarios personalizados en item.region, los dos
   campos de texto que el slim() del carrito conserva tal cual —
   y aquí se PRECARGA para que el checkout lo traiga ya puesto y
   no lo vuelva a pedir, en carrito y en compra directa igual.
   Si el ítem no lo trae (vino de una tarjeta), el flujo es el de
   siempre: se pide aquí. La etiqueta por defecto de Redes
   («Entrega a tu usuario o enlace») NO es un dato del cliente:
   es la descripción del servicio y no precarga nada; «Global»
   es la región por defecto de esos ítems, tampoco es un texto. */
const REDES_DELIVERY_LABEL='Entrega a tu usuario o enlace';
const carriedLink=x=>{const d=String(x?.delivery||'');return String(x?.id||'').startsWith('redes-')&&d.trim()&&d.trim()!==REDES_DELIVERY_LABEL?d:''};
const carriedTexts=x=>{const r=String(x?.region||'');return String(x?.id||'').startsWith('redes-')&&r.trim()&&r!=='Global'?r:''};
for(const x of items){if(isCommentsItem(x)){const t=carriedTexts(x);if(t)comments[x.id]=t}}
{const withLink=items.find(x=>carriedLink(x));if(withLink)delivery=carriedLink(withLink)}
function toStep2(){
 if(!name.trim()){err='Escribe tu nombre.';return}
 if(!commentsOk){err=commentsMsg();return}
 if(!actaOk){err=actaMsg();return}
 if(needsData()&&!delivery.trim()){err=dataMsg();return}
 err='';step=2}
</script>
<div class="overlay checkout-overlay" role="dialog" aria-label="Finalizar compra"><div class="checkout">
<button class="x" onclick={onclose} aria-label="Cerrar">×</button>
<h2>Finalizar compra</h2>
<ol class="steps"><li class:on={step>=1}>1 Datos</li><li class:on={step>=2}>2 Pago</li><li class:on={step>=3}>3 Comprobante</li><li class:on={step>=4}>4 Listo</li></ol>
{#if step<4}<div class="checkout-grid"><section>
{#if step===1}
 {#if !user}<div class="empty"><h3>Inicia sesión para registrar tu pedido</h3><p>Así ves tu entrega y mensajes en Mi cuenta.</p><button class="add buy" onclick={onlogin}>Entrar / crear cuenta</button></div>
 {:else}<label class="field">Nombre<input bind:value={name} autocomplete="name"></label>
 <label class="field">WhatsApp <small>(opcional, para avisos)</small><input bind:value={phone} inputmode="tel" autocomplete="tel" placeholder="10 dígitos"></label>
 {#if needsData()}<label class="field">{dataLabel} <small>(obligatorio)</small>{#each dataHints as y}<small>{y.req.hint}</small>{/each}<textarea rows="4" bind:value={delivery} placeholder={dataHints[0]?.req.hint||''}></textarea></label>{/if}
 {#each actaItems as x}{@const s=actaSpec(x)}
  <div class="comments-box acta-box">
   <label class="field">Datos para: {x.title}
   <small>Escribe exactamente los datos que pide este trámite. Sin ellos no se puede procesar.</small></label>
   {#if s.nota}<p class="acta-note">💬 {s.nota}</p>{/if}
   {#each s.c as f}
    {#if typeof f==='string'}
    <label class="acta-fl">{f}<input type="text" autocomplete="off" value={actaVals[aKey(x,f)]||''} oninput={e=>actaVals[aKey(x,f)]=e.currentTarget.value}></label>
    {:else}
    <label class="acta-fl">{f.s}<select value={actaVals[aKey(x,f.s)]||''} onchange={e=>actaVals[aKey(x,f.s)]=e.currentTarget.value}>
     <option value="">— Selecciona un lugar —</option>
     {#each Object.entries(ACTAS_LUGARES) as [edo,ciudades]}<optgroup label={edo}>{#each ciudades as c}<option value={c}>{c}</option>{/each}</optgroup>{/each}
    </select></label>
    {/if}
   {/each}
   {#if s.f}<p class="acta-note">📎 Archivos para el proveedor (opcional · PDF o imágenes · máx. 10MB c/u): si tienes un documento para este trámite, adjúntalo en el chat de tu pedido.</p>{/if}
   {#if s.consent}<label class="acta-consent"><input type="checkbox" checked={!!actaConsent[x.id]} onchange={e=>actaConsent[x.id]=e.currentTarget.checked}> {ACTAS_CONSENT}</label>{/if}
   <p class="comments-count" class:ok={!actaMissing(x).length}>{#if actaMissing(x).length}Te faltan {actaMissing(x).length} dato(s) de este trámite.{:else}✓ Datos completos de este trámite.{/if}</p>
  </div>
 {/each}
 {#each commentItems as x}
  {@const need=needOf(x)}
  {@const got=linesOf(x).length}
  <div class="comments-box">
   <label class="field">Comentarios de «{x.title}»
   <small>Este servicio publica <b>tus textos</b>: escribe los comentarios que quieres, <b>uno por línea</b>. Sin ellos no se puede entregar tu pedido.</small>
   <textarea rows="6" bind:value={comments[x.id]} placeholder={'Comentario 1\nComentario 2\nComentario 3…'} aria-label="Comentarios para {x.title}"></textarea></label>
   <p class="comments-count" class:ok={itemCommentsOk(x)}>{#if need}Llevas <b>{got}</b> de <b>{need}</b> comentarios.{#if got<need} Te faltan {need-got}.{:else} ✓ Completos.{/if}{:else}Llevas <b>{got}</b> comentario{got===1?'':'s'}.{#if got<1} Escribe al menos 1.{:else} ✓{/if}{/if}</p>
  </div>
 {/each}
 <button class="add buy" disabled={!name.trim()} onclick={toStep2}>Continuar al pago</button>{/if}
{:else if step===2}
 <h3>Elige cómo pagar</h3><div class="pay-methods">
 {#each methods as m}<button class="pay-method" class:on={method===m} onclick={()=>method=m}><b>{m.etiqueta}</b><span>{m.banco||brands[m.clave]?.[1]||''}</span></button>{/each}</div>
 {#if method}<div class="pay-data">
  {#if method.numero}<div><small>{method.nota||'Número / CLABE'}</small><b>{method.numero}</b><button onclick={()=>copy(method.numero,'numero')}>{copied==='numero'?'Copiado ✓':'Copiar'}</button></div>
  {:else}<p class="note">Los datos de este método todavía no están cargados en vg_datos_pago. Miguel debe completarlos en el panel antes de cobrar por aquí.</p>{/if}
  {#if method.titular}<div><small>Titular</small><b>{method.titular}</b><button onclick={()=>copy(method.titular,'titular')}>{copied==='titular'?'Copiado ✓':'Copiar'}</button></div>{/if}
  <div><small>Monto exacto</small><b>{money(total)}</b><button onclick={()=>copy(total,'monto')}>{copied==='monto'?'Copiado ✓':'Copiar'}</button></div>
 </div>{/if}
 <div class="checkout-actions"><button class="viewbtn" onclick={()=>step=1}>Atrás</button><button class="add buy" disabled={!method?.numero} onclick={()=>step=3}>Ya pagué, subir comprobante</button></div>
{:else if step===3}
 <h3>Sube tu comprobante</h3><p class="desc">Pedido por <b>{money(total)}</b> con {method?.etiqueta}. Al enviarlo queda pendiente de verificación; la entrega estimada es de 20 minutos a 2 horas.</p>
 <label class="proof-drop">{#if proofUrl}<img src={proofUrl} alt="Comprobante">{:else}<span>📷 Toca para subir la captura del pago</span>{/if}<input type="file" accept="image/*" onchange={pickProof}></label>
 {#if proof}<p class="desc">{proof.name}</p>{/if}
 <div class="checkout-actions"><button class="viewbtn" onclick={()=>step=2}>Atrás</button><button class="add buy" disabled={busy||!proof} onclick={submit}>{busy?'Creando pedido...':'Confirmar pedido · '+money(total)}</button></div>
{/if}
{#if err}<p class="note">{err}</p>{/if}
</section><aside class="summary"><h3>Resumen</h3>
{#each items as x}<div class="row"><span>{x.title}{#if x.cuenta}<br><small>Cuenta nueva</small>{/if}</span><b>{money(x.price)}</b></div>{/each}
{#if cuenta>0}<p class="desc">Cuenta nueva: {money(cuenta)} de $200 MXN mínimo.{#if cuenta<200} <b style="color:#ff7285">Te faltan {money(200-cuenta)} en juegos de cuenta nueva.</b>{:else} <b style="color:var(--mint,#34d399)">✓ Mínimo completado.</b>{/if}</p>{/if}
<p class="summary-total">Total <b>{money(total)}</b></p><p class="desc">Precios finales en MXN. Sin cargos escondidos.</p>
{#if buynow}<p class="desc">⚡ Compra directa: este pedido va solo, sin tocar lo que tengas guardado en tu carrito.</p>{/if}
</aside></div>
{:else}<div class="success"><div class="success-ico">✓</div><h3>¡Pedido recibido!</h3>
<p>Tu pedido <b>#{order?.id}</b> quedó pendiente de verificación de pago. Te avisamos en el chat de entrega de Mi cuenta.</p>
<button class="add buy" onclick={onclose}>Ver mi cuenta</button></div>{/if}
</div></div>
<style>
/* Bandeja de comentarios personalizados (paso 1): se distingue del
   campo genérico de entrega porque sin estos textos el servicio no
   se puede entregar; el contador marca cuántos faltan. */
.comments-box{border:1px solid rgba(236,72,153,.45);background:rgba(236,72,153,.06);border-radius:14px;padding:12px 14px;margin:12px 0}
.comments-box .field{margin:0}
.comments-box .field small{display:block;margin:4px 0 8px;color:var(--mut,#a8b3cf);font-weight:600}
.comments-box textarea{width:100%;box-sizing:border-box}
.comments-count{margin:8px 0 0;font-size:13.5px;color:#ff9ecf;font-weight:700}
.comments-count.ok{color:var(--mint,#34d399)}
/* Actas Gob: campos por servicio (spec CyberDocs). */
.acta-box{border-color:rgba(56,189,248,.45);background:rgba(56,189,248,.06)}
.acta-fl{display:block;margin:10px 0 0;font-size:13.5px;font-weight:700;color:var(--txt,#eef2ff)}
.acta-fl input,.acta-fl select{width:100%;box-sizing:border-box;margin-top:6px;background:#10121c;color:#fff;border:1px solid var(--line,#2a2a35);border-radius:11px;padding:12px 14px;font:inherit;font-weight:600}
.acta-note{margin:10px 0 0;font-size:13px;color:var(--mut,#a8b3cf);font-weight:600}
.acta-consent{display:flex;gap:8px;align-items:flex-start;margin:12px 0 0;font-size:13px;font-weight:600;color:var(--txt,#eef2ff)}
.acta-consent input{margin-top:2px}
</style>
